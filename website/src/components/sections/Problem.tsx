import { Reveal } from "@/components/animations/Reveal";

const PROBLEMS = [
  { title: "Paper job cards get lost", body: "A slip falls behind the bench, a page tears, the bike's history goes with it." },
  { title: "Customer history lives in someone's memory", body: "When the regular customer asks what was done last time, nobody's sure." },
  { title: "Billing eats the evening", body: "Adding up parts and labour by hand, then rewriting it neatly for the customer." },
  { title: "Spare parts are a guess", body: "You find out the brake shoes ran out when a bike is already on the stand." },
  { title: "Follow-ups depend on remembering", body: "Dues and next-service reminders happen when someone has time, which is rarely." },
];

export function Problem() {
  return (
    <section id="problem" aria-labelledby="problem-title" className="border-b border-line bg-bg-deep">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[1fr_1.1fr] lg:px-8">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="problem-title" className="font-display text-[clamp(2.4rem,6vw,4.75rem)] leading-[0.92] font-extrabold uppercase">
            Running a garage is hard enough.
            <span className="block text-ink-3">Managing it shouldn&apos;t be.</span>
          </h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-2">
            Most independent garages run on a register book, a WhatsApp chat and a good memory. It works until the day gets busy.
          </p>
        </div>

        {/* The ruled job register: the paper system Wrenchly replaces */}
        <Reveal>
          <div className="relative overflow-hidden rounded-[6px] border border-line bg-surface shadow-[0_24px_48px_-32px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between border-b-2 border-ink/80 px-5 py-3 sm:pl-16">
              <span className="font-display text-lg font-bold uppercase tracking-[0.08em]">Job register</span>
              <span className="font-data text-sm text-ink-3">Page 37</span>
            </div>
            <div aria-hidden className="absolute bottom-0 left-11 top-0 hidden w-px bg-danger/40 sm:block" />
            <ul>
              {PROBLEMS.map((p) => (
                <li key={p.title} className="border-b border-dashed border-line px-5 py-5 last:border-0 sm:pl-16">
                  <h3 className="font-display text-[1.6rem] leading-tight font-bold uppercase">{p.title}</h3>
                  <p className="mt-1 text-ink-2">{p.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
