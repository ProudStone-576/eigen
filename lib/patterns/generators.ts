/**
 * Fresh everyday examples for every pattern, generated from templates.
 *
 * Speed of recognition comes from many stored encounters, so a student who
 * meets the same four sentences again and again gets fast at those sentences,
 * not at the pattern. Each template keeps the pattern's structure fixed and
 * varies everything around it: the setting, the objects, the numbers and the
 * wording. A variant number picks one combination, deterministically, so an
 * item id can carry it and the server can rebuild the text to grade it.
 *
 * Rules for templates: every combination must fit its pattern and must not
 * honestly fit a pattern outside its `near` list (those are never offered as
 * wrong answers). Any number stated is computed, never guessed. Plain text
 * only: no maths markup and no dollar signs.
 */
import { rng } from "./random";

type G = {
  /** One item from a list. */
  pick<T>(xs: readonly T[]): T;
  /** A whole number from lo to hi inclusive. */
  int(lo: number, hi: number): number;
  /** Two different items from a list, in random order. */
  two<T>(xs: readonly T[]): [T, T];
};

type Template = (g: G) => string;

const fmt = (n: number) => n.toLocaleString("en-GB");
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

export const TEMPLATES: Record<string, Template[]> = {
  "weighted-average": [
    (g) => {
      const a = g.pick([60, 70, 75, 80]);
      return `Your ${g.pick(["physics", "history", "chemistry", "economics", "biology"])} grade is ${a}% final exam and ${100 - a}% coursework.`;
    },
    (g) => {
      const [x, y] = g.two([1, 2, 3, 4, 5]);
      const [p, q] = g.two([10, 20, 30, 40, 50, 60]);
      const liquid = g.pick(["juice", "syrup", "salt water", "fruit squash"]);
      return `Mixing ${x} litres of ${p}% ${liquid} with ${y} litres of ${q}% ${liquid} gives a mix whose strength is closer to ${x > y ? p : q}%.`;
    },
    (g) => {
      const [t1, t2] = g.two([1, 2, 3, 4]);
      const [v1, v2] = g.two([40, 50, 60, 80, 90]);
      return `A trip goes ${plural(t1, "hour")} at ${v1} km/h, then ${plural(t2, "hour")} at ${v2} km/h. The average speed for the whole trip is nearer ${t1 > t2 ? v1 : v2} km/h.`;
    },
    (g) => {
      const [n1, n2] = g.two([12, 18, 25, 30, 40]);
      const [m1, m2] = g.two([58, 64, 71, 77, 83]);
      return `Class A has ${n1} students averaging ${m1}, and class B has ${n2} averaging ${m2}. Put together, the average sits closer to class ${n1 > n2 ? "A" : "B"}'s.`;
    },
    (g) => {
      const item = g.pick(["shares", "bags of rice", "concert tickets", "litres of petrol"]);
      return `The average price you paid for ${item} bought at three different prices, in different amounts each time.`;
    },
  ],

  "scale-and-add": [
    (g) => {
      const [a, b] = [g.int(2, 6), g.int(1, 5)];
      return `A robot on a grid reaches any square by moving some steps forward and some steps sideways, like ${a} forward and ${b} across.`;
    },
    (g) => `Every colour a ${g.pick(["printer", "screen", "stage lighting desk"])} makes comes from some amount of each of a few basic colours, mixed together.`,
    (g) => {
      const [i1, i2] = g.two(["flour", "sugar", "butter", "oats", "milk"]);
      return `A recipe uses ${plural(g.int(2, 5), "part")} ${i1} to ${plural(g.int(1, 3), "part")} ${i2}; any batch is those ingredients, each scaled, put together.`;
    },
    (g) => {
      const [x, y] = g.two(["bread", "milk", "eggs", "rice", "apples"]);
      return `A shopping basket's cost is ${g.int(2, 5)} times the price of ${x} plus ${g.int(1, 4)} times the price of ${y}.`;
    },
    (g) => `A ${g.pick(["plane", "drone", "glider"])}'s track over the ground combines its own heading and speed with whatever the wind adds.`,
  ],

  proportion: [
    (g) => {
      const [p, n] = [g.int(3, 25), g.int(2, 12)];
      return `${g.pick(["Notebooks", "Pens", "Tickets", "Mangoes"])} cost ${p} each, so ${n} of them cost ${p * n}.`;
    },
    (g) => {
      const [l, k] = [g.int(5, 9), g.int(2, 6)];
      return `A car uses ${l} litres of fuel every 100 km, so ${k * 100} km takes ${l * k} litres.`;
    },
    (g) => {
      const [s, c] = [g.pick([2, 5, 10, 25]), g.int(2, 9)];
      return `A map's scale is 1 cm to ${s} km, so ${c} cm on the map is ${c * s} km on the ground.`;
    },
    (g) => {
      const [r, m] = [g.int(12, 40), g.int(2, 9)];
      return `A printer prints ${r} pages a minute, so ${m} minutes gives ${r * m} pages.`;
    },
    (g) => `Doubling a ${g.pick(["cake", "curry", "pancake", "lemonade"])} recipe means doubling every ingredient.`,
  ],

  exponential: [
    (g) => {
      const thing = g.pick(["savings account", "town's population", "channel's subscriber count"]);
      return `A ${thing} grows by ${g.pick([3, 5, 8, 10])}% every ${g.pick(["year", "month"])}, on top of everything it has already gained.`;
    },
    (g) => `The amount of a ${g.pick(["medicine", "painkiller", "caffeine dose"])} left in the blood halves every ${g.int(3, 8)} hours.`,
    (g) => `${g.pick(["A meme's shares", "An app's downloads", "A petition's signatures"])} double every ${plural(g.int(2, 5), "day")}.`,
    (g) => `A ${g.pick(["phone", "laptop", "games console", "motorbike"])} is worth ${g.pick([10, 15, 20, 25])}% less at the end of each year than at the start of it.`,
    (g) => `${g.pick(["Bacteria", "Yeast cells", "Algae"])} split in two every ${g.pick([20, 30, 45])} minutes.`,
  ],

  "averaging-noise": [
    (g) => {
      const n1 = g.pick([100, 200, 400]);
      const k = g.pick([2, 3]);
      return `A survey of ${fmt(n1 * k * k)} people is only about ${k} times as precise as one of ${fmt(n1)}, not ${k * k} times.`;
    },
    (g) => {
      const n = g.pick([10, 20, 50]);
      const things = g.pick(["swings of a pendulum", "laps of a toy train", "drips from a tap", "bounces of a ball"]);
      return `Timing ${n} ${things} together and dividing by ${n} gives a better time than timing just one.`;
    },
    (g) => `A ${g.pick(["batter's", "striker's", "bowler's", "shooter's"])} average after ${g.int(30, 60)} games is far steadier than after ${g.int(2, 4)}.`,
    (g) => `Reading a flickering ${g.pick(["thermometer", "voltmeter", "light meter"])} ${g.int(3, 8)} times and averaging the readings.`,
    (g) => `A big school's average exam score is far steadier from year to year than ${g.pick(["any single student's score", "a class of five's average"])}.`,
  ],

  "base-rate": [
    (g) => {
      const acc = g.pick([95, 98, 99]);
      const n = g.pick([1000, 5000, 10000]);
      return `A test that is ${acc}% accurate flags a condition only 1 in ${fmt(n)} people have, so most of the people it flags don't have it.`;
    },
    (g) => {
      const n = g.pick([2000, 10000, 50000]);
      return `A ${g.pick(["luggage scanner", "parcel scanner", "factory sensor"])} that is right ${g.pick([97, 98, 99])}% of the time checks ${fmt(n)} items for a fault only about one of them has.`;
    },
    (g) => `A quiet person who loves ${g.pick(["reading", "books", "poetry"])} sounds like a librarian, but there are many times more salespeople than librarians.`,
    (g) => {
      const [k, n] = [g.pick([100, 200]), g.pick([10000, 20000])];
      return `A fraud filter wrongly flags 1 in ${k} honest payments, while only 1 in ${fmt(n)} payments is fraud.`;
    },
  ],

  "bayes-update": [
    (g) => {
      const [role, belief, clue] = g.pick([
        ["doctor", "a diagnosis", "test result"],
        ["mechanic", "a guess about the fault", "noise the engine makes"],
        ["birdwatcher", "a guess about the species", "call they hear"],
        ["detective", "a suspect", "clue"],
      ] as const);
      return `A ${role} grows more confident in ${belief} with each ${clue} that fits, and less with each that doesn't.`;
    },
    (g) => `Your suspicion that a coin is two-headed rises a little with each head in a row: ${g.int(3, 7)} heads so far.`,
    (g) => {
      const [w1, w2] = g.two(["winner", "free", "urgent", "prize", "claim now"]);
      return `A spam filter's suspicion of an email climbs as it spots words like '${w1}' and '${w2}'.`;
    },
    (g) => g.pick(["A navigation app revises its best guess of where you are", "A lost-phone tracker narrows down where the phone is", "A self-driving car updates where it thinks the cyclist ahead is"]) + " each time a new reading comes in.",
  ],

  "regression-to-mean": [
    (g) => `The ${g.int(5, 12)} students who scored lowest on the first ${g.pick(["maths", "spelling", "geography"])} test did better on the retest, with no extra help.`,
    (g) => `A ${g.pick(["football", "cricket", "hockey", "basketball"])} team that had its best season ever usually does a little worse the next season.`,
    (g) => `The ${g.int(3, 8)} ${g.pick(["shops", "branches", "stalls"])} with the worst sales last month mostly did better this month without any changes.`,
    (g) => {
      const [who, what] = g.pick([
        ["trainee pilot", "landing"],
        ["player", "game"],
        ["singer", "audition"],
      ] as const);
      return `A ${who} praised after an unusually good ${what} tends to do less well the next time.`;
    },
    (g) => `Very tall ${g.pick(["parents", "fathers", "mothers"])} tend to have tall children, but not quite as tall as themselves.`,
  ],

  "sweet-spot": [
    (g) => {
      const [thing, low, high] = g.pick([
        ["oven temperature", "the cake stays raw", "it burns"],
        ["fertiliser dose", "the plant starves", "the roots burn"],
        ["tyre pressure", "fuel is wasted", "grip is lost"],
        ["guitar string tension", "it flops", "it snaps"],
        ["ticket price", "there's no profit", "the seats stay empty"],
      ] as const);
      return `Set the ${thing} low and ${low}; set it high and ${high}.`;
    },
    (g) => g.pick(["Revision breaks: none and you tire out, too many and you never get going.", "Rest days in training: none and you wear out, too many and you lose fitness."]),
    (g) => `A ${g.pick(["fishing town", "forest owner", "farmer"])} that takes too little earns nothing, and one that takes too much has nothing left next year.`,
    (g) => `${g.pick(["Salt in soup", "Sugar in tea", "Spice in a curry"])}: too little is bland, too much is unbearable.`,
    (g) => {
      const [lo, hi] = [g.int(2, 5) * 10, g.int(15, 30) * 10];
      return `A ${g.pick(["T-shirt", "phone case", "concert ticket"])} priced at ${lo} sells out at a loss, priced at ${hi} hardly sells, and earns most somewhere between.`;
    },
    (g) => {
      const [a, b] = [g.int(1, 2), g.int(9, 14)];
      return `Watering a ${g.pick(["cactus", "tomato plant", "fern"])} ${a} time${a === 1 ? "" : "s"} a month dries it out, and ${b} times a week drowns it.`;
    },
  ],

  "downhill-steps": [
    (g) => {
      const [thing, goal] = g.pick([
        ["a shower dial", "the right water temperature"],
        ["the brightness of a phone screen", "easy reading"],
        ["the seasoning in a sauce, tasting as you go,", "the right flavour"],
        ["the height of a chair", "a comfortable back"],
      ] as const);
      return `Adjusting ${thing} a little at a time, each time in whichever direction brings you closer to ${goal}.`;
    },
    (g) => `A ${g.pick(["robot", "hiker", "rolling marble"])} finds the bottom of a ${g.pick(["valley", "bowl-shaped field", "foggy hillside"])} by always stepping where the ground slopes down.`,
    (g) => `Tuning a ${g.pick(["guitar", "violin", "sitar"])} string: tighten slightly, listen, and adjust again.`,
    (g) => `A coach changes the training load a little each week, depending on whether the ${g.pick(["runner's", "swimmer's", "cyclist's"])} times improved.`,
    (g) => {
      const d = g.pick([1, 2, 5]);
      return `Cutting a price by ${d} at a time while sales keep rising, and stopping when they stop rising.`;
    },
  ],

  "flat-at-the-top": [
    (g) => `A ${g.pick(["ball", "stone", "shuttlecock", "water balloon"])} thrown straight up stops for an instant at its highest point.`,
    (g) => {
      const [moment, q] = g.pick([
        ["the longest day of the year", "day length barely changes from one day to the next"],
        ["the shortest day of the year", "sunset time hardly moves for a week or so"],
        ["the hottest part of the afternoon", "the temperature stays almost level for a while"],
      ] as const);
      return `Around ${moment}, ${q}.`;
    },
    (g) => {
      const half = g.pick([20, 30, 40, 50]);
      const side = half / 2;
      return `A fence ${half * 2} m long encloses the most area as a ${side} m square, and a rectangle of ${side + 1} m by ${side - 1} m encloses almost as much.`;
    },
    (g) => `A ${g.pick(["swing", "pendulum", "skateboarder on a half-pipe"])} slows almost to a stop at the highest point of each swing.`,
    (g) => {
      const h = g.int(5, 20);
      return `A ${g.pick(["ball", "stone", "dart"])} that rises to ${h} m is only a few centimetres lower a split second before and after its peak.`;
    },
    (g) => {
      const p = g.int(20, 60);
      return `A shop's profit is highest at a price of ${p}, and a price of ${p + 1} or ${p - 1} earns almost exactly the same.`;
    },
  ],

  invariant: [
    (g) => {
      const [n, total] = [g.int(3, 6), g.int(20, 60)];
      const things = g.pick(["marbles", "cards", "sweets", "coins"]);
      return `However ${n} friends pass ${things} between them, the total stays ${total} ${things}.`;
    },
    (g) => `Cutting a paper ${g.pick(["square", "triangle", "star", "rectangle"])} into pieces and rearranging them never changes its total area.`,
    (g) => `Squashing a ${g.pick([200, 300, 500])} g lump of clay into a new shape changes how it looks, but not how much clay there is.`,
    (g) => `Every handshake involves two hands, so at any ${g.pick(["party", "meeting", "tournament"])} the total number of hands shaken is even.`,
    (g) => `Shuffling a deck changes the order of the cards but never how many ${g.pick(["red cards", "aces", "hearts"])} it holds.`,
  ],

  symmetry: [
    (g) => {
      const n = g.pick([4, 6, 8, 12, 20]);
      return `A fair ${n}-sided die has no reason to prefer any face, so each face comes up with chance 1 in ${n}.`;
    },
    (g) => `In a knockout of ${g.pick(["four", "eight", "sixteen"])} equally strong teams, no team is special, so every team's chance of the title is the same.`,
    (g) => `Folding a ${g.pick(["paper heart", "paper kite", "paper mask"])} down its middle line before cutting, so a single cut makes both sides match.`,
    (g) => `Swapping the two players in a fair game changes nothing, so each wins half the time.`,
    (g) => {
      const n = g.int(3, 12);
      return `A spinner split into ${n} equal sectors has no favourite, so it lands on each one with chance 1 in ${n}.`;
    },
    (g) => {
      const n = g.int(5, 20);
      return `Drawing blindfolded from a bag of ${n} identical-feeling ${g.pick(["balls", "tokens", "marbles"])}, each one is as likely as any other to come out.`;
    },
  ],

  balance: [
    (g) => `A ${g.pick(["tank", "bath", "pond"])} filling at ${g.int(2, 9)} litres a minute, leaking faster the fuller it gets, settles at a level where the water leaves as fast as it arrives.`,
    (g) => `In a ${g.pick(["car park", "hospital ward", "doctor's waiting room"])} the number of occupied places levels off once new arrivals match departures.`,
    (g) => `Customers switch between two ${g.pick(["phone networks", "supermarkets", "streaming services"])} every month, yet the split between them stays steady.`,
    (g) => `The number of ${g.pick(["fish in a lake", "deer in a forest", "birds on an island"])} stays about the same each year, because births and arrivals match deaths and departures.`,
  ],

  "special-directions": [
    (g) => `Stretching a ${g.pick(["rubber sheet", "photo", "grid drawn on a balloon"])} ${g.pick(["sideways", "upwards"])}: lines along the stretch just get longer, while slanted lines tilt.`,
    (g) => `When a ${g.pick(["globe", "bicycle wheel", "ceiling fan", "potter's wheel"])} spins, only the points along its axle don't move.`,
    (g) => `A cloud of data points shaped like a ${g.pick(["cigar", "rugby ball", "long smear"])} has one long direction where the points spread out most.`,
    (g) => `A ${g.pick(["bridge", "tall building", "guitar string"])} sways in a few natural shapes, and every wobble it makes is a mix of them.`,
    (g) => {
      const [pile, items] = g.pick([
        ["deck of cards", "cards"],
        ["pile of books", "books"],
        ["stack of paper", "sheets"],
      ] as const);
      return `Pushing the top of a ${pile} sideways: everything slides, but the ${items} stay flat, pointing the same way as before.`;
    },
    (g) => {
      const k = g.int(2, 5);
      return `A transformation that stretches one direction ${k} times and leaves the other alone: arrows along those two directions only change length.`;
    },
  ],

  "best-shadow": [
    (g) => `Drawing the single straight line that passes closest to ${g.int(8, 40)} scattered points on a graph.`,
    (g) => `Summing up a ${g.pick(["long film", "whole chapter", "two-hour meeting"])} in one sentence that keeps as much of it as possible.`,
    (g) => `Choosing the one flat slope that matches a curved ${g.pick(["hillside", "roof", "ramp"])} as closely as possible along its whole length.`,
    (g) => `Fitting the closest possible circle to a slightly ${g.pick(["squashed", "lumpy", "dented"])} ${g.pick(["wheel", "plate", "coin"])} outline.`,
  ],

  "effects-add": [
    (g) => {
      const [a, b, c] = [g.int(20, 60), g.int(5, 25), g.int(2, 9)];
      const [x, y, z] = g.pick([
        ["food", "drinks", "service"],
        ["the room", "breakfast", "parking"],
        ["the jacket", "delivery", "gift wrap"],
      ] as const);
      return `A bill is ${a} for ${x}, plus ${b} for ${y}, plus ${c} for ${z}: ${a + b + c} in all.`;
    },
    (g) => {
      return g.pick([
        "Two heaters warming one room: the heat it gets is the two outputs added together.",
        "Two taps filling one bath: water arrives at the two rates added together.",
        "Two pumps emptying one flooded cellar: they clear it at their two rates added together.",
      ]);
    },
    (g) => `${g.pick(["Two", "Three", "Four"])} people push a stuck ${g.pick(["car", "cart", "boat"])} together, and their pushes add up.`,
    (g) => `Ripples from two ${g.pick(["stones", "raindrops", "ducks"])} on a pond pass through each other and add where they overlap.`,
  ],

  chain: [
    (g) => {
      const [a, b] = [g.int(2, 4), g.int(2, 5)];
      return `Cog A spins cog B ${a} times as fast, and cog B spins cog C ${b} times as fast, so C spins ${a * b} times as fast as A.`;
    },
    (g) => {
      const [c1, c2, c3] = g.pick([
        ["rupees", "dollars", "yen"],
        ["pounds", "euros", "francs"],
        ["miles", "kilometres", "metres"],
      ] as const);
      return `Changing ${c1} into ${c2} at one rate and those ${c2} into ${c3} at another: the overall rate is the two rates multiplied.`;
    },
    (g) => `A ${g.pick(["factory line", "water treatment plant", "car wash"])} where each stage works on whatever the stage before it passed on.`,
    (g) => {
      const [a, b] = [g.int(2, 5), g.int(2, 6)];
      return `A microphone's signal goes through one amplifier that boosts it ${a} times and then another that boosts it ${b} times: ${a * b} times in all.`;
    },
  ],

  "choices-multiply": [
    (g) => {
      const [a, b] = [g.int(3, 6), g.int(2, 5)];
      const [x, y] = g.pick([
        ["shirts", "trousers"],
        ["tops", "skirts"],
        ["hats", "scarves"],
      ] as const);
      return `${a} ${x} and ${b} ${y} make ${a * b} different outfits.`;
    },
    (g) => {
      const k = g.pick([3, 4, 5]);
      return `A ${k}-digit code using the digits 0 to 9 has ${fmt(10 ** k)} possibilities.`;
    },
    (g) => {
      const [a, b, c] = [g.int(2, 5), g.int(3, 6), g.int(2, 4)];
      return `A phone comes in ${a} models, ${b} colours and ${c} storage sizes: ${a * b * c} different choices.`;
    },
    (g) => `The chance that ${g.pick(["three", "four", "five"])} fair coins all land heads is one half multiplied by itself once for each coin.`,
  ],

  "bell-curve": [
    (g) => {
      const [m, src] = g.pick([
        ["lengths", "fish of one kind in a large lake"],
        ["weights", "eggs from the same farm"],
        ["heights", "adults in a big city"],
      ] as const);
      return `The ${m} of ${fmt(g.int(5, 20) * 100)} ${src}: most near the middle, few at either extreme.`;
    },
    (g) => `The total of ${g.int(10, 30)} dice, rolled again and again: middling totals are common, extreme ones rare.`,
    (g) => {
      const [machine, out] = g.pick([
        ["lathe", "bolts"],
        ["bottling machine", "bottle fills"],
        ["bread slicer", "slices"],
      ] as const);
      return `Many small wobbles in a ${machine} make its ${out} cluster around the target size.`;
    },
    (g) => `The total weight of a sack of ${g.int(30, 80)} potatoes, sack after sack.`,
  ],

  "rare-events": [
    (g) => {
      const [things, place] = g.pick([
        ["Calls", "a help desk"],
        ["Taxis", "a quiet taxi rank"],
        ["Emails", "a support inbox"],
      ] as const);
      return `${things} arrive at ${place} about ${g.int(3, 12)} an hour, never on a timetable.`;
    },
    (g) => `Typos per page in a long ${g.pick(["novel", "report", "textbook"])}: usually 0, 1 or 2, now and then more.`,
    (g) => `Shooting stars seen per hour on a clear night.`,
    (g) => `Waiting for a bus that comes at random about every ${g.pick([10, 15, 20])} minutes: having waited a while doesn't make it come sooner.`,
  ],

  "who-was-measured": [
    (g) => {
      const [site, habit] = g.pick([
        ["gaming website", "play video games every day"],
        ["fitness app", "exercise every day"],
        ["book club's page", "read every night"],
      ] as const);
      return `An online poll on a ${site} finds that most people ${habit}.`;
    },
    (g) => `A book of tips copied from ${g.pick(["top athletes", "bestselling authors", "chart-topping bands"])}, ignoring the many who followed the same tips and got nowhere.`,
    (g) => {
      const [place, activity] = g.pick([
        ["football match", "football"],
        ["concert", "live music"],
        ["library", "reading"],
      ] as const);
      return `Asking people leaving a ${place} how much they enjoy ${activity}.`;
    },
    (g) => `Old ${g.pick(["buildings", "bridges", "violins"])} seem better made, because the badly made ones are long gone.`,
    (g) => {
      const pct = g.int(3, 15);
      return `Only ${pct}% of ${g.pick(["customers", "residents", "students", "passengers"])} answered a survey about ${g.pick(["the new timetable", "noise at night", "the canteen food", "the price rise"])}, mostly those with strong feelings.`;
    },
    (g) => {
      const [group, conclusion] = g.pick([
        ["people at a marathon finish line", "most adults run long distances"],
        ["visitors to a science museum", "most people love physics"],
        ["members of a chess club", "most teenagers play chess"],
        ["shoppers at an organic market", "most families buy organic food"],
      ] as const);
      return `A survey of ${group} concludes that ${conclusion}.`;
    },
  ],

  "hidden-cause": [
    (g) => {
      const [a, b] = g.pick([
        ["ice cream sales", "drownings"],
        ["umbrella sales", "car accidents"],
        ["fire engines at a fire", "damage done by the fire"],
        ["children's shoe sizes", "their reading scores"],
        ["hospital visits", "early deaths"],
      ] as const);
      return `${a[0].toUpperCase()}${a.slice(1)} and ${b} rise and fall together.`;
    },
    (g) => `Districts with more ${g.pick(["fast-food shops", "petrol stations", "bus stops"])} have more traffic accidents.`,
    (g) => `People who carry ${g.pick(["lighters", "ashtrays in their cars"])} get lung disease more often.`,
    (g) => `Teenagers who ${g.pick(["have music lessons", "go on foreign holidays", "play golf"])} are more likely to go to university.`,
    (g) => {
      const [a, b] = g.pick([
        ["ice lollies sold", "cases of sunburn"],
        ["hot chocolate sold", "cases of flu"],
        ["electric fans sold", "visits to swimming pools"],
        ["sledges sold", "broken wrists"],
      ] as const);
      return `In ${g.pick(["Delhi", "Madrid", "Chicago", "Sydney", "Cairo"])}, months with more ${a} also have more ${b}.`;
    },
  ],

  "real-or-luck": [
    (g) => {
      const h = g.int(6, 8);
      return `A coin lands heads ${h} times in 10 flips: is it biased?`;
    },
    (g) => {
      const n = g.int(4, 6);
      const a = g.int(Math.ceil(n / 2) + 1, n);
      const [what, who] = g.pick([
        ["diet", "people"],
        ["study method", "students"],
        ["fertiliser", "plants"],
      ] as const);
      return `A new ${what} worked for ${a} of ${n} ${who}, against ${a - 1} of ${n} without it.`;
    },
    (g) => `A ${g.pick(["basketball player", "darts player", "goal kicker"])} scores ${g.int(4, 6)} in a row: a real hot streak, or chance?`,
    (g) => `Scores rose by ${plural(g.int(1, 3), "point")} the week a class started ${g.pick(["playing music during lessons", "a five-minute warm-up quiz", "using a new homework app"])}: a real effect, or chance?`,
  ],

  overfitting: [
    (g) => `A student memorises the answers to ${g.int(20, 50)} practice questions and struggles when the exam rewords them.`,
    (g) => `${g.pick(["A weather", "An election", "A football"])} prediction rule tuned to fit every one of last year's ${g.int(20, 60)} results predicts this year badly.`,
    (g) => `A ${g.pick(["dog", "parrot"])} trained to respond only to one exact ${g.pick(["voice", "whistle", "phrase"])} ignores the same command from anyone else.`,
    (g) => `Trying ${fmt(g.int(1, 9) * 1000)} stock-picking rules and keeping the one that would have done best last year.`,
  ],

  threshold: [
    (g) => {
      return g.pick([
        "Making a metal detector more sensitive finds more coins, and more bottle caps too.",
        "Making a smoke alarm more sensitive catches more real fires, and goes off for more burnt toast too.",
        "Making a spam filter stricter blocks more spam, and more real emails too.",
        "Making a fraud check stricter stops more fraud, and declines more honest payments too.",
      ]);
    },
    (g) => `Using a stricter ${g.pick(["blood-sugar", "blood-pressure"])} cut-off for diagnosis catches more people who are ill and labels more healthy people too.`,
    (g) => `${g.pick(["A court", "A referee", "An examiner"])} that demands more proof punishes fewer innocent people and lets more guilty ones go.`,
    (g) => `Lowering the score needed to call a scan suspicious catches more real cases and raises more false alarms.`,
    (g) => {
      const [what, cases] = g.pick([
        ["a blood test", "people who are ill"],
        ["a plagiarism checker", "copied essays"],
        ["a rain-warning system", "real storms"],
        ["a credit check", "people who won't repay"],
      ] as const);
      const t = g.int(6, 9) * 10;
      return `Moving the cut-off on ${what} from ${t} down to ${t - 10} catches more ${cases}, and raises more false alarms.`;
    },
  ],

  "step-by-step": [
    (g) => {
      const d = g.int(2, 5);
      return `Each row of a ${g.pick(["stadium", "theatre", "lecture hall"])} has ${d} more seats than the row in front of it.`;
    },
    (g) => `You save ${g.pick([50, 100, 200])} more each month than the month before.`,
    (g) => {
      const [a, d] = [g.int(2, 9), g.int(3, 7)];
      return `In the list ${a}, ${a + d}, ${a + 2 * d}, ${a + 3 * d}, … every term is the previous term plus ${d}.`;
    },
    (g) => `Climbing a ${g.pick(["ladder", "staircase"])}: if you can reach one step and can always reach the next, you can reach them all.`,
    (g) => `Building a tower of ${g.pick(["cups", "cans", "boxes"])} where each layer has one fewer than the layer below it.`,
  ],

  "add-tiny-pieces": [
    (g) => {
      const [total, rate] = g.pick([
        ["A car's distance for a whole trip", "speed"],
        ["The rainfall for a stormy afternoon", "rainfall rate"],
        ["A solar panel's energy for a whole day", "power output"],
      ] as const);
      return `${total}, found by cutting the time into short spells, multiplying each spell's ${rate} by its length, and adding them up.`;
    },
    (g) => `Estimating the area of ${g.pick(["a lake", "a puddle", "a leaf", "an island"])} by covering it with a grid of small squares and counting them.`,
    (g) => `${g.pick(["An electricity meter adding up energy used", "A taxi meter adding up the fare", "A water meter adding up what a garden sprinkler uses"])} moment by moment as the rate changes.`,
    (g) => `Finding the total ${g.pick(["water that flowed into a reservoir", "fuel a rocket burned", "people who entered a stadium"])} over a day from a rate that kept changing, slice by slice.`,
    (g) => `Finding the volume of a ${g.pick(["vase", "pear", "lemon", "rugby ball"])} by imagining it cut into ${g.pick([20, 50, 100])} thin discs and adding up their volumes.`,
  ],

  "rate-now": [
    (g) => `The reading on a ${g.pick(["car", "bike", "train"])}'s speedometer, not the average speed of the trip.`,
    (g) => g.pick(["The speed a balloon is swelling right as you blow, not over the whole breath.", "The speed a puddle is drying up right now, not over the whole afternoon.", "The speed a snowman is melting right now, not over the whole day."]),
    (g) => `How steep a ${g.pick(["road", "ski slope", "roof"])} is at the exact spot where you stand.`,
    (g) => `How quickly the water level rises in a ${g.pick(["cone-shaped glass", "round bowl", "vase"])} at the moment you are pouring.`,
    (g) => {
      const v = g.int(30, 120);
      return `A ${g.pick(["car", "train", "cyclist", "motorbike"])}'s speedometer reads ${v} km/h at the moment it passes a ${g.pick(["lamp post", "signpost", "bridge"])}.`;
    },
    (g) => `How fast the ${g.pick(["water level in a tank", "temperature of a cooling cake", "price of a share"])} is changing at exactly ${g.int(1, 11)} o'clock.`,
  ],

  distance: [
    (g) => {
      const [app, items] = g.pick([
        ["music", "songs"],
        ["film", "films"],
        ["shopping", "products"],
      ] as const);
      return `A ${app} app suggests the ${items} most similar to the ones you already like.`;
    },
    (g) => `Finding which of ${g.int(3, 7)} ${g.pick(["petrol stations", "hospitals", "bus stops"])} is closest to your home.`,
    (g) => {
      const [a, b] = [g.int(2, 9), g.int(2, 9)];
      return `In a city laid out in a grid, a taxi's route is ${a} blocks east plus ${b} north: ${a + b} blocks, not the straight-line distance.`;
    },
    (g) => `Being ${g.int(8, 12)} cm taller than average is unusual for a newborn but ordinary for an adult.`,
  ],

  logs: [
    (g) => {
      return g.pick([
        "A 90-decibel concert carries about 1,000 times the sound power of a 60-decibel conversation.",
        "An earthquake of magnitude 7 releases about 1,000 times the energy of one of magnitude 5.",
        "A star of magnitude 1 is about 2.5 times as bright as one of magnitude 2, and about 100 times as bright as one of magnitude 6.",
      ]);
    },
    (g) => `Counting the digits in a number to see roughly how big it is.`,
    (g) => {
      const k = g.int(3, 9);
      return `Writing ${fmt(10 ** k)} as 10 to the power ${k}, to see its size at a glance.`;
    },
    (g) => `Plotting ${g.pick(["animal weights", "city populations", "star brightnesses"])} on a scale where each mark is 10 times the one before.`,
    (g) => {
      const k = g.int(4, 12);
      return `A number with ${k} digits is somewhere between 10 to the power ${k - 1} and 10 to the power ${k}.`;
    },
    (g) => {
      const [a, b] = [g.pick([2, 3, 5, 7]), g.pick([20, 40, 60])];
      return `On a scale where every mark is 10 times the last, ${a} and ${a * 10} sit as far apart as ${b} and ${b * 10}.`;
    },
  ],

  randomise: [
    (g) => g.pick([
      "A drug trial decides which patients get the new treatment by coin toss.",
      "A clinic gives each volunteer a sealed envelope, chosen blind, that says whether they get the exercise plan or the usual advice.",
      "A farm experiment decides which fields get the new fertiliser by coin toss.",
    ]),
    (g) => `Drawing names from a hat to choose ${g.int(20, 60)} ${g.pick(["students", "customers", "residents"])} to survey.`,
    (g) => `A website shows two versions of a page to visitors picked at random, to see which gets more ${g.pick(["clicks", "sign-ups", "sales"])}.`,
    (g) => `Shuffling the group labels many times to see how often a gap this big turns up by chance alone.`,
  ],

  "outlier-pull": [
    (g) => {
      const n = g.int(9, 29);
      return `One ${g.pick(["salary", "order", "lottery win"])} ${g.pick([50, 100])} times bigger than the others, among ${n} ordinary ones, drags the average far above typical.`;
    },
    (g) => {
      const x = g.int(12, 95);
      return `A typo turns ${x} into ${fmt(x * 1000)} in a column of figures, and the column's average jumps.`;
    },
    (g) => `Reporting the median ${g.pick(["house price", "income", "rent"])} instead of the mean because of a few extremely high ones.`,
    (g) => `Throwing out the highest and lowest of the judges' scores before averaging, in ${g.pick(["diving", "gymnastics", "figure skating"])}.`,
  ],

  undo: [
    (g) => {
      const p = g.pick([10, 20, 25, 40, 50]);
      const original = g.pick([40, 60, 80, 100, 120, 200]);
      const price = (original * (100 - p)) / 100;
      return `After ${p}% off, a ${g.pick(["jacket", "lamp", "game", "bag"])} costs ${fmt(price)}. Working out what it cost before.`;
    },
    (g) => {
      const [k, start] = [g.int(2, 9), g.int(3, 20)];
      return `Someone doubled a number and added ${k} to get ${2 * start + k}. Working out the number they started with.`;
    },
    (g) => `Working out when you set off from when you arrived and how long each part of the ${g.pick(["journey", "bus ride", "walk"])} took.`,
    (g) => `Taking off ${g.pick(["shoes then socks", "a coat then a jumper", "a lid then a seal"])}: the reverse of putting them on.`,
  ],

  "change-viewpoint": [
    (g) => {
      const [a, b] = g.two([40, 50, 60, 70, 80, 90]);
      return `Two trains approach each other at ${a} and ${b} km/h: picture one standing still and the other closing in at ${a + b} km/h.`;
    },
    (g) => {
      const [s1, s2] = g.two(["maths", "history", "physics", "English"]);
      return `Comparing your ${s1} mark with your ${s2} mark by how far each is above its own class average.`;
    },
    (g) => `Measuring heights from the top of a ${g.pick(["table", "wall", "platform"])} instead of from the floor, to make the numbers simpler.`,
    (g) => `Turning a map so that the direction you are walking points up.`,
    (g) => `Describing a ball thrown inside a moving ${g.pick(["train", "bus", "ship"])} as seen by someone sitting in it, not someone outside.`,
  ],
};

/** Variants per template: enough that a student essentially never sees the same one twice. */
export const VARIANTS = 10_000;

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

/** One generated example, or null if the pattern, template or variant doesn't exist. */
export function generate(patternId: string, template: number, variant: number): string | null {
  const t = TEMPLATES[patternId]?.[template];
  if (!t || !Number.isInteger(variant) || variant < 0 || variant >= VARIANTS) return null;
  return t(makeG(`gen~${patternId}~${template}~${variant}`));
}
