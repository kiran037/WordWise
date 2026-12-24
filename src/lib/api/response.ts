import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import type { ApiErrorResponse, ApiSuccessResponse } from "@/types/api";

export function apiSuccess<T>(data: T, init?: { status?: number; meta?: Record<string, unknown> }) {
  const body: ApiSuccessResponse<T> = {
    ok: true,
    data,
    ...(init?.meta ? { meta: init.meta } : {})
  };
  return NextResponse.json(body, { status: init?.status ?? 200 });
}

export function apiError(
  code: ApiErrorResponse["error"]["code"],
  message: string,
  status: number,
  details?: Record<string, string[]>
) {
  const body: ApiErrorResponse = {
    ok: false,
    error: {
      code,
      message,
      ...(details ? { details } : {})
    }
  };
  return NextResponse.json(body, { status });
}

export function handleZodError(error: ZodError) {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "root";
    fieldErrors[key] = fieldErrors[key] ?? [];
    fieldErrors[key].push(issue.message);
  }
  return apiError("VALIDATION_ERROR", "Invalid request data.", 400, fieldErrors);
}

/**
 * Safe error wrapper that logs internally on the server without leaking stack traces or secrets.
 */
export function handleUnexpectedError(context: string, error: unknown) {
  console.error(`[WordWise API Error] ${context}:`, error);
  return apiError("INTERNAL_ERROR", "An unexpected server error occurred.", 500);
}
