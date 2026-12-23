// Marks what glides in as it comes into view: titles, their introductions, and cards. Parts that come
// into view together, as cards in a row, follow each other a moment apart; a part coming alone waits for none.

const PARTS = [
  ".section .title",
  ".section .intro",
  ".tile",
  ".pair > .agent",
  ".handoff",
  ".leg",
  ".standard-list li",
  ".code-panel",
  ".devices .stage > *",
  ".constellation-slot",
  ".prose section > :not(.principles, .faq, .three, .apart, .duo)",
  ".three li",
  ".principles li",
  ".apart-card",
  ".duo > li",
  ".faq details",
].join(", ");

const root = document.documentElement;
const parts = [...document.querySelectorAll<HTMLElement>(PARTS)];

if (root.classList.contains("reveal")) {
  const shown = new IntersectionObserver(
    (entries) => {
      const together = new Map<Element | null, number>();
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const part = entry.target as HTMLElement;
        const place = together.get(part.parentElement) ?? 0;
        together.set(part.parentElement, place + 1);
        part.style.setProperty("--delay", `${Math.min(place, 4) * 90}ms`);
        part.dataset.shown = "";
        shown.unobserve(part);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );
  // What's on screen already was painted before this ran, so it stays instead of fading out to glide in.
  const there = parts.map((part) => {
    const { top, bottom } = part.getBoundingClientRect();
    return bottom > 0 && top < innerHeight;
  });
  parts.forEach((part, at) => {
    part.dataset.reveal = "";
    if (there[at]) part.dataset.shown = "";
    else shown.observe(part);
  });
  const show = (part: HTMLElement) => {
    part.style.setProperty("--delay", "0ms");
    part.dataset.shown = "";
    shown.unobserve(part);
  };
  // Tabbing into a part that hasn't come in yet brings it in at once, so focus is never on something unseen.
  document.addEventListener("focusin", (event) => {
    const part = (event.target as Element).closest<HTMLElement>("[data-reveal]:not([data-shown])");
    if (part) show(part);
  });
  // A link within the page brings in what it leads to at once, so it's there when the glide arrives.
  document.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href*='#']") : null;
    if (!link || link.origin !== location.origin || link.pathname !== location.pathname) return;
    const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    for (const part of target?.querySelectorAll<HTMLElement>("[data-reveal]:not([data-shown])") ?? []) show(part);
  });
}
