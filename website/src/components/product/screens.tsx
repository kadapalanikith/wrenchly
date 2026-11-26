// Faithful renderings of real Wrenchly screens (mobile/src/app) with example data.
// Labels, layout and flows match the app; numbers are illustrative, not customer data.
import {
  Bell, Check, ChevronDown, CircleCheck, Delete, House, IndianRupee, Menu, MessageCircle, Mic, Package, Phone, Plus, Settings, Trash2, Users, Wrench,
} from "lucide-react";
import type { ReactNode } from "react";

import { Badge, JobTag, Plate, StatusChip } from "./ui";

function Header({ title, sub, back = false, right }: { title: string; sub?: string; back?: boolean; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 px-4 pb-2 pt-2">
      {back ? <span aria-hidden className="text-lg text-ink">←</span> : null}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] leading-6 font-semibold text-ink">{title}</p>
        {sub ? <p className="text-[11px] text-ink-2">{sub}</p> : null}
      </div>
      {right}
    </div>
  );
}

function Row({ icon, tone, title, sub, right, rightTone }: { icon: ReactNode; tone: string; title: string; sub: string; right: string; rightTone?: string }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-line px-3 py-2.5 last:border-0">
      <span className={`flex size-7 items-center justify-center rounded-full ${tone}`}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-ink">{title}</p>
        <p className="text-[10px] text-ink-2">{sub}</p>
      </div>
      <span className={`font-data text-[15px] font-bold tabular ${rightTone ?? "text-ink"}`}>{right}</span>
    </div>
  );
}

function TabBar({ active = "Home" }: { active?: string }) {
  const tabs = [
    { l: "Home", I: House },
    { l: "Jobs", I: Wrench },
    { l: "Customers", I: Users },
    { l: "More", I: Menu },
  ];
  return (
    <div className="grid grid-cols-4 border-t border-line bg-surface-2 py-1.5">
      {tabs.map(({ l, I }) => (
        <span key={l} className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold ${l === active ? "text-teal" : "text-ink-2"}`}>
          <I aria-hidden className="size-4" />
          {l}
        </span>
      ))}
    </div>
  );
}

function Dock() {
  return (
    <div className="flex items-center gap-2.5 border-t border-line bg-surface px-3 py-2">
      <span className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[9px] border-2 border-teal text-[12px] font-semibold text-teal">
        <Plus aria-hidden className="size-4" /> New job
      </span>
      <span className="flex flex-col items-center gap-0.5">
        <span className="flex size-11 items-center justify-center rounded-full bg-teal text-on-teal"><Mic aria-hidden className="size-5" /></span>
        <span className="text-[9px] font-semibold text-teal">Speak job</span>
      </span>
    </div>
  );
}

function Shell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex h-full flex-col bg-bg text-ink">
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      {footer}
    </div>
  );
}

export function DashboardScreen() {
  return (
    <Shell footer={<><Dock /><TabBar /></>}>
      <Header title="Sri Sai Bike Works" sub="Thu, 26 Nov" right={<Settings aria-hidden className="size-4 text-ink-2" />} />
      <div className="space-y-3 px-4">
        <div>
          <p className="text-[10px] text-ink-2">Collected today</p>
          <p className="font-data text-[34px] leading-9 font-bold tabular">₹8,450</p>
          <p className="text-[11px] text-ink-2">Cash ₹3,200 · UPI ₹5,250 · 9 bills</p>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { n: 4, l: "Waiting", c: "bg-surface text-ink-2" },
            { n: 3, l: "Working", c: "bg-surface text-info" },
            { n: 2, l: "Ready", c: "bg-ok-bg text-ok" },
          ].map((s) => (
            <div key={s.l} className={`rounded-[9px] border border-line p-2 ${s.c}`}>
              <p className="font-data text-2xl leading-7 font-bold text-ink">{s.n}</p>
              <p className="text-[10px] font-semibold">{s.l}</p>
            </div>
          ))}
        </div>
        <div className="overflow-hidden rounded-[9px] border border-line bg-surface">
          <Row icon={<IndianRupee aria-hidden className="size-3.5" />} tone="bg-warn-bg text-warn" title="Money due" sub="12 customers" right="₹18,400" rightTone="text-warn" />
          <Row icon={<Bell aria-hidden className="size-3.5" />} tone="bg-teal-tint text-teal" title="Service reminders" sub="6 bikes due" right="6" />
          <Row icon={<Package aria-hidden className="size-3.5" />} tone="bg-surface-2 text-ink-2" title="Parts running low" sub="Tap to see which" right="3" />
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold text-ink-2">Recent activity</p>
          {["Payment received ₹1,200 · Ravi", "Status changed → ready · Suresh", "Bill created INV/26-27/0042"].map((t) => (
            <p key={t} className="border-b border-line py-1 text-[11px] last:border-0">{t}</p>
          ))}
        </div>
      </div>
    </Shell>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function PlateEntryScreen() {
  return (
    <Shell>
      <Header title="New job" back />
      <div className="space-y-3 px-4">
        <p className="text-[11px] font-semibold text-ink-2">Bike number</p>
        <Plate reg="AP 39 AB 1234" size="md" />
        <div className="space-y-1 rounded-[9px] border-2 border-teal bg-surface p-2.5">
          <p className="flex items-center gap-1 text-[10px] font-semibold text-ok"><CircleCheck aria-hidden className="size-3" /> Bike you&apos;ve serviced before</p>
          <p className="text-[13px] font-semibold">Royal Enfield Classic 350</p>
          <p className="text-[11px] text-ink-2">Ravi Kumar · 98765 43210</p>
          <span className="mt-1 flex h-8 items-center justify-center rounded-[8px] bg-teal text-[12px] font-semibold text-on-teal">Use this bike</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {["AP", "TS", "KA", "TN", "BH"].map((k) => (
            <span key={k} className="flex h-8 items-center justify-center rounded-[6px] bg-teal-tint font-data text-[13px] font-bold text-teal">{k}</span>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {KEYS.map((k) => (
            <span key={k} className="flex h-9 items-center justify-center rounded-[6px] bg-surface font-data text-lg font-bold">{k}</span>
          ))}
          <span className="flex h-9 items-center justify-center gap-1 rounded-[6px] bg-teal-tint text-[11px] font-semibold text-teal"><Mic aria-hidden className="size-3.5" />Speak</span>
          <span className="flex h-9 items-center justify-center rounded-[6px] bg-surface font-data text-lg font-bold">0</span>
          <span className="flex h-9 items-center justify-center rounded-[6px] bg-surface"><Delete aria-hidden className="size-4" /></span>
        </div>
      </div>
    </Shell>
  );
}

const STEPS = ["Waiting", "Working", "Ready", "Delivered"];

export function JobScreen({ status = "in_progress" as "open" | "in_progress" | "ready" }) {
  const idx = { open: 0, in_progress: 1, ready: 2 }[status];
  return (
    <Shell
      footer={
        <div className="flex gap-2 border-t border-line bg-surface px-3 py-2.5">
          <span className="flex h-10 items-center gap-1 rounded-[9px] border-2 border-teal px-3 text-[12px] font-semibold text-teal"><MessageCircle aria-hidden className="size-3.5" />Estimate</span>
          <span className="flex h-10 flex-1 items-center justify-center rounded-[9px] bg-teal text-[12px] font-semibold text-on-teal">{status === "open" ? "Start work" : status === "in_progress" ? "Mark ready" : "Create bill"}</span>
        </div>
      }
    >
      <Header title="Job #42" back />
      <div className="space-y-3 px-4">
        <JobTag no={42} reg="AP 39 AB 1234" model="Classic 350 · Ravi Kumar" complaint="Brake noise, oil change due" status={status} mechanic="Suresh" />
        <div aria-label={`Progress: ${STEPS[idx]}`}>
          <div className="grid grid-cols-4 gap-1">
            {STEPS.map((s, i) => <span key={s} className={`h-1.5 rounded-full ${i <= idx ? "bg-teal" : "bg-line"}`} />)}
          </div>
          <div className="mt-1 grid grid-cols-4 text-[9px]">
            {STEPS.map((s, i) => <span key={s} className={i === idx ? "font-semibold text-teal" : "text-ink-2"}>{s}</span>)}
          </div>
        </div>
        <div className="overflow-hidden rounded-[9px] border border-line bg-surface">
          {[
            { d: "Engine oil", m: "1 × ₹420", a: "₹420", done: true },
            { d: "Brake shoe, front", m: "1 × ₹350", a: "₹350", done: false },
            { d: "Labour", m: "Oil change, brake work", a: "₹500", done: false },
          ].map((l) => (
            <div key={l.d} className="flex items-center gap-2 border-b border-line px-2.5 py-2 last:border-0">
              <span className={`flex size-4 items-center justify-center rounded-[4px] border-2 ${l.done ? "border-teal bg-teal" : "border-line-strong"}`}>{l.done ? <Check aria-hidden className="size-3 text-on-teal" /> : null}</span>
              <div className="min-w-0 flex-1"><p className="text-[12px]">{l.d}</p><p className="text-[10px] text-ink-2">{l.m}</p></div>
              <span className="font-data text-[14px] font-semibold tabular">{l.a}</span>
              <Trash2 aria-hidden className="size-3.5 text-ink-3" />
            </div>
          ))}
        </div>
        <div className="flex items-baseline justify-between"><span className="text-[12px] font-semibold">Estimate</span><span className="font-data text-2xl font-bold tabular">₹1,270</span></div>
      </div>
    </Shell>
  );
}

export function BillScreen() {
  return (
    <Shell
      footer={
        <div className="flex gap-2 border-t border-line bg-surface px-3 py-2.5">
          <span className="flex h-10 items-center gap-1 rounded-[9px] border-2 border-teal px-3 text-[12px] font-semibold text-teal"><MessageCircle aria-hidden className="size-3.5" />Send bill</span>
          <span className="flex h-10 flex-1 items-center justify-center rounded-[9px] bg-teal text-[12px] font-semibold text-on-teal">Record ₹500</span>
        </div>
      }
    >
      <Header title="Bill INV/26-27/0042" back />
      <div className="space-y-3 px-4">
        <div className="flex items-center gap-2"><Plate reg="AP 39 AB 1234" /><span className="text-[11px] text-ink-2">Ravi Kumar</span><Badge tone="due">Due ₹500</Badge></div>
        <div className="space-y-1.5 rounded-[9px] border border-line bg-surface p-3 text-[12px]">
          {[["Engine oil × 1", "₹420"], ["Brake shoe, front × 1", "₹350"], ["Labour", "₹500"]].map(([d, a]) => (
            <div key={d} className="flex justify-between"><span>{d}</span><span className="font-data font-semibold tabular">{a}</span></div>
          ))}
          <p className="text-[10px] text-ink-2">Includes discount of ₹70</p>
          <div className="flex items-baseline justify-between border-t-2 border-ink pt-1.5"><span className="font-semibold">Total</span><span className="font-data text-2xl font-bold tabular">₹1,200</span></div>
          <p className="text-[10px] text-ink-2">Bill of supply · Today 4:32 pm</p>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-semibold text-ink-2">Record payment</p>
          <div className="flex h-10 items-center rounded-[6px] border border-line-strong bg-surface px-2 font-data text-lg tabular">₹ 500</div>
          <div className="mt-2 flex gap-1.5">
            {["Cash", "UPI", "Card", "Other"].map((m) => (
              <span key={m} className={`rounded-[6px] border px-2.5 py-1.5 text-[11px] font-semibold ${m === "UPI" ? "border-teal bg-teal-tint text-teal" : "border-line-strong"}`}>{m}</span>
            ))}
          </div>
        </div>
        <div><p className="mb-1 text-[11px] font-semibold text-ink-2">Payments</p><div className="flex justify-between text-[12px]"><span>Cash · Today 4:35 pm</span><span className="font-data font-semibold tabular">₹700</span></div></div>
      </div>
    </Shell>
  );
}

export function CustomerScreen() {
  return (
    <Shell footer={<TabBar active="Customers" />}>
      <Header title="Ravi Kumar" back />
      <div className="space-y-3 px-4">
        <div className="flex items-center gap-2 rounded-[9px] border border-line bg-surface p-3">
          <div className="flex-1"><p className="text-[14px] font-semibold">Ravi Kumar</p><p className="text-[11px] text-ink-2">98765 43210</p></div>
          <span className="flex size-8 items-center justify-center rounded-full bg-teal-tint text-teal"><Phone aria-hidden className="size-4" /></span>
          <span className="flex size-8 items-center justify-center rounded-full bg-teal-tint text-teal"><MessageCircle aria-hidden className="size-4" /></span>
        </div>
        <div className="flex items-center justify-between rounded-[9px] border border-line bg-surface p-3">
          <div><p className="text-[11px] font-semibold">Money due</p><p className="font-data text-2xl font-bold text-warn tabular">₹500</p></div>
          <span className="text-[11px] font-semibold text-teal">Send reminder</span>
        </div>
        <p className="text-[11px] font-semibold text-ink-2">Bikes</p>
        {["AP 39 AB 1234", "AP 31 CQ 7781"].map((r) => (
          <div key={r} className="flex items-center justify-between rounded-[9px] border border-line bg-surface p-2.5"><Plate reg={r} /><span className="text-[11px] font-semibold text-teal">History</span></div>
        ))}
        <p className="text-[11px] font-semibold text-ink-2">Visits</p>
        {[{ d: "#42 · Today", s: "in_progress" as const, w: "Engine oil, brake shoe" }, { d: "#17 · 12 Aug", s: "delivered" as const, w: "General service" }].map((v) => (
          <div key={v.d} className="space-y-1 rounded-[9px] border border-line bg-surface p-2.5">
            <div className="flex items-center justify-between"><span className="text-[12px] font-semibold">{v.d}</span><StatusChip status={v.s} /></div>
            <p className="text-[11px] text-ink-2">{v.w}</p>
          </div>
        ))}
      </div>
    </Shell>
  );
}

export function PartsScreen() {
  const parts = [
    { n: "Engine oil", q: "4 litre", p: "₹420" },
    { n: "Brake shoe", q: "1 set", p: "₹350", low: true },
    { n: "Spark plug", q: "0 pc", p: "₹120", low: true },
    { n: "Clutch cable", q: "6 pc", p: "₹180" },
    { n: "Chain sprocket kit", q: "2 set", p: "₹1,450" },
    { n: "Air filter", q: "5 pc", p: "₹220" },
  ];
  return (
    <Shell footer={<TabBar active="More" />}>
      <Header title="Parts and stock" back />
      <div className="space-y-2 px-4">
        <div className="flex h-9 items-center rounded-[6px] border border-line-strong bg-surface px-2 text-[12px] text-ink-3">Search parts…</div>
        <div className="flex gap-1.5">
          {["All", "Running low", "+ New part"].map((c, i) => (
            <span key={c} className={`rounded-[6px] border px-2 py-1 text-[11px] font-semibold ${i === 1 ? "border-teal bg-teal-tint text-teal" : "border-line-strong"}`}>{c}</span>
          ))}
        </div>
        {parts.map((p) => (
          <div key={p.n} className="flex items-center gap-2 rounded-[9px] border border-line bg-surface p-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-[12px]">{p.n}</p>
              <p className="flex items-center gap-1.5 text-[10px] text-ink-2">{p.q} {p.low ? <Badge tone="low">Low</Badge> : null}</p>
            </div>
            <span className="font-data text-[14px] font-semibold tabular">{p.p}</span>
          </div>
        ))}
      </div>
    </Shell>
  );
}

export function VoiceReviewScreen() {
  return (
    <Shell
      footer={
        <div className="space-y-1.5 border-t border-line bg-surface px-3 py-2.5">
          <p className="text-center text-[10px] text-ink-2">Add 1 thing before saving: prices for 1 line</p>
          <div className="flex gap-2">
            <span className="flex h-10 items-center rounded-[9px] border-2 border-line px-3 text-[12px] font-semibold">Discard</span>
            <span className="flex h-10 flex-1 items-center justify-center rounded-[9px] bg-teal text-[12px] font-semibold text-on-teal">Save job card</span>
          </div>
        </div>
      }
    >
      <Header title="Check before saving" back />
      <div className="space-y-2.5 px-4">
        <div className="flex items-center gap-2 rounded-[9px] border border-line bg-surface p-2.5">
          <Mic aria-hidden className="size-4 text-teal" />
          <div className="min-w-0 flex-1"><p className="text-[12px] font-semibold">What we heard</p><p className="truncate text-[10px] text-ink-2">“AP 39 AB 1234, Classic 350. Engine oil change…”</p></div>
          <ChevronDown aria-hidden className="size-4 text-ink-2" />
        </div>
        <div className="space-y-1.5 rounded-[9px] border border-line bg-surface p-2.5">
          <div className="flex items-center justify-between"><Plate reg="AP 39 AB 1234" /><Badge tone="heard">Heard</Badge></div>
          <p className="flex items-center gap-1 text-[10px] text-ok"><CircleCheck aria-hidden className="size-3" />Matches Ravi Kumar&apos;s Royal Enfield Classic 350</p>
          <div className="flex h-8 items-center justify-between rounded-[6px] border-2 border-dashed border-warn bg-warn-bg px-2 text-[11px] text-warn"><span>Odometer km</span><span className="font-semibold">Not mentioned · add</span></div>
        </div>
        <p className="text-[11px] font-semibold text-ink-2">Work done</p>
        <div className="space-y-1.5">
          <div className="rounded-[9px] border border-line bg-surface p-2"><div className="flex justify-between text-[12px]"><span>Engine oil</span><span className="font-data font-semibold tabular">₹420</span></div><Badge tone="parts">Parts list price</Badge></div>
          <div className="rounded-[9px] border border-warn bg-warn-bg p-2"><div className="flex justify-between text-[12px]"><span>Chain adjusted</span><span className="text-[11px] font-semibold text-warn">Add ₹</span></div><span className="text-[10px] text-warn">Not mentioned — add price</span></div>
          <div className="rounded-[9px] border border-line bg-surface p-2"><div className="flex justify-between text-[12px]"><span>Labour</span><span className="font-data font-semibold tabular">₹300</span></div><Badge tone="heard">Heard “labour 300 rupees”</Badge></div>
        </div>
      </div>
    </Shell>
  );
}
