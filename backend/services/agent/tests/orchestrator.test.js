import assert from "node:assert/strict";
import test from "node:test";
import { buildTaskSteps, resolveAgentId } from "../orchestrator.js";
import { createPresentationFile } from "../ppt.agent.js";
import { createPdfArtifact, extractPdfText } from "../pdf.agent.js";
import JSZip from "jszip";
import { searchAgent } from "../search.agent.js";
import { createTask, getTask, updateTask } from "../taskStore.js";
import { limitHistory, trimPromptText } from "../utils/promptContext.js";
import { extractTextDocument } from "../utils/contentSource.js";
import {
  buildTransformationPrompt,
  normalizeTransformationSettings,
} from "../utils/transformationSettings.js";

test("auto routes a document research presentation through real collaborating agents", () => {
  const prompt = "Research this topic and create a professional presentation.";
  const attachment = { name: "source.pdf" };
  const agentId = resolveAgentId({ agentId: "auto", prompt, attachment });
  const steps = buildTaskSteps({ agentId, prompt, attachment });

  assert.equal(agentId, "ppt");
  assert.deepEqual(steps.map((step) => step.id), [
    "extract",
    "research",
    "analysis",
    "presentation",
  ]);
  assert.deepEqual(steps.map((step) => step.agentId), [
    "pdf",
    "search",
    "chat",
    "ppt",
  ]);
});

test("PDF research reports execute Search and Chat before PDF generation", () => {
  const steps = buildTaskSteps({
    agentId: "pdf",
    prompt: "Research this topic and make a sourced report.",
    outputFormat: "pdf",
  });

  assert.deepEqual(steps.map((step) => step.id), ["research", "analysis", "pdf"]);
  assert.deepEqual(steps.map((step) => step.agentId), ["search", "chat", "pdf"]);
});

test("an uploaded presentation explanation routes to Chat with extracted slide context", () => {
  const attachment = { name: "deck.pptx" };
  const agentId = resolveAgentId({
    agentId: "ppt",
    prompt: "Explain the key ideas in these slides.",
    attachment,
  });
  const steps = buildTaskSteps({
    agentId,
    prompt: "Explain the key ideas in these slides.",
    attachment,
  });

  assert.equal(agentId, "chat");
  assert.deepEqual(steps.map((step) => step.id), ["extract", "chat"]);
});

test("auto detects coding requests and rejects unsupported agent ids", () => {
  assert.equal(
    resolveAgentId({ agentId: "auto", prompt: "Debug this TypeScript API." }),
    "coding"
  );
  assert.throws(
    () => resolveAgentId({ agentId: "image", prompt: "create an image" }),
    /Unsupported agent/
  );
  assert.equal(resolveAgentId({ agentId: "auto", prompt: "Explain what a PDF is." }), "chat");
});

test("DOCX and TXT uploads are normalized into bounded text source documents", async () => {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`
  );
  zip.file(
    "word/document.xml",
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Meaningful DOCX source text</w:t></w:r></w:p></w:body></w:document>`
  );
  const docxBase64 = await zip.generateAsync({ type: "base64" });
  const txtBase64 = Buffer.from("Plain text source").toString("base64");

  const docx = await extractTextDocument({
    name: "source.docx",
    dataUrl: `data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,${docxBase64}`,
  });
  const txt = await extractTextDocument({
    name: "notes.txt",
    dataUrl: `data:text/plain;base64,${txtBase64}`,
  });

  assert.equal(docx.text, "Meaningful DOCX source text");
  assert.equal(txt.text, "Plain text source");
  assert.equal(docx.wasTruncated, false);
  assert.equal(txt.wasTruncated, false);
});

test("DOCX and TXT tasks expose an extraction step before agent processing", () => {
  const steps = buildTaskSteps({
    agentId: "chat",
    prompt: "Summarize this document.",
    attachment: { name: "notes.docx" },
  });

  assert.deepEqual(steps.map((step) => step.id), ["extract", "chat"]);
  assert.equal(steps[0].label, "Extracting document text");
});

test("transformation settings are validated and converted into explicit model instructions", () => {
  const settings = normalizeTransformationSettings({
    mode: "translate",
    outputFormat: "pdf",
    length: "short",
    complexity: "beginner",
    language: "Hindi",
    tone: "friendly",
    audience: "new learners",
  });
  const prompt = buildTransformationPrompt("Transform this content.", settings);

  assert.match(prompt, /Translate the source into the requested target language/);
  assert.match(prompt, /Output language: Hindi/);
  assert.match(prompt, /Create the final output as a PDF file/);
  assert.throws(
    () => normalizeTransformationSettings({ mode: "translate" }),
    /target language/
  );
  assert.throws(
    () => normalizeTransformationSettings({ outputFormat: "image" }),
    /supported transformation mode/
  );
});

test("task progress records are visible only to their owner", async () => {
  const task = await createTask({
    userId: "task-owner-test",
    conversationId: "conversation-test",
    agentId: "chat",
    settings: { mode: "summarize", outputFormat: "pdf" },
    status: "queued",
    steps: [{ id: "chat", label: "Answering", agentId: "chat", status: "pending" }],
    input: { prompt: "test" },
  });

  assert.equal(await getTask(String(task._id), "other-user"), null);
  await updateTask(String(task._id), "task-owner-test", {
    $set: { status: "running" },
  });
  const ownedTask = await getTask(String(task._id), "task-owner-test");
  assert.equal(ownedTask.status, "running");
  assert.deepEqual(ownedTask.settings, { mode: "summarize", outputFormat: "pdf" });
});

test("model prompt context limits preserve recent history and stay within character budgets", () => {
  const longText = `BEGIN${"x".repeat(30000)}END`;
  const shortened = trimPromptText(longText, 1200, "test context");
  const history = limitHistory(
    Array.from({ length: 8 }, (_, index) => ({
      role: index % 2 ? "assistant" : "user",
      content: `message-${index}:${"y".repeat(1200)}`,
    })),
    2500,
    4
  );

  assert.ok(shortened.length <= 1200);
  assert.ok(shortened.startsWith("BEGIN"));
  assert.ok(shortened.endsWith("END"));
  assert.ok(history.reduce((total, message) => total + message.content.length, 0) <= 2500);
  assert.ok(history.at(-1).content.startsWith("message-7:"));
});

test("search citations contain only URLs returned by the search provider", async () => {
  const originalKey = process.env.TAVILY_API_KEY;
  const originalFetch = globalThis.fetch;
  process.env.TAVILY_API_KEY = "test-key";
  globalThis.fetch = async () => new Response(JSON.stringify({
    answer: "A sourced summary.",
    results: [
      { title: "First result", url: "https://example.com/first", content: "First excerpt." },
      { title: "Invalid result", url: "javascript:alert(1)", content: "Ignore this." },
      { title: "Second result", url: "https://example.org/second", content: "Second excerpt." },
    ],
  }), { status: 200, headers: { "Content-Type": "application/json" } });

  try {
    const result = await searchAgent({ prompt: "research a topic" });
    assert.match(result.aiResponse, /\[First result\]\(https:\/\/example\.com\/first\)/);
    assert.match(result.aiResponse, /\[Second result\]\(https:\/\/example\.org\/second\)/);
    assert.doesNotMatch(result.aiResponse, /javascript:/);
    assert.doesNotMatch(result.aiResponse, /Invalid result/);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.TAVILY_API_KEY;
    else process.env.TAVILY_API_KEY = originalKey;
  }
});

test("search fails explicitly when provider credentials are missing", async () => {
  const originalKey = process.env.TAVILY_API_KEY;
  delete process.env.TAVILY_API_KEY;
  try {
    await assert.rejects(
      searchAgent({ prompt: "research a topic" }),
      (error) => error.status === 503
    );
  } finally {
    if (originalKey !== undefined) process.env.TAVILY_API_KEY = originalKey;
  }
});

test("generated PowerPoint output is a readable Office package", async () => {
  const buffer = await createPresentationFile({
    title: "Test presentation",
    subtitle: "Generated for a package integrity check",
    slides: [{ title: "A meaningful slide", bullets: ["A concrete first point", "A concrete second point"] }],
  });
  const packageFile = await JSZip.loadAsync(buffer);

  assert.ok(packageFile.file("[Content_Types].xml"));
  assert.ok(packageFile.file("ppt/presentation.xml"));
  assert.ok(packageFile.file("ppt/slides/slide1.xml"));
});

test("PDF text extraction works without a native DOMMatrix binding", async () => {
  const artifact = await createPdfArtifact(
    "This is searchable PDF text for a deployment compatibility check.",
    "PDF deployment test"
  );
  const extracted = await extractPdfText({
    name: artifact.fileName,
    dataUrl: `data:application/pdf;base64,${artifact.content}`,
  });

  assert.match(extracted.text, /searchable PDF text/);
});
