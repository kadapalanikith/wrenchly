// Public, build-time configuration. Contact details are never hard-coded: set them in .env.local.
// Unset values are hidden on the site rather than replaced with invented details.

export const site = {
  name: "Wrenchly",
  tagline: "The smarter way to run your garage.",
  description:
    "Wrenchly is a mobile-first garage management app for independent two-wheeler repair workshops in India: customers, bikes, job cards, spare parts, bills and reminders in one place.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  contact: {
    email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || null,
    phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || null,
    whatsapp: process.env.NEXT_PUBLIC_CONTACT_WHATSAPP || null, // digits incl. country code, e.g. 9198xxxxxxxx
  },
  nav: [
    { href: "#product", label: "Product" },
    { href: "#features", label: "Features" },
    { href: "#how-it-works", label: "How it works" },
    { href: "#faq", label: "FAQ" },
  ],
} as const;
