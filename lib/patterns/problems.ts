/**
 * "No-label" problems: short exam-style questions where the pattern is never
 * named. The student has to notice which idea applies and use it, the step
 * that matters in a real exam paper and the one recognition drills skip.
 * Only after answering is the pattern revealed, with worked steps.
 *
 * Each template returns either a number to work out or a choice of
 * conclusions (the first option is the right one; distractors are real
 * mistakes). Every stated number and every answer is computed, never typed.
 * Plain text only: no maths markup and no dollar signs.
 */
import { rng } from "./random";

type G = {
  pick<T>(xs: readonly T[]): T;
  int(lo: number, hi: number): number;
  two<T>(xs: readonly T[]): [T, T];
};

export type Problem =
  | {
      input: "number";
      prompt: string;
      answer: number;
      /** Absolute tolerance for rounded answers; exact otherwise. */
      tolerance?: number;
      /** The answer as shown after marking, e.g. "5/12 (about 0.417)". */
      show: string;
      steps: string[];
    }
  | {
      input: "choice";
      prompt: string;
      /** The first option is the right one. */
      options: [string, string, string, string];
      steps: string[];
    };

type Template = (g: G) => Problem;

const fmt = (n: number) => n.toLocaleString("en-GB", { maximumFractionDigits: 2 });
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const frac = (n: number, d: number) => {
  const k = gcd(n, d);
  return d / k === 1 ? `${n / k}` : `${n / k}/${d / k}`;
};
const num = (prompt: string, answer: number, steps: string[], show = fmt(answer), tolerance?: number): Problem => ({ input: "number", prompt, answer, steps, show, tolerance });
const choice = (prompt: string, options: [string, string, string, string], steps: string[]): Problem => ({ input: "choice", prompt, options, steps });

export const PROBLEMS: Record<string, Template[]> = {
  "weighted-average": [
    (g) => {
      const w = g.pick([60, 70, 75, 80]);
      const [e, c] = [g.int(10, 19) * 4, g.int(12, 24) * 4];
      const grade = (w * e + (100 - w) * c) / 100;
      return num(
        `A final grade is ${w}% exam and ${100 - w}% coursework. You scored ${e} in the exam and ${c} in coursework. What is your final grade?`,
        grade,
        [`Each part counts by its share: ${w}% of ${e} is ${fmt((w * e) / 100)}, ${100 - w}% of ${c} is ${fmt(((100 - w) * c) / 100)}.`, `Add them: ${fmt(grade)}.`],
        fmt(grade),
        0.01,
      );
    },
    (g) => {
      const [x, y] = g.two([1, 2, 3, 4, 5]);
      const [p, q] = g.two([10, 20, 30, 40, 60]);
      const strength = (x * p + y * q) / (x + y);
      return num(
        `${x} litres of ${p}% juice are mixed with ${y} litres of ${q}% juice. What percentage of the mix is juice? Give your answer to 1 decimal place.`,
        strength,
        [`Juice in total: ${x} × ${p}% + ${y} × ${q}% = ${fmt((x * p + y * q) / 100)} litres.`, `Divide by ${x + y} litres of mix: ${fmt(strength)}%.`],
        `${fmt(strength)}%`,
        0.06,
      );
    },
  ],

  "scale-and-add": [
    (g) => {
      const [a, b] = [g.int(2, 7), g.int(2, 7)];
      const [ax, ay, bx, by] = [g.int(1, 3), g.int(0, 2), g.int(0, 2), g.int(1, 4)];
      return num(
        `One A-step moves a robot ${ax} east and ${ay} north. One B-step moves it ${bx} east and ${by} north. After ${a} A-steps and ${b} B-steps, how far north is it from the start?`,
        a * ay + b * by,
        [`Scale each step and add: ${a} × ${ay} north + ${b} × ${by} north.`, `= ${a * ay + b * by} north.`],
      );
    },
  ],

  proportion: [
    (g) => {
      const [unit, n, m] = [g.int(3, 15), g.int(2, 6), g.int(7, 15)];
      return num(
        `${n} ${g.pick(["notebooks", "tickets", "bags of rice"])} cost ${unit * n} in all. At the same price each, how much do ${m} cost?`,
        unit * m,
        [`One costs ${unit * n} ÷ ${n} = ${unit}.`, `${m} cost ${m} × ${unit} = ${unit * m}.`],
      );
    },
    (g) => {
      const [l, d] = [g.pick([4, 5, 6, 8]), g.pick([150, 250, 350, 450])];
      const fuel = (l * d) / 100;
      return num(`A car uses ${l} litres of fuel every 100 km. How many litres does it use for ${d} km?`, fuel, [`Fuel goes up in step with distance: ${l} × ${d} ÷ 100.`, `= ${fmt(fuel)} litres.`]);
    },
  ],

  exponential: [
    (g) => {
      const [n0, h, k] = [g.pick([50, 100, 200, 300]), g.pick([2, 3, 4]), g.int(3, 6)];
      return num(
        `A culture of ${n0} bacteria doubles every ${h} hours. How many bacteria are there after ${h * k} hours?`,
        n0 * 2 ** k,
        [`${h * k} hours is ${k} doublings.`, `${n0} × 2 to the power ${k} = ${fmt(n0 * 2 ** k)}.`],
      );
    },
    (g) => {
      const [p, r] = [g.pick([1000, 2000, 5000]), g.pick([10, 20])];
      const a = p * (1 + r / 100) ** 2;
      return num(
        `${fmt(p)} is saved at ${r}% interest a year, with the interest left in the account. How much is there after 2 years?`,
        a,
        [`Each year multiplies the amount by ${1 + r / 100}.`, `${fmt(p)} × ${1 + r / 100} × ${1 + r / 100} = ${fmt(a)}.`],
        fmt(a),
        0.5,
      );
    },
  ],

  "averaging-noise": [
    (g) => {
      const [n, e, k] = [g.pick([100, 200, 400]), g.pick([6, 8, 12]), g.pick([2, 3])];
      return num(
        `A poll of ${n} people has a margin of error of about ${e} points. Roughly what margin would a poll of ${fmt(n * k * k)} people have?`,
        e / k,
        [`The margin shrinks like 1 over the square root of the sample size.`, `${k * k} times the people means the square root of ${k * k} = ${k} times smaller: ${fmt(e / k)} points.`],
        `${fmt(e / k)} points`,
        0.05,
      );
    },
  ],

  "base-rate": [
    (g) => {
      const [k, fp] = [g.pick([10, 50, 100]), g.pick([2, 5, 10])];
      const P = 10000;
      const falsePos = ((P - k) * fp) / 100;
      const pct = (100 * k) / (k + falsePos);
      return num(
        `${k} in every ${fmt(P)} people have a condition. A test catches every real case, but also wrongly flags ${fp}% of healthy people. What percentage of people who test positive really have the condition? Give your answer to the nearest whole number.`,
        pct,
        [`Out of ${fmt(P)} people: ${k} real cases, all flagged.`, `${fp}% of the ${fmt(P - k)} healthy people are flagged too: ${fmt(falsePos)}.`, `Real cases among positives: ${k} ÷ ${fmt(k + falsePos)} ≈ ${fmt(pct)}%.`],
        `about ${Math.round(pct)}%`,
        1,
      );
    },
  ],

  "bayes-update": [
    (g) => {
      const [a, b] = g.two([2, 3, 4, 5, 6, 7, 8]);
      return num(
        `A bag is equally likely to be bag A (${a} red balls out of 10) or bag B (${b} red out of 10). You draw one ball and it is red. What is the probability the bag is A? Give a fraction or a decimal.`,
        a / (a + b),
        [`Before the draw: 1/2 each.`, `A red draw is ${a}/10 likely from A and ${b}/10 from B, so the odds become ${a} to ${b}.`, `Probability of A = ${a}/${a + b} = ${frac(a, a + b)}.`],
        frac(a, a + b),
        0.005,
      );
    },
  ],

  "regression-to-mean": [
    (g) => {
      const [who, fix] = g.pick([
        ["The 10 students with the lowest marks on Monday's test", "drank a 'brain booster' juice"],
        ["The football team that had its worst season in years", "hired a new coach"],
        ["The 5 junctions with the most accidents last year", "got speed cameras"],
      ] as const);
      return choice(
        `${who} ${fix}, and did noticeably better the next time. What is the best conclusion?`,
        [
          "Some improvement was expected anyway: an extreme result is partly bad luck, and the luck doesn't repeat.",
          "The change clearly worked, because the results improved.",
          "The second measurement must have been easier for everyone.",
          "Nothing can be learned from results that change over time.",
        ],
        ["They were picked for being extreme, and extreme results are partly chance.", "Next time the chance part is usually ordinary, so results drift back towards average with or without the change.", "To know if the change worked, compare with similar cases that didn't get it."],
      );
    },
  ],

  "sweet-spot": [
    (g) => {
      // Sales fall by k for each 1 added to the price; best price is halfway between cost and the price that sells nothing.
      const k = g.pick([2, 4, 5]);
      const c = g.pick([2, 4, 6]);
      const Z = g.pick([20, 24, 30, 40]);
      const p0 = Z - g.int(6, 10);
      const q0 = k * (Z - p0);
      const best = (Z + c) / 2;
      return num(
        `At a price of ${p0}, a stall sells ${q0} cups a day, and every 1 added to the price loses ${k} sales. Each cup costs ${c} to make. Which price earns the most profit?`,
        best,
        [`Sales hit zero at a price of ${Z}.`, `Profit = (price − ${c}) × sales: too cheap earns little per cup, too dear sells nothing.`, `The best price is halfway between ${c} and ${Z}: ${fmt(best)}.`],
      );
    },
  ],

  "downhill-steps": [
    (g) => {
      const [a, w0] = [g.int(1, 6), g.int(8, 14)];
      const eta = 0.25;
      const w1 = w0 - eta * 2 * (w0 - a);
      return num(
        `A machine is tuning one setting w to make the loss (w − ${a})² as small as possible. It starts at w = ${w0}. Each step it moves w by −0.25 × slope, where the slope is 2(w − ${a}). What is w after one step?`,
        w1,
        [`Slope at w = ${w0}: 2 × (${w0} − ${a}) = ${2 * (w0 - a)}.`, `Step: ${w0} − 0.25 × ${2 * (w0 - a)} = ${fmt(w1)}, closer to the bottom at ${a}.`],
      );
    },
  ],

  "flat-at-the-top": [
    (g) => {
      const L = g.pick([20, 40, 60, 80, 100]);
      return num(
        `A farmer has ${L} m of fence for a rectangular pen. What is the largest area it can enclose, in square metres?`,
        (L / 4) ** 2,
        [`For a fixed perimeter, area peaks when the sides are equal: a square.`, `Each side is ${L} ÷ 4 = ${L / 4} m, so the area is ${fmt((L / 4) ** 2)} square metres.`],
      );
    },
    (g) => {
      const v = g.pick([10, 20, 30]);
      return num(
        `A ball is thrown straight up at ${v} m/s. Its height after t seconds is ${v}t − 5t² metres. What is the greatest height it reaches?`,
        v ** 2 / 20,
        [`At the top the ball is momentarily still: its speed ${v} − 10t is zero at t = ${v / 10}.`, `Height then: ${v} × ${v / 10} − 5 × ${v / 10}² = ${fmt(v ** 2 / 20)} m.`],
      );
    },
  ],

  invariant: [
    (g) => {
      const [r, b] = [g.int(3, 12), g.int(3, 12)];
      const last = r % 2 === 1 ? "Red" : "Blue";
      return choice(
        `A jar holds ${r} red and ${b} blue counters. Repeatedly take out two: if they match, put back one blue; if they differ, put back one red. Exactly one counter is left at the end. What colour is it?`,
        [last, last === "Red" ? "Blue" : "Red", "It depends on the order you take them out", "Either colour, equally likely"],
        ["Look for what never changes: the number of reds either stays the same or drops by 2.", `So whether the reds are odd or even never changes. It starts ${r % 2 ? "odd" : "even"} (${r}).`, `One counter left: ${r % 2 ? "an odd number of reds means it is red" : "an even number of reds means none, so it is blue"}.`],
      );
    },
  ],

  symmetry: [
    (g) => {
      const n = g.pick([4, 6, 8, 10, 12]);
      return num(
        `Two fair ${n}-sided dice are rolled. What is the probability that the first shows a higher number than the second? Give a fraction or a decimal.`,
        (1 - 1 / n) / 2,
        [`Swapping the dice changes nothing, so "first higher" and "second higher" are equally likely.`, `They are equal with probability 1/${n}.`, `So first higher = (1 − 1/${n}) ÷ 2 = ${frac(n - 1, 2 * n)}.`],
        frac(n - 1, 2 * n),
        0.005,
      );
    },
  ],

  balance: [
    (g) => {
      const [a, b] = g.pick([
        [10, 15],
        [20, 30],
        [10, 40],
        [5, 15],
        [30, 20],
      ] as const);
      const share = (100 * b) / (a + b);
      return num(
        `Every month, ${a}% of network A's customers switch to B, and ${b}% of B's customers switch to A. In the long run, what percentage of customers are with A?`,
        share,
        [`In the long run, the flows cancel: ${a}% of A's customers = ${b}% of B's customers.`, `So A : B = ${b} : ${a}, and A's share is ${b} ÷ ${a + b} = ${fmt(share)}%.`],
        `${fmt(share)}%`,
        0.5,
      );
    },
    (g) => {
      const [r, k] = [g.int(2, 9), g.pick([5, 10, 20, 25])];
      return num(
        `Water flows into a tank at ${r} litres a minute, and ${k}% of whatever is in the tank drains out each minute. At what volume, in litres, does the level stop changing?`,
        (100 * r) / k,
        [`The level is steady when inflow equals outflow: ${r} = ${k}% of the volume.`, `Volume = ${r} ÷ ${k / 100} = ${fmt((100 * r) / k)} litres.`],
      );
    },
  ],

  "special-directions": [
    (g) => {
      const [a, b] = g.two([2, 3, 4, 5]);
      return choice(
        `A transformation sends every point (x, y) to (${a}x, ${b}y). Which of these arrows is only stretched, not turned?`,
        ["(1, 0)", "(1, 1)", "(1, 2)", "(2, 1)"],
        [`(1, 0) goes to (${a}, 0): same direction, ${a} times longer.`, `(1, 1) goes to (${a}, ${b}): since ${a} ≠ ${b}, its direction changes.`, "Only arrows along the axes keep their direction here."],
      );
    },
  ],

  "best-shadow": [
    (g) => {
      const m = g.int(10, 30);
      const d = [g.int(1, 4), g.int(1, 4)];
      const xs = [m - d[0], m + d[0], m - d[1], m + d[1]];
      return num(
        `Four measurements of the same length are ${xs.join(", ")} cm. Which single value is closest to all four, in the sense of the smallest total of squared differences?`,
        m,
        [`The value that makes the total squared distance smallest is the mean.`, `(${xs.join(" + ")}) ÷ 4 = ${m}.`],
      );
    },
  ],

  "effects-add": [
    (g) => {
      const [a, b] = g.pick([
        [3, 6],
        [4, 12],
        [6, 12],
        [10, 15],
        [12, 24],
      ] as const);
      const t = (a * b) / (a + b);
      return num(
        `One pipe alone fills a tank in ${a} hours; another alone fills it in ${b} hours. How many hours do they take together?`,
        t,
        [`Rates add: 1/${a} + 1/${b} of the tank per hour = ${frac(a + b, a * b)}.`, `Time = 1 ÷ ${frac(a + b, a * b)} = ${fmt(t)} hours.`],
      );
    },
  ],

  chain: [
    (g) => {
      const [a, b, n] = [g.int(2, 4), g.int(3, 6), g.int(3, 9)];
      return num(
        `Cog A turns cog B ${a} times as fast, and cog B turns cog C ${b} times as fast. If cog A makes ${n} turns, how many turns does cog C make?`,
        a * b * n,
        [`Each link multiplies: A to C is ${a} × ${b} = ${a * b} times as fast.`, `${n} × ${a * b} = ${a * b * n} turns.`],
      );
    },
    (g) => {
      const [a, b, n] = [g.pick([1.1, 1.2, 1.5]), g.pick([100, 150, 160]), g.pick([20, 50])];
      return num(
        `1 euro buys ${a} dollars, and 1 dollar buys ${b} yen. How many yen do ${n} euros buy?`,
        a * b * n,
        [`Euros to yen goes through dollars, so multiply the rates: ${a} × ${b} = ${fmt(a * b)} yen per euro.`, `${n} × ${fmt(a * b)} = ${fmt(a * b * n)} yen.`],
        fmt(a * b * n),
        0.5,
      );
    },
  ],

  "choices-multiply": [
    (g) => {
      const [l, d] = [g.int(2, 3), g.int(2, 4)];
      const total = 26 ** l * 10 ** d;
      return num(
        `A code is ${l} letters (A to Z) followed by ${d} digits (0 to 9). How many different codes are possible?`,
        total,
        [`Each position is chosen separately, so the counts multiply.`, `26 multiplied ${l} times, then 10 multiplied ${d} times: ${fmt(total)}.`],
      );
    },
    (g) => {
      const k = g.pick([4, 5, 10]);
      return num(
        `Three independent machines each break down on a given day with probability 1/${k}. What is the probability all three break down that day? Give a fraction or a decimal.`,
        1 / k ** 3,
        [`Independent events all happening: multiply the chances.`, `1/${k} × 1/${k} × 1/${k} = 1/${k ** 3}.`],
        `1/${k ** 3}`,
        1e-6,
      );
    },
  ],

  "bell-curve": [
    (g) => {
      const [m, s] = [g.pick([150, 160, 170]), g.pick([5, 6, 8])];
      const two = g.pick([true, false]);
      const [lo, hi, pct] = two ? [m - 2 * s, m + 2 * s, 95] : [m - s, m + s, 68];
      return num(
        `Heights in a large group form a bell shape with mean ${m} cm and standard deviation ${s} cm. About what percentage of people are between ${lo} and ${hi} cm?`,
        pct,
        [`Lots of small causes add up to a bell (normal) shape.`, `${two ? "Within 2 standard deviations of the mean lies about 95%" : "Within 1 standard deviation of the mean lies about 68%"}.`],
        `about ${pct}%`,
        2,
      );
    },
  ],

  "rare-events": [
    (g) => {
      const [r, t] = [g.pick([6, 12, 18, 24]), g.pick([10, 20, 30, 40])];
      return num(
        `Calls arrive at a help desk at random, about ${r} an hour on average. How many calls do you expect in ${t} minutes?`,
        (r * t) / 60,
        [`Random arrivals at a steady average rate: expect rate × time.`, `${r} per 60 minutes × ${t} minutes = ${fmt((r * t) / 60)}.`],
      );
    },
  ],

  "who-was-measured": [
    (g) => {
      const [who, claim] = g.pick([
        ["A magazine asks readers to post in whether they enjoy its puzzles", "readers enjoy the puzzles"],
        ["A gym asks its members how often they exercise", "people exercise most days"],
        ["An app asks users who rate it whether they would recommend it", "people would recommend the app"],
      ] as const);
      const pct = g.int(80, 95);
      return choice(
        `${who}; ${pct}% of replies say yes. What is the best conclusion?`,
        [
          "It says little about everyone: the people who replied are not a fair cross-section.",
          `About ${pct}% of all ${claim.split(" ")[0]} agree that ${claim}.`,
          "The result is wrong because the percentage is too high to believe.",
          "It would be fair if more of the same people replied.",
        ],
        ["Who answered decides the result: here, the people most likely to say yes chose to reply.", "More replies from the same kind of people don't fix that; a random sample does."],
      );
    },
  ],

  "hidden-cause": [
    (g) => {
      const [link, plan, c] = g.pick([
        ["towns with more libraries have more crime", "closing libraries to reduce crime", "a larger population"],
        ["weeks with more ice cream sold have more drownings", "banning ice cream to reduce drownings", "hot weather"],
        ["fires attended by more fire engines do more damage", "sending fewer fire engines to limit damage", "a bigger fire"],
      ] as const);
      return choice(
        `Records show that ${link}. Someone proposes ${plan}. What is the best response?`,
        [
          `Check first whether something else, such as ${c}, drives both.`,
          "Do it: the data show one causes the other.",
          "Do the opposite: the link must run the other way.",
          "Ignore it: links in data are always coincidences.",
        ],
        ["Two things rising together doesn't show one causes the other.", `Here ${c} plausibly raises both, so cutting one wouldn't touch the other.`],
      );
    },
  ],

  "real-or-luck": [
    (g) => {
      const n = 10;
      const h = g.int(7, 9);
      let tail = 0;
      const choose = (n: number, k: number) => {
        let c = 1;
        for (let i = 1; i <= k; i++) c = (c * (n - i + 1)) / i;
        return c;
      };
      for (let k = h; k <= n; k++) tail += choose(n, k);
      const p = tail / 2 ** n;
      return num(
        `A coin lands heads ${h} times in 10 flips. If the coin were fair, what is the probability of ${h} or more heads in 10 flips? Give your answer to 3 decimal places.`,
        p,
        [`Count the ways to get ${h} or more heads out of 10: ${tail}.`, `Divide by the 1,024 equally likely sequences: ${tail}/1024 ≈ ${p.toFixed(3)}.`, `${p < 0.05 ? "Under 5%: surprising for a fair coin, though not impossible." : "Not that rare: chance alone could easily do this."}`],
        p.toFixed(3),
        0.002,
      );
    },
  ],

  overfitting: [
    (g) => {
      const n = g.int(15, 30);
      return choice(
        `Model A has ${n - 1} adjustable settings and fits all ${n} of last year's results perfectly. Model B has 2 settings and fits most of them closely. Which should you expect to predict next year's results better?`,
        ["Model B", "Model A", "They will be equally good", "Neither can be used"],
        [`With ${n - 1} settings for ${n} results, A can bend to fit the noise in last year's data.`, "B can only capture the broad trend, which is what carries over to new data."],
      );
    },
  ],

  threshold: [
    (g) => {
      const [sick, healthy] = [g.pick([100, 200]), g.pick([900, 1800])];
      const [tp, fp] = [Math.round(sick * g.pick([0.8, 0.9])), Math.round(healthy * g.pick([0.05, 0.1]))];
      const prec = tp / (tp + fp);
      return num(
        `A screening test flags anyone scoring above a cut-off. Of ${sick} sick people, ${tp} are flagged; of ${healthy} healthy people, ${fp} are flagged. What fraction of flagged people are actually sick? Give a decimal to 2 places.`,
        prec,
        [`Flagged in total: ${tp} + ${fp} = ${tp + fp}.`, `Sick among them: ${tp} ÷ ${tp + fp} ≈ ${prec.toFixed(2)}.`, "Lowering the cut-off would flag more sick people and more healthy ones too."],
        prec.toFixed(2),
        0.006,
      );
    },
  ],

  "step-by-step": [
    (g) => {
      const [a, d, n] = [g.pick([50, 100, 200]), g.pick([10, 20, 25]), g.int(6, 12)];
      const total = (n * (2 * a + (n - 1) * d)) / 2;
      return num(
        `You save ${a} in the first month and ${d} more each month than the month before. How much have you saved in total after ${n} months?`,
        total,
        [`Each month is the one before plus ${d}: ${a}, ${a + d}, ${a + 2 * d}, …, ${a + (n - 1) * d}.`, `Add first and last, times ${n} ÷ 2: (${a} + ${a + (n - 1) * d}) × ${n} ÷ 2 = ${fmt(total)}.`],
      );
    },
  ],

  "add-tiny-pieces": [
    (g) => {
      const [v, t] = [g.pick([10, 20, 30]), g.pick([6, 8, 10])];
      return num(
        `A car's speed rises steadily from 0 to ${v} m/s over ${t} seconds. How far does it travel in that time, in metres?`,
        (v * t) / 2,
        [`Distance is the sum of speed × tiny time pieces: the area under the speed-time graph.`, `That area is a triangle: ½ × ${t} × ${v} = ${fmt((v * t) / 2)} m.`],
      );
    },
  ],

  "rate-now": [
    (g) => {
      const [x, r] = [g.int(3, 9), g.pick([2, 3])];
      return num(
        `The side of a square grows at ${r} cm per second. How fast is its area growing, in square cm per second, at the moment the side is ${x} cm?`,
        2 * x * r,
        [`Area = side². At this instant it changes at 2 × side × (rate of the side).`, `2 × ${x} × ${r} = ${2 * x * r} square cm per second.`],
      );
    },
  ],

  distance: [
    (g) => {
      const [a, b, c, d] = [g.int(0, 9), g.int(0, 9), g.int(0, 9), g.int(0, 9)];
      return num(
        `In a city laid out in a grid, you are at corner (${a}, ${b}) and need to reach corner (${c}, ${d}), moving only along streets. What is the shortest number of blocks?`,
        Math.abs(a - c) + Math.abs(b - d),
        [`Along streets, distance is blocks across plus blocks up, not the straight line.`, `|${a} − ${c}| + |${b} − ${d}| = ${Math.abs(a - c) + Math.abs(b - d)}.`],
      );
    },
  ],

  logs: [
    (g) => {
      const [a, b] = g.two([2, 3, 4, 5, 6]);
      const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
      return num(
        `One solution has a pH of ${lo} and another a pH of ${hi}. How many times more acidic is the pH ${lo} solution?`,
        10 ** (hi - lo),
        [`Each step of pH is a factor of 10 in acidity.`, `${hi - lo} steps: 10 multiplied ${hi - lo} times = ${fmt(10 ** (hi - lo))}.`],
      );
    },
  ],

  randomise: [
    (g) => {
      const what = g.pick(["a new revision app", "a new warm-up routine", "a new homework policy"]);
      return choice(
        `A school wants to know whether ${what} really raises test scores. Which plan gives the fairest answer?`,
        [
          "Toss a coin for each student to decide who gets it, then compare the two groups.",
          "Let students choose whether to use it, then compare the two groups.",
          "Give it to the top class and compare them with the rest.",
          "Compare this year's scores with last year's.",
        ],
        ["Any group chosen by people can differ in hidden ways (keener, stronger, a different year).", "A coin toss leaves only chance to split them, so a difference left over is down to the change."],
      );
    },
  ],

  "outlier-pull": [
    (g) => {
      const base = [g.int(20, 30), g.int(20, 30), g.int(20, 30), g.int(20, 30)];
      const big = g.pick([200, 300, 500]);
      const xs = [...base, big].sort((x, y) => x - y);
      const mean = xs.reduce((s, x) => s + x, 0) / 5;
      const median = xs[2];
      return num(
        `Five people's weekly earnings are ${xs.join(", ")}. How much bigger is the mean than the median?`,
        mean - median,
        [`Mean: (${xs.join(" + ")}) ÷ 5 = ${fmt(mean)}.`, `Median (the middle value): ${median}.`, `One extreme value drags the mean up by ${fmt(mean - median)}; the median barely notices.`],
      );
    },
  ],

  undo: [
    (g) => {
      const p = g.pick([10, 20, 25, 40]);
      const original = g.pick([40, 60, 80, 120, 200]);
      const price = (original * (100 - p)) / 100;
      return num(
        `After a ${p}% discount, a jacket costs ${fmt(price)}. What was its price before the discount?`,
        original,
        [`The discount multiplied the price by ${(100 - p) / 100}.`, `Undo it by dividing: ${fmt(price)} ÷ ${(100 - p) / 100} = ${original}.`],
      );
    },
    (g) => {
      const [k, start] = [g.int(2, 9), g.int(3, 20)];
      return num(
        `I think of a number, double it and add ${k}, and get ${2 * start + k}. What was my number?`,
        start,
        [`Undo the steps in reverse order: take away ${k}, then halve.`, `(${2 * start + k} − ${k}) ÷ 2 = ${start}.`],
      );
    },
  ],

  "change-viewpoint": [
    (g) => {
      const [a, b] = g.two([40, 50, 60, 80, 90, 100]);
      const d = ((a + b) * g.pick([1, 2, 3])) / 2;
      const minutes = (d / (a + b)) * 60;
      return num(
        `Two trains are ${fmt(d)} km apart on the same track, heading towards each other at ${a} km/h and ${b} km/h. How many minutes until they meet?`,
        minutes,
        [`Look from one train: it is still, and the other closes in at ${a} + ${b} = ${a + b} km/h.`, `${fmt(d)} ÷ ${a + b} hours = ${fmt(minutes)} minutes.`],
      );
    },
  ],
};

export const PROBLEM_VARIANTS = 10_000;

function makeG(seed: string): G {
  const r = rng(seed);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
  return {
    pick,
    int: (lo, hi) => lo + Math.floor(r() * (hi - lo + 1)),
    two: <T,>(xs: readonly T[]): [T, T] => {
      const i = Math.floor(r() * xs.length);
      let j = Math.floor(r() * (xs.length - 1));
      if (j >= i) j++;
      return [xs[i], xs[j]];
    },
  };
}

export function makeProblem(patternId: string, template: number, variant: number): Problem | null {
  const t = PROBLEMS[patternId]?.[template];
  if (!t || !Number.isInteger(variant) || variant < 0 || variant >= PROBLEM_VARIANTS) return null;
  return t(makeG(`prob~${patternId}~${template}~${variant}`));
}

/**
 * Read a typed number: commas and spaces ignored, a trailing % allowed, and
 * fractions such as 5/12. Null if it isn't a number.
 */
export function parseAnswer(text: string): number | null {
  const t = String(text).replace(/[\s,]/g, "").replace(/%$/, "").replace(/−/g, "-");
  if (!t || t.length > 30) return null;
  const f = t.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (f) {
    const d = Number(f[2]);
    return d === 0 ? null : Number(f[1]) / d;
  }
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(t) ? Number(t) : null;
}

/** Whether a typed answer matches, within the problem's tolerance (exact up to rounding error otherwise). */
export function checkNumber(p: Extract<Problem, { input: "number" }>, text: string): boolean | null {
  const v = parseAnswer(text);
  if (v === null) return null;
  const tol = p.tolerance ?? Math.max(1e-9, Math.abs(p.answer) * 1e-9);
  return Math.abs(v - p.answer) <= tol + 1e-12;
}
