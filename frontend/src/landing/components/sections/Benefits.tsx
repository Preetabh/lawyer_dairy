import type { Dictionary } from "@/landing/content/types";
import { Crosses } from "@/landing/components/ui/Decor";
import { Illustration } from "@/landing/components/ui/Illustration";
import { Reveal } from "@/landing/components/ui/Reveal";

const art = [
  { name: "icon-free-month", size: "w-24" },
  { name: "icon-team", size: "w-32" },
  { name: "icon-backup", size: "w-[88px]" },
] as const;

function Ring() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className="absolute inset-0 text-white/30">
      <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
        <path d="M100 8C160 4 196 52 192 104 188 160 142 194 94 190 42 186 6 146 10 96 14 48 52 14 108 14" />
        <path d="M62 20C120 -2 186 34 188 98 190 150 154 182 112 188" />
      </g>
    </svg>
  );
}

export function Benefits({ dict }: { dict: Dictionary }) {
  return (
    <section aria-labelledby="benefits-title" className="relative overflow-hidden bg-ink px-4 py-[52px] text-white lg:py-[84px]">
      <Crosses className="top-3.5 left-10 hidden opacity-50 lg:block" />
      <Reveal>
        <div className="relative mx-auto max-w-[1100px]">
          <h2 id="benefits-title" className="text-center text-[26px] leading-[1.3] font-semibold tracking-tight lg:text-4xl">
            {dict.benefits.title}
          </h2>
          <ul className="mt-8 grid gap-10 md:grid-cols-3 md:gap-8 lg:mt-12 lg:gap-12">
            {dict.benefits.items.map((item, index) => (
              <li key={item.title} className="flex flex-col items-center gap-4 text-center">
                <div className="relative size-[200px]">
                  <Ring />
                  <div className="absolute top-6 left-6 flex size-[152px] items-center justify-center rounded-full bg-white">
                    <Illustration name={art[index].name} alt={item.alt} className={`h-auto ${art[index].size}`} />
                  </div>
                </div>
                <h3 className="mt-2 text-[22px] font-semibold">{item.title}</h3>
                <p className="max-w-[320px] text-[15px] leading-[1.7] text-on-dark">{item.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}
