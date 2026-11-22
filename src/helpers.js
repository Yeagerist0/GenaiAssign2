import path from "node:path";
import process from "node:process";

export function getOutputDir(rootDir = process.cwd()) {
  return path.join(rootDir, "generated", "scaler_clone");
}

export function parseJSONSafe(text) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try { return JSON.parse(candidate.slice(start, end + 1)); } catch { return null; }
    }
    return null;
  }
}

export function isWeak(pathValue, content) {
  if (typeof pathValue !== "string" || typeof content !== "string" || content.length < 60) return true;
  if (pathValue.endsWith("index.html")) {
    const text = content.toLowerCase();
    return (
      content.length < 1400 ||
      !text.includes("<!doctype html") ||
      !text.includes('class="hero"') ||
      !text.includes('class="header"') ||
      !text.includes('class="footer"') ||
      text.includes("javascript:") ||
      /\bon(?:error|load|click)=/i.test(text)
    );
  }
  if (pathValue.endsWith("style.css")) {
    const text = content.toLowerCase();
    return content.length < 1800 || !text.includes(":root") || !text.includes("@media") || !text.includes("--accent");
  }
  if (pathValue.endsWith("script.js")) return content.length < 100 || !content.includes("addEventListener");
  return false;
}

export function resolveSafeOutputPath(relPath = "", rootDir = process.cwd()) {
  const outputDir = getOutputDir(rootDir);
  const normalizedInput = String(relPath || "").replace(/\\/g, "/").trim();
  if (!normalizedInput) {
    throw new Error("Path must not be empty");
  }
  if (/^[a-zA-Z]:/.test(normalizedInput)) {
    throw new Error("Drive-qualified paths are not allowed");
  }
  if (normalizedInput.includes("\0") || /%2e/i.test(normalizedInput)) {
    throw new Error("Encoded traversal or NUL byte is not allowed");
  }
  const normalized = normalizedInput.includes("/")
    ? path.posix.normalize(normalizedInput)
    : `generated/scaler_clone/${normalizedInput}`;
  const allowedPrefix = "generated/scaler_clone/";
  if (!normalized.startsWith(allowedPrefix)) {
    throw new Error(`Path must start with ${allowedPrefix}`);
  }
  const ext = path.posix.extname(normalized).toLowerCase();
  if (![".html", ".css", ".js"].includes(ext)) {
    throw new Error(`Unsupported output file extension: ${ext || "none"}`);
  }
  const absPath = path.resolve(rootDir, normalized);
  const rel = path.relative(outputDir, absPath);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("Path escapes output directory");
  }
  return { normalized, absPath };
}


const VALID_STEPS = new Set(["START", "THINK", "TOOL", "OUTPUT"]);

export function validateAgentStep(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, error: "Payload must be a JSON object" };
  }
  if (!VALID_STEPS.has(payload.step)) {
    return { ok: false, error: `Invalid step: ${String(payload.step)}` };
  }
  if (typeof payload.content !== "string" || !payload.content.trim()) {
    return { ok: false, error: "content must be a non-empty string" };
  }
  if (payload.step === "TOOL" && typeof payload.tool_name !== "string") {
    return { ok: false, error: "TOOL step requires tool_name" };
  }
  return { ok: true };
}

const ALLOWED_CMDS = new Set(["ls", "pwd", "echo", "node", "npm", "cat", "head"]);
const SHELL_META_RE = /[;&|`$<>\n\r]/;

export function validateSafeCommand(cmd) {
  if (typeof cmd !== "string" || !cmd.trim()) {
    throw new Error("cmd is required");
  }
  const clean = cmd.trim();
  if (clean.length > 500) {
    throw new Error("cmd exceeds maximum length");
  }
  if (SHELL_META_RE.test(clean)) {
    throw new Error("Shell metacharacters are not allowed");
  }
  const bin = path.basename(clean.split(/\s+/)[0]);
  if (!ALLOWED_CMDS.has(bin)) {
    throw new Error(`Command not allowlisted: ${bin}`);
  }
  return clean;
}
