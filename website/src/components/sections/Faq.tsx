import { Plus } from "lucide-react";

// Answers describe only what the app actually does today (see docs/IMPLEMENTATION-STATUS.md).
const FAQ = [
  {
    q: "What is Wrenchly?",
    a: "Wrenchly is a garage management app for independent two-wheeler workshops. It keeps customers, bikes, job cards, spare parts, bills, payments and reminders in one place on your phone.",
  },
  {
    q: "Who can use Wrenchly?",
    a: "Garage owners, managers who handle intake and billing, and mechanics. Each person gets their own login with a role: owners see everything, managers handle bills and payments, and mechanics see only the jobs assigned to them.",
  },
  {
    q: "Is Wrenchly designed for two-wheeler garages?",
    a: "Yes, only for two-wheelers. It's built around Indian number plates (including BH-series), common bike and scooter models, and the way independent workshops actually work. It isn't designed for car dealerships or large service centres.",
  },
  {
    q: "Can I manage customers and vehicles?",
    a: "Yes. Add a customer by mobile number, attach their bikes, and see every past visit for a bike. Search works by name, mobile number or number plate, and a returning bike is recognised when you type its plate.",
  },
  {
    q: "Can I create job cards and bills?",
    a: "Yes. A job card holds the complaint, parts, labour and the assigned mechanic, and moves through waiting, working, ready and delivered. When the work is done you create a bill (a GST tax invoice or a simple bill of supply), apply a discount, record cash or UPI payments, including part payments, and share a bill link on WhatsApp.",
  },
  {
    q: "Can I manage spare parts?",
    a: "Yes. Keep a parts list with prices and stock. Parts used on a job are taken out of stock automatically, stock-ins and corrections are recorded, and parts running low are flagged. New garages can start from a list of 20 common two-wheeler parts.",
  },
  {
    q: "Does Wrenchly support voice-assisted intake?",
    a: "It's in development. The screen that lets you check and correct a spoken job before saving is built, but live speech-to-text isn't connected yet, so you can't create jobs by voice today. When it's ready, nothing will be saved without your review.",
  },
  {
    q: "Is Wrenchly available on Android?",
    a: "Wrenchly is built for Android phones first. It's currently in early testing and isn't on the Google Play Store yet. Garages in the early access program will get the app first.",
  },
  {
    q: "How can I get early access?",
    a: "Fill in the early access form on this page with your name, garage, mobile number and city. We'll contact you when we can set your garage up. Pricing hasn't been announced yet.",
  },
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="border-b border-line">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
        <h2 id="faq-title" className="font-display text-[clamp(2.4rem,6vw,4.75rem)] leading-[0.92] font-extrabold uppercase lg:sticky lg:top-28 lg:self-start">
          Questions garages ask
        </h2>
        <div className="divide-y divide-line border-y-2 border-ink">
          {FAQ.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 font-display text-xl font-bold uppercase tracking-[0.01em] sm:text-2xl [&::-webkit-details-marker]:hidden">
                {f.q}
                <Plus aria-hidden className="size-6 shrink-0 text-teal transition-transform duration-200 group-open:rotate-45" />
              </summary>
              <p className="max-w-2xl pb-6 text-lg leading-relaxed text-ink-2">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
