import { site } from "@/landing/config/site";
import type { Dictionary } from "@/landing/content/types";
import { ButtonLink } from "@/landing/components/ui/ButtonLink";
import { Dots, GridFloor, Sparks, Underline } from "@/landing/components/ui/Decor";
import { Illustration } from "@/landing/components/ui/Illustration";

function FloatingCard({ title, note, className, children }: { title: string; note: string; className: string; children: React.ReactNode }) {
  return (
    <div className={`animate-float rounded-2xl bg-white p-[18px] pb-4 shadow-[0_22px_56px_rgba(20,33,61,.11)] ${className}`}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-[11px] text-muted">{note}</p>
      </div>
      {children}
    </div>
  );
}

const feeBars = [14, 22, 18, 31, 35];

function FeeChart({ dict }: { dict: Dictionary }) {
  return (
    <>
      <div className="flex gap-1.5">
        {dict.hero.months.map((month, index) => (
          <div key={month} className="flex flex-1 flex-col items-center gap-1.5">
            <div aria-hidden="true" className="flex h-24 items-end">
              <div
                className={`w-[9px] rounded-full ${index === feeBars.length - 1 ? "bg-accent" : "bg-[#efa585]"}`}
                style={{ height: `${Math.round((feeBars[index] / 36) * 96)}px` }}
              />
            </div>
            <span className="text-[11px] text-muted">{month}</span>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-xs text-muted">{dict.hero.feesCaption}</p>
    </>
  );
}

const listed = [
  { initials: "SS", name: "Sharma v. State", court: "ASJ", tint: "bg-[#dde3f1]" },
  { initials: "VV", name: "Verma v. Verma", court: "Family Court", tint: "bg-[#e9e0f6]" },
  { initials: "GT", name: "Gupta v. Khan", court: "CJM", tint: "bg-[#fbf0cf]" },
  { initials: "RS", name: "Rao v. State", court: "ASJ", tint: "bg-[#fadfd3]" },
];

function TodayList() {
  return (
    <ul>
      {listed.map((item) => (
        <li key={item.initials} className="flex items-center gap-[9px] border-t border-line py-2 text-xs">
          <span aria-hidden="true" className={`flex size-6 items-center justify-center rounded-full text-[9px] font-semibold ${item.tint}`}>
            {item.initials}
          </span>
          <span className="flex-1 font-medium">{item.name}</span>
          <span className="text-[11px] text-muted">{item.court}</span>
        </li>
      ))}
    </ul>
  );
}

export function Hero({ dict }: { dict: Dictionary }) {
  const { hero } = dict;

  return (
    <div className="relative overflow-hidden">
      <GridFloor className="h-[200px] lg:h-[250px]" />
      <div className="relative">
          <div className="flex animate-slide flex-col items-center gap-[18px] px-4 pt-9 text-center sm:gap-[22px] lg:pt-14">
            <div className="relative">
              <Sparks className="-top-7 -left-11 hidden lg:block" />
              <h1 className="max-w-[960px] text-[clamp(2rem,4.6vw,3.625rem)] leading-[1.24] font-bold tracking-[-0.015em]">
                {hero.titleBefore}{" "}
                <span className="relative inline-block text-accent">
                  {hero.titleAccent}
                  <Underline />
                </span>{" "}
                <br className="hidden lg:block" />
                {hero.titleAfter}
              </h1>
            </div>
            <p className="max-w-[600px] text-[15px] leading-[1.7] sm:text-[17px]">{hero.subtitle}</p>
            <div className="mt-1.5 flex flex-col gap-2.5 self-stretch sm:flex-row sm:gap-5 sm:self-center">
              <ButtonLink href={site.links.register} icon="rocket" block>
                {hero.start}
              </ButtonLink>
              <ButtonLink href={site.links.whatsapp} variant="line" icon="whatsapp" block>
                {hero.whatsapp}
              </ButtonLink>
            </div>
            <p className="text-[13px] leading-[1.7] text-muted">{hero.note}</p>
          </div>

          <div className="relative mx-auto mt-8 max-w-[1240px] animate-rise px-4 pb-12 xl:h-[452px] xl:px-0 xl:pb-0">
            <Dots cols={12} rows={8} className="top-32 -left-8 hidden opacity-30 xl:block" />
            <Dots cols={12} rows={8} className="top-56 -right-8 hidden opacity-30 xl:block" />
            <div className="mx-auto max-w-[660px] xl:absolute xl:inset-x-0 xl:bottom-[50px]">
              <Illustration name="hero-chamber-desk" alt={hero.illustrationAlt} className="h-auto w-full" eager />
            </div>
            <div className="mx-auto mt-7 grid max-w-[660px] items-start gap-5 md:grid-cols-2 xl:contents">
              <FloatingCard title={hero.feesTitle} note={hero.sample} className="hidden md:block xl:absolute xl:top-8 xl:left-0 xl:w-[262px]">
                <FeeChart dict={dict} />
              </FloatingCard>
              <FloatingCard title={hero.listTitle} note={hero.sample} className="[animation-delay:.6s] xl:absolute xl:top-[104px] xl:right-0 xl:w-[266px]">
                <TodayList />
              </FloatingCard>
            </div>
          </div>
      </div>
    </div>
  );
}
