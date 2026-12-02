/**
 * Held-back examples for the monthly transfer test. They never appear in the
 * daily drill, so the test measures whether a pattern is recognised in a
 * situation the student has never practised on: the honest check that the
 * habit carries over to new places.
 *
 * Same rules as the drill bank: plain words, each fits its pattern and none of
 * the others offered beside it.
 */
export const TRANSFER_EXAMPLES: Record<string, string[]> = {
  "weighted-average": [
    "A university ranking gives research 60% of the score and teaching 40%.",
    "A swimming pool's temperature after you add a bucket of cold water to it.",
  ],
  "scale-and-add": [
    "Paint shops mix any shade from a few base paints, a few drops of each.",
    "A sailing boat's path is part wind push and part current push, each in its own direction.",
  ],
  proportion: [
    "Printing twice as many leaflets uses twice as much paper.",
    "A recipe written for 4 people, cooked for 6, needs one and a half times every ingredient.",
  ],
  exponential: [
    "A video gets twice as many views every day for its first week.",
    "A car loses about 15% of its remaining value every year.",
  ],
  "averaging-noise": [
    "A bathroom scale gives slightly different readings, so you weigh yourself three times and take the average.",
    "A restaurant with 2,000 reviews has a more trustworthy star rating than one with 5.",
  ],
  "base-rate": [
    "A face-recognition camera in a stadium of 50,000 people flags 'wanted' suspects, but almost nobody there is wanted.",
    "A lie detector that is right 90% of the time is used on a crowd where only a handful are lying.",
  ],
  "bayes-update": [
    "A weather forecaster raises the chance of rain as dark clouds roll in.",
    "Your guess about who sent an anonymous card changes as you notice the handwriting, then the postmark.",
  ],
  "regression-to-mean": [
    "A film director's next film after a huge hit is usually less successful.",
    "Children chosen for a reading club because they scored lowest tend to score higher next term, club or not.",
  ],
  "sweet-spot": [
    "Exercising: too little and you stay unfit, too much and you get injured.",
    "Setting a shop's opening hours: too few loses customers, too many costs more in staff than it earns.",
  ],
  "downhill-steps": [
    "Finding the focus on a camera by turning the ring a little and checking whether the picture got sharper.",
    "Adjusting your bicycle saddle a centimetre at a time until pedalling feels easiest.",
  ],
  "flat-at-the-top": [
    "At high tide the sea level hardly changes for a while before it starts to fall.",
    "A pendulum's speed barely changes near the bottom of its swing, where it is fastest.",
  ],
  invariant: [
    "Pouring water between differently shaped glasses changes its height but not how much water there is.",
    "However a tennis match goes, the number of points won by the two players adds up to the points played.",
  ],
  symmetry: [
    "Drawing one half of a snowflake shows you the rest.",
    "Two identical twins race: with nothing to tell them apart, each has an equal chance to win.",
  ],
  balance: [
    "A crowded shop where people walk in about as often as others leave, so it stays about equally busy.",
    "A forest where trees fall at about the rate new ones grow, so it looks the same for centuries.",
  ],
  "special-directions": [
    "Squashing a ball of dough flat: lines pointing straight up shrink, lines across only stretch.",
    "A spinning top's axis stays pointing the same way while everything else around it turns.",
  ],
  "best-shadow": [
    "Turning a colour photo into black and white while keeping it looking as close to the original as possible.",
    "Replacing a wiggly coastline on a map with the straight line that stays closest to it overall.",
  ],
  "effects-add": [
    "Two fans blowing on you from different sides: the breeze you feel is the two breezes combined.",
    "A lamp and a candle in a room: the light falling on your book is the light from each added together.",
  ],
  chain: [
    "Converting a recipe from cups to grams and then grams to ounces: multiply the two conversion factors.",
    "A bike's pedals turn the front gear, the chain turns the back gear, and the back gear turns the wheel.",
  ],
  "choices-multiply": [
    "A menu with 4 starters, 6 mains and 3 desserts makes 72 different three-course meals.",
    "A suitcase lock with 3 dials of 10 digits each has 1,000 possible codes.",
  ],
  "bell-curve": [
    "Measure the length of a thousand leaves from the same tree: most are near the middle length, few are very short or very long.",
    "The time a commuter's journey takes, day after day, with many small delays along the way.",
  ],
  "rare-events": [
    "Earthquakes strong enough to feel, in a quiet region: a couple a year, at unpredictable times.",
    "Customers walking into a small shop: about 10 an hour, never on a schedule.",
  ],
  "who-was-measured": [
    "A gym survey finds its members are much fitter than average.",
    "Successful companies are studied to find the secret of success, but failed companies with the same habits are never looked at.",
  ],
  "hidden-cause": [
    "Students who own more books get better grades.",
    "Cities with more churches have more crime, because bigger cities have more of both.",
  ],
  "real-or-luck": [
    "A football team wins its first three games under a new coach: proof the coach is better?",
    "A teacher tries a new seating plan and the next test average goes up by 2 points.",
  ],
  overfitting: [
    "A chatbot trained only on one person's messages answers everyone as if they were that person.",
    "A betting system with dozens of special rules that would have won every race last year.",
  ],
  threshold: [
    "Setting the pass mark for a driving test: higher means fewer unsafe drivers pass, and more safe drivers fail.",
    "An email filter set to flag anything with a link catches every scam and annoys everyone with real links too.",
  ],
  "step-by-step": [
    "Knitting a scarf one row at a time, each row stitched onto the last.",
    "A population model where next year's count comes from this year's count by the same rule.",
  ],
  "add-tiny-pieces": [
    "Working out how much water a leaking tap wastes in a day from how fast it drips at each moment.",
    "A fitness watch totals the calories you burn from your effort, moment by moment.",
  ],
  "rate-now": [
    "How quickly a sprinter is going at the exact moment they cross the line.",
    "How fast the queue at a ticket office is shrinking right now.",
  ],
  distance: [
    "A shop's app finds the branch nearest to where you are standing.",
    "A photo app groups faces by how alike they look.",
  ],
  logs: [
    "Acidity on the pH scale: each step down is 10 times more acidic.",
    "The number of times you can halve 1,000 before you get below 1.",
  ],
  randomise: [
    "A school picks which classes try a new timetable by drawing lots.",
    "A survey phones numbers chosen at random, not the people who volunteer.",
  ],
  "outlier-pull": [
    "One house that sold for ten times the others makes the street's average price misleading.",
    "A single very late train makes the average delay for the week look terrible.",
  ],
  undo: [
    "Retracing your steps backwards to find where you dropped your keys.",
    "Unwrapping a present: the last layer of paper put on comes off first.",
  ],
  "change-viewpoint": [
    "Watching a merry-go-round from the middle of it instead of from the ground.",
    "Describing a town's temperatures as above or below the usual for that month, instead of in degrees.",
  ],
};
