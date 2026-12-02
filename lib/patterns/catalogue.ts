/**
 * The big patterns: ideas that turn up again and again across the course,
 * written in plain words. Every section is tagged with the patterns under it
 * (tags.ts), and the daily "Spot the pattern" drill (drill.ts) trains
 * recognising them fast, in examples from everyday life and from the course.
 *
 * Text is plain prose (no maths), so it reads the same anywhere.
 */

export type Pattern = {
  id: string;
  name: string;
  /** The idea in one plain sentence. */
  idea: string;
  /** How to recognise it: the clue to look for. */
  spot: string;
  /** Patterns close enough that one example could honestly fit both. Never offered together as right and wrong. */
  near: string[];
  /** Everyday examples. Each fits this pattern and none of the others offered beside it. */
  examples: string[];
};

export const PATTERNS: Pattern[] = [
  {
    id: "weighted-average",
    name: "Weighted average",
    idea: "A mix where each part counts according to how much of it there is.",
    spot: "Parts with different sizes or importance blended into one number.",
    near: ["scale-and-add", "averaging-noise", "add-tiny-pieces"],
    examples: [
      "Your final grade is 70% exam and 30% homework.",
      "Mixing 1 litre of 20% juice with 3 litres of 60% juice gives a drink somewhere between, closer to 60%.",
      "A seesaw balances when the heavier child sits closer to the middle.",
      "The average price you paid for shares you bought at three different prices, in different amounts.",
    ],
  },
  {
    id: "scale-and-add",
    name: "Scale and add",
    idea: "Build something by stretching a few basic pieces and adding them together.",
    spot: "A short list of ingredients, each used in some amount, making the whole.",
    near: ["weighted-average", "effects-add", "proportion", "change-viewpoint"],
    examples: [
      "Every colour on a screen is some amount of red, plus some green, plus some blue.",
      "Getting anywhere in a city laid out in a grid by walking some blocks east and some blocks north.",
      "A recipe for 2 cakes is 2 times the flour, 2 times the eggs and 2 times the sugar of one cake, all together.",
      "A music chord is several pure notes, each at its own loudness, played together.",
    ],
  },
  {
    id: "proportion",
    name: "Same ratio at any size",
    idea: "Double one thing and the other doubles too: they rise and fall in step.",
    spot: "A fixed rate, price per item or ratio that stays the same whatever the amount.",
    near: ["effects-add", "scale-and-add", "rate-now", "undo"],
    examples: [
      "Petrol costs the same per litre whether you buy 10 litres or 40.",
      "A map at 1 to 50,000: every centimetre on paper is half a kilometre on the ground.",
      "Doubling a recipe means doubling every ingredient.",
      "Walking at a steady pace, twice the time covers twice the distance.",
    ],
  },
  {
    id: "exponential",
    name: "Grows by a fixed percent",
    idea: "When the change each step is a fixed fraction of what is already there, growth (or decay) snowballs.",
    spot: "The bigger it is, the faster it changes; it doubles or halves in a fixed time.",
    near: ["step-by-step", "logs", "rare-events", "proportion"],
    examples: [
      "Money in a savings account earning 5% a year, with the interest left in.",
      "A rumour where everyone who hears it tells two new people the next day.",
      "A hot cup of tea losing half of its extra warmth over the room every ten minutes.",
      "Bacteria splitting in two every twenty minutes.",
    ],
  },
  {
    id: "averaging-noise",
    name: "Averages settle down",
    idea: "Average many noisy measurements and the noise cancels out, but slowly: four times the data halves the wobble.",
    spot: "Lots of repeats, and the result gets steadier as the count goes up.",
    near: ["bell-curve", "real-or-luck", "regression-to-mean", "weighted-average", "who-was-measured"],
    examples: [
      "A poll of 4,000 people is about twice as precise as a poll of 1,000, not four times.",
      "A casino can lose on one spin but is almost sure to win over a million spins.",
      "Timing a pendulum over 20 swings and dividing gives a better answer than timing one swing.",
      "A new player's batting average swings wildly early in the season and steadies later.",
    ],
  },
  {
    id: "base-rate",
    name: "Start from how common it is",
    idea: "Before trusting a clue, ask how common the thing was in the first place: rare things stay fairly unlikely even after a good clue.",
    spot: "A test or clue for something rare, and a tempting jump to a conclusion.",
    near: ["bayes-update", "threshold", "who-was-measured"],
    examples: [
      "A 99% accurate test for a disease 1 in 10,000 people have: most positive results are still false alarms.",
      "A shy, bookish stranger is still more likely to be a salesperson than a librarian, because salespeople are far more common.",
      "A smoke alarm that goes off every time someone makes toast mostly reports toast, not fire.",
      "An airport scanner that flags 1 in 100 innocent bags will flag thousands of innocent bags for every real threat.",
    ],
  },
  {
    id: "bayes-update",
    name: "Update with each clue",
    idea: "Start with a belief, then shift it by how much more likely the new clue is if the belief is true than if it is false.",
    spot: "A belief that changes as evidence arrives, piece by piece.",
    near: ["base-rate", "step-by-step"],
    examples: [
      "A doctor's guess firms up with each test result that comes back.",
      "A detective grows more sure of a suspect as each clue fits, and less sure when one does not.",
      "A spam filter raises its suspicion every time an email contains a word like 'winner'.",
      "You start thinking a restaurant is average, then shift after reading a few reviews.",
    ],
  },
  {
    id: "regression-to-mean",
    name: "Extremes drift back",
    idea: "An extreme result is partly luck, and luck doesn't repeat, so the next result is usually closer to normal.",
    spot: "Picking the best or worst, then being surprised they look more ordinary next time.",
    near: ["averaging-noise", "real-or-luck", "who-was-measured", "hidden-cause"],
    examples: [
      "The athlete on a magazine cover after a record season usually has a quieter season next.",
      "Students who scored lowest on a test usually do a bit better on the retest, even with no extra help.",
      "Very tall parents tend to have children who are tall, but less tall than they are.",
      "A town gets a speed camera after its worst year for accidents, and the next year is better anyway.",
    ],
  },
  {
    id: "sweet-spot",
    name: "The sweet spot",
    idea: "Too little is bad and too much is bad too; the best is somewhere in between.",
    spot: "Two opposite costs that pull against each other as you turn one dial.",
    near: ["overfitting", "flat-at-the-top", "threshold"],
    examples: [
      "Too little salt is bland, too much is inedible.",
      "Studying with no sleep or sleeping all day both hurt exam marks.",
      "Tyre pressure too low wastes fuel, too high loses grip.",
      "A shop that charges too little earns nothing per sale; too much and nobody buys.",
    ],
  },
  {
    id: "downhill-steps",
    name: "Small steps downhill",
    idea: "When you can't see the best answer, feel which way is downhill and take a small step that way, again and again.",
    spot: "Repeated small adjustments, each guided by which way improves things right now.",
    near: ["flat-at-the-top", "rate-now", "step-by-step"],
    examples: [
      "Lost in fog on a mountain, you reach the valley by always stepping the way the ground slopes down.",
      "Tuning a guitar string: tighten a little, listen, adjust again.",
      "Adjusting the shower: a bit hotter, a bit colder, until it feels right.",
      "A thermostat nudging the heating up or down depending on whether the room is too cold or too warm.",
    ],
  },
  {
    id: "flat-at-the-top",
    name: "Flat at the top",
    idea: "At the very best or worst point, the slope is zero: a tiny change makes almost no difference there.",
    spot: "A highest or lowest point, where the curve levels off before turning.",
    near: ["sweet-spot", "rate-now", "downhill-steps", "best-shadow"],
    examples: [
      "A ball thrown upward is still for a moment at the top of its flight.",
      "The longest day of the year: day length barely changes from one day to the next around it.",
      "A fixed length of fence encloses the biggest rectangle when it is a square, and near-squares are almost as good.",
      "A swing is at its slowest at the two ends of its arc.",
    ],
  },
  {
    id: "invariant",
    name: "What stays the same",
    idea: "When things change, look for the quantity that never does: it often solves the problem in one line.",
    spot: "Lots of moves or changes, and a question that seems to need every step tracked.",
    near: ["symmetry", "balance", "undo"],
    examples: [
      "However you cut and rearrange a paper shape, its total area doesn't change.",
      "Money passed between friends: the total in the group stays the same.",
      "A chessboard with two opposite corners removed can't be covered by dominoes, because each domino covers one black and one white square.",
      "Shuffling a deck changes the order but never the number of red cards.",
    ],
  },
  {
    id: "symmetry",
    name: "Symmetry",
    idea: "If swapping or flipping something changes nothing, you only need to work out half, and the answer must respect the swap.",
    spot: "Two sides, roles or directions that are interchangeable.",
    near: ["invariant"],
    examples: [
      "A fair coin has no reason to prefer heads, so heads has chance one half.",
      "A butterfly's left wing tells you the right wing.",
      "In a round-robin tournament, if every team is equally good, each has the same chance to win.",
      "Folding a paper heart in half and cutting one side to get both.",
    ],
  },
  {
    id: "balance",
    name: "Settles into a balance",
    idea: "Repeat the same process long enough and many systems stop changing overall: what flows in matches what flows out.",
    spot: "A process repeated many times that reaches a steady, long-run state.",
    near: ["special-directions", "step-by-step", "invariant"],
    examples: [
      "A bath with the tap on and the plug out fills to a level where water leaves as fast as it arrives.",
      "Shoppers moving between two supermarkets every week end up in a steady split, even though people keep switching.",
      "Stirring milk into coffee: it ends at one even colour and stays there.",
      "A town's population steady because births plus arrivals match deaths plus departures.",
    ],
  },
  {
    id: "special-directions",
    name: "Directions that only stretch",
    idea: "Most processes twist and turn things, but a few special directions just get stretched or shrunk; find them and the process becomes simple.",
    spot: "A repeated transformation, and the question of which shape or direction it keeps.",
    near: ["change-viewpoint", "best-shadow", "balance"],
    examples: [
      "Spinning a globe: every point moves except those on the axis through the poles.",
      "Stretching a rubber sheet sideways: horizontal lines stay horizontal, only longer.",
      "In a cloud of data points shaped like a cigar, the long axis is the direction of most spread.",
      "A guitar string vibrates in a few pure shapes, and every sound it makes is a mix of them.",
    ],
  },
  {
    id: "best-shadow",
    name: "The best shadow",
    idea: "When something can't fit exactly, find the closest version that does: drop it straight down onto what's allowed.",
    spot: "No exact answer exists, so you want the nearest one in a simpler space.",
    near: ["distance", "special-directions", "flat-at-the-top"],
    examples: [
      "Your shadow at noon is the flat version of you closest to the real 3D shape.",
      "Drawing the single straight line that comes closest to a scatter of points.",
      "Summarising a long film in one sentence that keeps as much as possible.",
      "Shrinking a photo to fewer pixels while keeping it as close to the original as possible.",
    ],
  },
  {
    id: "effects-add",
    name: "Effects add up",
    idea: "When causes don't interfere, the total effect is just the separate effects added together.",
    spot: "Several causes acting at once, each of whose effect you know alone.",
    near: ["scale-and-add", "proportion", "hidden-cause"],
    examples: [
      "Two speakers playing at once: the sound wave at your ear is the sum of the two waves.",
      "Pushing a stuck car with a friend: two pushes add into one bigger push.",
      "Ripples from two stones in a pond pass through each other and add where they overlap.",
      "Your phone bill is the call charges plus the data charges plus the fixed fee.",
    ],
  },
  {
    id: "chain",
    name: "A chain of steps",
    idea: "When one thing feeds the next, the overall effect is the step effects multiplied along the chain.",
    spot: "An output that becomes the next input: a pipeline or a chain of causes.",
    near: ["step-by-step", "undo", "rate-now", "exponential", "choices-multiply"],
    examples: [
      "Gears: if the first gear turns the second 3 times as fast and that one turns the third twice as fast, the third turns 6 times as fast.",
      "Converting dollars to euros to yen: multiply the exchange rates along the way.",
      "A factory line where each machine works on what the one before it made.",
      "Changing currency then paying a 10% fee then a 5% tax: each step multiplies what's left.",
    ],
  },
  {
    id: "choices-multiply",
    name: "Choices multiply",
    idea: "When choices are made one after another, the number of ways multiplies, and so do the chances of independent events.",
    spot: "Several separate decisions or events, all of which must happen.",
    near: ["logs", "chain"],
    examples: [
      "3 shirts and 4 trousers make 12 outfits.",
      "A 4-digit PIN has 10 times 10 times 10 times 10 possibilities.",
      "The chance of two fair coins both landing heads is one half times one half.",
      "A licence plate with 3 letters then 3 digits allows about 17.5 million plates.",
    ],
  },
  {
    id: "bell-curve",
    name: "Many small causes make a bell",
    idea: "Add up lots of small, independent influences and the total almost always piles up in a bell-shaped curve.",
    spot: "A measurement that is the sum of many small random bits.",
    near: ["averaging-noise"],
    examples: [
      "Adult heights, shaped by many genes and many meals, form a bell curve.",
      "Balls dropped through a board of pegs pile up in a bell shape at the bottom.",
      "Total rolled on 20 dice: middling totals are common, extreme ones rare.",
      "Small errors in a factory's machines make bolt lengths cluster in a bell around the target.",
    ],
  },
  {
    id: "rare-events",
    name: "Rare events at a steady rate",
    idea: "When something happens rarely and at random but at a steady average rate, the counts and the waiting times follow fixed, predictable shapes.",
    spot: "Counting how often something unpredictable happens per hour, day or page.",
    near: ["exponential", "real-or-luck"],
    examples: [
      "Calls arriving at a help desk, about 6 an hour, but never on a timetable.",
      "Typos per page in a long book.",
      "Meteors seen per hour on a clear night.",
      "Waiting for a bus that comes at random about every 10 minutes: how long you have already waited tells you nothing.",
    ],
  },
  {
    id: "who-was-measured",
    name: "Who got counted?",
    idea: "The people or things you measured shape the answer: if the sample is picked in a lopsided way, the result is lopsided too.",
    spot: "A conclusion drawn from whoever happened to be easy to see or reach.",
    near: ["hidden-cause", "randomise", "base-rate", "regression-to-mean", "averaging-noise"],
    examples: [
      "Planes returning from battle with bullet holes in the wings: armour belongs where the returning planes were never hit.",
      "An online poll on a gaming site says most people play games every day.",
      "Old buildings seem better built, but the badly built ones fell down long ago.",
      "Restaurant reviews come mostly from people who loved or hated their meal.",
    ],
  },
  {
    id: "hidden-cause",
    name: "A hidden third cause",
    idea: "Two things rising together don't prove one causes the other: a third thing may be driving both.",
    spot: "Two things linked in data, and a tempting story that one causes the other.",
    near: ["who-was-measured", "randomise", "effects-add", "regression-to-mean"],
    examples: [
      "Ice cream sales and drownings rise together, because both go up in hot weather.",
      "Towns with more fire engines have more fire damage, because big towns have more of both.",
      "Children with bigger feet read better, because older children have bigger feet.",
      "People who carry lighters get lung disease more, because smokers carry lighters.",
    ],
  },
  {
    id: "real-or-luck",
    name: "Real, or just luck?",
    idea: "Before believing a difference, ask how often pure chance would produce one that big.",
    spot: "A surprising result from a small or noisy sample, and a claim that it means something.",
    near: ["averaging-noise", "regression-to-mean", "randomise", "threshold", "rare-events"],
    examples: [
      "A coin lands heads 7 times out of 10. Is it biased, or is that normal?",
      "A new diet: the 5 people who tried it lost more weight than 5 who didn't.",
      "A basketball player makes 4 shots in a row: a real hot streak, or chance?",
      "A town has three cases of a rare illness in a year: cause for alarm or chance?",
    ],
  },
  {
    id: "overfitting",
    name: "Memorising isn't learning",
    idea: "Something tuned too closely to past examples copies their accidents and fails on new ones.",
    spot: "Excellent results on the examples it was built from, poor results on fresh ones.",
    near: ["sweet-spot", "who-was-measured"],
    examples: [
      "A student who memorised last year's answers fails when the questions change slightly.",
      "A stock-picking rule that would have made a fortune last decade, found by trying thousands of rules.",
      "A dog trained to sit only when its owner says it in one exact voice.",
      "A detailed story that explains every past election result but predicts the next one badly.",
    ],
  },
  {
    id: "threshold",
    name: "Where to draw the line",
    idea: "Any cut-off trades one mistake for the other: catch more real cases and you also raise more false alarms.",
    spot: "A yes/no decision made by comparing a score with a line you can move.",
    near: ["base-rate", "sweet-spot", "real-or-luck"],
    examples: [
      "A strict spam filter blocks more spam but also more real emails.",
      "A court that demands more proof convicts fewer innocent people and lets more guilty ones go.",
      "Raising the pass mark fails more students who knew the material and passes fewer who didn't.",
      "A metal detector set more sensitive finds more coins and also more bottle caps.",
    ],
  },
  {
    id: "step-by-step",
    name: "Each step builds on the last",
    idea: "When every value is made from the one before by the same rule, follow the rule and you can reach any step.",
    spot: "A rule that turns this step into the next one.",
    near: ["exponential", "chain", "balance", "downhill-steps", "bayes-update"],
    examples: [
      "Climbing a staircase: if you can reach a step and can always climb one more, you can reach them all.",
      "Today's weather forecast starts from yesterday's state of the atmosphere.",
      "Saving 100 more each month than the month before.",
      "Rabbits where each month's newborn pairs depend on the pairs of the previous two months.",
    ],
  },
  {
    id: "add-tiny-pieces",
    name: "Add up tiny pieces",
    idea: "To total something that keeps changing, cut it into tiny pieces where it hardly changes and add them up.",
    spot: "A total built from a rate that varies along the way.",
    near: ["rate-now", "undo", "weighted-average"],
    examples: [
      "A car's distance travelled from its speedometer, which changes every second.",
      "Total rain in a day from how hard it was raining at each moment.",
      "Estimating the area of a lake by laying a grid of small squares over the map.",
      "Your electricity bill: power used at each moment, added up over the month.",
    ],
  },
  {
    id: "rate-now",
    name: "How fast, right now",
    idea: "The speed of change at one instant: zoom in until the curve looks straight and read its slope.",
    spot: "A question about how quickly something is changing at a particular moment.",
    near: ["proportion", "flat-at-the-top", "downhill-steps", "add-tiny-pieces", "chain"],
    examples: [
      "The number on a speedometer, not the average speed of the trip.",
      "How fast a balloon's size grows at the moment you are blowing into it.",
      "How steep a road is at the exact spot where you stand.",
      "How quickly the water level rises in a cone-shaped glass as you pour.",
    ],
  },
  {
    id: "distance",
    name: "How far apart, measured right",
    idea: "Many questions are really about distance, and choosing the right way to measure it is half the answer.",
    spot: "Nearest, most similar, most unusual or closest match.",
    near: ["best-shadow", "outlier-pull", "change-viewpoint"],
    examples: [
      "In a city grid, a taxi's distance is blocks east plus blocks north, not the straight line.",
      "A music app suggests songs closest to what you already like.",
      "Being 10 cm taller than average is unusual for a newborn but ordinary for an adult.",
      "Finding which of three stores is closest to your house.",
    ],
  },
  {
    id: "logs",
    name: "Multiplying becomes adding",
    idea: "On a log scale, multiplying turns into adding and huge ranges become easy to see.",
    spot: "Things measured in orders of magnitude, or products that are easier as sums.",
    near: ["exponential", "choices-multiply", "undo", "change-viewpoint"],
    examples: [
      "Each step on the earthquake scale is about 32 times more energy than the last.",
      "Decibels: 10 more means 10 times the sound power.",
      "Counting the digits in a number to see roughly how big it is.",
      "A slide rule multiplies numbers by sliding lengths along each other.",
    ],
  },
  {
    id: "randomise",
    name: "Shuffle to be fair",
    idea: "Letting chance decide who gets what breaks every hidden link, so any difference left is down to the thing you changed.",
    spot: "Deciding by coin toss, lottery or shuffle to remove bias.",
    near: ["hidden-cause", "who-was-measured", "real-or-luck"],
    examples: [
      "A drug trial gives the drug or a dummy pill by coin toss.",
      "Drawing names from a hat to pick a fair sample of a school.",
      "A website shows two designs to random visitors to see which gets more clicks.",
      "Asking 'would I see a gap this big if I shuffled the group labels at random?'",
    ],
  },
  {
    id: "outlier-pull",
    name: "One extreme pulls the average",
    idea: "A single extreme value can drag the average a long way, so sometimes the middle value tells the truth better.",
    spot: "A few huge or tiny values among many ordinary ones.",
    near: ["distance", "who-was-measured"],
    examples: [
      "A billionaire walks into a café and the average customer becomes a millionaire.",
      "House prices are reported as the median, not the mean, because of a few mansions.",
      "One typo of 1,000 instead of 10.00 ruins the average of a column.",
      "A judge's highest and lowest scores are thrown out in diving.",
    ],
  },
  {
    id: "undo",
    name: "Undo it backwards",
    idea: "To find where you started, reverse each step in the opposite order.",
    spot: "You know the result and the process, and want the starting point.",
    near: ["chain", "logs", "proportion", "invariant", "add-tiny-pieces", "change-viewpoint"],
    examples: [
      "Socks then shoes going out; shoes off then socks off coming in.",
      "Finding the original price from a sale price after 20% off.",
      "Working out what number someone thought of from the result of their 'double it and add 3' trick.",
      "Decoding a secret message by reversing each step of the code.",
    ],
  },
  {
    id: "change-viewpoint",
    name: "Change your viewpoint",
    idea: "A hard problem often becomes easy in a different frame: new units, a new origin or new axes.",
    spot: "Messy numbers or directions that would line up neatly if you looked from another angle.",
    near: ["special-directions", "scale-and-add", "logs", "undo", "distance"],
    examples: [
      "Two trains approaching each other: think of one as standing still and the other moving at their combined speed.",
      "Comparing a test score with the class's average and spread rather than the raw mark.",
      "Turning a map so north points the way you are walking.",
      "Measuring temperatures from freezing point instead of absolute zero to make them easier to compare.",
    ],
  },
];

export const patternById = new Map(PATTERNS.map((p) => [p.id, p]));

/** Two patterns are near if either lists the other: then a single example could honestly fit both. */
export function areNear(a: string, b: string): boolean {
  return a === b || !!patternById.get(a)?.near.includes(b) || !!patternById.get(b)?.near.includes(a);
}
