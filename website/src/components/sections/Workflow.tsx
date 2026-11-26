import { BillScreen, JobScreen, PlateEntryScreen } from "@/components/product/screens";
import { HowItWorks, type WorkflowStep } from "@/components/workflow/HowItWorks";

const STEPS: WorkflowStep[] = [
  {
    key: "register",
    verb: "Register",
    title: "Record the customer and the bike",
    body: "Tap the state code and type the plate on a big keypad. A bike you've seen before shows up with its owner; a new one takes a model and a mobile number.",
    screen: <PlateEntryScreen />,
    screenLabel: "New job: number plate keypad recognising a returning bike, example data",
  },
  {
    key: "create",
    verb: "Create job",
    title: "Issues, parts and labour on one card",
    body: "Pick the job type, note the complaint, assign a mechanic, add parts from stock and labour. The estimate is worked out for you.",
    screen: <JobScreen status="open" />,
    screenLabel: "New job card waiting to start, example data",
  },
  {
    key: "track",
    verb: "Track repair",
    title: "Waiting, working, ready",
    body: "Mechanics see only their jobs and tick work off as they go. Mark the bike ready and send the customer a message from your own WhatsApp.",
    screen: <JobScreen status="in_progress" />,
    screenLabel: "Job card in progress with work items ticked, example data",
  },
  {
    key: "bill",
    verb: "Generate bill",
    title: "Bill, payment, done",
    body: "Create the bill, take cash or UPI (all at once or in parts) and send the bill link. A service reminder is set for the next visit.",
    screen: <BillScreen />,
    screenLabel: "Bill with part payment recorded, example data",
  },
];

export function Workflow() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="border-b border-line bg-bg-deep">
      <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 md:pt-28 lg:px-8">
        <h2 id="how-title" className="max-w-4xl font-display text-[clamp(2.4rem,6vw,4.75rem)] leading-[0.92] font-extrabold uppercase">
          From customer arrival to vehicle delivery.
        </h2>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-2">Four steps, the same way every time, for every bike that comes through your shutter.</p>
      </div>
      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <HowItWorks steps={STEPS} />
      </div>
    </section>
  );
}
