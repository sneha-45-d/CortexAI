import JSZip from "jszip";
import mammoth from "mammoth";
import { extractPdfText } from "../pdf.agent.js";

const MAX_UPLOAD_BYTES = 7 * 1024 * 1024;
const MAX_DOCUMENT_CHARACTERS = 50000;
const MAX_DOCX_UNCOMPRESSED_BYTES = 35 * 1024 * 1024;
const DOCX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const getDocumentExtension = (file) =>
  String(file?.name || "").split(".").pop()?.toLowerCase();

export const validateDocumentAttachment = (file) => {
  const extension = getDocumentExtension(file);
  if (!["pdf", "pptx", "docx", "txt"].includes(extension)) {
    const error = new Error("Choose a PDF, DOCX, PPTX, or TXT file.");
    error.status = 400;
    throw error;
  }

  const dataUrl = typeof file?.dataUrl === "string" ? file.dataUrl : "";
  const match = dataUrl.match(/^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) {
    const error = new Error("The attachment is not a valid base64 document upload.");
    error.status = 400;
    throw error;
  }
  if (match[2].length > Math.ceil(MAX_UPLOAD_BYTES / 3) * 4) {
    const error = new Error("Files must be 7 MB or smaller.");
    error.status = 413;
    throw error;
  }

  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length) {
    const error = new Error("The uploaded document is empty.");
    error.status = 400;
    throw error;
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    const error = new Error("Files must be 7 MB or smaller.");
    error.status = 413;
    throw error;
  }

  if (extension === "docx" && match[1] !== DOCX_MIME_TYPE && match[1] !== "application/octet-stream") {
    const error = new Error("The DOCX file has an invalid content type.");
    error.status = 400;
    throw error;
  }
  if (extension === "txt" && !match[1].startsWith("text/") && match[1] !== "application/octet-stream") {
    const error = new Error("The TXT file has an invalid content type.");
    error.status = 400;
    throw error;
  }

  return { extension, buffer };
};

const normalizeDocumentName = (name, fallback) =>
  String(name || fallback).trim().replace(/[\\/]/g, "_").slice(0, 200);

const extractTxt = (buffer, fileName) => {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer).replace(/^\uFEFF/, "").trim();
  } catch {
    throw new Error("The TXT file must use valid UTF-8 text encoding.");
  }

  if (!text) {
    throw new Error("The TXT file is empty.");
  }

  return {
    fileName,
    text: text.slice(0, MAX_DOCUMENT_CHARACTERS),
    wasTruncated: text.length > MAX_DOCUMENT_CHARACTERS,
  };
};

const extractDocx = async (buffer, fileName) => {
  let archive;
  try {
    archive = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error("Could not read this DOCX file. Make sure it is not damaged or password-protected.");
  }

  const documentXml = archive.file("word/document.xml");
  if (!archive.file("[Content_Types].xml") || !documentXml) {
    throw new Error("The uploaded file is not a valid DOCX document.");
  }

  const uncompressedBytes = Object.values(archive.files).reduce(
    (total, entry) => total + Number(entry?._data?.uncompressedSize || 0),
    0
  );
  if (uncompressedBytes > MAX_DOCX_UNCOMPRESSED_BYTES) {
    throw new Error("The DOCX document expands beyond the supported size limit.");
  }

  let text;
  try {
    const result = await mammoth.extractRawText({ buffer });
    text = String(result?.value || "").trim();
  } catch {
    throw new Error("Could not extract text from this DOCX document.");
  }
  if (!text) {
    throw new Error("No readable text was found in this DOCX document.");
  }

  return {
    fileName,
    text: text.slice(0, MAX_DOCUMENT_CHARACTERS),
    wasTruncated: text.length > MAX_DOCUMENT_CHARACTERS,
  };
};

export const extractTextDocument = async (file) => {
  const { extension, buffer } = validateDocumentAttachment(file);
  const fileName = normalizeDocumentName(file.name, `document.${extension}`);

  if (extension === "pdf") {
    return extractPdfText(file);
  }
  if (extension === "txt") {
    return extractTxt(buffer, fileName);
  }
  if (extension === "docx") {
    return extractDocx(buffer, fileName);
  }

  throw new Error("PowerPoint files must be extracted with the presentation parser.");
};
