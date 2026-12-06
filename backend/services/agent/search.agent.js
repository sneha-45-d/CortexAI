const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

export const searchAgent = async ({ prompt }) => {
  const query = String(prompt || "").trim();
  if (!query) {
    throw new Error("A search query is required.");
  }

  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    const error = new Error("Web research requires TAVILY_API_KEY to be configured.");
    error.status = 503;
    throw error;
  }

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query,
      max_results: 5,
      include_answer: true,
      include_images: false,
      include_raw_content: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Web search failed with status ${response.status}.`);
  }

  const data = await response.json();
  const sources = (Array.isArray(data?.results) ? data.results : [])
    .filter((item) => typeof item?.url === "string" && isHttpUrl(item.url))
    .slice(0, 5);

  if (sources.length === 0) {
    throw new Error("Web search returned no verifiable source links.");
  }

  const findings = sources.map((source, index) => {
    const citation = `[${index + 1}]`;
    const title = String(source.title || "Source").trim();
    const excerpt = String(source.content || source.snippet || "").trim().slice(0, 1200);
    return `- **${title}** ${citation}\n  ${excerpt}`;
  });
  const references = sources.map((source, index) =>
    `${index + 1}. [${String(source.title || "Source").trim()}](${new URL(source.url).href.replace(/\)/g, "%29")})`
  );
  return {
    aiResponse: [
      "## Research findings",
      findings.join("\n\n"),
      "### Sources",
      references.join("\n"),
    ].join("\n\n"),
    images: [],
  };
};
