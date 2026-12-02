/**
 * Pictures of the patterns: small charts and diagrams generated in code, with
 * fresh numbers each time. Recognising a shape at a glance is the classic
 * perceptual-learning task, and seeing one idea as a picture and in words
 * builds a sturdier representation than either alone.
 *
 * Each figure is an SVG string built only from numbers and fixed labels (no
 * user input), drawn with currentColor so it follows the page's light or
 * dark theme. Captions name the axes, never the pattern.
 */
import { rng } from "./random";

type G = { pick<T>(xs: readonly T[]): T; num(lo: number, hi: number): number; int(lo: number, hi: number): number };
export type Figure = { svg: string; caption: string };
type FigureTemplate = (g: G) => Figure;

const W = 320;
const H = 180;
const X0 = 34;
const X1 = 306;
const Y0 = 158; // bottom of the plot
const Y1 = 16; // top of the plot

const r1 = (n: number) => Math.round(n * 10) / 10;
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Map data coordinates into the plot box. */
function scale(xmin: number, xmax: number, ymin: number, ymax: number) {
  return {
    x: (x: number) => r1(X0 + ((x - xmin) / (xmax - xmin)) * (X1 - X0)),
    y: (y: number) => r1(Y0 - ((y - ymin) / (ymax - ymin)) * (Y0 - Y1)),
  };
}

const path = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${x},${y}`).join("L")}`;
const line = (x1: number, y1: number, x2: number, y2: number, extra = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`;
const dot = (x: number, y: number, r = 3, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" ${extra}/>`;
const label = (x: number, y: number, t: string, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="10" fill="currentColor" stroke="none" opacity="0.75">${esc(t)}</text>`;
const axes = (xl: string, yl: string) =>
  `<g stroke="currentColor" stroke-width="1" opacity="0.55">${line(X0, Y0, X1, Y0)}${line(X0, Y0, X0, Y1)}</g>${label((X0 + X1) / 2, H - 4, xl)}${`<text x="10" y="${(Y0 + Y1) / 2}" transform="rotate(-90 10 ${(Y0 + Y1) / 2})" text-anchor="middle" font-size="10" fill="currentColor" stroke="none" opacity="0.75">${esc(yl)}</text>`}`;
const svg = (body: string, caption: string): Figure => ({
  svg: `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(caption)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:100%;height:auto;max-width:480px">${body}</svg>`,
  caption,
});
/** Sample a function into plot points. */
const curve = (f: (x: number) => number, xmin: number, xmax: number, s: ReturnType<typeof scale>, n = 60) =>
  path(Array.from({ length: n + 1 }, (_, i) => xmin + ((xmax - xmin) * i) / n).map((x) => [s.x(x), s.y(f(x))] as [number, number]));
const normal = (x: number, m: number, sd: number) => Math.exp(-((x - m) ** 2) / (2 * sd * sd));

export const FIGURES: Record<string, FigureTemplate[]> = {
  exponential: [
    (g) => {
      const b = g.num(1.25, 1.6);
      const n = 10;
      const s = scale(0, n, 0, b ** n);
      const caption = g.pick(["Amount saved, year by year", "Number of users, month by month", "Size of a colony, hour by hour"]);
      const pts = Array.from({ length: n + 1 }, (_, i) => dot(s.x(i), s.y(b ** i), 2.5, `fill="currentColor"`)).join("");
      return svg(`${axes("time", "amount")}<path d="${curve((x) => b ** x, 0, n, s)}"/>${pts}`, caption);
    },
    (g) => {
      const k = g.num(0.25, 0.5);
      const s = scale(0, 10, 0, 1);
      return svg(`${axes("time", "amount left")}<path d="${curve((x) => Math.exp(-k * x), 0, 10, s)}"/>`, g.pick(["Medicine left in the blood, hour by hour", "Value of a phone, year by year"]));
    },
  ],

  "bell-curve": [
    (g) => {
      const sd = g.num(1.4, 2.2);
      const bars = Array.from({ length: 13 }, (_, i) => i);
      const s = scale(-0.5, 12.5, 0, 1.08);
      const body = bars
        .map((i) => {
          const h = normal(i, 6, sd) * g.num(0.9, 1.05);
          const x = s.x(i - 0.42);
          return `<rect x="${x}" y="${s.y(h)}" width="${r1(s.x(i + 0.42) - x)}" height="${r1(Y0 - s.y(h))}" fill="currentColor" stroke="none" opacity="0.35"/>`;
        })
        .join("");
      const [xl, caption] = g.pick([
        ["height", "How many people have each height"],
        ["weight", "How many eggs have each weight"],
        ["total of the dice", "How often each total comes up"],
      ] as const);
      return svg(`${axes(xl, "how many")}${body}<path d="${curve((x) => normal(x, 6, sd), -0.5, 12.5, s)}"/>`, caption);
    },
  ],

  "sweet-spot": [
    (g) => {
      const best = g.num(3.5, 6.5);
      const s = scale(0, 10, 0, 1.1);
      const f = (x: number) => 0.15 + 0.9 * ((x - best) / 6) ** 2;
      return svg(
        `${axes("setting: low to high", "harm")}<path d="${curve(f, 0, 10, s)}"/>${label(s.x(0.9), s.y(1.0), "too little", "start")}${label(s.x(9.2), s.y(1.0), "too much", "end")}`,
        g.pick(["Harm done at each oven temperature", "Total cost at each tyre pressure", "Problems at each amount of watering"]),
      );
    },
  ],

  "flat-at-the-top": [
    (g) => {
      const v = g.num(14, 22);
      const T = v / 5;
      const s = scale(0, T, 0, (v * v) / 20 + 2);
      const top = v / 10;
      const peak = (v * v) / 20;
      const [xl, yl, caption] = g.pick([
        ["time", "height", "Height of a thrown ball over time"],
        ["day of the year", "hours of daylight", "Daylight hours across the year"],
        ["price", "profit", "Profit at each price"],
      ] as const);
      return svg(
        `${axes(xl, yl)}<path d="${curve((t) => v * t - 5 * t * t, 0, T, s)}"/>${line(s.x(top - T * 0.18), s.y(peak), s.x(top + T * 0.18), s.y(peak), `stroke-dasharray="4 3" opacity="0.7"`)}${dot(s.x(top), s.y(peak), 3.5, `fill="currentColor"`)}`,
        caption,
      );
    },
  ],

  symmetry: [
    (g) => {
      const cx = W / 2;
      const ys = [30, 60, 95, 125, 150];
      const xs = ys.map(() => g.int(20, 90));
      const right = ys.map((y, i) => [cx + xs[i], y] as [number, number]);
      const left = ys.map((y, i) => [cx - xs[i], y] as [number, number]).reverse();
      return svg(
        `<path d="${path([[cx, 15], ...right, [cx, 168], ...left, [cx, 15]])}" fill="currentColor" fill-opacity="0.12"/>${line(cx, 8, cx, 174, `stroke-dasharray="5 4" opacity="0.6"`)}`,
        g.pick(["A shape and a line through its middle", "The outline of a vase, cut down the middle"]),
      );
    },
  ],

  "best-shadow": [
    (g) => {
      const m = g.num(0.4, 0.9);
      const c = g.num(1, 3);
      const s = scale(0, 10, 0, 12);
      const pts = Array.from({ length: 9 }, (_, i) => {
        const x = 0.8 + i * 1.1;
        return [x, m * x + c + g.num(-1.4, 1.4)] as [number, number];
      });
      const res = pts.map(([x, y]) => line(s.x(x), s.y(y), s.x(x), s.y(m * x + c), `stroke-width="1" opacity="0.5"`)).join("");
      return svg(
        `${axes("x", "y")}${res}${line(s.x(0), s.y(c), s.x(10), s.y(10 * m + c))}${pts.map(([x, y]) => dot(s.x(x), s.y(y), 3, `fill="currentColor"`)).join("")}`,
        "Scattered points and one straight line drawn through them",
      );
    },
  ],

  balance: [
    (g) => {
      const inflow = g.num(0.55, 0.8);
      const s = scale(0, 10, 0, 1);
      const out = (t: number) => inflow * (1 - Math.exp(-0.5 * t));
      return svg(
        `${axes("time", "litres per minute")}${line(s.x(0), s.y(inflow), s.x(10), s.y(inflow), `stroke-dasharray="6 4"`)}<path d="${curve(out, 0, 10, s)}"/>${label(s.x(9.6), s.y(inflow) - 6, "in", "end")}${label(s.x(9.6), s.y(out(9.6)) + 14, "out", "end")}`,
        "Water flowing into a tank, and out of it as it fills",
      );
    },
  ],

  "special-directions": [
    (g) => {
      const k = g.pick([1.6, 1.8, 2]);
      const ox = 50;
      const oy = 160;
      const u = 70;
      const head = (x: number, y: number, dx: number, dy: number) => {
        const L = Math.hypot(dx, dy);
        const [ux, uy] = [dx / L, dy / L];
        return `<path d="M${r1(x - 9 * ux + 5 * uy)},${r1(y - 9 * uy - 5 * ux)}L${r1(x)},${r1(y)}L${r1(x - 9 * ux - 5 * uy)},${r1(y - 9 * uy + 5 * ux)}"/>`;
      };
      const arrow = (dx: number, dy: number, extra: string) => `${line(ox, oy, r1(ox + dx), r1(oy - dy), extra)}<g ${extra}>${head(r1(ox + dx), r1(oy - dy), dx, -dy)}</g>`;
      const before = [arrow(u, 0, `opacity="0.45" stroke-dasharray="4 3"`), arrow(0, u, `opacity="0.45" stroke-dasharray="4 3"`), arrow(u, u, `opacity="0.45" stroke-dasharray="4 3"`)].join("");
      const after = [arrow(u * k, 0, ""), arrow(0, u, ""), arrow(u * k, u, "")].join("");
      return svg(`<rect x="${ox}" y="${oy - u}" width="${r1(u * k)}" height="${u}" stroke="none" fill="currentColor" fill-opacity="0.07"/>${before}${after}${label(r1(ox + u * k + 6), oy + 4, `×${k} sideways`, "start")}`, "A square stretched sideways: three arrows before (dashed) and after (solid)");
    },
  ],

  "outlier-pull": [
    (g) => {
      const vals = Array.from({ length: 11 }, () => g.num(1, 3.2));
      const big = g.num(8.5, 9.6);
      const all = [...vals, big];
      const mean = all.reduce((a, b) => a + b, 0) / all.length;
      const sorted = [...all].sort((a, b) => a - b);
      const median = (sorted[5] + sorted[6]) / 2;
      const s = scale(0, 10, 0, 1);
      const dots = all.map((v, i) => dot(s.x(v), 100 - (i % 3) * 9, 4, `fill="currentColor"`)).join("");
      return svg(
        `${line(X0, 120, X1, 120, `opacity="0.55" stroke-width="1"`)}${dots}${line(s.x(mean), 60, s.x(mean), 128, `stroke-dasharray="5 3"`)}${label(s.x(mean), 54, "mean")}${line(s.x(median), 70, s.x(median), 128)}${label(s.x(median), 146, "median")}`,
        "Twelve values on a number line, with their mean and median",
      );
    },
  ],

  "rare-events": [
    (g) => {
      const lam = g.num(0.8, 1.8);
      const p = (k: number) => (Math.exp(-lam) * lam ** k) / [1, 1, 2, 6, 24, 120, 720][k];
      const s = scale(-0.5, 6.5, 0, p(Math.floor(lam)) * 1.15);
      const bars = [0, 1, 2, 3, 4, 5, 6]
        .map((k) => `<rect x="${s.x(k - 0.35)}" y="${s.y(p(k))}" width="${r1(s.x(k + 0.35) - s.x(k - 0.35))}" height="${r1(Y0 - s.y(p(k)))}" fill="currentColor" stroke="none" opacity="0.55"/>${label(s.x(k), Y0 + 11, String(k))}`)
        .join("");
      return svg(`${axes("", "how often")}${bars}`, g.pick(["How often an hour brings 0, 1, 2, … calls", "How often a page has 0, 1, 2, … typos"]));
    },
  ],

  "averaging-noise": [
    (g) => {
      const truth = g.num(0.45, 0.6);
      const r = rng(`noise~${truth}`);
      let sum = 0;
      const pts: [number, number][] = [];
      const raw: string[] = [];
      for (let i = 1; i <= 40; i++) {
        const v = truth + (r() - 0.5) * 0.7;
        sum += v;
        pts.push([i, sum / i]);
        raw.push(dot(0, 0, 1.6).replace(`cx="0" cy="0"`, `cx="${r1(X0 + ((i - 1) / 39) * (X1 - X0))}" cy="${r1(Y0 - Math.max(0, Math.min(1, v)) * (Y0 - Y1))}"`) + "");
      }
      const s = scale(1, 40, 0, 1);
      return svg(
        `${axes("number of measurements", "value")}<g fill="currentColor" stroke="none" opacity="0.35">${raw.join("")}</g>${line(X0, s.y(truth), X1, s.y(truth), `stroke-dasharray="5 4" opacity="0.6"`)}<path d="${path(pts.map(([x, y]) => [s.x(x), s.y(y)]))}"/>`,
        "Each new measurement (dots) and the average so far (line)",
      );
    },
  ],

  proportion: [
    (g) => {
      const m = g.num(0.6, 1.1);
      const s = scale(0, 10, 0, 11.5);
      const pts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => dot(s.x(x), s.y(m * x), 3, `fill="currentColor"`)).join("");
      return svg(`${axes(g.pick(["number bought", "litres", "minutes"]), g.pick(["cost", "distance", "pages"]))}${line(s.x(0), s.y(0), s.x(10), s.y(10 * m))}${pts}`, g.pick(["Cost against number bought", "Distance against fuel used", "Pages printed against minutes"]));
    },
  ],

  "step-by-step": [
    (g) => {
      const d = g.int(1, 3);
      const a = g.int(1, 3);
      const n = 8;
      const s = scale(0, n + 0.5, 0, a + d * (n - 1) + 1);
      const bars = Array.from({ length: n }, (_, i) => {
        const v = a + d * i;
        return `<rect x="${s.x(i + 0.15)}" y="${s.y(v)}" width="${r1(s.x(i + 0.85) - s.x(i + 0.15))}" height="${r1(Y0 - s.y(v))}" fill="currentColor" stroke="none" opacity="0.4"/>${i > 0 ? label(s.x(i + 0.5), s.y(v) - 4, `+${d}`) : ""}`;
      }).join("");
      return svg(`${axes("term", "value")}${bars}`, "A list of numbers, each drawn as a bar");
    },
  ],

  logs: [
    (g) => {
      const start = g.pick([0, 1]);
      const ticks = [0, 1, 2, 3, 4, 5].map((k) => 10 ** (k + start));
      const body = ticks.map((t, k) => `${line(X0 + k * 52, 96, X0 + k * 52, 108)}${label(X0 + k * 52, 126, t.toLocaleString("en-GB"))}`).join("");
      return svg(`${line(X0, 102, X0 + 5 * 52, 102)}${body}`, "A number line with equally spaced marks");
    },
  ],

  threshold: [
    (g) => {
      const cut = g.num(4.6, 6.2);
      const s = scale(0, 12, 0, 1.15);
      const healthy = (x: number) => normal(x, 4, 1.3);
      const ill = (x: number) => normal(x, 7.4, 1.4);
      return svg(
        `${axes("test score", "how many")}<path d="${curve(healthy, 0, 12, s)}"/><path d="${curve(ill, 0, 12, s)}" stroke-dasharray="6 4"/>${line(s.x(cut), Y1, s.x(cut), Y0, `stroke-width="2.5"`)}${label(s.x(cut) + 4, Y1 + 8, "cut-off", "start")}`,
        "Test scores of healthy people (solid) and ill people (dashed), with a cut-off",
      );
    },
  ],

  "add-tiny-pieces": [
    (g) => {
      const n = g.pick([10, 14, 20]);
      const a = g.num(0.3, 0.7);
      const f = (x: number) => 0.25 + a * Math.sin((x / 10) * Math.PI) + 0.04 * x;
      const s = scale(0, 10, 0, 1.3);
      const w = 10 / n;
      const rects = Array.from({ length: n }, (_, i) => `<rect x="${s.x(i * w)}" y="${s.y(f((i + 0.5) * w))}" width="${r1(s.x(w) - s.x(0))}" height="${r1(Y0 - s.y(f((i + 0.5) * w)))}" stroke-width="1" fill="currentColor" fill-opacity="0.12"/>`).join("");
      return svg(`${axes("time", "speed")}${rects}<path d="${curve(f, 0, 10, s)}"/>`, "Speed during a trip, with thin strips under the curve");
    },
  ],

  "rate-now": [
    (g) => {
      const x0 = g.num(3, 7);
      const f = (x: number) => 0.012 * x * x * x - 0.1 * x * x + 0.5 * x + 1;
      const df = (x: number) => 0.036 * x * x - 0.2 * x + 0.5;
      const s = scale(0, 10, 0, 8);
      const t = (x: number) => f(x0) + df(x0) * (x - x0);
      return svg(
        `${axes("time", "distance")}<path d="${curve(f, 0, 10, s)}"/>${line(s.x(x0 - 2.2), s.y(t(x0 - 2.2)), s.x(x0 + 2.2), s.y(t(x0 + 2.2)), `stroke-dasharray="5 3"`)}${dot(s.x(x0), s.y(f(x0)), 4, `fill="currentColor"`)}`,
        "Distance travelled over time, with a line touching the curve at one moment",
      );
    },
  ],

  distance: [
    (g) => {
      const [a, b] = [g.int(1, 3), g.int(1, 2)];
      const [c, d] = [g.int(6, 9), g.int(4, 5)];
      const cell = 28;
      const X = (i: number) => 40 + i * cell;
      const Y = (j: number) => 160 - j * cell;
      const grid = [
        ...Array.from({ length: 10 }, (_, i) => line(X(i), Y(0), X(i), Y(5), `stroke-width="1" opacity="0.25"`)),
        ...Array.from({ length: 6 }, (_, j) => line(X(0), Y(j), X(9), Y(j), `stroke-width="1" opacity="0.25"`)),
      ].join("");
      const route = path([
        [X(a), Y(b)],
        [X(c), Y(b)],
        [X(c), Y(d)],
      ]);
      return svg(`${grid}<path d="${route}" stroke-width="3"/>${line(X(a), Y(b), X(c), Y(d), `stroke-dasharray="4 4" opacity="0.6"`)}${dot(X(a), Y(b), 4.5, `fill="currentColor"`)}${dot(X(c), Y(d), 4.5, `fill="currentColor"`)}`, "A street grid, a route along the streets, and a straight line");
    },
  ],

  "choices-multiply": [
    (g) => {
      const [a, b] = [g.int(2, 3), g.int(2, 4)];
      const root = [36, 90] as const;
      const mids = Array.from({ length: a }, (_, i) => [140, 20 + ((i + 0.5) * 140) / a] as const);
      const lines: string[] = [];
      mids.forEach(([mx, my], i) => {
        lines.push(line(root[0], root[1], mx, my));
        for (let j = 0; j < b; j++) {
          const ly = 20 + ((i * b + j + 0.5) * 140) / (a * b);
          lines.push(line(mx, my, 270, ly, `stroke-width="1.5"`), dot(270, ly, 3, `fill="currentColor"`));
        }
      });
      return svg(`${lines.join("")}${dot(root[0], root[1], 4, `fill="currentColor"`)}${mids.map(([x, y]) => dot(x, y, 3.5, `fill="currentColor"`)).join("")}`, "A tree: a first choice, then a second choice from each branch");
    },
  ],

  "effects-add": [
    (g) => {
      const [k1, k2] = [g.num(1.5, 2.5), g.num(3.5, 5)];
      const s = scale(0, 10, -2.2, 5.6);
      const w1 = (x: number) => 0.7 * Math.sin(k1 * x * 0.6) + 3.9;
      const w2 = (x: number) => 0.5 * Math.sin(k2 * x * 0.6 + 1) + 2.2;
      const sum = (x: number) => w1(x) - 3.9 + w2(x) - 2.2 - 0.6;
      return svg(`<path d="${curve(w1, 0, 10, s, 120)}" stroke-width="1.5" opacity="0.7"/><path d="${curve(w2, 0, 10, s, 120)}" stroke-width="1.5" opacity="0.7"/><path d="${curve(sum, 0, 10, s, 120)}"/>`, "Two waves (top) and what you get when both act at once (bottom)");
    },
  ],
};

export const FIGURE_VARIANTS = 10_000;

function makeG(seed: string): G {
  const r = rng(seed);
  return {
    pick: <T,>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)],
    num: (lo, hi) => lo + r() * (hi - lo),
    int: (lo, hi) => lo + Math.floor(r() * (hi - lo + 1)),
  };
}

export function drawFigure(patternId: string, template: number, variant: number): Figure | null {
  const t = FIGURES[patternId]?.[template];
  if (!t || !Number.isInteger(variant) || variant < 0 || variant >= FIGURE_VARIANTS) return null;
  return t(makeG(`fig~${patternId}~${template}~${variant}`));
}
