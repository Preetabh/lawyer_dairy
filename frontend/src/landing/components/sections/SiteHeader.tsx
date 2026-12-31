import { useEffect, useState } from "react";
import { site } from "@/landing/config/site";
import type { Dictionary, Locale } from "@/landing/content/types";
import { ButtonLink } from "@/landing/components/ui/ButtonLink";

export function Brand({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 font-bold tracking-tight sm:gap-2.5 ${className}`}>
      <img src="/logo.png" alt="" width={96} height={96} className="size-7 rounded-lg sm:size-[34px]" loading="eager" />
      {site.name}
    </span>
  );
}

function LanguageSwitch({ locale, label }: { locale: Locale; label: string }) {
  const options = [
    { code: "en", href: "/", text: "EN" },
    { code: "hi", href: "/hi/", text: "हिन्दी" },
  ] as const;

  return (
    <nav aria-label={label} className="flex items-center text-[13px] font-medium">
      {options.map((option, index) => (
        <span key={option.code} className="flex items-center">
          {index > 0 ? (
            <span aria-hidden="true" className="text-muted">
              |
            </span>
          ) : null}
          <a
            href={option.href}
            hrefLang={option.code}
            lang={option.code}
            aria-current={locale === option.code ? "page" : undefined}
            className="flex min-h-11 min-w-7 items-center justify-center px-1 aria-[current=page]:font-semibold aria-[current=page]:text-accent"
          >
            {option.text}
          </a>
        </span>
      ))}
    </nav>
  );
}

export function SiteHeader({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    try {
      setHasSession(Boolean(window.localStorage.getItem("nl_token")));
    } catch {
      setHasSession(false);
    }
  }, []);

  const authHref = hasSession ? "/dashboard" : site.links.signIn;
  const authLabel = hasSession
    ? locale === "hi"
      ? "डैशबोर्ड"
      : "Dashboard"
    : dict.nav.signIn;

  const links = [
    { href: "#features", label: dict.nav.features },
    { href: "#pricing", label: dict.nav.pricing },
    { href: "#faq", label: dict.nav.faq },
    { href: "#contact", label: dict.nav.contact },
  ];

  return (
    <header id="top" className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-3 px-4 pt-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-6 lg:pt-7">
      <Brand className="text-[15px] sm:text-[17px] lg:text-xl" />
      <nav aria-label={dict.nav.main} className="hidden gap-8 text-[15px] font-medium lg:flex">
        <a href="#top" className="text-accent">
          {dict.nav.home}
        </a>
        {links.map((link) => (
          <a key={link.href} href={link.href} className="transition-colors hover:text-accent">
            {link.label}
          </a>
        ))}
      </nav>
      <div className="flex items-center gap-3 lg:justify-end lg:gap-5">
        <LanguageSwitch locale={locale} label={dict.nav.language} />
        <a href={authHref} className="flex min-h-11 items-center text-sm font-semibold lg:hidden">
          {authLabel}
        </a>
        <div className="hidden lg:block">
          <ButtonLink href={authHref} variant="line">
            {authLabel}
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}
