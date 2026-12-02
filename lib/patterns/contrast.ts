/**
 * "Same or different?" pairs that look alike on the surface (same setting,
 * same objects) but have different patterns underneath. Comparing cases side
 * by side is what makes a pattern travel to new places; look-alikes teach the
 * eye to ignore the surface.
 *
 * Each side must fit its own pattern and clearly not the other's.
 */
export type ContrastPair = {
  a: { text: string; pattern: string };
  b: { text: string; pattern: string };
  /** One plain sentence: what looks the same, and what differs underneath. */
  why: string;
};

export const CONTRAST_PAIRS: ContrastPair[] = [
  {
    a: { text: "A phone plan charges 2 for every gigabyte you use.", pattern: "proportion" },
    b: { text: "A phone on standby loses 10% of whatever charge it has left every hour.", pattern: "exponential" },
    why: "Both are about phones, but the plan adds the same amount per gigabyte, while the battery loses a fixed share of what is left.",
  },
  {
    a: { text: "A screening test that is 95% accurate flags you for a disease only 1 in 1,000 people have.", pattern: "base-rate" },
    b: { text: "A new medicine helped 3 of 4 patients in a small trial, against 2 of 4 without it.", pattern: "real-or-luck" },
    why: "Both are medical results, but the first hinges on how rare the disease is, the second on whether a small gap could be chance.",
  },
  {
    a: { text: "People who visit hospitals more often tend to die younger.", pattern: "hidden-cause" },
    b: { text: "A hospital tries a new ward routine, using a coin toss to decide which patients get it.", pattern: "randomise" },
    why: "Both are about hospitals, but the first link is driven by illness behind both, while the coin toss is there to stop that happening.",
  },
  {
    a: { text: "Your café bill is 40 for food plus 15 for drinks plus a 5 service charge.", pattern: "effects-add" },
    b: { text: "Your average price per item after buying 3 coffees at 4 each and 1 cake at 8.", pattern: "weighted-average" },
    why: "Both are café bills, but the first simply adds separate charges, while the average lets each price count by how many you bought.",
  },
  {
    a: { text: "The class that did worst on Monday's quiz scored closer to average on Friday's, with no extra teaching.", pattern: "regression-to-mean" },
    b: { text: "Students are sorted into two quiz groups by drawing names from a hat, so the comparison is fair.", pattern: "randomise" },
    why: "Both are about class quizzes, but the first is luck fading after an extreme result, the second uses chance on purpose to be fair.",
  },
  {
    a: { text: "A pizza place offers 3 crusts, 5 toppings and 2 sizes. How many different pizzas can you order?", pattern: "choices-multiply" },
    b: { text: "Every slice of a pizza cut into 8 equal slices is one eighth of it, whatever the pizza's size.", pattern: "proportion" },
    why: "Both are about pizza, but the first multiplies separate choices, the second is one fixed fraction at any size.",
  },
  {
    a: { text: "The number of goals in a football match: usually 0 to 3, now and then 6.", pattern: "rare-events" },
    b: { text: "The total weight of 50 apples in a crate, crate after crate.", pattern: "bell-curve" },
    why: "Both are counts or totals that vary, but goals are rare events at a steady rate, while a total of many small weights piles up in a bell.",
  },
  {
    a: { text: "Watering a plant: too little and it wilts, too much and the roots rot.", pattern: "sweet-spot" },
    b: { text: "Watering a plant a little more each day while it droops, and a little less once it perks up.", pattern: "downhill-steps" },
    why: "Both are about watering, but the first says the best amount lies between two dangers, the second is how you find it by small adjustments.",
  },
  {
    a: { text: "A student memorises 20 practice questions word for word and fails the reworded ones in the real exam.", pattern: "overfitting" },
    b: { text: "A student's average over 20 quizzes says more about them than any single quiz.", pattern: "averaging-noise" },
    why: "Both are about 20 questions, but the first is fitting the examples too closely, the second is noise cancelling out in an average.",
  },
  {
    a: { text: "Sound at 70 decibels has 10 times the power of sound at 60.", pattern: "logs" },
    b: { text: "Two identical speakers playing together use twice the electricity of one.", pattern: "proportion" },
    why: "Both are about sound, but each step on the decibel scale multiplies the power, while two speakers simply double the use.",
  },
  {
    a: { text: "A dating app suggests the people whose answers are most similar to yours.", pattern: "distance" },
    b: { text: "A dating app grows more confident you will like someone each time you both like the same post.", pattern: "bayes-update" },
    why: "Both are dating apps, but the first finds the closest match, the second shifts a belief as each clue comes in.",
  },
  {
    a: { text: "After a 25% discount a jacket costs 60. What was the price before?", pattern: "undo" },
    b: { text: "A jacket costs 60, plus 5 for delivery, plus 3 for gift wrap.", pattern: "effects-add" },
    why: "Both are about a jacket's price, but the first works backwards through the discount, the second adds separate charges.",
  },
  {
    a: { text: "A lake gets 100 tonnes of rain a year and loses 100 tonnes through its river, and its level holds steady.", pattern: "balance" },
    b: { text: "Algae on a lake doubles the area it covers every week in summer.", pattern: "exponential" },
    why: "Both are about a lake, but the first settles where inflow matches outflow, the second snowballs by a fixed factor.",
  },
  {
    a: { text: "Stretch a photo wider: horizontal lines stay horizontal and vertical lines stay vertical, only diagonals tilt.", pattern: "special-directions" },
    b: { text: "A photo of a face looks almost the same mirrored left to right.", pattern: "symmetry" },
    why: "Both are about photos, but the first finds the directions a stretch only lengthens, the second is a flip that changes nothing.",
  },
  {
    a: { text: "A taxi meter adds up the fare second by second as the speed and traffic change.", pattern: "add-tiny-pieces" },
    b: { text: "A taxi charges the same amount for every kilometre.", pattern: "proportion" },
    why: "Both are taxi fares, but the meter totals a changing rate in tiny pieces, while a fixed rate per kilometre is a straight proportion.",
  },
  {
    a: { text: "One customer's order of 5,000 makes a shop's average order look huge.", pattern: "outlier-pull" },
    b: { text: "A shop's average daily sales are steadier over a month than over a single week.", pattern: "averaging-noise" },
    why: "Both are about a shop's averages, but the first is one extreme dragging the mean, the second is noise settling with more days.",
  },
  {
    a: { text: "A bank makes its fraud checks stricter: more fraud is caught, and more honest customers get their cards declined.", pattern: "threshold" },
    b: { text: "A bank shows half its customers, picked at random, a new app screen to see whether it cuts complaints.", pattern: "randomise" },
    why: "Both are about a bank, but the first moves a cut-off and trades one mistake for another, the second uses chance to test fairly.",
  },
  {
    a: { text: "A smoothie is 2 parts banana, 1 part strawberry and 1 part yoghurt.", pattern: "scale-and-add" },
    b: { text: "A smoothie bar lets you pick one of 4 fruits and one of 3 milks.", pattern: "choices-multiply" },
    why: "Both are smoothies, but the first builds one drink from amounts of ingredients, the second counts the combinations of choices.",
  },
  {
    a: { text: "Each row of a stadium has 2 more seats than the row in front of it.", pattern: "step-by-step" },
    b: { text: "Every stadium ticket costs the same, so 10 tickets cost 10 times one ticket.", pattern: "proportion" },
    why: "Both are about a stadium, but the first builds each row from the one before, the second is a fixed price per ticket.",
  },
  {
    a: { text: "A website gets about 3 complaints a day, arriving at random times.", pattern: "rare-events" },
    b: { text: "A website's average star rating settles down as more people leave reviews.", pattern: "averaging-noise" },
    why: "Both are about a website, but the first counts rare events at a steady rate, the second is an average steadying with more data.",
  },
  {
    a: { text: "A ball thrown straight up stops for an instant at its highest point.", pattern: "flat-at-the-top" },
    b: { text: "A ball rolling along a frictionless track keeps the same total energy the whole way.", pattern: "invariant" },
    why: "Both are about a moving ball, but the first is the zero slope at a peak, the second is a quantity that never changes.",
  },
  {
    a: { text: "Against a player who chooses at random, rock, paper and scissors each win one third of the time.", pattern: "symmetry" },
    b: { text: "Two rounds of rock-paper-scissors can go 9 different ways.", pattern: "choices-multiply" },
    why: "Both are rock-paper-scissors, but the first says no move is special, the second multiplies the choices round by round.",
  },
  {
    a: { text: "However four friends swap seats, the total of their ages around the table stays the same.", pattern: "invariant" },
    b: { text: "Four friends can sit in a row in 24 different orders.", pattern: "choices-multiply" },
    why: "Both are about four friends and seats, but the first finds what never changes, the second counts the arrangements.",
  },
  {
    a: { text: "Comparing your 72 in maths with your 65 in history by how far each is above its class average.", pattern: "change-viewpoint" },
    b: { text: "Turning your maths mark of 72 out of 80 into a percentage.", pattern: "proportion" },
    why: "Both are about exam marks, but the first measures from the class average to compare fairly, the second rescales one mark to a fixed ratio.",
  },
];
