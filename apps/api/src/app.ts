import crypto from "node:crypto";
import zlib from "node:zlib";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { getApiEnv } from "./config/env.js";
import { ApiError, errorHandler } from "./lib/errors.js";
import { createRateLimiter } from "./lib/rate-limit.js";
import { adminRouter } from "./routes/admin.js";
import { aiRouter } from "./routes/ai.js";
import { audioRouter } from "./routes/audio.js";
import { authRouter } from "./routes/auth.js";
import { healthRouter } from "./routes/health.js";
import { quizRouter } from "./routes/quiz.js";
import { studentRouter } from "./routes/student.js";
import { superAdminRouter } from "./routes/super-admin.js";

export function createApp() {
  const app = express();
  const env = getApiEnv();

  app.disable("x-powered-by");
  app.use(helmet());

  // Request correlation ID + Server-Timing + slow-request observability (never logs secrets/PII)
  app.use((req, res, next) => {
    const incoming = req.headers["x-request-id"];
    const requestId =
      typeof incoming === "string" && incoming.length > 0 && incoming.length <= 64
        ? incoming
        : crypto.randomUUID();
    const startNs = process.hrtime.bigint();
    res.locals.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);

    const origEnd = res.end.bind(res);
    res.end = ((...args: Parameters<typeof origEnd>) => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      if (!res.headersSent) {
        res.setHeader("Server-Timing", `total;dur=${durationMs.toFixed(1)}`);
      }
      if (durationMs > 400 && !req.path.includes("/stream")) {
        console.warn(
          `[WordWise HTTP Slow] requestId=${requestId} method=${req.method} path=${req.path} status=${res.statusCode} durationMs=${durationMs.toFixed(1)}`
        );
      }
      return origEnd(...args);
    }) as typeof res.end;

    next();
  });

  // Zero-dependency Gzip compression for JSON payloads > 1 KB (bypasses SSE streams!)
  app.use((req, res, next) => {
    const accept = req.headers["accept-encoding"] ?? "";
    if (!accept.includes("gzip") || req.path.includes("/stream")) return next();
    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const serialized = Buffer.from(JSON.stringify(body), "utf8");
      if (serialized.length < 1024 || res.headersSent) {
        return origJson(body);
      }
      try {
        const gzipped = zlib.gzipSync(serialized, { level: zlib.constants.Z_BEST_SPEED });
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader("Content-Length", String(gzipped.length));
        return res.send(gzipped);
      } catch {
        return origJson(body);
      }
    }) as typeof res.json;
    next();
  });

  // Strict CORS allowlist (never blindly reflect arbitrary origins in production)
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true); // server-to-server / curl / Supertest
        const normalized = origin.replace(/\/$/, "");
        if (env.corsAllowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new ApiError(403, "CORS_DENIED", `Origin ${origin} is not allowed by CORS policy.`));
      },
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    })
  );

  // Strict JSON payload size cap
  app.use(express.json({ limit: "256kb" }));

  // Global baseline API rate limit
  app.use(createRateLimiter({ name: "global", windowMs: 60_000, maxRequests: 180 }));

  // Versioned REST API routes
  app.use("/api/v1/health", healthRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/audio", audioRouter);
  app.use("/api/v1/student", studentRouter);
  app.use("/api/v1/quizzes", quizRouter);
  app.use("/api/v1/ai", aiRouter);
  app.use("/api/v1/admin", adminRouter);
  app.use("/api/v1/super-admin", superAdminRouter);

  // Clean 404 envelope
  app.use((_req, _res, next) => {
    next(new ApiError(404, "ROUTE_NOT_FOUND", "The requested API endpoint does not exist."));
  });

  // Centralized safe error handler
  app.use(errorHandler);

  return app;
}
