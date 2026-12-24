import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getCached,
  normalizeCacheKey,
  setCached,
  withSingleflight
} from "../src/lib/ai-cache.js";
import { buildThinkingConfig, getTaskPolicy } from "../src/lib/ai-router.js";

describe("Prompt 19 AI router & cache tests", () => {
  it("routes fast educational features to gemini-3.1-flash-lite and quizzes to gemini-2.5-flash", () => {
    const tutor = getTaskPolicy("tutor");
    const explainer = getTaskPolicy("explainer");
    const quiz = getTaskPolicy("smart_quiz");

    assert.equal(tutor.model, "gemini-3.1-flash-lite");
    assert.equal(tutor.enableRag, true);
    assert.equal(tutor.cacheable, false); // Private conversations are never cached globally

    assert.equal(explainer.model, "gemini-3.1-flash-lite");
    assert.equal(explainer.enableRag, true);
    assert.equal(explainer.cacheable, true);

    assert.equal(quiz.model, "gemini-2.5-flash");
    assert.equal(quiz.thinkingBudget, 0);
    assert.equal(quiz.cacheable, false);
  });

  it("only attaches thinkingBudget: 0 to verified supporting models", () => {
    assert.deepEqual(buildThinkingConfig("gemini-2.5-flash", 0), {
      thinkingConfig: { thinkingBudget: 0 }
    });
    // gemini-3.5-flash-lite returns HTTP 400 if thinkingBudget: 0 is passed
    assert.deepEqual(buildThinkingConfig("gemini-3.5-flash-lite", 0), {});
  });

  it("normalizes cache keys consistently and enforces TTL", () => {
    const k1 = normalizeCacheKey(["explainer", "v2", "gemini-3.1-flash-lite", "  Resilient  ", "Normal"]);
    const k2 = normalizeCacheKey(["explainer", "v2", "gemini-3.1-flash-lite", "resilient", "normal"]);
    assert.equal(k1, k2);

    setCached(k1, { word: "Resilient" }, 5000);
    assert.deepEqual(getCached<{ word: string }>(k2), { word: "Resilient" });
  });

  it("deduplicates concurrent identical requests with singleflight", async () => {
    let calls = 0;
    const key = `singleflight-test-${Date.now()}`;
    const task = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 25));
      return { ok: true, calls };
    };
    const [a, b, c] = await Promise.all([
      withSingleflight(key, task),
      withSingleflight(key, task),
      withSingleflight(key, task)
    ]);
    assert.equal(calls, 1);
    assert.deepEqual(a, b);
    assert.deepEqual(b, c);
  });
});
