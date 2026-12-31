"use client";

import * as m from "motion/react-m";
import { useRef, useState } from "react";
import { AddSheet } from "@/landing/components/screens/AddSheet";
import { CaseRegister } from "@/landing/components/screens/CaseRegister";
import { DayBoard } from "@/landing/components/screens/DayBoard";
import { FeeLedger } from "@/landing/components/screens/FeeLedger";
import { Crosses } from "@/landing/components/ui/Decor";
import { Icon, type IconName } from "@/landing/components/ui/Icon";
import type { Dictionary, ScreenText } from "@/landing/content/types";

const moduleIcons: IconName[][] = [
  ["calendar", "arrowUpRight", "print"],
  ["folder", "file", "search"],
  ["rupee", "check", "whatsapp"],
  ["plus", "gavel", "bell"],
];
const screens = [DayBoard, CaseRegister, FeeLedger, AddSheet];

type Props = { text: Dictionary["features"]; screenText: ScreenText };

/** Floating card beside each screen on wide displays. */
function SideCard({ index, text }: { index: number; text: Dictionary["features"] }) {
  const title = [text.causeList.title, text.documents.title, text.reminderMessage.title, text.reminder.title][index];
  return (
    <div className="absolute top-[150px] right-11 hidden w-[262px] rounded-2xl bg-white p-4 shadow-[0_20px_44px_rgba(20,33,61,.16)] xl:block">
      <p className="mb-2 text-[13px] font-semibold">{title}</p>
      {index === 0 ? (
        <ul>
          {["Sharma v. State", "Verma v. Verma", "Rao v. State"].map((name, row) => (
            <li key={name} className="flex justify-between border-t border-line py-1.5 text-[11px]">
              <span>{name}</span>
              <span className="text-muted">{text.causeList.rows[row]}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {index === 1 ? (
        <ul>
          {text.documents.items.map((item) => (
            <li key={item} className="flex items-center gap-2 border-t border-line py-2 text-[11px]">
              <Icon name="file" size={16} className="text-accent" />
              {item}
            </li>
          ))}
        </ul>
      ) : null}
      {index === 2 ? (
        <p className="rounded-[4px_14px_14px_14px] bg-[#e7f6ea] px-3 py-2.5 text-xs leading-[1.55]">{text.reminderMessage.text}</p>
      ) : null}
      {index === 3 ? (
        <>
          <p className="text-xs font-medium">{text.reminder.task}</p>
          <p className="mt-1 text-[11px] font-semibold text-accent">{text.reminder.when}</p>
        </>
      ) : null}
    </div>
  );
}

function ArrowButton({ label, icon, filled, onClick }: { label: string; icon: IconName; filled?: boolean; onClick: () => void }) {
  return (
    <span className="relative inline-flex">
      <span
        aria-hidden="true"
        className={`absolute inset-0 translate-x-[3px] translate-y-1 rounded-full border-[1.5px] ${filled ? "border-accent" : "border-[#c9cdd8]"}`}
      />
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className={`relative flex size-[52px] cursor-pointer items-center justify-center rounded-full border-[1.5px] ${filled ? "border-accent bg-accent text-white" : "border-[#c9cdd8] bg-white"}`}
      >
        <Icon name={icon} size={20} />
      </button>
    </span>
  );
}

export function Features({ text, screenText }: Props) {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = text.modules.length;
  const wrap = (index: number) => (index + count) % count;

  /** Arrow, Home and End keys move between tabs (WAI-ARIA tabs pattern). */
  function onTabKeyDown(event: React.KeyboardEvent) {
    const target = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: count - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setActive(wrap(target));
    tabRefs.current[wrap(target)]?.focus();
  }

  const [titleStart, titleEnd] = splitAtComma(text.title);

  return (
    <section id="features" aria-labelledby="features-title" className="relative overflow-hidden px-4 py-[52px] lg:px-6 lg:py-[92px]">
      <Crosses className="top-20 right-20 hidden opacity-15 lg:block" />
      <div className="relative mx-auto max-w-[1240px]">
        <h2 id="features-title" className="text-center text-[26px] leading-[1.3] font-semibold tracking-tight lg:text-[40px]">
          {titleStart} <br className="hidden lg:block" />
          {titleEnd}
        </h2>

        <div role="tablist" aria-label={text.tabsLabel} onKeyDown={onTabKeyDown} className="mt-7 flex flex-wrap gap-2 lg:mt-[52px]">
          {text.modules.map((module, index) => (
            <button
              key={module.name}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`feature-tab-${index}`}
              aria-selected={active === index}
              aria-controls={`feature-panel-${index}`}
              tabIndex={active === index ? 0 : -1}
              onClick={() => setActive(index)}
              className="min-h-11 cursor-pointer rounded-full border-[1.5px] border-[#d9dde7] bg-white px-3.5 text-sm font-medium transition-colors aria-selected:border-accent aria-selected:bg-accent aria-selected:text-white sm:px-[22px]"
            >
              {module.name}
            </button>
          ))}
        </div>

        {text.modules.map((module, index) => {
          const Screen = screens[index];
          const isSheet = index === count - 1;
          return (
            <m.div
              key={module.name}
              role="tabpanel"
              id={`feature-panel-${index}`}
              aria-labelledby={`feature-tab-${index}`}
              hidden={active !== index}
              initial={false}
              animate={active === index ? "shown" : "hidden"}
              variants={{ shown: { opacity: 1, y: 0 }, hidden: { opacity: 0, y: 8 } }}
              className="mt-3.5 lg:mt-5"
            >
              <div className="lg:flex lg:items-start lg:gap-10 xl:gap-14">
                <ul className="min-w-0 flex-1">
                  {module.items.map((item, itemIndex) => (
                    <li key={item.title} className="border-b border-line py-[18px] lg:py-[22px]">
                      <h3 className="mb-1.5 flex items-center gap-3 text-[17px] font-semibold lg:text-xl">
                        <Icon name={moduleIcons[index][itemIndex]} size={21} className="shrink-0 text-accent" />
                        {item.title}
                      </h3>
                      <p className="text-sm leading-[1.7] text-muted">{item.text}</p>
                    </li>
                  ))}
                </ul>
                <div
                  className={`relative mt-6 flex h-[520px] justify-center overflow-hidden rounded-3xl bg-soft lg:mt-0 lg:h-[540px] lg:w-[420px] lg:shrink-0 lg:rounded-[28px] xl:w-[730px] xl:justify-start ${isSheet ? "items-end" : "items-start"}`}
                >
                  <div className={`xl:ml-[90px] ${isSheet ? "mb-6" : "mt-6 lg:mt-9"} max-[339px]:[zoom:0.9]`}>
                    <Screen text={screenText} />
                  </div>
                  <SideCard index={index} text={text} />
                </div>
              </div>
            </m.div>
          );
        })}

        <div className="mt-7 flex items-center justify-between gap-4 lg:mt-10">
          <p aria-live="polite" className="text-[15px] tabular-nums">
            {active + 1}/{count}
          </p>
          <div className="flex gap-4">
            <ArrowButton label={text.previous} icon="chevronLeft" onClick={() => setActive(wrap(active - 1))} />
            <ArrowButton label={text.next} icon="chevronRight" filled onClick={() => setActive(wrap(active + 1))} />
          </div>
        </div>
        <div aria-hidden="true" className="mt-3.5 h-1 rounded-full bg-line">
          <div
            className="h-1 rounded-full bg-accent transition-[width] duration-[400ms] ease-soft"
            style={{ width: `${((active + 1) / count) * 100}%` }}
          />
        </div>
      </div>
    </section>
  );
}

/** Puts the second clause of the heading on its own line on wide screens. */
function splitAtComma(title: string): [string, string] {
  const at = title.indexOf(",") + 1;
  return [title.slice(0, at), title.slice(at).trim()];
}
