import { ArrowDown } from "lucide-react";

import { PhoneFrame } from "@/components/product/PhoneFrame";
import { DashboardScreen } from "@/components/product/screens";
import { JobTag, Plate } from "@/components/product/ui";
import { LinkButton } from "@/components/ui/LinkButton";

import { HeroStatusTag } from "./HeroStatusTag";

const LINES = ["Your garage.", "Your customers.", "Everything under control."];

export function Hero() {
  return (
    <section id="top" aria-labelledby="hero-title" className="blueprint relative overflow-hidden border-b border-line">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 pb-16 pt-10 sm:px-6 md:pt-14 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:px-8 lg:pb-24">
        <div className="relative z-10 flex flex-col justify-center">
          <p className="rise font-display text-sm font-semibold uppercase tracking-[0.18em] text-teal" style={{ animationDelay: "0ms" }}>
            Built for India&apos;s independent garages
          </p>
          <h1 id="hero-title" className="mt-5 font-display text-[clamp(2.9rem,9vw,5.6rem)] leading-[0.9] font-extrabold uppercase tracking-[-0.01em]">
            {LINES.map((l, i) => (
              <span key={l} className={`rise block ${i === 2 ? "text-teal" : ""}`} style={{ animationDelay: `${120 + i * 130}ms` }}>
                {l}
              </span>
            ))}
          </h1>
          <p className="rise mt-7 max-w-[36rem] text-lg leading-relaxed text-ink-2 sm:text-xl" style={{ animationDelay: "560ms" }}>
            Manage repair jobs, customers, spare parts and billing from one simple app. Spend less time managing paperwork and more time growing your garage.
          </p>
          <div className="rise mt-9 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "680ms" }}>
            <LinkButton href="#early-access">Get early access</LinkButton>
            <LinkButton href="#product" variant="secondary">Explore Wrenchly</LinkButton>
          </div>
          <p className="rise mt-5 text-sm text-ink-3" style={{ animationDelay: "760ms" }}>
            Android app · now in early testing with garages
          </p>
        </div>

        {/* Product presentation */}
        <div className="relative mx-auto w-full max-w-[480px] pb-6 lg:mx-0 lg:ml-auto">
          <div className="phone-in relative z-10 mx-auto w-[min(300px,78vw)]">
            <PhoneFrame label="Wrenchly home screen with example data: money collected today, jobs waiting, working and ready, and money due">
              <DashboardScreen />
            </PhoneFrame>
          </div>
          <HeroStatusTag className="tag-in absolute -left-1 top-[46%] z-20 w-[200px] -rotate-3 drop-shadow-xl sm:-left-12 [animation-delay:1.1s]" />
          <div className="tag-in absolute -right-1 bottom-[31%] z-20 w-[200px] rotate-2 drop-shadow-xl sm:-right-8 [animation-delay:1.35s]">
            <JobTag no={41} reg="AP 31 CQ 7781" model="Splendor Plus" complaint="General service" status="delivered" amount="₹890" />
          </div>
          <div aria-hidden className="tag-in absolute -bottom-1 left-[8%] z-20 rotate-[-4deg] drop-shadow-lg [animation-delay:1.6s]">
            <Plate reg="22 BH 6517 A" size="md" ev />
          </div>
        </div>
      </div>
      <a href="#problem" className="nudge absolute bottom-4 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink-3 md:flex">
        <ArrowDown aria-hidden className="size-4" /> Scroll
      </a>
    </section>
  );
}
