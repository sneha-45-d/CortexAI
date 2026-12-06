const SUPPORTED_AGENTS = new Set(["chat", "coding", "search", "pdf", "ppt"]);

const presentationIntent =
  /\b(?:to|into|as)\s+(?:a\s+)?(?:pptx?|powerpoint|presentation|slides?)\b|\bpdf\s+to\s+(?:pptx?|powerpoint)\b|\b(?:create|make|generate|build|prepare)\b[\s\S]{0,80}\b(?:pptx?|powerpoint|presentation|slides?|deck)\b|\b(?:pptx?|powerpoint|presentation|slides?|deck)\b[\s\S]{0,80}\b(?:create|make|generate|build|prepare)\b/i;
const pdfIntent =
  /\b(?:to|into|as)\s+(?:a\s+)?pdf\b|\b(?:pptx?|powerpoint|presentation)\s+to\s+pdf\b|\b(?:create|make|generate|build|prepare)\b[\s\S]{0,80}\bpdf\b/i;
const researchIntent =
  /\b(?:research|investigate|find\s+(?:reliable\s+)?sources|with\s+citations|cite\s+sources|latest\s+(?:information|research|developments)|compare\s+(?:current|recent))\b/i;

const getExtension = (attachment) =>
  String(attachment?.name || "").split(".").pop()?.toLowerCase();

export const resolveAgentId = ({
  agentId = "auto",
  prompt = "",
  attachment = null,
}) => {
  const requested = String(agentId || "auto").trim().toLowerCase();
  const cleanPrompt = String(prompt || "").trim();

  if (requested !== "auto" && !SUPPORTED_AGENTS.has(requested)) {
    const error = new Error("Unsupported agent. Choose Auto, Chat, Coding, Search, PDF, or PPT.");
    error.status = 400;
    throw error;
  }

  const extension = getExtension(attachment);
  if (attachment && extension === "pptx" && pdfIntent.test(cleanPrompt)) return "pdf";
  if (attachment && extension === "pdf" && presentationIntent.test(cleanPrompt)) return "ppt";
  if (
    attachment &&
    extension === "pptx" &&
    /\b(?:explain|summari[sz]e|analy[sz]e|describe|what\s+(?:is|are|does))\b/i.test(cleanPrompt)
  ) {
    return "chat";
  }
  if (requested !== "auto") return requested;

  if (attachment && extension === "pdf") return "pdf";
  if (attachment && extension === "pptx") {
    if (presentationIntent.test(cleanPrompt)) return "ppt";
    if (pdfIntent.test(cleanPrompt)) return "pdf";
    return "chat";
  }

  if (presentationIntent.test(cleanPrompt)) return "ppt";
  if (researchIntent.test(cleanPrompt) || /\b(?:web\s+search|search\s+the\s+web|news|current\s+events)\b/i.test(cleanPrompt)) {
    return "search";
  }
  if (
    /\b(?:code|coding|debug|refactor|compile|typescript|javascript|python|sql)\b/i.test(cleanPrompt) ||
    /\b(?:build|write|generate|implement|optimize|convert|review)\b[\s\S]{0,40}\b(?:app|website|function|script|query|api|code|program)\b/i.test(cleanPrompt)
  ) {
    return "coding";
  }
  if (pdfIntent.test(cleanPrompt)) return "pdf";
  return "chat";
};

const createStep = (id, label, agentId) => ({ id, label, agentId, status: "pending" });

export const buildTaskSteps = ({
  agentId,
  prompt = "",
  attachment = null,
  outputFormat = "auto",
}) => {
  const steps = [];
  const extension = getExtension(attachment);
  const isPresentationTask = agentId === "ppt" &&
    (presentationIntent.test(prompt) || outputFormat === "pptx");
  const needsResearch = isPresentationTask && researchIntent.test(prompt);

  const isResearchReport = agentId === "pdf" &&
    outputFormat === "pdf" &&
    researchIntent.test(prompt);
  if (
    attachment &&
    !(extension === "pptx" && agentId === "pdf" && pdfIntent.test(prompt) && !isResearchReport)
  ) {
    const extractionAgentId = extension === "pdf"
      ? "pdf"
      : extension === "pptx"
        ? "ppt"
        : "chat";
    steps.push(createStep(
      "extract",
      extension === "pdf"
        ? "Extracting PDF content"
        : extension === "pptx"
          ? "Extracting presentation content"
          : "Extracting document text",
      extractionAgentId
    ));
  }

  if (isPresentationTask) {
    if (needsResearch) {
      steps.push(createStep("research", "Researching supporting sources", "search"));
      steps.push(createStep("analysis", "Analyzing and organizing the findings", "chat"));
    }
    steps.push(createStep("presentation", "Building the PowerPoint presentation", "ppt"));
    return steps;
  }

  if (isResearchReport) {
    steps.push(createStep("research", "Researching supporting sources", "search"));
    steps.push(createStep("analysis", "Organizing the research findings", "chat"));
    steps.push(createStep("pdf", "Creating the research report PDF", "pdf"));
    return steps;
  }

  const labels = {
    chat: "Preparing an answer",
    coding: "Working through the coding request",
    search: "Searching reliable sources",
    pdf: extension === "pptx" ? "Converting presentation to PDF" : "Analyzing the PDF request",
    ppt: "Preparing presentation content",
  };
  steps.push(createStep(agentId, labels[agentId], agentId));
  return steps;
};
