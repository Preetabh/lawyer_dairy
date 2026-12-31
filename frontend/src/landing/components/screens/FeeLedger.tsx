import type { ScreenText } from "@/landing/content/types";
import { AppCard, DateHeader, RoundIcon } from "./parts";
import { Phone } from "./Phone";

function Row({ title, meta, value, tone }: { title: string; meta: string; value: string; tone: "red" | "green" }) {
  return (
    <div className="flex items-center justify-between border-t border-app-line py-2">
      <span>
        <span className="block text-xs font-semibold text-app-navy">{title}</span>
        <span className="block text-[10px] text-app-gray">{meta}</span>
      </span>
      <span className={`text-xs font-bold whitespace-nowrap ${tone === "red" ? "text-app-red" : "text-app-green"}`}>{value}</span>
    </div>
  );
}

export function FeeLedgerBody({ text }: { text: ScreenText }) {
  const stats = [
    { label: text.totalAgreed, value: "₹60,000", style: "border-t-app-navy bg-[#f3f5fa] text-app-navy" },
    { label: text.collected, value: "₹35,000", style: "border-t-app-green bg-[#e9f2ee] text-app-green" },
    { label: text.pending, value: "₹25,000", style: "border-t-app-red bg-[#f4eaec] text-app-red" },
  ];

  return (
    <div className="p-2.5">
      <div className="grid grid-cols-3 gap-1.5">
        {stats.map((stat) => (
          <div key={stat.label} className={`rounded-xl border border-t-[3px] border-app-line p-2 ${stat.style}`}>
            <p className="text-[10px] font-semibold">{stat.label}</p>
            <p className="text-sm font-bold">{stat.value}</p>
          </div>
        ))}
      </div>
      <div className="my-[9px] flex items-center justify-between text-xs text-app-navy">
        {text.receiptCount}
        <span className="flex gap-1.5">
          <RoundIcon icon="search" />
          <RoundIcon icon="sliders" />
        </span>
      </div>
      <AppCard className="mb-[9px]">
        <div className="flex justify-between pb-1.5 text-[13px] font-bold text-app-navy">
          {text.feeStatus}
          <span className="text-[11px] font-medium">{text.caseCount}</span>
        </div>
        <Row title="Verma v. Verma" meta={`${text.agreed} ₹25,000`} value={`${text.due} ₹10,000`} tone="red" />
        <Row title="Sharma v. State" meta={`${text.agreed} ₹20,000`} value={`${text.due} ₹15,000`} tone="red" />
        <Row title="Gupta Traders v. Khan" meta={`${text.agreed} ₹15,000`} value={text.settled} tone="green" />
      </AppCard>
      <AppCard>
        <p className="pb-1.5 text-[13px] font-bold text-app-navy">{text.receipts}</p>
        <Row title="Verma v. Verma" meta={text.receiptMeta} value="₹5,000" tone="green" />
      </AppCard>
    </div>
  );
}

export function FeeLedger({ text }: { text: ScreenText }) {
  return (
    <Phone label={text.labels.fees} header={<DateHeader date={text.headerDate} />} activeTab={3}>
      <FeeLedgerBody text={text} />
    </Phone>
  );
}
