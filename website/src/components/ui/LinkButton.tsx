import type { ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";

const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] px-5 font-display text-[1.05rem] font-bold tracking-[0.04em] uppercase transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.98] touch-manipulation";
const variants: Record<Variant, string> = {
  primary: "bg-teal text-on-teal hover:bg-teal-press",
  secondary: "border-2 border-ink/80 text-ink hover:border-teal hover:text-teal",
  ghost: "text-teal hover:bg-teal-tint",
};

export function buttonClass(variant: Variant = "primary", extra = "") {
  return `${base} ${variants[variant]} ${extra}`;
}

/** Real <a> for navigation (keyboard, middle-click and screen readers all work). */
export function LinkButton({ href, children, variant = "primary", className = "" }: { href: string; children: ReactNode; variant?: Variant; className?: string }) {
  return (
    <a href={href} className={buttonClass(variant, className)}>
      {children}
    </a>
  );
}
