import { useEffect, useState } from "react";
import { site } from "@/landing/config/site";
import type { Locale } from "@/landing/content/types";

interface PublicStats {
  totalUsers: number;
  freeTrialLimit: number;
  freeSlotsLeft: number;
  freeTrialOpen: boolean;
}

const CONFIGURED_API_URL =
  import.meta.env.PUBLIC_API_URL || "http://localhost:5001/api";

function resolveApiUrl(): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (
      host !== "localhost" &&
      host !== "127.0.0.1" &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(CONFIGURED_API_URL)
    ) {
      return CONFIGURED_API_URL.replace(
        /^(https?:\/\/)(localhost|127\.0\.0\.1)/i,
        `$1${host}`
      );
    }
  }
  return CONFIGURED_API_URL;
}

export function FreeSlotsBanner({ locale }: { locale: Locale }) {
  const isHi = locale === "hi";
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${resolveApiUrl()}/public/stats`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.freeSlotsLeft === "number") {
          setStats(data as PublicStats);
        }
      })
      .catch(() => {
        // Keep clean fallback text if backend is temporarily offline
      });
    return () => {
      active = false;
    };
  }, []);

  const isClosed = stats !== null && stats.freeSlotsLeft <= 0;

  return (
    <div
      className="w-full px-3 py-2 text-center text-xs sm:text-[13px] font-medium text-white"
      style={{
        background: isClosed
          ? "#14213d"
          : "linear-gradient(90deg, #14213d 0%, #c8470f 55%, #14213d 100%)",
      }}
    >
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
        {!isClosed && (
          <span
            aria-hidden="true"
            className="lp-live-dot inline-block size-2 rounded-full bg-[#ffd166] shrink-0"
          />
        )}

        <span className="tabular-nums">
          {stats ? (
            isClosed ? (
              isHi ? (
                <>पहले 200 फ़्री ट्रायल स्लॉट भर चुके हैं — प्लान ₹79/माह से शुरू</>
              ) : (
                <>All 200 free trial slots are full — Plans start at ₹79/month</>
              )
            ) : isHi ? (
              <>
                जल्दी करें! सिर्फ़{" "}
                <strong className="rounded bg-white/20 px-1.5 py-0.5 font-bold text-[#ffe299]">
                  {stats.freeSlotsLeft} / {stats.freeTrialLimit}
                </strong>{" "}
                फ़्री लॉगिन बचे हैं
              </>
            ) : (
              <>
                Hurry! Only{" "}
                <strong className="rounded bg-white/20 px-1.5 py-0.5 font-bold text-[#ffe299]">
                  {stats.freeSlotsLeft} / {stats.freeTrialLimit}
                </strong>{" "}
                free logins left
              </>
            )
          ) : isHi ? (
            <>जल्दी करें! पहले 200 अधिवक्ताओं के लिए 1 माह फ़्री ट्रायल</>
          ) : (
            <>Hurry! Limited 1-month free trial for the first 200 advocates</>
          )}
        </span>

        <a
          href={site.links.register}
          className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-[11px] sm:text-xs font-bold text-[#c8470f] shadow-sm transition hover:bg-[#fff4ee] whitespace-nowrap"
        >
          {isHi ? (isClosed ? "प्लान देखें →" : "अभी लें →") : isClosed ? "View Plans →" : "Claim Free →"}
        </a>
      </div>
    </div>
  );
}

