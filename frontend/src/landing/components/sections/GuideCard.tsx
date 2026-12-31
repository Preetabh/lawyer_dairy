import { site } from "@/landing/config/site";
import type { Dictionary } from "@/landing/content/types";
import { ButtonLink } from "@/landing/components/ui/ButtonLink";
import { Dots, Sparks } from "@/landing/components/ui/Decor";
import { Illustration } from "@/landing/components/ui/Illustration";
import { Reveal } from "@/landing/components/ui/Reveal";

export function GuideCard({ dict }: { dict: Dictionary }) {
  const { guide } = dict;

  return (
    <section aria-labelledby="guide-title" className="px-3 pb-[52px] lg:px-6 lg:pb-20">
      <Reveal>
        <div className="relative mx-auto max-w-[1240px] overflow-hidden rounded-[26px] bg-ink px-6 py-9 text-white lg:rounded-[36px] lg:px-12 lg:py-20 xl:px-[90px]">
          <Dots cols={12} rows={7} className="top-10 left-12 hidden opacity-40 lg:block" />
          <Dots cols={12} rows={7} className="right-8 bottom-8 hidden opacity-40 lg:block" />
          <div className="relative flex flex-col items-center gap-10 lg:flex-row lg:gap-16 xl:gap-[90px]">
            <div className="relative w-full max-w-[470px] lg:shrink-0 lg:basis-[44%]">
              <span aria-hidden="true" className="absolute inset-0 translate-x-3 translate-y-3.5 rounded-[22px] border-2 border-accent lg:translate-x-[22px] lg:translate-y-5" />
              <div className="relative flex h-[270px] items-end justify-center rounded-[22px] bg-white p-5 lg:h-[390px]">
                <Illustration name="advocate-import" alt={guide.illustrationAlt} className="h-full w-auto max-w-full" />
              </div>
            </div>
            <div className="relative flex flex-1 flex-col items-center gap-[18px] text-center">
              <Sparks className="-top-14 -right-6 hidden xl:block" />
              <h2 id="guide-title" className="text-[26px] leading-[1.3] font-semibold tracking-tight lg:text-4xl">
                {guide.title}
              </h2>
              <p className="max-w-[420px] text-[15px] leading-[1.7] text-on-dark">{guide.text}</p>
              <ButtonLink href={site.links.whatsapp} variant="onDark" icon="whatsapp">
                {guide.button}
              </ButtonLink>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
