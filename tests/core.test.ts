import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import {
  calculateLearningStreak,
  calculateScorePercentage,
  escapeCsvCell,
  parseCsvRows,
  selectDeterministicWordIndex,
  slugifyText
} from "../src/lib/utils/learning.ts";
import { ROLE_PERMISSIONS } from "../src/types/rbac.ts";

test("slugifyText normalizes words and punctuation cleanly", () => {
  assert.equal(slugifyText("Eloquent"), "eloquent");
  assert.equal(slugifyText("  Commonly Confused Words! "), "commonly-confused-words");
});

test("selectDeterministicWordIndex is stable per date and bounded", () => {
  const a = selectDeterministicWordIndex("2026-12-24", 112);
  const b = selectDeterministicWordIndex("2026-12-24", 112);
  assert.equal(a, b);
  assert.ok(a >= 0 && a < 112);
});

test("calculateLearningStreak computes real consecutive UTC streaks", () => {
  const today = new Date("2026-12-24T12:00:00.000Z");
  assert.equal(calculateLearningStreak([], today), 0);
  assert.equal(
    calculateLearningStreak(
      [
        "2026-12-24T08:00:00.000Z",
        "2026-12-23T20:00:00.000Z",
        "2026-12-22T09:00:00.000Z",
        "2026-12-20T09:00:00.000Z"
      ],
      today
    ),
    3
  );
  // Alive if studied yesterday
  assert.equal(
    calculateLearningStreak(["2026-12-23T20:00:00.000Z", "2026-12-22T09:00:00.000Z"], today),
    2
  );
  // Broken if last active 2 days ago
  assert.equal(calculateLearningStreak(["2026-12-22T09:00:00.000Z"], today), 0);
});

test("calculateScorePercentage computes exact percentages safely", () => {
  assert.equal(calculateScorePercentage(8, 10), 80);
  assert.equal(calculateScorePercentage(0, 0), 0);
  assert.equal(calculateScorePercentage(2, 3), 66.67);
});

test("CSV escape and parseCsvRows round-trip quoted commas and quotes", () => {
  const row = ['"Hello, ""World"""', escapeCsvCell("Fluent, graceful"), "Easy"].join(",");
  const parsed = parseCsvRows(`a,b,c\n${row}`);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[1]?.[0], 'Hello, "World"');
  assert.equal(parsed[1]?.[1], "Fluent, graceful");
  assert.equal(parsed[1]?.[2], "Easy");
  // Formula-injection neutralization
  assert.equal(escapeCsvCell("=CMD('calc')"), "'=CMD('calc')");
  assert.equal(escapeCsvCell("+SUM(A1:A2)"), "'+SUM(A1:A2)");
  assert.equal(escapeCsvCell("@evil"), "'@evil");
});

test("RBAC matrix enforces strict least-privilege separation", () => {
  assert.equal(ROLE_PERMISSIONS.guest.length, 0);
  assert.ok(!ROLE_PERMISSIONS.student.includes("admin:dashboard"));
  assert.ok(!ROLE_PERMISSIONS.student.includes("vocabulary:write"));
  assert.ok(!ROLE_PERMISSIONS.student.includes("roles:manage"));
  assert.ok(ROLE_PERMISSIONS.admin.includes("vocabulary:write"));
  assert.ok(!ROLE_PERMISSIONS.admin.includes("roles:manage"));
  assert.ok(!ROLE_PERMISSIONS.admin.includes("platform:settings"));
  assert.ok(!ROLE_PERMISSIONS.admin.includes("audit:read"));
  assert.ok(ROLE_PERMISSIONS.super_admin.includes("roles:manage"));
  assert.ok(ROLE_PERMISSIONS.super_admin.includes("platform:settings"));
  assert.ok(ROLE_PERMISSIONS.super_admin.includes("audit:read"));
});

test("Legacy 112-word dataset preserved intact alongside SQL seed migration 004", () => {
  const sandbox: {
    window: Record<string, unknown>;
    console: Console;
    WordWise?: { WORDS: unknown[] };
  } = { window: {}, console };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(process.cwd(), "js/data.js"), "utf8"), sandbox);
  assert.equal(sandbox.WordWise?.WORDS.length, 112);

  const sql = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/004_seed_vocabulary.sql"),
    "utf8"
  );
  const count = (sql.match(/^INSERT INTO public\.vocabulary_words/gm) ?? []).length;
  assert.equal(count, 112);
});
