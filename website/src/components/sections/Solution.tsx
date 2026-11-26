import { BillScreen, CustomerScreen, DashboardScreen, JobScreen, PartsScreen, VoiceReviewScreen } from "@/components/product/screens";
import { ProductShowcase, type ShowcaseTab } from "@/components/showcase/ProductShowcase";

const TABS: ShowcaseTab[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    title: "Know how today is going in three seconds",
    body: "Money collected today by cash and UPI, bikes waiting, working and ready, money due, service reminders and parts running low. Every number comes from your own records.",
    screen: <DashboardScreen />,
    screenLabel: "Wrenchly dashboard with example data",
  },
  {
    id: "customers",
    label: "Customers & bikes",
    title: "Every customer, every bike, every visit",
    body: "Search by name, mobile number or number plate. Each bike keeps its service history, and dues show up on the customer the moment a bill is part-paid.",
    screen: <CustomerScreen />,
    screenLabel: "Customer profile with bikes, money due and visit history, example data",
  },
  {
    id: "jobs",
    label: "Job cards",
    title: "Job cards that look like the tags on your bikes",
    body: "Complaint, parts, labour and the mechanic on one manila tag. Parts come straight from your stock and the estimate adds itself up.",
    screen: <JobScreen />,
    screenLabel: "Job card with progress, parts and labour, example data",
  },
  {
    id: "billing",
    label: "Billing & payments",
    title: "Bills in seconds, payments that add up",
    body: "Discounts, GST tax invoices or a simple bill of supply, part payments by cash or UPI, and a shareable bill link for the customer's WhatsApp.",
    screen: <BillScreen />,
    screenLabel: "Bill with total, payment entry and payment history, example data",
  },
  {
    id: "parts",
    label: "Spare parts",
    title: "Stock that keeps itself up to date",
    body: "Adding a part to a job takes it out of stock, cancelling puts it back. Low-stock parts are flagged before the shelf is empty.",
    screen: <PartsScreen />,
    screenLabel: "Parts and stock list with low-stock flags, example data",
  },
  {
    id: "voice",
    label: "Voice intake",
    badge: "In development",
    title: "Say the job. Check it. Save it.",
    body: "The review screen is built: it shows what was heard, what came from your parts list and what's missing. Live speech-to-text isn't connected yet.",
    screen: <VoiceReviewScreen />,
    screenLabel: "Voice job review screen showing heard values and missing prices, example data",
  },
];

export function Solution() {
  return (
    <section id="product" aria-labelledby="product-title" className="border-b border-line">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-28 lg:px-8">
        <h2 id="product-title" className="max-w-4xl font-display text-[clamp(2.4rem,6vw,4.75rem)] leading-[0.92] font-extrabold uppercase">
          One garage. One workflow. <span className="text-teal">One place to manage it.</span>
        </h2>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-2">
          These are Wrenchly&apos;s real screens, shown with example data. Pick a part of the garage to see how it works.
        </p>
        <div className="mt-14">
          <ProductShowcase tabs={TABS} />
        </div>
      </div>
    </section>
  );
}
