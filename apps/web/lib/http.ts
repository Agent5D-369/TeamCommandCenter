import { ZodError, type ZodType } from "@operator-inbox/shared";
import { logEvent } from "./logger";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function parseJsonBody<T>(request: Request, schema: ZodType<T>) {
  const body = await request.json();
  return schema.parse(body);
}

export function jsonError(error: unknown, scope: string) {
  if (
    error &&
    typeof error === "object" &&
    "status" in error &&
    typeof (error as { status?: unknown }).status === "number" &&
    "message" in error &&
    typeof (error as { message?: unknown }).message === "string"
  ) {
    const status = (error as { status: number }).status;
    const message = (error as { message: string }).message;
    logEvent(status >= 500 ? "error" : "warn", scope, message);
    return Response.json(
      {
        ok: false,
        message
      },
      { status }
    );
  }

  if (error instanceof ZodError) {
    logEvent("warn", scope, "Validation failed", {
      issues: error.issues
    });
    return Response.json(
      {
        ok: false,
        message: "Invalid request body.",
        issues: error.issues
      },
      { status: 400 }
    );
  }

  if (error instanceof HttpError) {
    logEvent("warn", scope, error.message);
    return Response.json(
      {
        ok: false,
        message: error.message
      },
      { status: error.status }
    );
  }

  logEvent("error", scope, "Unhandled route error", {
    message: error instanceof Error ? error.message : "Unknown error"
  });
  return Response.json(
    {
      ok: false,
      message: "The request could not be completed."
    },
    { status: 500 }
  );
}
