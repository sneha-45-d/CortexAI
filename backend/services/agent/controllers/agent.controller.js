import axios from "axios";
import { addUserMemory } from "../../../shared/memory/memory.js";
import { chatAgent } from "../chat.agent.js";
import { codingAgent } from "../coding.agent.js";
import { searchAgent } from "../search.agent.js";
import { convertPptxToPdf, pdfAgent } from "../pdf.agent.js";
import { extractPptxText, pptAgent } from "../ppt.agent.js";
import { buildTaskSteps, resolveAgentId } from "../orchestrator.js";
import { createTask, getTask, updateTask } from "../taskStore.js";
import { limitHistory } from "../utils/promptContext.js";
import {
  extractTextDocument,
  getDocumentExtension,
  validateDocumentAttachment,
} from "../utils/contentSource.js";
import {
  buildTransformationPrompt,
  normalizeTransformationSettings,
} from "../utils/transformationSettings.js";

const chatServiceUrl = () => process.env.CHAT_SERVICE_URL || "http://localhost:8002";
const getUserId = (req) =>
  String(req.headers["x-user-id"] || req.user?.userId || req.user?.userID || "").trim();

const getTaskErrorMessage = (error) => {
  const rawMessage = String(
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    "Agent task failed."
  );
  const status = Number(error?.status || error?.response?.status);
  if (status === 413 || /tokens per minute|rate_limit_exceeded|request too large/i.test(rawMessage)) {
    return "This request exceeded the AI model's current context limit. The document is still saved; try asking about a shorter section or use a smaller document.";
  }
  return rawMessage;
};

const asPresentationDocument = (presentation) => ({
  fileName: presentation.fileName,
  text: presentation.slides
    .map((slide, index) => [`Slide ${index + 1}: ${slide.title}`, ...slide.content].join("\n"))
    .join("\n\n"),
});

const isDocumentAttachment = (attachment) =>
  ["pdf", "pptx", "docx", "txt"].includes(getDocumentExtension(attachment));

const internalHeaders = (userId, sessionId) => ({
  "x-user-id": userId,
  "x-session-id": sessionId,
});

const saveMessage = async (userId, sessionId, message) => {
  const { data } = await axios.post(
    `${chatServiceUrl()}/save-message`,
    message,
    { headers: internalHeaders(userId, sessionId) }
  );
  return data;
};

const loadConversation = async (conversationId, userId, sessionId) => {
  const { data } = await axios.get(
    `${chatServiceUrl()}/get-conversation/${encodeURIComponent(conversationId)}`,
    { headers: internalHeaders(userId, sessionId) }
  );
  return data;
};

const createOrResolveConversation = async (conversationId, prompt, userId, sessionId) => {
  if (conversationId && !String(conversationId).startsWith("local-")) {
    await loadConversation(conversationId, userId, sessionId);
    return String(conversationId);
  }

  const title = String(prompt).slice(0, 40).trim() || "New Chat";
  const { data } = await axios.post(
    `${chatServiceUrl()}/create-conversation`,
    { title },
    { headers: internalHeaders(userId, sessionId) }
  );
  if (!data?._id) {
    throw new Error("Could not create a conversation to save this task.");
  }
  return String(data._id);
};

const setTaskStep = async (taskId, userId, stepId, status, error = "") => {
  const task = await getTask(taskId, userId);
  if (!task) throw new Error("Task was not found.");

  const now = new Date();
  const steps = task.steps.map((step) =>
    step.id === stepId
      ? {
          ...step,
          status,
          ...(status === "running" ? { startedAt: now, error: "" } : {}),
          ...(status === "completed" || status === "failed" ? { completedAt: now } : {}),
          ...(error ? { error } : {}),
        }
      : step
  );
  await updateTask(taskId, userId, {
    $set: { steps, currentStepId: stepId, status: "running" },
  });
};

const persistUploadedUserMessage = async ({ task, userId, sourceDocument }) => {
  const { prompt, attachment } = task.input;
  await saveMessage(userId, task.input.sessionId, {
    conversationId: task.conversationId,
    role: "user",
    content: attachment?.name
      ? `${prompt}\nAttached file: ${String(attachment.name).replace(/[\r\n]/g, "")}`
      : prompt,
    ...(sourceDocument
      ? {
          documentName: sourceDocument.fileName,
          documentContext: sourceDocument.text,
        }
      : {}),
  });
};

const getPreviousMessages = async (task, userId) => {
  const supplied = Array.isArray(task.input.messages) ? task.input.messages.slice(-8) : [];
  if (supplied.length) return supplied;

  const { data } = await axios.get(
    `${chatServiceUrl()}/get-messages/${encodeURIComponent(task.conversationId)}`,
    { headers: internalHeaders(userId, task.input.sessionId) }
  );
  return Array.isArray(data) ? data.slice(-8) : [];
};

const getStoredDocument = async (task, userId) => {
  if (task.input.attachment) return null;
  const conversation = await loadConversation(
    task.conversationId,
    userId,
    task.input.sessionId
  );
  if (!conversation?.documentContext) return null;
  return {
    fileName: conversation.documentName || "previously attached document",
    text: conversation.documentContext,
  };
};

const executeStep = async ({
  task,
  step,
  userId,
  history,
  sourceDocument,
  presentation,
  research,
  analysis,
}) => {
  const { prompt, attachment, settings } = task.input;
  const transformationPrompt = buildTransformationPrompt(prompt, settings);

  if (step.id === "extract") {
    if (getDocumentExtension(attachment) === "pptx") {
      presentation.value = await extractPptxText(attachment);
      sourceDocument.value = asPresentationDocument(presentation.value);
    } else {
      sourceDocument.value = await extractTextDocument(attachment);
    }
    await persistUploadedUserMessage({ task, userId, sourceDocument: sourceDocument.value });
    return null;
  }

  if (step.id === "research") {
    if (!process.env.TAVILY_API_KEY) {
      const error = new Error("Research requires TAVILY_API_KEY to be configured.");
      error.status = 503;
      throw error;
    }
    const result = await searchAgent({ prompt });
    research.value = result.aiResponse;
    return null;
  }

  if (step.id === "analysis") {
    const context = [
      sourceDocument.value
        ? `Uploaded document: ${sourceDocument.value.fileName}\n${sourceDocument.value.text}`
        : "",
      research.value ? `Verified web search results:\n${research.value}` : "",
    ].filter(Boolean).join("\n\n");
    const result = await chatAgent({
      prompt: task.agentId === "pdf"
        ? `Analyze the source and research results into a clear, structured report. Preserve source distinctions, identify important findings, and do not add unsupported facts.\n\nRequest: ${transformationPrompt}`
        : `Analyze the request and organize the most important, accurate points into a concise presentation narrative. Preserve source distinctions and do not add unsupported facts.\n\nRequest: ${transformationPrompt}`,
      agentId: "chat",
      userId,
      messages: history,
      documentContext: context,
    });
    analysis.value = result.aiResponse;
    return null;
  }

  if (step.id === "presentation") {
    const combinedSource = [
      sourceDocument.value?.text || "",
      research.value ? `Web research and sources:\n${research.value}` : "",
      analysis.value ? `Content analysis:\n${analysis.value}` : "",
    ].filter(Boolean).join("\n\n");
    const result = await pptAgent({
      prompt: transformationPrompt,
      messages: history,
      sourceDocument: combinedSource
        ? {
            fileName: sourceDocument.value?.fileName || "Research notes",
            text: combinedSource,
          }
        : null,
    });
    return { ...result, agentId: "ppt" };
  }

  if (step.id === "coding") {
    return {
      ...(await codingAgent({
        prompt: transformationPrompt,
        messages: history,
        sourceDocument: sourceDocument.value,
      })),
      agentId: "coding",
    };
  }

  if (step.id === "search") {
    return {
      ...(await searchAgent({ prompt })),
      agentId: "search",
    };
  }

  if (step.id === "pdf") {
    if (
      getDocumentExtension(attachment) === "pptx" &&
      !research.value &&
      !analysis.value
    ) {
      if (!presentation.value) {
        presentation.value = await extractPptxText(attachment);
        sourceDocument.value = asPresentationDocument(presentation.value);
        await persistUploadedUserMessage({ task, userId, sourceDocument: sourceDocument.value });
      }
      return {
        ...(await convertPptxToPdf(attachment, presentation.value)),
        agentId: "pdf",
      };
    }
    const reportText = [
      sourceDocument.value?.text || "",
      research.value ? `Web research and sources:\n${research.value}` : "",
      analysis.value ? `Structured analysis:\n${analysis.value}` : "",
    ].filter(Boolean).join("\n\n");
    return {
      ...(await pdfAgent({
        prompt: transformationPrompt,
        messages: history,
        pdf: getDocumentExtension(attachment) === "pdf" ? attachment : null,
        sourceDocument: reportText
          ? {
              fileName: sourceDocument.value?.fileName || "Research report",
              text: reportText,
            }
          : sourceDocument.value,
        outputFormat: settings.outputFormat,
      })),
      agentId: "pdf",
    };
  }

  if (step.id === "ppt") {
    return {
      ...(await pptAgent({
        prompt: transformationPrompt,
        messages: history,
        sourceDocument: sourceDocument.value,
      })),
      agentId: "ppt",
    };
  }

  return {
    ...(await chatAgent({
      prompt: transformationPrompt,
      agentId: "chat",
      userId,
      messages: history,
      documentContext: sourceDocument.value
        ? `${sourceDocument.value.fileName}\n\n${sourceDocument.value.text}`
        : "",
    })),
    agentId: "chat",
  };
};

const runTask = async (taskId, userId) => {
  let task = await getTask(taskId, userId);
  if (!task) return;

  const sourceDocument = { value: null };
  const presentation = { value: null };
  const research = { value: "" };
  const analysis = { value: "" };

  try {
    await updateTask(taskId, userId, { $set: { status: "running" } });
    sourceDocument.value = await getStoredDocument(task, userId);
    const history = await getPreviousMessages(task, userId);
    if (!task.input.attachment) {
      if (task.input.sourceText) {
        sourceDocument.value = {
          fileName: "Pasted content",
          text: task.input.sourceText,
          wasTruncated: false,
        };
      }
      await persistUploadedUserMessage({
        task,
        userId,
        sourceDocument: task.input.sourceText ? sourceDocument.value : null,
      });
    }

    let result = null;
    for (const step of task.steps) {
      await setTaskStep(taskId, userId, step.id, "running");
      try {
        const stepResult = await executeStep({
          task,
          step,
          userId,
          history,
          sourceDocument,
          presentation,
          research,
          analysis,
        });
        if (stepResult) result = stepResult;
        await setTaskStep(taskId, userId, step.id, "completed");
      } catch (error) {
        await setTaskStep(taskId, userId, step.id, "failed", error.message);
        throw error;
      }
    }

    if (!result?.aiResponse) {
      throw new Error("The selected agent did not return a response.");
    }

    await addUserMemory(userId, `User request: ${String(task.input.prompt).slice(0, 800)}`);
    await saveMessage(userId, task.input.sessionId, {
      conversationId: task.conversationId,
      role: "assistant",
      content: result.aiResponse,
      images: Array.isArray(result.images) ? result.images : [],
      artifacts: Array.isArray(result.artifacts) ? result.artifacts : [],
    });
    const completedResult = {
      message: result.aiResponse,
      response: result.aiResponse,
      conversationId: task.conversationId,
      agentId: result.agentId || task.agentId,
      images: Array.isArray(result.images) ? result.images : [],
      artifacts: Array.isArray(result.artifacts) ? result.artifacts : [],
    };
    await updateTask(taskId, userId, {
      $set: { status: "completed", currentStepId: "", result: completedResult },
      $unset: { input: 1 },
    });
  } catch (error) {
    const message = getTaskErrorMessage(error);
    console.error("Agent task failed:", message);
    task = await getTask(taskId, userId);
    if (task?.currentStepId) {
      const currentStep = task.steps.find((step) => step.id === task.currentStepId);
      if (currentStep?.status === "running") {
        await setTaskStep(taskId, userId, currentStep.id, "failed", message);
      }
    }
    await updateTask(taskId, userId, {
      $set: { status: "failed", error: message },
      $unset: { input: 1 },
    });
  }
};

export const agent = async (req, res) => {
  try {
    const userId = getUserId(req);
    const sessionId = String(req.sessionId || req.headers["x-session-id"] || "").trim();
    if (!userId || userId === "anonymous" || !sessionId) {
      return res.status(401).json({ message: "Sign in to use the AI agents." });
    }

    const {
      prompt,
      conversationId,
      agentId = "auto",
      messages = [],
      attachment,
      pdf,
      sourceText = "",
      settings = {},
    } = req.body ?? {};
    const uploadedFile = attachment || pdf || null;
    if (typeof sourceText !== "string") {
      return res.status(400).json({ message: "Source text must be a string." });
    }
    const cleanSourceText = sourceText.trim();
    const cleanPrompt = String(prompt || "").trim() || (
      cleanSourceText ? "Summarize the provided content." : ""
    );

    if (uploadedFile && cleanSourceText) {
      return res.status(400).json({ message: "Upload a file or paste content, but not both in the same request." });
    }
    if (!cleanPrompt) {
      return res.status(400).json({ message: "Describe the transformation or provide content to analyze." });
    }
    if (cleanPrompt.length > 6000) {
      return res.status(413).json({ message: "Prompt must be 6,000 characters or fewer." });
    }
    if (cleanSourceText.length > 50000) {
      return res.status(413).json({ message: "Pasted content must be 50,000 characters or fewer." });
    }
    if (uploadedFile && !isDocumentAttachment(uploadedFile)) {
      return res.status(400).json({ message: "Only PDF, DOCX, PPTX, and TXT files are supported." });
    }
    if (uploadedFile) {
      validateDocumentAttachment(uploadedFile);
    }
    if (!Array.isArray(messages)) {
      return res.status(400).json({ message: "Conversation messages must be an array." });
    }

    const normalizedSettings = normalizeTransformationSettings(settings);
    const resolvedAgentId = resolveAgentId({
      agentId: normalizedSettings.outputFormat === "pptx"
        ? "ppt"
        : normalizedSettings.outputFormat === "pdf"
          ? "pdf"
          : agentId,
      prompt: cleanPrompt,
      attachment: uploadedFile,
    });
    const resolvedConversationId = await createOrResolveConversation(
      conversationId,
      cleanPrompt,
      userId,
      sessionId
    );
    const steps = buildTaskSteps({
      agentId: resolvedAgentId,
      prompt: cleanPrompt,
      attachment: uploadedFile,
      outputFormat: normalizedSettings.outputFormat,
    });
    const task = await createTask({
      userId,
      conversationId: resolvedConversationId,
      agentId: resolvedAgentId,
      settings: normalizedSettings,
      status: "queued",
      steps,
      input: {
        prompt: cleanPrompt,
        agentId: resolvedAgentId,
        sessionId,
        messages: limitHistory(messages, 2500, 4),
        attachment: uploadedFile,
        sourceText: cleanSourceText,
        settings: normalizedSettings,
      },
    });

    void runTask(String(task._id), userId).catch((error) => {
      console.error("Could not complete the agent task:", error);
    });
    return res.status(202).json({
      taskId: String(task._id),
      status: task.status,
      conversationId: resolvedConversationId,
      agentId: resolvedAgentId,
      settings: normalizedSettings,
      steps: task.steps,
    });
  } catch (error) {
    const message = error?.response?.data?.message || error?.message || "Agent request failed.";
    const errorStatus = Number(error?.status || error?.statusCode || error?.response?.status);
    const statusCode = errorStatus >= 400 && errorStatus <= 599 ? errorStatus : 500;
    return res.status(statusCode).json({ message });
  }
};
