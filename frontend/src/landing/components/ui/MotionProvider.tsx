"use client";

import { domAnimation, LazyMotion, MotionConfig } from "motion/react";

/** Loads only the animation features used (keeps the bundle small) and honours reduced motion. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
