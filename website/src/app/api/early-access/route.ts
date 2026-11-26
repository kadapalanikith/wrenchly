// Early-access lead intake: a configurable integration boundary.
//
//   EARLY_ACCESS_WEBHOOK_URL set   -> POST the lead as JSON to it (e.g. a Google Apps Script, Zapier,
//                                     Make, a CRM, or your own endpoint). Only a 2xx counts as delivered.
//   not set, development           -> respond { mode: "development-mock" }: nothing is stored or sent.
//   not set, production            -> 503, so the visitor is never told a lead was saved when it wasn't.
//
// Deliberately independent of the Wrenchly garage-management backend.
import { validateEarlyAccess } from "@/lib/early-access";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>(); // best-effort, per server instance

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) return Response.json({ ok: false, message: "Too many attempts. Please try again in a few minutes." }, { status: 429 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }
  const v = validateEarlyAccess((body ?? {}) as Record<string, string>);
  if (!v.ok) return Response.json({ ok: false, errors: v.errors }, { status: 422 });
  if (v.spam) return Response.json({ ok: true, mode: "delivered" }); // quietly drop bot submissions

  const webhook = process.env.EARLY_ACCESS_WEBHOOK_URL;
  if (!webhook) {
    if (process.env.NODE_ENV !== "production") return Response.json({ ok: true, mode: "development-mock" });
    return Response.json(
      { ok: false, message: "Early access sign-ups aren't open on this site yet. Please try again later." },
      { status: 503 },
    );
  }

  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.EARLY_ACCESS_WEBHOOK_TOKEN ? { Authorization: `Bearer ${process.env.EARLY_ACCESS_WEBHOOK_TOKEN}` } : {}),
      },
      body: JSON.stringify({ ...v.lead, source: "wrenchly-website", submittedAt: new Date().toISOString() }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`webhook ${res.status}`);
    return Response.json({ ok: true, mode: "delivered" });
  } catch (err) {
    // Log the failure, never the lead's personal details.
    console.error("early-access delivery failed:", err instanceof Error ? err.message : "unknown");
    return Response.json({ ok: false, message: "We couldn't send your details just now. Please try again in a minute." }, { status: 502 });
  }
}
