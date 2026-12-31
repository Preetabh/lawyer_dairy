import { Icon, type IconName } from "@/landing/components/ui/Icon";

const tabs: IconName[] = ["home", "folder", "calendar", "rupee"];

type Props = {
  label: string;
  header: React.ReactNode;
  /** Highlighted dock tab; null hides the dock (used by the "Add new" sheet). */
  activeTab: 0 | 1 | 2 | 3 | null;
  children: React.ReactNode;
};

/** The frame around a rebuilt app screen. Sizes are fixed, like a screenshot. */
export function Phone({ label, header, activeTab, children }: Props) {
  return (
    <div
      role="group"
      aria-label={label}
      className="app-dots relative h-[590px] w-[292px] shrink-0 overflow-hidden rounded-[42px] border-[9px] border-app-deep text-left shadow-[0_24px_48px_rgba(17,27,48,.18)]"
    >
      <div className="flex min-h-16 items-center justify-between bg-app-navy px-3 pt-4 pb-2.5 text-white">{header}</div>
      {children}
      {activeTab === null ? null : (
        <div aria-hidden="true" className="absolute inset-x-2.5 bottom-3 flex items-center gap-2">
          <div className="flex flex-1 justify-between rounded-full bg-[#243352] p-1">
            {tabs.map((icon, index) => (
              <span
                key={icon}
                className={`flex h-8 w-11 items-center justify-center rounded-full ${index === activeTab ? "bg-white text-app-navy" : "text-white"}`}
              >
                <Icon name={icon} />
              </span>
            ))}
          </div>
          <span className="flex size-10 items-center justify-center rounded-full border-2 border-white bg-app-brass text-app-navy">
            <Icon name="plus" size={20} />
          </span>
        </div>
      )}
    </div>
  );
}
