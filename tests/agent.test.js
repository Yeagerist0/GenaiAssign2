import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseJSONSafe, resolveSafeOutputPath } from "../src/helpers.js";

describe("resolveSafeOutputPath", () => {
  it("allows files inside generated/scaler_clone", () => {
    const out = resolveSafeOutputPath("index.html");
    assert.equal(out.normalized, "generated/scaler_clone/index.html");
  });

  it("blocks dot-dot traversal past generated/scaler_clone", () => {
    assert.throws(() => resolveSafeOutputPath("generated/scaler_clone/../../pwned.txt"), /Path must start with/);
    assert.throws(() => resolveSafeOutputPath("../secret.txt"), /Path must start with/);
    assert.throws(() => resolveSafeOutputPath(""), /must not be empty/);
  });
});

describe("parseJSONSafe", () => {
  it("strips fenced json blocks", () => {
    assert.deepEqual(parseJSONSafe("```json\n{\"step\":\"START\"}\n```"), { step: "START" });
    assert.equal(parseJSONSafe("not json"), null);
  });
});
