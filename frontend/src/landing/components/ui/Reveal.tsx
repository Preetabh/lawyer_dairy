"use client";

import { inView } from "motion";
import { animate } from "motion/mini";
import { useEffect, useRef } from "react";

/**
 * Fades a block up as it scrolls into view. The server renders it visible, so the page
 * reads fine without JavaScript and nothing already on screen flashes.
 */
export function Reveal({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;

    element.style.opacity = "0";
    element.style.transform = "translateY(24px)";
    const stop = inView(
      element,
      () => {
        animate(element, { opacity: 1, transform: "translateY(0px)" }, { duration: 0.8, ease: [0.22, 1, 0.36, 1] });
      },
      { amount: 0.1 },
    );

    return () => {
      stop();
      element.style.opacity = "";
      element.style.transform = "";
    };
  }, []);

  return <div ref={ref}>{children}</div>;
}
