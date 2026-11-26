import { Reveal } from "@/components/animations/Reveal";

const POINTS = [
  { word: "Simple", text: "Big buttons, plain words, no training manual. If you can use WhatsApp, you can use Wrenchly." },
  { word: "Mobile-first", text: "Runs on the Android phone already in your pocket. No computer, no counter PC." },
  { word: "Two-wheelers only", text: "Number plates, bike models from Splendor to Classic 350, service intervals. Nothing for car showrooms." },
  { word: "Practical billing", text: "GST if you have it, a simple bill if you don't. Cash, UPI and part payments." },
  { word: "Fast intake", text: "Plate keypad, quick job-type chips and returning-bike recognition. No long forms at the counter." },
  { word: "Clear numbers", text: "Today's collection, money due and what's waiting, straight from your own bills and jobs." },
];

export function BuiltFor() {
  return (
    <section aria-labelledby="built-title" className="border-b border-line bg-bg-deep">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-28 lg:px-8">
        <h2 id="built-title" className="font-display text-[clamp(2.4rem,6.5vw,5.25rem)] leading-[0.9] font-extrabold uppercase">
          <span className="block text-ink-3 line-through decoration-teal decoration-[0.08em]">Not built for corporate dealerships.</span>
          <span className="block">Built for your garage.</span>
        </h2>
        <dl className="mt-16 grid border-t-2 border-ink sm:grid-cols-2 lg:grid-cols-3">
          {POINTS.map((p, i) => (
            <Reveal key={p.word} delay={(i % 3) * 0.06} className="border-b border-line py-8 sm:pr-8 lg:[&:nth-child(3n+2)]:px-8 lg:[&:nth-child(3n)]:pl-8">
              <dt className="font-display text-3xl font-extrabold uppercase text-teal">{p.word}</dt>
              <dd className="mt-2 text-lg leading-relaxed text-ink-2">{p.text}</dd>
            </Reveal>
          ))}
        </dl>
        <p className="mt-10 max-w-3xl text-lg text-ink-2">
          Three roles out of the box. <strong className="text-ink">Owners</strong> see everything. <strong className="text-ink">Managers</strong> handle intake, bills and payments. <strong className="text-ink">Mechanics</strong> see only their jobs, without prices unless you allow it.
        </p>
      </div>
    </section>
  );
}
