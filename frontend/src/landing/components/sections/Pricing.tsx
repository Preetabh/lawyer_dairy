import { buildPlanWhatsAppUrl, plans, planMath } from "@/landing/config/site";
import type { Dictionary, Locale } from "@/landing/content/types";
import { Reveal } from "@/landing/components/ui/Reveal";

export function Pricing({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const { pricing } = dict;

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="px-4 pt-2 pb-[52px] lg:px-6 lg:pt-5 lg:pb-[92px]">
      <Reveal>
        <div className="mx-auto max-w-[1040px]">
          <h2 id="pricing-title" className="text-center text-[26px] leading-[1.3] font-semibold tracking-tight lg:text-[40px]">
            {pricing.title}
          </h2>
          <p className="mx-auto mt-3 max-w-[620px] text-center text-[15px] leading-[1.7] text-muted">{pricing.subtitle}</p>
          <ul className="mt-[26px] grid grid-cols-2 gap-3.5 lg:mt-11 lg:grid-cols-4 lg:gap-[22px]">
            {plans.map((plan) => {
              const { perMonth, isExact, saving } = planMath(plan);
              const name = pricing.planNames[plan.months];
              const note = saving > 0 ? pricing.saving(saving) : pricing.monthly;
              const whatsappUrl = buildPlanWhatsAppUrl({
                name,
                price: plan.price,
                months: plan.months,
                perMonth,
                isExact,
                saving,
                bestValue: plan.featured,
                locale,
              });
              return (
                <li key={plan.months} className="relative flex">
                  {plan.featured ? (
                    <span aria-hidden="true" className="absolute inset-0 translate-x-1.5 translate-y-[7px] rounded-[20px] border-[1.5px] border-accent" />
                  ) : null}
                  <div
                    className={`relative flex flex-1 flex-col rounded-[20px] border-[1.5px] bg-white p-4 lg:p-[26px] ${plan.featured ? "border-accent" : "border-[#d9dde7]"}`}
                  >
                    <h3 className={`text-[15px] font-semibold ${plan.featured ? "text-accent" : ""}`}>{name}</h3>
                    <p className="text-3xl leading-[1.3] font-bold tabular-nums lg:text-[44px]">₹{plan.price}</p>
                    <p className="text-[13px] leading-[1.7] text-muted">{pricing.perMonth(perMonth, isExact)}</p>
                    <p className="text-[13px] leading-[1.7] font-semibold">
                      {note}
                      {plan.featured ? `, ${pricing.bestValue}` : ""}
                    </p>
                    <div className="mt-auto pt-4">
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={pricing.chooseLabel(name)}
                        className="flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-ink text-sm font-medium transition-colors hover:bg-ink hover:text-white"
                      >
                        {pricing.choose}
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}
