"use client";

import { useState } from "react";
import type { ScreenText } from "@/landing/content/types";
import { Icon } from "@/landing/components/ui/Icon";
import { AppCard, Avatar, DateHeader, EmptyState, RoundIcon, StatusPill } from "./parts";
import { Phone } from "./Phone";

type Hearing = { initials: string; title: string; caseNo: string; previous: string; next: string; stage: string };

function HearingCard({ hearing, text }: { hearing: Hearing; text: ScreenText }) {
  return (
    <AppCard className="mb-2">
      <div className="flex items-start gap-[9px]">
        <Avatar initials={hearing.initials} tone="blue" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-app-navy">{hearing.title}</p>
          <p className="text-[11px] text-app-gray">{hearing.caseNo}</p>
        </div>
        <div className="border-l border-app-line pl-[9px] text-right text-xs font-semibold text-app-navy">
          <p className="text-[9px] text-app-gray uppercase">{text.prev}</p>
          <p>{hearing.previous}</p>
          <p className="mt-[3px] text-[9px] text-app-blue uppercase">{text.next}</p>
          <p>{hearing.next}</p>
        </div>
      </div>
      <div className="mt-1.5">
        <StatusPill tone="blue">{hearing.stage}</StatusPill>
      </div>
    </AppCard>
  );
}

export function DayBoard({ text }: { text: ScreenText }) {
  const [day, setDay] = useState(0);
  const { dates, stages } = text;

  const days = [
    { label: text.today, count: 2, style: "border-app-orange bg-app-orange text-white" },
    { label: text.tomorrow, count: 1, style: "border-app-line bg-white text-app-navy" },
    { label: text.missed, count: 0, style: "border-[#e2b7bc] bg-[#f4eaec] text-app-red" },
  ];
  const hearings: Hearing[][] = [
    [
      { initials: "SS", title: "Sharma v. State", caseNo: "CASE-0412/2026 · ASJ", previous: dates.d18Dec, next: dates.d31Dec, stage: stages.bail },
      { initials: "VV", title: "Verma v. Verma", caseNo: "CASE-0177/2025 · Family Court", previous: dates.d12Dec, next: dates.d31Dec, stage: stages.evidence },
    ],
    [{ initials: "GT", title: "Gupta Traders v. Khan", caseNo: "CASE-0290/2026 · CJM", previous: dates.d3Dec, next: dates.d1Jan, stage: stages.arguments }],
    [],
  ];

  return (
    <Phone label={text.labels.day} header={<DateHeader date={text.headerDate} />} activeTab={0}>
      <div className="p-2.5">
        <div aria-hidden="true" className="mb-[9px] flex items-center gap-1.5">
          <RoundIcon icon="chevronLeft" size={34} />
          <span className="flex h-[34px] flex-1 items-center justify-center gap-2 rounded-full border border-app-line bg-white text-[13px] font-semibold text-app-navy">
            {text.pickerDate} <Icon name="calendar" size={14} />
          </span>
          <RoundIcon icon="chevronRight" size={34} />
          <RoundIcon icon="print" size={34} />
        </div>

        <div role="group" aria-label={text.labels.dayFilter} className="mb-2.5 grid grid-cols-3 gap-1.5">
          {days.map((item, index) => (
            <button
              key={item.label}
              type="button"
              aria-pressed={day === index}
              onClick={() => setDay(index)}
              className={`min-h-[46px] cursor-pointer rounded-2xl border p-1 aria-pressed:outline-2 aria-pressed:outline-offset-1 aria-pressed:outline-app-navy ${item.style}`}
            >
              <span className="block text-xs font-semibold">{item.label}</span>
              <span className="block text-[13px] font-bold">{item.count}</span>
            </button>
          ))}
        </div>

        {hearings[day].length === 0 ? (
          <EmptyState>{text.noMissed}</EmptyState>
        ) : (
          hearings[day].map((hearing) => <HearingCard key={hearing.caseNo} hearing={hearing} text={text} />)
        )}
      </div>
    </Phone>
  );
}
