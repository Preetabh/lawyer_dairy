"use client";

import { useState } from "react";
import type { ScreenText } from "@/landing/content/types";
import { Icon } from "@/landing/components/ui/Icon";
import { AppCard, Avatar, EmptyState, RoundIcon, StatusPill } from "./parts";
import { Phone } from "./Phone";

type Filter = keyof ScreenText["filters"];
const filterOrder: Filter[] = ["all", "active", "adjourned", "stay", "disposed"];

export function CaseRegister({ text }: { text: ScreenText }) {
  const [filter, setFilter] = useState<Filter>("all");
  const { dates, filters } = text;

  const cases: { initial: string; title: string; caseNo: string; status: string; date: string; in: Filter[] }[] = [
    { initial: "S", title: "Sharma v. State", caseNo: "ASJ · CASE-0412/2026", status: text.today, date: dates.d31Dec, in: ["all", "active"] },
    { initial: "V", title: "Verma v. Verma", caseNo: "Family Court · CASE-0177/2025", status: text.today, date: dates.d31Dec, in: ["all", "active"] },
    { initial: "G", title: "Gupta Traders v. Khan", caseNo: "CJM · CASE-0290/2026", status: filters.adjourned, date: dates.d1Jan, in: ["all", "adjourned"] },
    { initial: "M", title: "Mehta v. Mehta", caseNo: "Civil Judge · CASE-0051/2024", status: filters.disposed, date: dates.d9Dec, in: ["disposed"] },
  ];
  const visible = cases.filter((item) => item.in.includes(filter));

  const header = (
    <>
      <span>
        <span className="block text-[17px] font-bold">{text.casesTitle}</span>
        <span className="block text-[11px]">{text.casesCount}</span>
      </span>
      <span className="flex gap-1.5">
        <RoundIcon icon="search" dark />
        <RoundIcon icon="sliders" dark />
        <RoundIcon icon="more" dark />
      </span>
    </>
  );

  return (
    <Phone label={text.labels.cases} header={header} activeTab={1}>
      <div className="p-2.5">
        <div role="group" aria-label={text.labels.caseFilter} className="mb-2.5 flex gap-1">
          {filterOrder.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className="min-h-9 flex-auto cursor-pointer rounded-full border border-app-line bg-white px-1.5 text-[10px] font-semibold text-app-gray aria-pressed:border-app-navy aria-pressed:bg-app-navy aria-pressed:text-white"
            >
              {filters[key]}
            </button>
          ))}
        </div>

        {visible.length === 0 ? <EmptyState>{text.noCases}</EmptyState> : null}
        {visible.map((item) => (
          <AppCard key={item.caseNo} className="mb-2">
            <div className="flex items-center gap-[9px]">
              <Avatar initials={item.initial} tone="amber" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-app-navy">{item.title}</p>
                <p className="text-[11px] text-app-gray">{item.caseNo}</p>
              </div>
              <RoundIcon icon="arrowUpRight" size={28} />
            </div>
            <div className="mt-2 flex items-center justify-between">
              <StatusPill tone="amber">{item.status}</StatusPill>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-app-navy">
                <Icon name="calendar" size={13} />
                {item.date}
              </span>
            </div>
          </AppCard>
        ))}
      </div>
    </Phone>
  );
}
