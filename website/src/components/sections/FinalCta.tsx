import { JobTag } from "@/components/product/ui";

import { EarlyAccessForm } from "./EarlyAccessForm";

export function FinalCta() {
  return (
    <section id="early-access" aria-labelledby="cta-title" className="blueprint relative overflow-hidden border-b border-line bg-bg-deep">
      <div className="mx-auto grid max-w-7xl gap-14 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[1fr_1.1fr] lg:px-8">
        <div className="relative">
          <h2 id="cta-title" className="font-display text-[clamp(2.6rem,7vw,5.5rem)] leading-[0.88] font-extrabold uppercase">
            Your garage deserves a better way to work.
          </h2>
          <p className="mt-6 max-w-md text-xl leading-relaxed text-ink-2">Bring your customers, repairs and billing together with Wrenchly.</p>
          <div aria-hidden className="mt-12 hidden max-w-[240px] rotate-[-4deg] lg:block">
            <JobTag no={1} reg="YOUR GARAGE" model="Your first job card" status="open" />
          </div>
        </div>
        <div className="relative rounded-[12px] border border-line bg-surface p-5 shadow-[0_30px_60px_-40px_rgba(0,0,0,0.6)] sm:p-8">
          <h3 className="font-display text-3xl font-bold uppercase">Join the early access program</h3>
          <p className="mb-6 mt-2 text-ink-2">Four fields, under a minute. We&apos;ll call or WhatsApp you.</p>
          <EarlyAccessForm />
        </div>
      </div>
    </section>
  );
}
