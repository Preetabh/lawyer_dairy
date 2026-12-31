import { site } from "@/landing/config/site";
import type { Dictionary } from "@/landing/content/types";
import { Icon } from "@/landing/components/ui/Icon";
import { Brand } from "./SiteHeader";

function Column({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <h2 className="text-[15px] font-semibold text-white">{title}</h2>
      <ul className="mt-2 lg:mt-3">
        {links.map((link) => (
          <li key={link.label}>
            <a href={link.href} className="inline-flex min-h-8 items-center text-sm font-medium text-[#b9c0d4] transition-colors hover:text-white">
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter({ dict }: { dict: Dictionary }) {
  const { footer, nav } = dict;
  const social = [
    { icon: "whatsapp", label: "WhatsApp", href: site.links.whatsapp },
    { icon: "instagram", label: "Instagram", href: site.links.instagram },
  ] as const;

  return (
    <footer id="contact" className="bg-deep px-4 pt-11 pb-8 lg:px-6 lg:pt-[76px] lg:pb-9">
      <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-7 lg:grid-cols-4">
        <Column
          title={footer.quickLinks}
          links={[
            { label: nav.home, href: "#top" },
            { label: nav.features, href: "#features" },
            { label: nav.pricing, href: "#pricing" },
            { label: nav.faq, href: "#faq" },
          ]}
        />
        <Column
          title={footer.account}
          links={[
            { label: nav.signIn, href: site.links.signIn },
            { label: footer.joinFree, href: site.links.register },
          ]}
        />
        <Column title={footer.coreFeatures} links={footer.features.map((label) => ({ label, href: "#features" }))} />
        <Column
          title={footer.contact}
          links={[
            { label: site.phoneLabel, href: site.links.phone },
            { label: "WhatsApp", href: site.links.whatsapp },
            { label: "Instagram", href: site.links.instagram },
          ]}
        />
      </div>
      <div className="mx-auto mt-9 grid max-w-[1240px] items-center gap-4 border-t border-white/15 pt-6 text-white lg:mt-14 lg:grid-cols-[1fr_auto_1fr]">
        <p className="text-sm">{footer.tagline}</p>
        <Brand className="text-[19px]" />
        <div className="flex gap-1 lg:justify-end">
          {social.map((item) => (
            <a key={item.label} href={item.href} aria-label={item.label} className="flex size-11 items-center justify-center">
              <Icon name={item.icon} size={22} />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
