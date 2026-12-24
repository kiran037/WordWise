import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../src/app.ts";

const app = createApp();

describe("WordWise Node.js REST API integration tests", () => {
  it("GET /api/v1/health returns safe readiness payload without leaking secrets", async () => {
    const res = await request(app).get("/api/v1/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.data.service, "wordwise-api");
    assert.equal(res.body.data.status, "ok");
    assert.equal(typeof res.body.data.dependencies.supabaseConfigured, "boolean");
    assert.equal(typeof res.body.data.dependencies.drizzleConfigured, "boolean");
    assert.equal(typeof res.body.data.dependencies.geminiConfigured, "boolean");
    assert.equal(typeof res.body.data.dependencies.geminiModel, "string");
    const serialized = JSON.stringify(res.body);
    assert.equal(serialized.includes("GEMINI_API_KEY"), false);
    assert.equal(serialized.includes("DATABASE_URL"), false);
    assert.equal(serialized.includes("SERVICE_ROLE"), false);
    assert.equal(res.headers["x-powered-by"], undefined);
    assert.ok(res.headers["x-request-id"]);
    assert.ok(res.headers["x-ratelimit-limit"]);
  });

  it("echoes caller-supplied X-Request-Id safely", async () => {
    const res = await request(app).get("/api/v1/health").set("X-Request-Id", "req-audit-001");
    assert.equal(res.status, 200);
    assert.equal(res.headers["x-request-id"], "req-audit-001");
    assert.equal(res.body.requestId, "req-audit-001");
  });

  it("returns clean 404 JSON envelope on unknown route", async () => {
    const res = await request(app).get("/api/v1/does-not-exist");
    assert.equal(res.status, 404);
    assert.equal(res.body.ok, false);
    assert.equal(res.body.error.code, "ROUTE_NOT_FOUND");
  });

  it("blocks unauthenticated access to every protected endpoint family with 401", async () => {
    const checks: Array<{ method: "get" | "post"; path: string }> = [
      { method: "get", path: "/api/v1/auth/me" },
      { method: "get", path: "/api/v1/student/dashboard" },
      { method: "get", path: "/api/v1/student/vocabulary" },
      { method: "get", path: "/api/v1/student/bookmarks" },
      { method: "post", path: "/api/v1/quizzes/start" },
      { method: "get", path: "/api/v1/ai/conversations" },
      { method: "post", path: "/api/v1/ai/tutor" },
      { method: "post", path: "/api/v1/ai/generate-text" },
      { method: "post", path: "/api/v1/ai/generate-json" },
      { method: "get", path: "/api/v1/admin/overview" },
      { method: "get", path: "/api/v1/admin/users" },
      { method: "post", path: "/api/v1/super-admin/roles/assign" },
      { method: "get", path: "/api/v1/super-admin/audit-logs" }
    ];

    for (const c of checks) {
      const res =
        c.method === "get" ? await request(app).get(c.path) : await request(app).post(c.path).send({});
      assert.equal(res.status, 401, `${c.method.toUpperCase()} ${c.path} must return 401`);
      assert.equal(res.body.ok, false);
      assert.equal(res.body.error.code, "UNAUTHENTICATED");
    }
  });

  it("rejects malformed Authorization Bearer tokens with 401", async () => {
    const res = await request(app).get("/api/v1/auth/me").set("Authorization", "Bearer short");
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHENTICATED");
  });

  it("enforces strict CORS allowlist (allows localhost:3000, blocks untrusted origins)", async () => {
    const allowed = await request(app).get("/api/v1/health").set("Origin", "http://localhost:3000");
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers["access-control-allow-origin"], "http://localhost:3000");

    const blocked = await request(app).get("/api/v1/health").set("Origin", "https://evil.example.com");
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.error.code, "CORS_DENIED");
  });

  it("returns clean 400 INVALID_JSON on malformed JSON payload", async () => {
    const res = await request(app)
      .post("/api/v1/quizzes/start")
      .set("Content-Type", "application/json")
      .send("{not valid json");
    assert.equal(res.status, 400);
    assert.equal(res.body.ok, false);
    assert.equal(res.body.error.code, "INVALID_JSON");
  });
});
