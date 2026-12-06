"use client";
import { animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

export const EASE = [0.19, 1, 0.22, 1] as const;

export function Reveal({ children, delay = 0, className, style }: { children: React.ReactNode; delay?: number; className?: string; style?: React.CSSProperties }) {
  const rm = useReducedMotion();
  return (
    <motion.div className={className} style={style} initial={rm ? { opacity: 0 } : { opacity: 0, y: 16 }} animate={rm ? { opacity: 1 } : { opacity: 1, y: 0 }} transition={{ duration: rm ? 0.2 : 0.5, ease: EASE, delay: rm ? 0 : delay }}>
      {children}
    </motion.div>
  );
}

/** Hero figures count up over 700ms. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const rm = useReducedMotion();
  const [shown, setShown] = useState(rm ? value : 0);
  const prev = useRef(0);
  useEffect(() => {
    if (rm) { setShown(value); prev.current = value; return; }
    const c = animate(prev.current, value, { duration: 0.7, ease: EASE, onUpdate: (v) => setShown(v) });
    prev.current = value;
    return () => c.stop();
  }, [value, rm]);
  return <span className="num">{format(shown)}</span>;
}
