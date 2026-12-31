import { plans, site } from "@/landing/config/site";
import { PwaRegister } from "@/components/PwaManager";
import { en } from "@/landing/content/en";
import { hi } from "@/landing/content/hi";
import type { Dictionary, Locale } from "@/landing/content/types";
import { AppShowcase } from "./sections/AppShowcase";
import { Benefits } from "./sections/Benefits";
import { Faq } from "./sections/Faq";
import { Features } from "./sections/Features";
import { FinalCta } from "./sections/FinalCta";
import { FreeSlotsBanner } from "./sections/FreeSlotsBanner";
import { GuideCard } from "./sections/GuideCard";
import { Hero } from "./sections/Hero";
import { MobileActionBar } from "./sections/MobileActionBar";
import { Pricing } from "./sections/Pricing";
import { SiteFooter } from "./sections/SiteFooter";
import { SiteHeader } from "./sections/SiteHeader";
import { MotionProvider } from "./ui/MotionProvider";

/** Structured data for search engines. Only facts shown on the page; no ratings are claimed. */
function structuredData(dict: Dictionary, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: site.name,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: locale,
    description: dict.meta.description,
    url: locale === "en" ? `${site.url}/` : `${site.url}/${locale}/`,
    publisher: { "@type": "Organization", name: "DigentTech" },
    offers: plans.map((plan) => ({
      "@type": "Offer",
      name: dict.pricing.planNames[plan.months],
      price: plan.price,
      priceCurrency: "INR",
    })),
  };
}

export function LandingPage({ dict: dictProp, locale }: { dict?: Dictionary; locale: Locale }) {
  const dict = dictProp ?? (locale === "hi" ? hi : en);
  return (
    <MotionProvider>
      <PwaRegister />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(dict, locale)).replace(/</g, "\\u003c") }}
      />
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-sm focus:text-white"
      >
        {dict.nav.skip}
      </a>
      <FreeSlotsBanner locale={locale} />
      <SiteHeader dict={dict} locale={locale} />
      <main id="content" tabIndex={-1} className="outline-none">
        <Hero dict={dict} />
        <Benefits dict={dict} />
        <Features text={dict.features} screenText={dict.screens} />
        <Pricing dict={dict} locale={locale} />
        <GuideCard dict={dict} />
        <Faq text={dict.faq} />
        <AppShowcase dict={dict} />
        <FinalCta dict={dict} />
      </main>
      <SiteFooter dict={dict} />
      <MobileActionBar dict={dict} />
    </MotionProvider>
  );
}
