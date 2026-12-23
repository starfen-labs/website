// A box that scrolls sideways is a Tab stop, so the keys can scroll it; one whose content fits is not,
// so Tab doesn't stop on a panel with nothing to scroll.
const boxes = [...document.querySelectorAll<HTMLElement>("pre[tabindex], [data-scrolls]")];

const check = (box: HTMLElement) => {
  box.tabIndex = box.scrollWidth > box.clientWidth + 1 ? 0 : -1;
};

const watch = new ResizeObserver((entries) => {
  for (const entry of entries) check(entry.target as HTMLElement);
});
for (const box of boxes) watch.observe(box);
document.fonts?.ready.then(() => boxes.forEach(check));
