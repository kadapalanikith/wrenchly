"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Logo } from "@/components/ui/Logo";
import { buttonClass } from "@/components/ui/LinkButton";
import { site } from "@/config/site";

import { ThemeSwitcher } from "./ThemeSwitcher";

export function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const firstLink = useRef<HTMLAnchorElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    firstLink.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300 ${
        scrolled || open ? "border-b border-line bg-bg/92 backdrop-blur-md" : "border-b border-transparent"
      }`}
    >
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <a href="#top" className="rounded-md text-ink" aria-label="Wrenchly home">
          <Logo />
        </a>
        <ul className="ml-4 hidden items-center gap-1 md:flex">
          {site.nav.map((n) => (
            <li key={n.href}>
              <a href={n.href} className="rounded-md px-3 py-2 text-[0.95rem] font-medium text-ink-2 transition-colors hover:text-ink">
                {n.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden sm:block">
            <ThemeSwitcher />
          </div>
          <div className="hidden md:block">
            <a href="#early-access" className={buttonClass("primary", "min-h-11 px-4 text-[0.95rem]")}>
              Get early access
            </a>
          </div>
          <button
            ref={toggle}
            type="button"
            className="flex size-11 items-center justify-center rounded-md text-ink md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X aria-hidden className="size-6" /> : <Menu aria-hidden className="size-6" />}
          </button>
        </div>
      </nav>
      {open ? (
        <div id="mobile-menu" className="h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-line bg-bg px-4 pb-8 md:hidden">
          <ul className="divide-y divide-line">
            {site.nav.map((n, i) => (
              <li key={n.href}>
                <a
                  ref={i === 0 ? firstLink : undefined}
                  href={n.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-16 items-center font-display text-3xl font-bold uppercase tracking-[0.02em]"
                >
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
          <a href="#early-access" onClick={() => setOpen(false)} className={buttonClass("primary", "mt-6 w-full")}>
            Get early access
          </a>
          <div className="mt-8 flex items-center justify-between">
            <span className="text-sm text-ink-2">Appearance</span>
            <ThemeSwitcher />
          </div>
        </div>
      ) : null}
    </header>
  );
}
