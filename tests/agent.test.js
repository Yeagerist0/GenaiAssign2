import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isWeak, parseJSONSafe, resolveSafeOutputPath } from "../src/helpers.js";

describe("resolveSafeOutputPath", () => {
  it("allows files inside generated/scaler_clone", () => {
    const out = resolveSafeOutputPath("index.html");
    assert.equal(out.normalized, "generated/scaler_clone/index.html");
  });

  it("blocks dot-dot traversal past generated/scaler_clone", () => {
    assert.throws(() => resolveSafeOutputPath("generated/scaler_clone/../../pwned.txt"), /Path must start with/);
    assert.throws(() => resolveSafeOutputPath("../secret.txt"), /Path must start with/);
    assert.throws(() => resolveSafeOutputPath("..\\..\\evil.txt"), /Path must start with/);
    assert.throws(() => resolveSafeOutputPath("C:\\temp\\evil.txt"), /Drive-qualified paths/);
    assert.throws(() => resolveSafeOutputPath(""), /must not be empty/);
    assert.throws(() => resolveSafeOutputPath("%2e%2e/secret.txt"), /Encoded traversal/);
    assert.throws(() => resolveSafeOutputPath("index.html\0.txt"), /NUL byte/);
  });
});

describe("parseJSONSafe", () => {
  it("strips fenced json blocks and handles non-strings", () => {
    assert.deepEqual(parseJSONSafe("```json\n{\"step\":\"START\"}\n```"), { step: "START" });
    assert.equal(parseJSONSafe("not json"), null);
    assert.equal(parseJSONSafe(null), null);
    assert.equal(parseJSONSafe(42), null);
  });
});

describe("isWeak", () => {
  it("detects weak or incomplete HTML, CSS, and JS outputs", () => {
    assert.equal(isWeak("index.html", null), true);
    assert.equal(isWeak("index.html", "<html>short</html>"), true);
    assert.equal(isWeak("script.js", "console.log('hi')"), true);
    const validScript = "document.addEventListener('DOMContentLoaded', () => { " + "x".repeat(80) + " });";
    assert.equal(isWeak("script.js", validScript), false);
  });
});


describe("parseJSONSafe prose extraction", () => {
  it("extracts JSON object wrapped in assistant commentary", () => {
    const msg = "Sure, here is the plan:\n```json\n{\"step\":\"THINK\",\"content\":\"ok\"}\n```\nDone.";
    assert.deepEqual(parseJSONSafe(msg), { step: "THINK", content: "ok" });
  });
});


import { validateAgentStep } from "../src/helpers.js";

describe("validateAgentStep", () => {
  it("accepts valid steps and rejects malformed schemas", () => {
    assert.equal(validateAgentStep({ step: "START", content: "begin" }).ok, true);
    assert.equal(validateAgentStep({ step: "BOGUS", content: "x" }).ok, false);
    assert.equal(validateAgentStep({ step: "TOOL", content: "call" }).ok, false);
    assert.equal(validateAgentStep([]).ok, false);
  });
});


import { validateSafeCommand } from "../src/helpers.js";

describe("validateSafeCommand", () => {
  it("allows benign commands and blocks shell metacharacters or unknown binaries", () => {
    assert.equal(validateSafeCommand("  ls -la generated/scaler_clone "), "ls -la generated/scaler_clone");
    assert.throws(() => validateSafeCommand("ls && rm -rf /"), /metacharacters/);
    assert.throws(() => validateSafeCommand("curl http://evil.test"), /allowlisted/);
  });
});


describe("isWeak XSS safety", () => {
  it("treats generated HTML with inline event handlers as weak", () => {
    const html = "<!doctype html><div class=\"header\"></div><div class=\"hero\" onclick=\"alert(1)\"></div><div class=\"footer\"></div>" + "x".repeat(1500);
    assert.equal(isWeak("index.html", html), true);
  });
});


describe("resolveSafeOutputPath extension allowlist", () => {
  it("rejects arbitrary executable or dotfile extensions", () => {
    assert.throws(() => resolveSafeOutputPath("payload.sh"), /Unsupported output file extension/);
    assert.throws(() => resolveSafeOutputPath(".env"), /Unsupported output file extension/);
  });
});
