import { Icon, type IconName } from "@/landing/components/ui/Icon";

export function RoundIcon({ icon, size = 30, dark }: { icon: IconName; size?: number; dark?: boolean }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`flex shrink-0 items-center justify-center rounded-full border ${dark ? "border-[#3f4f7f] bg-[#24375e] text-white" : "border-app-line bg-white text-app-navy"}`}
    >
      <Icon name={icon} size={15} />
    </span>
  );
}

export function AppCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-[18px] border border-app-line bg-white p-3 shadow-[0_6px_16px_rgba(27,42,74,.06)] ${className}`}
    >
      {children}
    </div>
  );
}

export function Avatar({ initials, tone }: { initials: string; tone: "blue" | "amber" }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-[34px] shrink-0 items-center justify-center rounded-full border-2 bg-app-bg text-[11px] font-bold text-app-navy ${tone === "blue" ? "border-app-blue" : "border-[#d97706]"}`}
    >
      {initials}
    </span>
  );
}

export function StatusPill({ children, tone }: { children: React.ReactNode; tone: "blue" | "amber" }) {
  const colours = tone === "blue" ? "border-[#bfd3fb] bg-[#eaf1fe]" : "border-[#f3d3a8] bg-[#fdf1e3]";
  return (
    <span className={`inline-flex items-center gap-[5px] rounded-full border px-2.5 py-[3px] text-[11px] font-semibold text-app-navy ${colours}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${tone === "blue" ? "bg-app-blue" : "bg-[#d97706]"}`} />
      {children}
    </span>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-[18px] border border-app-line bg-white px-3 py-6 text-center text-xs text-app-gray">{children}</p>
  );
}

export function DateHeader({ date }: { date: string }) {
  return (
    <>
      <span className="text-[13px] font-semibold">{date}</span>
      <RoundIcon icon="more" size={32} dark />
    </>
  );
}
