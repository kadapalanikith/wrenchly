import type { ReactNode } from "react";

/**
 * Android-style device frame around a faithful rendering of a Wrenchly screen.
 * Screens are drawn at a fixed 300 x 620 CSS px canvas and scale with the frame width.
 */
export function PhoneFrame({ children, label, className = "" }: { children: ReactNode; label: string; className?: string }) {
  return (
    <figure className={`relative mx-auto w-[300px] max-w-full ${className}`} aria-label={label}>
      <div className="rounded-[2.6rem] bg-phone-body p-[10px] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.55)] ring-1 ring-black/10">
        <div className="relative h-[620px] overflow-hidden rounded-[2rem] bg-phone-screen">
          <div aria-hidden className="absolute left-1/2 top-2.5 z-10 size-2.5 -translate-x-1/2 rounded-full bg-black/70" />
          <div className="h-full pt-6">{children}</div>
        </div>
      </div>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}
