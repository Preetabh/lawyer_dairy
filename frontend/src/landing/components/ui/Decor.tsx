/* Hand-drawn accents from the design. All are decorative and hidden from assistive technology. */

export function Sparks({ className = "" }: { className?: string }) {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" className={`absolute text-accent ${className}`}>
      <path
        d="M40 6 50 30M20 24 34 38M4 46 28 52"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function Dots({ cols, rows, className = "" }: { cols: number; rows: number; className?: string }) {
  const width = cols * 24;
  const height = rows * 24;
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute bg-[radial-gradient(circle,var(--color-accent)_3.5px,transparent_4px)] bg-[length:24px_24px] ${className}`}
      style={{ width, height }}
    />
  );
}

export function Crosses({ className = "" }: { className?: string }) {
  const points = [
    [20, 24],
    [86, 52],
    [168, 14],
    [150, 92],
    [40, 108],
  ];
  const d = points.map(([x, y]) => `M${x - 16} ${y - 6} ${x + 16} ${y + 4}M${x + 5} ${y - 16} ${x - 6} ${y + 16}`).join("");
  return (
    <svg
      width="200"
      height="130"
      viewBox="0 0 200 130"
      aria-hidden="true"
      className={`pointer-events-none absolute text-accent ${className}`}
    >
      <path d={d} stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

function floorPath(width: number, height: number) {
  let path = "";
  for (let y = 2, step = 9; y < height; y += step, step *= 1.16) path += `M0 ${Math.round(y)}H${width}`;
  for (let i = -14; i <= 14; i++) {
    path += `M${Math.round(width / 2 + (i * width) / 30)} 0L${Math.round(width / 2 + (i * width) / 9)} ${height}`;
  }
  return path;
}

const FLOOR = floorPath(1440, 300);

/** Perspective grid at the bottom of a section, fading out towards the top. */
export function GridFloor({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden ${className}`}>
      <svg width="100%" height="100%" viewBox="0 0 1440 300" preserveAspectRatio="none">
        <path d={FLOOR} stroke="var(--color-accent)" strokeOpacity=".2" fill="none" />
      </svg>
      <div className="absolute inset-0 bg-linear-to-b from-white to-transparent to-75%" />
    </div>
  );
}

export function Underline() {
  return (
    <svg
      viewBox="0 0 100 12"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute -bottom-0.5 -left-[3%] h-3 w-[106%] text-ink"
    >
      <path d="M2 8C25 4 62 3 98 5 72 7 40 8 12 11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}
