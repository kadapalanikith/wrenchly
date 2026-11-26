"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { JobTag, type JobStatus } from "@/components/product/ui";

const SEQUENCE: JobStatus[] = ["open", "in_progress", "ready"];

/** Plays Waiting → Working → Ready once (≈ 5 s), then rests on Ready. Static when motion is reduced. */
export function HeroStatusTag({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  // Server and first client render agree on "Waiting" (no hydration mismatch); reduced motion jumps straight to Ready.
  useEffect(() => {
    const timers = reduce ? [setTimeout(() => setStep(2), 0)] : [setTimeout(() => setStep(1), 2200), setTimeout(() => setStep(2), 4200)];
    return () => timers.forEach(clearTimeout);
  }, [reduce]);
  const status = SEQUENCE[step];
  return (
    <div className={className} aria-live="off">
      <JobTag no={43} reg="TS 09 EX 4471" model="Activa 6G · Lakshmi P." complaint="Self start not working" status={status} mechanic="Suresh" />
    </div>
  );
}
