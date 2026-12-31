import { Icon, type IconName } from "./Icon";

const variants = {
  fill: { link: "border-accent bg-accent text-white", ring: "border-accent" },
  line: { link: "border-ink bg-white text-ink", ring: "border-ink" },
  onDark: { link: "border-accent bg-accent text-white", ring: "border-[#f08a5d]" },
} as const;

type Props = {
  href: string;
  variant?: keyof typeof variants;
  icon?: IconName;
  /** For layout only (such as flex sizing); do not pass display utilities, the base ones win. */
  className?: string;
  /** Stretches to the container width below the `sm` breakpoint. */
  block?: boolean;
  compact?: boolean;
  children: React.ReactNode;
};

/** Pill button with an offset outline; on hover the face slides into the outline. */
export function ButtonLink({ href, variant = "fill", icon, block, compact, className = "", children }: Props) {
  const style = variants[variant];
  return (
    <span
      className={`group relative mr-1.5 mb-[7px] ${block ? "flex self-stretch sm:inline-flex sm:self-auto" : "inline-flex"} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0 translate-x-[5px] translate-y-[6px] rounded-full border-[1.5px] ${style.ring}`}
      />
      <a
        href={href}
        className={`relative flex flex-1 items-center justify-center gap-2.5 rounded-full border-[1.5px] text-[15px] font-medium whitespace-nowrap transition-transform duration-200 ease-out group-hover:translate-x-[3px] group-hover:translate-y-[3px] ${compact ? "min-h-11 px-4 sm:px-6" : "min-h-[52px] px-6 sm:px-8"} ${style.link}`}
      >
        {icon ? <Icon name={icon} size={19} /> : null}
        {children}
      </a>
    </span>
  );
}
