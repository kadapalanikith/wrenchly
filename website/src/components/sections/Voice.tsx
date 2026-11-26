import { Check, Mic, ScanSearch } from "lucide-react";

import { Reveal } from "@/components/animations/Reveal";
import { PhoneFrame } from "@/components/product/PhoneFrame";
import { VoiceReviewScreen } from "@/components/product/screens";

const FLOW = [
  { Icon: Mic, title: "Say it", text: "“AP 39 AB 1234, Classic 350, engine oil change, chain adjusted, labour 300.”" },
  { Icon: ScanSearch, title: "Check it", text: "Each value shows where it came from: heard, from your parts list, or not mentioned. Prices are never guessed." },
  { Icon: Check, title: "Save it", text: "Nothing becomes a job card until you tap Save. You can correct anything first." },
];

export function Voice() {
  return (
    <section id="voice" aria-labelledby="voice-title" className="border-b border-line">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[1.1fr_auto] lg:px-8">
        <div>
          <p className="inline-flex items-center gap-2 rounded-[6px] border-2 border-warn px-3 py-1 font-display text-sm font-bold uppercase tracking-[0.14em] text-warn">
            In development
          </p>
          <h2 id="voice-title" className="mt-6 font-display text-[clamp(2.4rem,6vw,4.75rem)] leading-[0.92] font-extrabold uppercase">
            Hands full of grease? <span className="text-teal">Say the job instead.</span>
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-2">
            Mechanics will be able to describe the repair out loud and check what Wrenchly understood before anything is saved. The review screen and its safety rules are built. Live speech-to-text is still being connected and tested, so it isn&apos;t available yet. Until then, the same review works with a typed note.
          </p>
          <ol className="mt-10 space-y-6">
            {FLOW.map(({ Icon, title, text }, i) => (
              <Reveal as="li" key={title} delay={i * 0.08} className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-teal-tint text-teal"><Icon aria-hidden className="size-5" /></span>
                <div>
                  <h3 className="font-display text-2xl font-bold uppercase">{title}</h3>
                  <p className="mt-1 max-w-md leading-relaxed text-ink-2">{text}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
        <Reveal className="mx-auto">
          <PhoneFrame label="Voice job review screen: plate heard, odometer and one price marked not mentioned, example data">
            <VoiceReviewScreen />
          </PhoneFrame>
        </Reveal>
      </div>
    </section>
  );
}
