import Link from "next/link";
import type { ReactNode } from "react";

import { SiteFooter } from "@/components/footer/SiteFooter";
import { Logo } from "@/components/ui/Logo";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-6">
          <Link href="/" aria-label="Wrenchly home"><Logo /></Link>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-display text-5xl font-extrabold uppercase">{title}</h1>
        <div className="mt-8 space-y-5 text-lg leading-relaxed text-ink-2 [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:uppercase [&_h2]:text-ink">
          {children}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
