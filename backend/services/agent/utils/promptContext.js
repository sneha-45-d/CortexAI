export const trimPromptText = (value, maxCharacters, label = "context") => {
  const text = String(value ?? "");
  if (text.length <= maxCharacters) return text;
  if (maxCharacters <= 0) return "";

  const marker = `\n[${label} shortened to fit the model context]\n`;
  if (maxCharacters <= marker.length) return text.slice(0, maxCharacters);

  const available = maxCharacters - marker.length;
  const prefixLength = Math.ceil(available * 0.7);
  const suffixLength = available - prefixLength;
  return `${text.slice(0, prefixLength)}${marker}${suffixLength ? text.slice(-suffixLength) : ""}`;
};

export const limitHistory = (messages, maxCharacters = 2500, maxMessages = 4) => {
  if (!Array.isArray(messages)) return [];

  const candidates = messages
    .filter((message) =>
      message &&
      ["user", "assistant"].includes(message.role) &&
      typeof message.content === "string"
    )
    .slice(-maxMessages);
  const limited = [];
  let remaining = maxCharacters;

  for (const message of candidates.reverse()) {
    if (remaining <= 0) break;
    const content = message.content.trim();
    if (!content) continue;

    const boundedContent = content.length > remaining
      ? trimPromptText(content, remaining, "older conversation context")
      : content;
    limited.unshift({ role: message.role, content: boundedContent });
    remaining -= boundedContent.length;
  }

  return limited;
};
