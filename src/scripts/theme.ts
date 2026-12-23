const KEY = "starfen:sky";

/** Whether the page shows the day sky. Night is the default (Base.astro sets it before the first paint). */
export const isDay = () => document.documentElement.getAttribute("data-sky") === "day";

// The choice made on this page, for when storage is blocked; and the turn under way, if any.
let picked: string | null = null;
let turning: ViewTransition | null = null;

export function chosen() {
  try {
    return localStorage.getItem(KEY) ?? picked;
  } catch {
    return picked;
  }
}

/** Turns the page's sky. From a button, the new sky opens as a circle from it; `keep` remembers it. */
export function setDay(day: boolean, from: Element | null = null, keep = true) {
  if (keep) {
    picked = day ? "day" : "night";
    try {
      localStorage.setItem(KEY, day ? "day" : "night");
    } catch {}
  }
  if (day === isDay()) return;
  const root = document.documentElement;
  const turn = () => {
    if (day) root.setAttribute("data-sky", "day");
    else root.removeAttribute("data-sky");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", day ? "#eef1fb" : "#030409");
    document.dispatchEvent(new Event("sky"));
  };
  if (!from || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    turn();
    return;
  }
  const box = from.getBoundingClientRect();
  root.style.setProperty("--turn-x", `${box.left + box.width / 2}px`);
  root.style.setProperty("--turn-y", `${box.top + box.height / 2}px`);
  root.setAttribute("data-turning", "");
  // A second turn before the first ends skips it: only the last one to finish lets go of the circle.
  const transition = document.startViewTransition(turn);
  turning = transition;
  transition.finished.finally(() => {
    if (turning !== transition) return;
    turning = null;
    root.removeAttribute("data-turning");
  });
}
