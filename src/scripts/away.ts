// Marks the parts of the page that are out of view, so that what repeats in them rests (see global.css).
const away = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) target.toggleAttribute("data-away", !isIntersecting);
});
for (const part of document.querySelectorAll("main > *")) away.observe(part);
