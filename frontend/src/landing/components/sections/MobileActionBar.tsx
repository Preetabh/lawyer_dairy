import { site } from "@/landing/config/site";
import type { Dictionary } from "@/landing/content/types";
import { ButtonLink } from "@/landing/components/ui/ButtonLink";

/** Keeps the two main actions within thumb reach on phones. */
export function MobileActionBar({ dict }: { dict: Dictionary }) {
  return (
    <aside
      aria-label={dict.mobileBar.label}
      className="sticky bottom-0 z-30 flex gap-1.5 border-t border-line bg-white px-4 pt-2.5 pb-[max(6px,env(safe-area-inset-bottom))] md:hidden"
    >
      <ButtonLink href={site.links.register} compact className="flex-1">
        {dict.hero.start}
      </ButtonLink>
      <ButtonLink href={site.links.whatsapp} variant="line" icon="whatsapp" compact>
        {dict.mobileBar.chat}
      </ButtonLink>
    </aside>
  );
}
