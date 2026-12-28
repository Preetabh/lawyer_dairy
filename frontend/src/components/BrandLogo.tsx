export function BrandLogo({ size = 36 }: { size?: number }) {
  return (
    <img
      src="/courtregister-logo.svg"
      alt="CourtRegister logo"
      width={size}
      height={size}
      className="rounded-[8px] object-contain shrink-0 select-none"
      style={{ width: size, height: size }}
    />
  );
}
