const MODES = new Set([
  "transform",
  "summarize",
  "simplify",
  "professional",
  "educational",
  "research",
  "creative",
  "translate",
]);
const OUTPUT_FORMATS = new Set(["auto", "pdf", "pptx"]);
const LENGTHS = new Set(["short", "standard", "detailed"]);
const COMPLEXITIES = new Set(["auto", "beginner", "intermediate", "advanced"]);

const cleanOption = (value, maxLength, label) => {
  const cleaned = String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim();
  if (cleaned.length > maxLength) {
    const error = new Error(`${label} must be ${maxLength} characters or fewer.`);
    error.status = 400;
    throw error;
  }
  return cleaned;
};

export const normalizeTransformationSettings = (value = {}) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    const error = new Error("Transformation settings must be an object.");
    error.status = 400;
    throw error;
  }

  const mode = cleanOption(value.mode || "transform", 30, "Mode").toLowerCase();
  const outputFormat = cleanOption(value.outputFormat || "auto", 20, "Output format").toLowerCase();
  const length = cleanOption(value.length || "standard", 20, "Length").toLowerCase();
  const complexity = cleanOption(value.complexity || "auto", 20, "Complexity").toLowerCase();

  if (!MODES.has(mode) || !OUTPUT_FORMATS.has(outputFormat) ||
      !LENGTHS.has(length) || !COMPLEXITIES.has(complexity)) {
    const error = new Error("Choose a supported transformation mode, output format, length, and complexity.");
    error.status = 400;
    throw error;
  }

  const settings = {
    mode,
    outputFormat,
    length,
    complexity,
    language: cleanOption(value.language, 50, "Language"),
    tone: cleanOption(value.tone, 40, "Tone"),
    audience: cleanOption(value.audience, 100, "Audience"),
  };
  if (mode === "translate" && !settings.language) {
    const error = new Error("Choose a target language for translation.");
    error.status = 400;
    throw error;
  }
  return settings;
};

const MODE_INSTRUCTIONS = {
  summarize: "Summarize the source, preserving its key ideas, facts, and necessary context.",
  simplify: "Rewrite the source in accessible language, explaining technical terms without changing its meaning.",
  professional: "Transform the source into polished, professional writing while preserving its meaning.",
  educational: "Turn the source into clear educational material with explanations and useful examples.",
  research: "Organize the source as research material; distinguish source claims and never invent citations.",
  creative: "Use an engaging creative style while preserving source facts and the user's intent.",
  translate: "Translate the source into the requested target language while preserving meaning and names.",
};

export const buildTransformationPrompt = (prompt, settings) => {
  const normalized = normalizeTransformationSettings(settings);
  const requirements = [];
  if (MODE_INSTRUCTIONS[normalized.mode]) {
    requirements.push(MODE_INSTRUCTIONS[normalized.mode]);
  }
  if (normalized.length !== "standard") {
    requirements.push(`Target length: ${normalized.length}.`);
  }
  if (normalized.language) {
    requirements.push(`Output language: ${normalized.language}.`);
  }
  if (normalized.tone) {
    requirements.push(`Writing tone: ${normalized.tone}.`);
  }
  if (normalized.audience) {
    requirements.push(`Target audience: ${normalized.audience}.`);
  }
  if (normalized.complexity !== "auto") {
    requirements.push(`Complexity level: ${normalized.complexity}.`);
  }
  if (normalized.outputFormat !== "auto") {
    requirements.push(`Create the final output as a ${normalized.outputFormat.toUpperCase()} file.`);
  }

  return requirements.length
    ? `${String(prompt || "").trim()}\n\nTransformation requirements:\n${requirements.map((item) => `- ${item}`).join("\n")}`
    : String(prompt || "").trim();
};
