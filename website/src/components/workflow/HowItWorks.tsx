"use client";

import { AnimatePresence, motion, useInView } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { PhoneFrame } from "@/components/product/PhoneFrame";

export type WorkflowStep = { key: string; verb: string; title: string; body: string; screen: ReactNode; screenLabel: string };

function Step({ step, index, onActive, active }: { step: WorkflowStep; index: number; onActive: (i: number) => void; active: boolean }) {
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { margin: "-45% 0px -45% 0px" });
  useEffect(() => {
    if (inView) onActive(index);
  }, [inView, index, onActive]);
  return (
    <li ref={ref} className="relative grid gap-8 py-10 lg:min-h-[78vh] lg:content-center lg:py-0">
      <div className={`transition-opacity duration-500 ${active ? "lg:opacity-100" : "lg:opacity-35"}`}>
        <p className="font-data text-sm font-bold uppercase tracking-[0.2em] text-teal">Step {index + 1} of 4</p>
        <h3 className="mt-2 font-display text-[clamp(3rem,8vw,6rem)] leading-[0.85] font-extrabold uppercase">{step.verb}</h3>
        <p className="mt-4 font-display text-2xl font-bold uppercase text-ink-2">{step.title}</p>
        <p className="mt-3 max-w-md text-lg leading-relaxed text-ink-2">{step.body}</p>
      </div>
      {/* Small screens: each step carries its own screen */}
      <div className="lg:hidden">
        <PhoneFrame label={step.screenLabel} className="scale-[0.92]">{step.screen}</PhoneFrame>
      </div>
    </li>
  );
}

/** Signature section: steps reveal as you scroll; on large screens a sticky phone follows the active step. */
export function HowItWorks({ steps }: { steps: WorkflowStep[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="relative grid lg:grid-cols-[1fr_auto] lg:gap-20">
      <div className="relative">
        {/* progress rail */}
        <div aria-hidden className="absolute bottom-0 left-0 top-0 hidden w-1 rounded-full bg-line lg:block">
          <motion.div className="h-full w-full origin-top rounded-full bg-teal" animate={{ scaleY: (active + 1) / steps.length }} transition={{ duration: 0.5, ease: [0.2, 0, 0, 1] }} />
        </div>
        <ol className="lg:pl-12">
          {steps.map((s, i) => (
            <Step key={s.key} step={s} index={i} onActive={setActive} active={i === active} />
          ))}
        </ol>
      </div>
      <div className="hidden lg:block">
        <div className="sticky top-[calc(50vh-330px)] py-4">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={steps[active].key} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }} transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}>
              <PhoneFrame label={steps[active].screenLabel}>{steps[active].screen}</PhoneFrame>
            </motion.div>
          </AnimatePresence>
          <p className="mt-4 text-center font-data text-sm text-ink-3 tabular" aria-live="polite">
            {active + 1} / {steps.length} · {steps[active].verb}
          </p>
        </div>
      </div>
    </div>
  );
}
