import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const DB_ERRORS: Record<string, [number, string]> = {
  DEADLINE_PASSED: [423, "The deadline has passed, so contributions can no longer be changed."],
  NOT_REVEALED: [403, "The memories are still sealed until the reveal date."],
  VAULT_IN_USE: [409, "Contributions are already sealed to this vault, so it can't be replaced."],
  ALREADY_REVEALED: [409, "The memories have already been revealed."],
  BEFORE_TIME_LOCK: [409, "The vault is time-locked until a later date. To bring the reveal forward, open /keeper with the recovery file."],
};

/** Wraps a route: same-origin check, uniform errors, never cached. */
export function route<A extends unknown[]>(fn: (req: Request, ...args: A) => Promise<unknown>) {
  return async (req: Request, ...args: A): Promise<Response> => {
    let res: Response;
    try {
      if (req.method !== "GET") {
        const origin = req.headers.get("origin");
        if (origin && new URL(origin).host !== req.headers.get("host")) {
          throw new ApiError(403, "BAD_ORIGIN", "Request refused.");
        }
      }
      const out = await fn(req, ...args);
      res = out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      const known = e instanceof Error ? DB_ERRORS[e.message] : undefined;
      const err =
        e instanceof ApiError ? e
        : known ? new ApiError(known[0], (e as Error).message, known[1])
        : new ApiError(500, "SERVER_ERROR", "Something went wrong on our side. Please try again in a moment.");
      if (err.status === 500) console.error(`${req.method} ${new URL(req.url).pathname}:`, e);
      res = NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    res.headers.set("Cache-Control", "no-store");
    return res;
  };
}

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ApiError(400, "INVALID", `${issue.path.join(".") || "Request"}: ${issue.message}`);
  }
  return parsed.data;
}

export const b64 = (max: number) => z.string().max(max).regex(/^[A-Za-z0-9_-]+$/, "Invalid encoding");
