"use client";

import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import type { Dictionary } from "@/landing/content/types";

export function Faq({ text }: { text: Dictionary["faq"] }) {
  const [open, setOpen] = useState(0);
  const reduceMotion = useReducedMotion();

  return (
    <section id="faq" aria-labelledby="faq-title" className="px-4 pb-[52px] lg:px-6 lg:pb-24">
      <div className="mx-auto max-w-[1040px]">
        <h2 id="faq-title" className="text-center text-[26px] leading-[1.3] font-semibold tracking-tight lg:text-[32px]">
          {text.title}
        </h2>
        <div className="mt-[18px] lg:mt-10">
          {text.items.map((item, index) => {
            const isOpen = open === index;
            return (
              <div key={item.question} className={`border-b ${isOpen ? "border-accent" : "border-[#f3d9cc]"}`}>
                <h3>
                  <button
                    type="button"
                    id={`faq-question-${index}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${index}`}
                    onClick={() => setOpen(isOpen ? -1 : index)}
                    className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-4 px-1 py-[18px] text-left text-[15px] font-medium lg:py-7 lg:text-lg"
                  >
                    <span>{item.question}</span>
                    <span aria-hidden="true" className={`text-[28px] leading-none font-normal ${isOpen ? "text-accent" : ""}`}>
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                </h3>
                <m.div
                  id={`faq-answer-${index}`}
                  role="region"
                  aria-labelledby={`faq-question-${index}`}
                  {...(!isOpen ? ({ inert: "" } as Record<string, string>) : {})}
                  initial={false}
                  animate={isOpen ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
                  transition={reduceMotion ? { duration: 0 } : undefined}
                  className="overflow-hidden"
                >
                  <p className="pr-10 pb-[22px] pl-1 text-sm leading-[1.7] text-muted">{item.answer}</p>
                </m.div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
