"use client";

import { AnimatePresence, motion } from "motion/react";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { PhoneFrame } from "@/components/product/PhoneFrame";

export type ShowcaseTab = { id: string; label: string; title: string; body: string; badge?: string; screen: ReactNode; screenLabel: string };

/** Accessible tabs (arrow keys, Home/End) that swap a phone screen. Screens are server-rendered and passed in. */
export function ProductShowcase({ tabs }: { tabs: ShowcaseTab[] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const uid = useId();
  const t = tabs[active];

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const map: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next = active;
    if (e.key in map) next = (active + map[e.key] + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;
    e.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  }

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_auto] lg:gap-16">
      <div className="min-w-0">
        <div role="tablist" aria-label="Wrenchly screens" aria-orientation="vertical" onKeyDown={onKey} className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
          {tabs.map((tab, i) => {
            const selected = i === active;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                id={`${uid}-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`${uid}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(i)}
                className={`group relative flex min-h-12 shrink-0 snap-start items-center gap-3 rounded-[10px] border px-4 text-left transition-colors lg:min-h-14 lg:border-0 lg:border-l-4 lg:rounded-none lg:pl-5 ${
                  selected ? "border-teal bg-teal-tint text-ink lg:bg-transparent" : "border-line text-ink-2 hover:text-ink"
                }`}
              >
                <span className="font-display text-lg font-bold uppercase tracking-[0.03em] lg:text-2xl">{tab.label}</span>
                {tab.badge ? <span className="rounded-[5px] border border-warn px-1.5 text-[11px] font-semibold text-warn">{tab.badge}</span> : null}
              </button>
            );
          })}
        </div>
        <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${t.id}`} className="mt-8 max-w-xl" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
              <h3 className="font-display text-3xl font-bold uppercase leading-tight sm:text-4xl">{t.title}</h3>
              <p className="mt-3 text-lg leading-relaxed text-ink-2">{t.body}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="relative mx-auto lg:sticky lg:top-24">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={t.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}>
            <PhoneFrame label={t.screenLabel}>{t.screen}</PhoneFrame>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
