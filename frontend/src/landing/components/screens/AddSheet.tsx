import type { ScreenText } from "@/landing/content/types";
import { Icon, type IconName } from "@/landing/components/ui/Icon";
import { FeeLedgerBody } from "./FeeLedger";
import { DateHeader, RoundIcon } from "./parts";
import { Phone } from "./Phone";

const optionStyles: { icon: IconName; style: string }[] = [
  { icon: "folder", style: "bg-[#dbe6fb] text-app-blue" },
  { icon: "gavel", style: "bg-[#dcebe2] text-app-green" },
  { icon: "check", style: "bg-[#f8ebdd] text-app-orange" },
];

export function AddSheet({ text }: { text: ScreenText }) {
  return (
    <Phone label={text.labels.add} header={<DateHeader date={text.headerDate} />} activeTab={null}>
      <div aria-hidden="true" className="h-[200px] overflow-hidden opacity-55 blur-[1.5px]">
        <FeeLedgerBody text={text} />
      </div>
      <div className="absolute inset-x-0 bottom-0 rounded-t-[26px] bg-white px-3 pt-2.5 pb-[18px] shadow-[0_-8px_24px_rgba(17,27,48,.18)]">
        <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#dce1ea]" />
        <div className="flex justify-between text-base font-bold text-app-navy">
          {text.addTitle}
          <span aria-hidden="true" className="font-normal">
            ×
          </span>
        </div>
        <ul>
          {text.addOptions.map((option, index) => (
            <li key={option.title} className="mt-2 flex items-center gap-2.5 rounded-[20px] border border-app-line bg-app-bg p-2.5">
              <span aria-hidden="true" className={`flex size-[38px] shrink-0 items-center justify-center rounded-full ${optionStyles[index].style}`}>
                <Icon name={optionStyles[index].icon} size={17} />
              </span>
              <span className="flex-1">
                <span className="block text-[13px] font-bold text-app-navy">{option.title}</span>
                <span className="block text-[10px] text-app-gray">{option.text}</span>
              </span>
              <RoundIcon icon="arrowUpRight" size={26} />
            </li>
          ))}
        </ul>
      </div>
    </Phone>
  );
}
