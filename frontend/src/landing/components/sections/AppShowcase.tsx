import { CaseRegister } from "@/landing/components/screens/CaseRegister";
import { DayBoard } from "@/landing/components/screens/DayBoard";
import { FeeLedger } from "@/landing/components/screens/FeeLedger";
import { ButtonLink } from "@/landing/components/ui/ButtonLink";
import { Dots, Sparks } from "@/landing/components/ui/Decor";
import { Reveal } from "@/landing/components/ui/Reveal";
import { site } from "@/landing/config/site";
import type { Dictionary } from "@/landing/content/types";

/** Three overlapping screens. Purely decorative, so inert and hidden from assistive technology. */
function PhoneCluster({ dict }: { dict: Dictionary }) {
  const text = dict.screens;
  return (
    <div {...({ inert: "" } as Record<string, string>)} aria-hidden="true" className="h-[274px] w-[254px] shrink-0 min-[390px]:h-[346px] min-[390px]:w-[320px] lg:h-[508px] lg:w-[470px]">
      <div className="relative h-[508px] w-[470px] origin-top-left scale-[.54] min-[390px]:scale-[.68] lg:scale-100">
        <div className="absolute top-[34px] left-0 origin-top-left scale-[.74]">
          <CaseRegister text={text} />
        </div>
        <div className="absolute top-[34px] left-[254px] origin-top-left scale-[.74]">
          <FeeLedger text={text} />
        </div>
        <div className="absolute top-0 left-[118px] z-10 origin-top-left scale-[.86]">
          <DayBoard text={text} />
        </div>
      </div>
    </div>
  );
}

export function AppShowcase({ dict }: { dict: Dictionary }) {
  const { appCard } = dict;

  return (
    <section aria-labelledby="app-title" className="px-3 pb-[52px] lg:px-6 lg:pb-20">
      <Reveal>
        <div className="relative mx-auto max-w-[1240px] overflow-hidden rounded-[26px] bg-ink px-5 py-9 text-white lg:rounded-[36px] lg:px-12 lg:py-[60px] xl:px-20">
          <Dots cols={14} rows={8} className="top-12 left-10 hidden opacity-40 lg:block" />
          <Dots cols={14} rows={8} className="right-1.5 bottom-5 hidden opacity-40 lg:block" />
          <div className="relative flex flex-col-reverse items-center gap-[30px] lg:flex-row lg:gap-10 xl:gap-[70px]">
            <PhoneCluster dict={dict} />
            <div className="relative flex flex-1 flex-col items-center gap-[18px] text-center">
              <Sparks className="-top-9 right-1.5 hidden xl:block" />
              <h2 id="app-title" className="text-[26px] leading-[1.3] font-semibold tracking-tight lg:text-4xl">
                {appCard.title}
              </h2>
              <p className="max-w-[440px] text-[15px] leading-[1.7] text-on-dark">{appCard.text}</p>
              <ButtonLink href={site.links.signIn} variant="onDark" icon="phone">
                {appCard.button}
              </ButtonLink>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
