import Link from "next/link";

import { Logo } from "@/components/ui/Logo";
import { site } from "@/config/site";

export function SiteFooter() {
  const { email, phone, whatsapp } = site.contact;
  const hasContact = Boolean(email || phone || whatsapp);
  return (
    <footer className="bg-bg">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-ink-2">{site.tagline}</p>
          <p className="mt-2 max-w-xs text-sm text-ink-3">Garage management for independent two-wheeler workshops in India.</p>
        </div>
        <nav aria-label="Footer">
          <h2 className="font-display text-lg font-bold uppercase tracking-[0.06em]">Product</h2>
          <ul className="mt-3 space-y-2 text-ink-2">
            {site.nav.map((n) => (
              <li key={n.href}><Link className="hover:text-teal" href={`/${n.href}`}>{n.label}</Link></li>
            ))}
            <li><Link className="hover:text-teal" href="/#early-access">Early access</Link></li>
          </ul>
        </nav>
        <div>
          <h2 className="font-display text-lg font-bold uppercase tracking-[0.06em]">Contact</h2>
          <ul className="mt-3 space-y-2 text-ink-2">
            {email ? <li><a className="hover:text-teal" href={`mailto:${email}`}>{email}</a></li> : null}
            {phone ? <li><a className="hover:text-teal" href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a></li> : null}
            {whatsapp ? <li><a className="hover:text-teal" href={`https://wa.me/${whatsapp}`} rel="noopener noreferrer" target="_blank">WhatsApp</a></li> : null}
            {!hasContact ? <li><Link className="hover:text-teal" href="/#early-access">Use the early access form</Link></li> : null}
            <li><Link className="hover:text-teal" href="/privacy">Privacy</Link></li>
            <li><Link className="hover:text-teal" href="/terms">Terms</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-4 py-6 text-sm text-ink-3 sm:px-6 lg:px-8">© {new Date().getFullYear()} Wrenchly. All rights reserved.</p>
      </div>
    </footer>
  );
}
