import "server-only";
import { headers } from "next/headers";

/**
 * Failed-attempt limiter for sign-in and sign-up: at most MAX_FAILURES per WINDOW
 * for one email from one IP.
 *
 * In memory, so each server instance counts on its own and a restart resets it. That stops
 * scripted guessing against a single instance; for several instances or serverless,
 * move the counters to a shared store (a Postgres table or Redis).
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const MAX_KEYS = 10_000;

const failures = new Map<string, { count: number; resetAt: number }>();

async function keyFor(scope: string, email: string) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return `${scope}:${ip}:${email.trim().toLowerCase()}`;
}

function live(key: string) {
  const entry = failures.get(key);
  if (entry && entry.resetAt <= Date.now()) {
    failures.delete(key);
    return undefined;
  }
  return entry;
}

/** True when this email has failed too often from this IP and should wait. */
export async function isRateLimited(scope: string, email: string): Promise<boolean> {
  return (live(await keyFor(scope, email))?.count ?? 0) >= MAX_FAILURES;
}

export async function recordFailure(scope: string, email: string): Promise<void> {
  const key = await keyFor(scope, email);
  const entry = live(key);
  if (entry) {
    entry.count += 1;
    return;
  }
  if (failures.size >= MAX_KEYS) {
    // Drop the oldest entry so the map can't grow without bound.
    const oldest = failures.keys().next().value;
    if (oldest !== undefined) failures.delete(oldest);
  }
  failures.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
}

export async function clearFailures(scope: string, email: string): Promise<void> {
  failures.delete(await keyFor(scope, email));
}
