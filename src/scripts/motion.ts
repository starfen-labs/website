const system = matchMedia("(prefers-reduced-motion: reduce)");

export const isStill = () => system.matches || document.documentElement.hasAttribute("data-still");

export function onMotion(back: () => void) {
  // A list of its own that nothing reads: Chrome tells no change to one read since, as isStill's is.
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", back);
  document.addEventListener("motion", back);
}

export function setStill(still: boolean) {
  const opened = document.documentElement.getAttribute("data-still") === "opened";
  if (still) rest();
  document.documentElement.toggleAttribute("data-still", still);
  if (!still) wake(opened);
  try {
    localStorage.setItem("starfen:still", still ? "1" : "");
  } catch {}
  document.dispatchEvent(new Event("motion"));
}

// The loops the button stopped: each ends the round it's in rather than jumping, as does one started then.
const resting = new Set<Animation>();
let watching = false;

const loops = () =>
  (document.getAnimations?.() ?? []).filter((loop) => loop.effect?.getComputedTiming().iterations === Infinity);

function rest() {
  for (const loop of loops()) {
    const { currentIteration } = loop.effect!.getComputedTiming();
    loop.effect!.updateTiming({ iterations: (currentIteration ?? 0) + 1, fill: "forwards" });
    resting.add(loop);
  }
  if (watching) return;
  watching = true;
  document.addEventListener("animationstart", () => document.documentElement.getAttribute("data-still") === "" && rest());
}

// Each goes on from where it rested, not from where it would have been. One the page's style stopped
// after a round, as the page opened still, goes on from the end of that round.
function wake(opened: boolean) {
  for (const loop of opened ? loops() : []) {
    const { delay = 0, duration } = loop.effect!.getComputedTiming();
    if (typeof duration === "number" && Number(loop.currentTime) - delay > duration) loop.currentTime = delay + duration;
  }
  for (const loop of resting) {
    const at = loop.currentTime;
    loop.effect?.updateTiming({ iterations: Infinity, fill: "auto" });
    if (at !== null) loop.currentTime = at;
  }
  resting.clear();
}
