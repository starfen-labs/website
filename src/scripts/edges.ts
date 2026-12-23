// Beyond a page's ends, its top part's color shows while that part is in view (global.css); once it
// has gone by, the page's own color does, as below the footer.
const part = document.querySelector("[data-page-top]");
if (part) {
  new IntersectionObserver(([seen]) => document.documentElement.toggleAttribute("data-past-top", !seen.isIntersecting)).observe(part);
}
