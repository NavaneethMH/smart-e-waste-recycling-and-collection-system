import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/* Shared motion helpers. Everything here stands down when the visitor asks
   their system for reduced motion. */

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(callback) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => true
  );
}

/** For scrollIntoView/scrollTo, which ignore the CSS reduced-motion rules. */
export function scrollBehavior() {
  return window.matchMedia(REDUCED).matches ? "auto" : "smooth";
}

/* Calls `onFrame` at most once per painted frame while the page scrolls.
   The callback writes to the DOM or a ref, so scrolling never re-renders React. */
export function useScrollFrame(onFrame) {
  const callback = useRef(onFrame);

  useEffect(() => {
    callback.current = onFrame;
  });

  useEffect(() => {
    let frame = 0;
    const run = () => {
      frame = 0;
      callback.current();
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(run);
    };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);
}

const COUNT_MS = 600;
const wholeNumber = (n) => String(Math.round(n));

/* Counts up to a figure that came from a record. Assistive technology reads the
   final value only. Reduced motion shows the final value straight away. */
export function CountUp({ value, format = wholeNumber }) {
  const reduced = usePrefersReducedMotion();
  const target = Number(value);
  const animate = !reduced && Number.isFinite(target);
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);

  useEffect(() => {
    if (!animate) return undefined;
    const from = shownRef.current;
    if (from === target) return undefined;
    let frame = 0;
    let start = 0;
    const show = (next) => {
      shownRef.current = next;
      setShown(next);
    };
    const tick = (now) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / COUNT_MS);
      show(t === 1 ? target : from + (target - from) * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // A hidden tab never paints, so make sure the real figure still lands.
    const settle = setTimeout(() => show(target), COUNT_MS + 200);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, [target, animate]);

  if (!animate) return <>{Number.isFinite(target) ? format(target) : value}</>;
  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="visually-hidden">{format(target)}</span>
    </>
  );
}
