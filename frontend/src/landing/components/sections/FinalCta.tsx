import { site } from "@/landing/config/site";
import type { Dictionary } from "@/landing/content/types";
import { ButtonLink } from "@/landing/components/ui/ButtonLink";
import { GridFloor } from "@/landing/components/ui/Decor";
import { Illustration } from "@/landing/components/ui/Illustration";

export function FinalCta({ dict }: { dict: Dictionary }) {
  const { final, hero } = dict;

  return (
    <section aria-labelledby="final-title" className="relative overflow-hidden px-4 pt-5 xl:h-[540px] xl:pt-[30px]">
      <GridFloor className="h-[230px] lg:h-[300px]" />
      <div className="relative flex flex-col items-center gap-5 text-center">
        <h2 id="final-title" className="max-w-[900px] text-[26px] leading-[1.3] font-bold tracking-tight lg:text-[46px]">
          {final.title}
        </h2>
        <p className="text-base leading-[1.7]">{final.text}</p>
        <div className="flex flex-col gap-2.5 self-stretch sm:flex-row sm:gap-5 sm:self-center">
          <ButtonLink href={site.links.register} icon="rocket" block>
            {hero.start}
          </ButtonLink>
          <ButtonLink href={site.links.whatsapp} variant="line" icon="whatsapp" block>
            {hero.whatsapp}
          </ButtonLink>
        </div>
      </div>
      <div className="relative -mb-[3px] mt-6 ml-auto max-w-[310px] xl:absolute xl:right-[90px] xl:-bottom-[3px] xl:mt-0 xl:mb-0 xl:w-[390px] xl:max-w-none">
        <Illustration name="advocate-working" alt={final.illustrationAlt} className="h-auto w-full" />
      </div>
    </section>
  );
}
