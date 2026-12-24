"use client";

import * as React from "react";
import { motion, MotionConfig } from "framer-motion";

/**
 * Shared Apple-refined motion primitives.
 * - Honors OS `prefers-reduced-motion` globally via MotionConfig.
 * - Uses calm, decisive spring/bezier curves (no bouncy gimmicks).
 */

export const CALM_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const SUBTLE_SPRING = { type: "spring" as const, stiffness: 420, damping: 36, mass: 0.8 };

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.28, ease: CALM_EASE }}>
      {children}
    </MotionConfig>
  );
}

export function PageTransition({
  children,
  className
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: CALM_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function FadeInStagger({
  children,
  className
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.045, delayChildren: 0.04 } }
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function FadeInItem({
  children,
  className
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 10 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.34, ease: CALM_EASE } }
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedCard({
  children,
  className
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2, ease: CALM_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
