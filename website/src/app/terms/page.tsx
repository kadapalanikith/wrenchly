import type { Metadata } from "next";

import { LegalPage } from "@/components/ui/LegalPage";

export const metadata: Metadata = { title: "Terms", description: "Terms for the Wrenchly website during early access.", alternates: { canonical: "/terms" } };

export default function Terms() {
  return (
    <LegalPage title="Terms">
      <p>
        <strong className="text-ink">Status:</strong> Wrenchly is in early access. Terms of service for the app will be published, after legal review, before it&apos;s generally available.
      </p>
      <h2>This website</h2>
      <p>
        This site describes the Wrenchly app. Screens shown use example data. Features marked &ldquo;in development&rdquo;, such as live voice transcription, aren&apos;t available yet.
      </p>
      <h2>Early access</h2>
      <p>Submitting the early access form doesn&apos;t create an account or a commitment of any kind. We&apos;ll contact you if we can include your garage.</p>
    </LegalPage>
  );
}
