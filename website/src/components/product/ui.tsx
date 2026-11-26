// Faithful web renderings of Wrenchly app components (mobile/src/components): same tokens, labels and shapes.
import { Bike, CircleCheck, Clock, Mic, Wrench, type LucideIcon } from "lucide-react";

export type JobStatus = "open" | "in_progress" | "ready" | "delivered";

const STATUS: Record<JobStatus, { label: string; Icon: LucideIcon; cls: string }> = {
  open: { label: "Waiting", Icon: Clock, cls: "border border-line-strong bg-surface text-ink" },
  in_progress: { label: "Working", Icon: Wrench, cls: "bg-info-bg text-info" },
  ready: { label: "Ready", Icon: CircleCheck, cls: "bg-ok-bg text-ok" },
  delivered: { label: "Delivered", Icon: Bike, cls: "bg-line text-ink" },
};

export function StatusChip({ status, className = "" }: { status: JobStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex h-6 items-center gap-1 rounded-[5px] px-2 text-[11px] font-semibold ${s.cls} ${className}`}>
      <s.Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {s.label}
    </span>
  );
}

/** Indian HSRP-style plate: real-world colours in both themes. */
export function Plate({ reg, size = "sm", ev = false }: { reg: string; size?: "sm" | "md" | "lg"; ev?: boolean }) {
  const text = { sm: "text-[15px] px-2", md: "text-xl px-3", lg: "text-4xl px-5" }[size];
  const h = { sm: "h-6", md: "h-9", lg: "h-16" }[size];
  return (
    <span
      role="img"
      aria-label={`Number plate ${reg}`}
      className={`inline-flex ${h} items-stretch overflow-hidden rounded-[4px] border-2 border-[#111] ${ev ? "bg-[#1f7a3f] text-white" : "bg-white text-[#111]"}`}
    >
      <span aria-hidden className={`flex items-end justify-center bg-[#1d4e9e] pb-0.5 font-data font-bold text-white ${size === "lg" ? "w-6 text-[10px]" : "w-3.5 text-[6px]"}`}>
        IND
      </span>
      <span className={`flex items-center font-data font-bold tracking-wide tabular ${text}`}>{reg}</span>
    </span>
  );
}

/** The manila job tag: Wrenchly's signature element. */
export function JobTag({ no, reg, model, complaint, status, mechanic, amount, voice = false, className = "" }: {
  no: number; reg: string; model: string; complaint?: string; status: JobStatus; mechanic?: string; amount?: string; voice?: boolean; className?: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-[8px] bg-manila p-3 text-tag-ink [clip-path:polygon(0_0,calc(100%-18px)_0,100%_18px,100%_100%,0_100%)] ${className}`}>
      <div className="flex items-center gap-2">
        <span aria-hidden className="size-3 rounded-full border-[3px] border-manila-edge bg-bg" />
        <span className="font-data text-2xl leading-none font-bold">#{no}</span>
        {voice ? <Mic aria-label="Created by voice" className="size-3.5 text-tag-ink-2" /> : null}
        <span className="flex-1" />
        <StatusChip status={status} className="mr-3" />
      </div>
      <div className="mt-2"><Plate reg={reg} /></div>
      <p className="mt-1.5 text-[13px] leading-tight font-semibold">{model}</p>
      {complaint ? <p className="text-[11px] leading-snug text-tag-ink-2">“{complaint}”</p> : null}
      {mechanic || amount ? (
        <div className="mt-1 flex items-center justify-between text-[11px] text-tag-ink-2">
          <span>{mechanic}</span>
          {amount ? <span className="font-data text-sm font-semibold text-tag-ink tabular">{amount}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

export function Badge({ tone, children }: { tone: "heard" | "parts" | "missing" | "due" | "paid" | "low"; children: React.ReactNode }) {
  const cls = {
    heard: "bg-teal-tint text-teal",
    parts: "bg-surface-2 text-ink-2",
    missing: "border-[1.5px] border-dashed border-warn bg-warn-bg text-warn",
    due: "bg-warn-bg text-warn",
    paid: "bg-ok-bg text-ok",
    low: "bg-warn-bg text-warn",
  }[tone];
  return <span className={`inline-flex min-h-5 items-center rounded-[5px] px-1.5 text-[10px] font-semibold ${cls}`}>{children}</span>;
}
