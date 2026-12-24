import type { NextFunction, Request, Response } from "express";
import type { z } from "zod";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function sendOk<T>(res: Response, data: T, status = 200) {
  return res.status(status).json({
    ok: true,
    data,
    requestId: res.locals.requestId ?? null
  });
}

export function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new ApiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input.", {
      issues: parsed.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message
      }))
    });
  }
  return parsed.data;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  void _next;
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {})
      },
      requestId: res.locals.requestId ?? null
    });
  }

  // Handle malformed JSON payloads cleanly
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({
      ok: false,
      error: { code: "INVALID_JSON", message: "Request body must be valid JSON." },
      requestId: res.locals.requestId ?? null
    });
  }

  console.error("[WordWise API Unhandled Error]", res.locals.requestId, err);
  return res.status(500).json({
    ok: false,
    error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred." },
    requestId: res.locals.requestId ?? null
  });
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function requireUuidParam(value: unknown, label = "id"): string {
  const s = String(value ?? "").trim();
  if (!UUID_PATTERN.test(s)) {
    throw new ApiError(400, "INVALID_ID", `Invalid UUID format for ${label}.`);
  }
  return s;
}

export function asyncRoute(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    void fn(req, res, next).catch(next);
  };
}
