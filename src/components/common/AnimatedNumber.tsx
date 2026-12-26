import React, { useEffect, useRef, useState } from 'react';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Counts from the previous value to the new one (so filters tween instead of jumping). */
export function useCountUp(target: number, duration = 700): number {
  const [shown, setShown] = useState(() => (reduced() ? target : 0));
  const from = useRef(reduced() ? target : 0);
  useEffect(() => {
    if (reduced() || from.current === target) { setShown(target); from.current = target; return; }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = a + (target - a) * eased;
      from.current = v;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return shown;
}

interface Props { value: number; format?: (n: number) => string; className?: string }

/** Animated figure. Screen readers get the final value only, never the in-between numbers. */
export const AnimatedNumber: React.FC<Props> = ({ value, format = (n) => String(n), className }) => {
  const shown = useCountUp(Number.isFinite(value) ? value : 0);
  return (
    <span className={className}>
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden="true">{format(Math.round(shown))}</span>
    </span>
  );
};
