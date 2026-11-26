import { ArrowRight, MessageCircle, Search } from "lucide-react";

import { Reveal } from "@/components/animations/Reveal";
import { JobTag, Plate, StatusChip } from "@/components/product/ui";

function Label({ children }: { children: string }) {
  return <p className="font-data text-sm font-bold uppercase tracking-[0.18em] text-teal">{children}</p>;
}

function Title({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-2 font-display text-[clamp(1.9rem,3.4vw,2.75rem)] leading-[0.95] font-extrabold uppercase">{children}</h3>;
}

function Body({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 max-w-md leading-relaxed text-ink-2">{children}</p>;
}

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="border-b border-line">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-28 lg:px-8">
        <h2 id="features-title" className="max-w-3xl font-display text-[clamp(2.4rem,6vw,4.75rem)] leading-[0.92] font-extrabold uppercase">
          Everything the counter needs. <span className="text-ink-3">Nothing it doesn&apos;t.</span>
        </h2>

        <div className="mt-16 grid gap-x-10 gap-y-16 md:grid-cols-12">
          {/* Vehicle records: the plate wall */}
          <Reveal className="border-t-2 border-ink pt-6 md:col-span-7">
            <Label>Vehicle records</Label>
            <Title>The number plate is the key</Title>
            <Body>Type a plate and the bike&apos;s owner, model, last odometer reading and every past visit come up. Standard and BH-series numbers both work; EVs get green plates.</Body>
            <div aria-hidden className="mt-8 flex flex-wrap items-center gap-3">
              <Plate reg="AP 39 AB 1234" size="md" />
              <Plate reg="TS 09 EX 4471" size="md" />
              <Plate reg="22 BH 6517 A" size="md" ev />
              <Plate reg="KA 01 A 1234" size="md" />
              <Plate reg="TN 22 BX 0907" size="md" />
            </div>
          </Reveal>

          {/* Customer management */}
          <Reveal className="border-t-2 border-ink pt-6 md:col-span-5" delay={0.08}>
            <Label>Customers</Label>
            <Title>One mobile number, the whole story</Title>
            <Body>No duplicate customers: the same mobile number links new bikes to the existing customer. Call or WhatsApp in one tap.</Body>
            <div aria-hidden className="mt-6 flex h-12 items-center gap-2 rounded-[8px] border border-line-strong bg-surface px-3 text-ink-3">
              <Search className="size-4" /> <span className="text-sm">Name, mobile or bike number…</span>
            </div>
          </Reveal>

          {/* Job cards: fanned tags */}
          <Reveal className="border-t-2 border-ink pt-6 md:col-span-5">
            <Label>Job cards</Label>
            <Title>A tag for every bike on the floor</Title>
            <Body>Each job is a manila tag with its number, plate, model, complaint, mechanic and amount, just like the paper ones.</Body>
            <div aria-hidden className="relative mt-8 h-56">
              <JobTag className="absolute left-0 top-6 w-56 -rotate-6" no={44} reg="AP 31 CQ 7781" model="Splendor Plus" complaint="General service" status="open" />
              <JobTag className="absolute left-16 top-2 w-56 rotate-2 shadow-xl sm:left-24" no={45} reg="TS 08 HK 2210" model="Pulsar 150" complaint="Clutch hard" status="in_progress" mechanic="Imran" />
            </div>
          </Reveal>

          {/* Repair tracking */}
          <Reveal className="border-t-2 border-ink pt-6 md:col-span-7" delay={0.08}>
            <Label>Repair tracking</Label>
            <Title>Every bike has a status you can see</Title>
            <Body>Waiting, working, ready, delivered. Owners see the whole floor, mechanics see only the bikes assigned to them, and nothing can skip a step.</Body>
            <ol aria-label="Job statuses in order" className="mt-8 flex flex-wrap items-center gap-2">
              {(["open", "in_progress", "ready", "delivered"] as const).map((s, i) => (
                <li key={s} className="flex items-center gap-2">
                  <StatusChip status={s} className="h-8 px-3 text-[13px]" />
                  {i < 3 ? <ArrowRight aria-hidden className="size-4 text-ink-3" /> : null}
                </li>
              ))}
            </ol>
          </Reveal>

          {/* Billing: receipt strip */}
          <Reveal className="border-t-2 border-ink pt-6 md:col-span-6">
            <Label>Billing &amp; payments</Label>
            <Title>The maths is done before the customer asks</Title>
            <Body>Discounts in rupees or percent. GST tax invoices for registered garages, a simple bill of supply for the rest. Part payments, dues and a bill link for WhatsApp.</Body>
            <div aria-hidden className="mt-8 max-w-sm rounded-[6px] border border-line bg-surface p-4 font-data tabular shadow-[0_18px_40px_-28px_rgba(0,0,0,0.6)]">
              {[["Engine oil × 1", "₹420"], ["Brake shoe × 1", "₹350"], ["Labour", "₹500"], ["Discount", "−₹70"]].map(([a, b]) => (
                <div key={a} className="flex justify-between py-1 text-[15px]"><span className="font-sans text-ink-2">{a}</span><span className="font-semibold">{b}</span></div>
              ))}
              <div className="mt-2 flex items-baseline justify-between border-t-2 border-ink pt-2"><span className="font-sans font-semibold">Total</span><span className="text-3xl font-bold">₹1,200</span></div>
              <p className="mt-1 font-sans text-xs text-ink-3">INV/26-27/0042 · numbered in order, every financial year</p>
            </div>
          </Reveal>

          {/* Inventory: ledger */}
          <Reveal className="border-t-2 border-ink pt-6 md:col-span-6" delay={0.08}>
            <Label>Inventory</Label>
            <Title>Stock moves when the job moves</Title>
            <Body>Every change is written to a stock ledger, so the count always explains itself. Purchase prices are visible to the owner only.</Body>
            <table className="mt-8 w-full max-w-sm text-left text-[15px]">
              <caption className="sr-only">Example stock ledger for engine oil</caption>
              <thead><tr className="border-b border-line text-xs uppercase tracking-[0.12em] text-ink-3"><th className="py-2 font-semibold">Engine oil</th><th className="py-2 text-right font-semibold">Change</th></tr></thead>
              <tbody className="font-data tabular">
                {[["Stock in from supplier", "+10", "text-ok"], ["Job #42", "−1", "text-ink"], ["Job #45", "−1", "text-ink"], ["Job #44 cancelled", "+1", "text-ok"]].map(([a, b, c]) => (
                  <tr key={a} className="border-b border-dashed border-line"><td className="py-2 font-sans text-ink-2">{a}</td><td className={`py-2 text-right font-semibold ${c}`}>{b}</td></tr>
                ))}
                <tr><td className="py-2 font-sans font-semibold">In stock</td><td className="py-2 text-right text-xl font-bold">9 L</td></tr>
              </tbody>
            </table>
          </Reveal>

          {/* Reminders: WhatsApp preview */}
          <Reveal className="border-t-2 border-ink pt-6 md:col-span-7">
            <Label>Customer reminders</Label>
            <Title>Bring them back for the next service</Title>
            <Body>Every bill sets a service reminder for 90 days later. Ready, dues and service messages are written for you, and you check them before they go out from your own WhatsApp number.</Body>
            <div className="mt-8 max-w-md rounded-[14px] rounded-tl-[4px] border border-line bg-surface p-4 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.6)]">
              <p className="flex items-center gap-2 text-xs font-semibold text-ink-3"><MessageCircle aria-hidden className="size-3.5" /> Message preview: you edit it, then send</p>
              <p className="mt-2 leading-relaxed">Namaste Ravi, your bike AP 39 AB 1234 is due for its general service at Sri Sai Bike Works. Reply or call us to book a time.</p>
            </div>
          </Reveal>

          {/* Voice: pointer to the honest section */}
          <Reveal className="border-t-2 border-ink pt-6 md:col-span-5" delay={0.08}>
            <Label>Voice-assisted intake</Label>
            <Title>Speak the job card <span className="ml-1 inline-block rounded-[5px] border-2 border-warn px-2 align-middle font-sans text-sm font-semibold normal-case text-warn">In development</span></Title>
            <Body>The review-before-save screen is ready. Live speech-to-text is being connected and tested before it&apos;s offered.</Body>
            <a href="#voice" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-teal underline-offset-4 hover:underline">
              How voice intake will work <ArrowRight aria-hidden className="size-4" />
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
