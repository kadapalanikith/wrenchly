/** Wordmark + tag glyph (a manila job tag with a punched hole). Text stays real text for accessibility. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg aria-hidden viewBox="0 0 32 32" className="size-7 shrink-0">
        <path d="M4 6a2 2 0 0 1 2-2h16l6 6v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="var(--manila)" />
        <circle cx="10" cy="10" r="2.6" fill="var(--bg)" stroke="var(--manila-edge)" strokeWidth="1.6" />
        <path d="M9 21.5h14M9 17h9" stroke="#172026" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className="font-display text-[1.55rem] leading-none font-bold tracking-[0.01em] uppercase" translate="no">
        Wrenchly
      </span>
    </span>
  );
}
