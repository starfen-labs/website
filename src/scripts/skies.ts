import { start } from "./sky";

// Each sky starts when it's a screen away from being seen, so the page's first moments carry one.
const near = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      near.unobserve(target);
      const canvas = target as HTMLCanvasElement;
      const horizon = canvas.parentElement?.querySelector<HTMLElement>("[data-horizon]");
      if (horizon) start(canvas, horizon, Number(canvas.dataset.sky) || 0, Number(canvas.dataset.low) || 1);
    }
  },
  { rootMargin: "100% 0px" },
);
for (const canvas of document.querySelectorAll<HTMLCanvasElement>("canvas[data-sky]")) near.observe(canvas);
