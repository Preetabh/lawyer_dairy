/** Intrinsic sizes come from each SVG's viewBox, so the space is reserved before it loads. */
const files = {
  "hero-chamber-desk": [4268, 2393],
  "icon-free-month": [1168, 900],
  "icon-team": [2185, 1700],
  "icon-backup": [1118, 1113],
  "advocate-import": [2148, 2744],
  "advocate-working": [2808, 2311],
} as const;

type Props = {
  name: keyof typeof files;
  alt: string;
  className?: string;
  eager?: boolean;
};

export function Illustration({ name, alt, className, eager }: Props) {
  const [width, height] = files[name];
  return (
    <img
      src={`/illustrations/${name}.svg`}
      alt={alt}
      width={width}
      height={height}
      className={className}
      loading={eager ? "eager" : "lazy"}
      {...({ fetchpriority: eager ? "high" : "auto" } as Record<string, string>)}
    />
  );
}
