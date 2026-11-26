import { SiteFooter } from "@/components/footer/SiteFooter";
import { Hero } from "@/components/hero/Hero";
import { SiteNav } from "@/components/navigation/SiteNav";
import { BuiltFor } from "@/components/sections/BuiltFor";
import { Faq } from "@/components/sections/Faq";
import { Features } from "@/components/sections/Features";
import { FinalCta } from "@/components/sections/FinalCta";
import { Problem } from "@/components/sections/Problem";
import { Solution } from "@/components/sections/Solution";
import { Voice } from "@/components/sections/Voice";
import { Workflow } from "@/components/sections/Workflow";
import { site } from "@/config/site";

// Structured data limited to verifiable facts (no ratings, prices or reviews).
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Wrenchly",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Android",
  description: site.description,
  url: site.url,
};

export default function Home() {
  return (
    <>
      <SiteNav />
      <main id="main">
        <Hero />
        <Problem />
        <Solution />
        <Workflow />
        <Features />
        <BuiltFor />
        <Voice />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
