// The Agent Island's steps, where its two pills are at each, and their markup: AgentIsland.astro builds
// the page with the first step, and its script plays them all, from the same markup.

export type Tone = "violet" | "green" | "ember" | "glacier";

export interface Pill {
  who: string;
  what: string;
  tone: Tone;
  /** In em: how wide it is. A pill as wide as it is high is only its dot. One of one line is measured
   * in the browser, so this is its width before that, and without scripts; a card is at least this wide. */
  width: number;
  card?: boolean;
  thinking?: boolean;
  progress?: number;
  path?: string;
  action?: string;
}

export interface Step {
  main: Pill;
  side?: Pill;
  hold: number;
}

const LINE = 2.75;
const CARD = 4.6;
const TALL = 5.6;
const GAP = 0.55;
/** The least room under a card's last row, in em. With larger type, the card grows to keep it. */
export const ROOM = 0.75;

function story(agent: string, task: string, file: string, ask: string): Step[] {
  const pa = "Personal Agent";
  const dot: Pill = { who: pa, what: "", tone: "violet", width: LINE };
  return [
    { main: { who: pa, what: "Here, quietly", tone: "violet", width: 16.7 }, hold: 1700 },
    { main: { who: pa, what: `Planning ${task}`, tone: "violet", width: 19.5, card: true, thinking: true }, hold: 2600 },
    { main: { who: pa, what: `Handing it to ${agent}`, tone: "violet", width: 19.5, card: true }, hold: 2000 },
    { main: dot, side: { who: agent, what: "Starting", tone: "green", width: 12 }, hold: 1500 },
    { main: dot, side: { who: agent, what: `Writing ${file}`, tone: "green", width: 18.5, card: true, progress: 0.38 }, hold: 2300 },
    { main: dot, side: { who: agent, what: ask, tone: "ember", width: 18.5, card: true, action: "Allow" }, hold: 2300 },
    { main: dot, side: { who: agent, what: "Allowed from your phone", tone: "glacier", width: 18.5, card: true, progress: 0.72 }, hold: 1700 },
    { main: dot, side: { who: agent, what: "Done", tone: "green", width: 10, progress: 1 }, hold: 1300 },
    { main: { who: pa, what: `${task[0].toUpperCase()}${task.slice(1)} is ready`, tone: "green", width: 19.5, card: true, path: file }, hold: 3200 },
  ];
}

export const STEPS: Step[] = [
  ...story("Claude Code", "the trip site", "trip-site/index.html", "Run npm install?"),
  ...story("Codex", "a fix for the test", "src/pay.ts", "Edit 2 files?"),
  ...story("OpenCode", "the changelog", "CHANGELOG.md", "Read ~/notes?"),
];

export const key = (pill: Pill) => `${pill.who}: ${pill.what}`;
export const MEASURED = [...new Map(STEPS.flatMap((s) => [s.main, s.side]).filter((p): p is Pill => !!p && p.width > LINE).map((p) => [key(p), p])).values()];

export interface Measured {
  pills: Record<string, { w: number; h: number }>;
  room: number;
}

export const UNMEASURED: Measured = { pills: {}, room: Infinity };

/** A card's file or bar is a third row, under who and what, so the bar never sits on the edge. */
function height(pill: Pill, { pills }: Measured) {
  if (!pill.card) return LINE;
  return Math.max(pill.path || pill.progress !== undefined ? TALL : CARD, pills[key(pill)]?.h ?? 0);
}

export const same = (a?: Pill, b?: Pill) => !!a && !!b && a.who === b.who && a.what === b.what && a.tone === b.tone;

export function grownSoFar(index: number, who?: string) {
  for (let i = index - 1; i >= 0; i--) {
    const pill = STEPS[i].side;
    if (!who || pill?.who !== who) break;
    if (pill.card && pill.progress !== undefined) return pill.progress;
  }
  return 0;
}

export interface Place {
  x: number;
  w: number;
  h: number;
}

export function layout(step: Step, measured: Measured): { main: Place; side: Place } {
  const { pills, room } = measured;
  // A card keeps its width, or grows for words that need more (as with larger type), as far as the island
  // has room, less 2em for its spring to overshoot.
  const width = (pill: Pill, space: number) =>
    pill.card ? Math.max(pill.width, Math.min(pills[key(pill)]?.w ?? 0, space - 2)) : (pills[key(pill)]?.w ?? pill.width);
  const main = step.main;
  const side = step.side;
  const mainWidth = width(main, room);
  if (!side) {
    const bud = height(main, measured) * 0.5;
    return {
      main: { x: 0, w: mainWidth, h: height(main, measured) },
      side: { x: mainWidth / 2 - bud / 2 - 0.4, w: bud, h: bud },
    };
  }
  const sideWidth = width(side, room - mainWidth - GAP);
  const total = mainWidth + GAP + sideWidth;
  return {
    main: { x: -total / 2 + mainWidth / 2, w: mainWidth, h: height(main, measured) },
    side: { x: total / 2 - sideWidth / 2, w: sideWidth, h: height(side, measured) },
  };
}

export const box = (at: Place) =>
  `width:${at.w}em;height:${at.h}em;border-radius:${Math.min(at.h / 2, 1.9)}em;transform:translate(calc(-50% + ${at.x}em), 0)`;

export const tallest = (measured: Measured) => `${Math.max(...MEASURED.map((pill) => height(pill, measured)))}em`;

/** A pill other than the one before comes in afresh; the same one stays as it is. */
export const identity = (pill: Pill) => `${pill.who}${pill.what}${pill.tone}`;

export interface FaceOptions {
  /** The words of the step before, fading out at the size they had, while the new ones come in. */
  leaving?: Place;
  /** The width the new words end at: laid out at it from the start, they never squeeze into an ellipsis. */
  wide?: number;
  from?: number;
}

export const sized = (pill: Pill, { leaving, wide }: FaceOptions) =>
  leaving ? `width:${leaving.w}em;height:${leaving.h}em` : wide && pill.width > LINE ? `min-width:${wide}em` : "";

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tag = (name: string, kind: string, inside = "", style = "") =>
  `<${name}${kind ? ` class="${kind}"` : ""}${style ? ` style="${style}"` : ""}>${inside}</${name}>`;

export function face(pill: Pill, { leaving, wide, from = 0 }: FaceOptions = {}) {
  const bar = tag("span", "", "", `transform:scaleX(${pill.progress});--from:${from}`);
  const words =
    tag("span", "who", escape(pill.who)) +
    " " +
    (pill.what ? tag("span", "what", escape(pill.what)) : "") +
    " " +
    (pill.path ? tag("span", "file", escape(pill.path)) : "") +
    (pill.progress !== undefined && pill.card ? tag("span", "bar", bar) : "");
  const inside =
    tag("span", `dot${pill.thinking ? " thinking" : ""}`) +
    (pill.width > LINE ? tag("span", "words", words) : "") +
    (pill.action ? tag("span", "action", escape(pill.action)) : "");
  const kind = `content tone-${pill.tone}${pill.card ? " card" : ""}${leaving ? " leaving" : ""}`;
  return tag("div", kind, inside, sized(pill, { leaving, wide }));
}

export function measurable(pill: Pill) {
  const words =
    tag("span", "who", escape(pill.who)) +
    " " +
    tag("span", "what", escape(pill.what)) +
    " " +
    (pill.path ? tag("span", "file", escape(pill.path)) : "") +
    (pill.card && pill.progress !== undefined ? tag("span", "bar") : "");
  const inside = tag("span", "dot") + tag("span", "words", words) + " " + (pill.action ? tag("span", "action", escape(pill.action)) : "");
  return `<div class="content${pill.card ? " card" : ""}" data-key="${escape(key(pill))}">${inside}</div>`;
}
