"use client";

import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

import { buttonClass } from "@/components/ui/LinkButton";
import { validateEarlyAccess, type FieldErrors } from "@/lib/early-access";

type Result = { kind: "delivered" } | { kind: "dev-mock" } | { kind: "error"; message: string } | null;

const FIELDS = [
  { name: "name", label: "Your name", autoComplete: "name", placeholder: "e.g. Ravi Kumar…", required: true },
  { name: "garage", label: "Garage name", autoComplete: "organization", placeholder: "e.g. Sri Sai Bike Works…", required: true },
  { name: "phone", label: "Mobile number", autoComplete: "tel-national", placeholder: "e.g. 98765 43210…", required: true, type: "tel", inputMode: "tel" as const },
  { name: "city", label: "Town or city", autoComplete: "address-level2", placeholder: "e.g. Vijayawada…", required: true },
  { name: "bays", label: "Service bays (optional)", autoComplete: "off", placeholder: "e.g. 3…", required: false, inputMode: "numeric" as const },
] as const;

export function EarlyAccessForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const formRef = useRef<HTMLFormElement>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const v = validateEarlyAccess(data);
    if (!v.ok) {
      setErrors(v.errors);
      const first = FIELDS.find((f) => v.errors[f.name as keyof FieldErrors]);
      if (first) formRef.current?.querySelector<HTMLInputElement>(`[name="${first.name}"]`)?.focus();
      return;
    }
    setErrors({});
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/early-access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.mode === "delivered") setResult({ kind: "delivered" });
      else if (res.ok && body.mode === "development-mock") setResult({ kind: "dev-mock" });
      else if (res.status === 422 && body.errors) setErrors(body.errors);
      else setResult({ kind: "error", message: body.message ?? "We couldn't send your details. Please try again in a minute." });
    } catch {
      setResult({ kind: "error", message: "No connection. Check your internet and try again." });
    } finally {
      setBusy(false);
    }
  }

  if (result?.kind === "delivered" || result?.kind === "dev-mock")
    return (
      <div role="status" className="rounded-[10px] border-2 border-ok bg-ok-bg p-6 text-ok">
        <p className="flex items-center gap-2 font-display text-2xl font-bold uppercase"><CircleCheck aria-hidden className="size-6" /> Thank you, we&apos;ve got your details</p>
        <p className="mt-2 text-ink">We&apos;ll contact you on the number you gave when we can set up your garage.</p>
        {result.kind === "dev-mock" ? (
          <p className="mt-3 rounded-[6px] border border-warn bg-warn-bg p-2 text-sm text-warn">
            Development mode: no destination is configured, so this submission was not stored or sent anywhere. Set EARLY_ACCESS_WEBHOOK_URL to deliver leads.
          </p>
        ) : null}
      </div>
    );

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate aria-describedby="form-note" className="grid gap-5 sm:grid-cols-2">
      {FIELDS.map((f) => {
        const err = errors[f.name as keyof FieldErrors];
        return (
          <div key={f.name}>
            <label htmlFor={`ea-${f.name}`} className="mb-1.5 block font-semibold">
              {f.label}
            </label>
            <input
              id={`ea-${f.name}`}
              name={f.name}
              type={"type" in f ? f.type : "text"}
              inputMode={"inputMode" in f ? f.inputMode : undefined}
              autoComplete={f.autoComplete}
              placeholder={f.placeholder}
              required={f.required}
              aria-invalid={err ? true : undefined}
              aria-describedby={err ? `ea-${f.name}-err` : undefined}
              spellCheck={false}
              className={`h-13 w-full rounded-[8px] border bg-surface px-3.5 text-lg text-ink placeholder:text-ink-3 transition-[border-color] focus:border-teal focus:outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-teal ${err ? "border-danger border-2" : "border-line-strong"}`}
            />
            {err ? (
              <p id={`ea-${f.name}-err`} className="mt-1.5 flex items-start gap-1.5 text-sm text-danger">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" /> {err}
              </p>
            ) : null}
          </div>
        );
      })}
      {/* Honeypot for bots: hidden from people and assistive tech */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="ea-website">Website</label>
        <input id="ea-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="flex flex-col justify-end sm:col-span-1">
        <button type="submit" disabled={busy} className={buttonClass("primary", "h-13 w-full disabled:opacity-70")}>
          {busy ? <><LoaderCircle aria-hidden className="size-5 animate-spin" /> Sending…</> : "Join the early access program"}
        </button>
      </div>
      <div aria-live="polite" className="sm:col-span-2">
        {result?.kind === "error" ? (
          <p className="flex items-start gap-2 rounded-[8px] border border-danger bg-danger-bg p-3 text-danger"><CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{result.message}</p>
        ) : null}
      </div>
      <p id="form-note" className="text-sm text-ink-3 sm:col-span-2">
        We use these details only to contact you about Wrenchly early access. See our <Link href="/privacy" className="underline underline-offset-2 hover:text-teal">privacy note</Link>.
      </p>
    </form>
  );
}
