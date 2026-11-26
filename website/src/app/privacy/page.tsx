import type { Metadata } from "next";

import { LegalPage } from "@/components/ui/LegalPage";

export const metadata: Metadata = { title: "Privacy", description: "How the Wrenchly website handles early access details.", alternates: { canonical: "/privacy" } };

// Factual description of what this website does. A full privacy policy needs legal review before launch.
export default function Privacy() {
  return (
    <LegalPage title="Privacy">
      <p>
        <strong className="text-ink">Status:</strong> this is a plain-language note about the Wrenchly website during early access. A complete privacy policy is being prepared and will replace this page before public launch.
      </p>
      <h2>What the early access form collects</h2>
      <p>Your name, garage name, mobile number, town or city, and optionally the number of service bays.</p>
      <h2>What it&apos;s used for</h2>
      <p>To contact you about trying Wrenchly in your garage.</p>
      <h2>Appearance setting</h2>
      <p>If you choose Light or Dark, that choice is saved in your browser&apos;s local storage so the site remembers it. It never leaves your device.</p>
      <h2>Questions or removal</h2>
      <p>To ask what we hold about you or to have it removed, contact us using the details in the footer.</p>
    </LegalPage>
  );
}
