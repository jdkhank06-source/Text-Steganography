/**
 * Cover-word buckets, one per letter of the payload alphabet (23 letters, no Q/X/Z).
 *
 * Every word is pure ASCII letters -- no apostrophes, hyphens or digits -- so that
 * PDF text extraction and word-splitting stay unambiguous on the way back out.
 *
 * Bucket size matters for plausibility: with only a handful of words per letter the
 * same word repeats across a long cover paragraph and the text reads as an obvious
 * generated list. ~30 words per letter keeps repetition low at typical payload sizes.
 */
export const DICTIONARY: Record<string, string[]> = {
  A: ["able", "about", "above", "across", "after", "again", "against", "almost", "along", "already", "also", "always", "among", "another", "answer", "anyone", "appear", "apple", "around", "arrive", "asking", "aspect", "attend", "author", "autumn", "avenue", "average", "avoid", "awake", "aware"],
  B: ["balance", "basket", "beacon", "became", "because", "before", "begin", "behind", "believe", "below", "beside", "better", "between", "beyond", "bicycle", "bottle", "bottom", "boulder", "branch", "breakfast", "breeze", "bridge", "bright", "broken", "brother", "brought", "builder", "bundle", "burden", "button"],
  C: ["cabinet", "camera", "candle", "canyon", "capital", "captain", "careful", "carpet", "carrier", "castle", "ceiling", "center", "certain", "chamber", "change", "chapter", "circle", "citizen", "clarity", "classic", "clever", "climate", "closet", "cluster", "coffee", "collect", "column", "comfort", "common", "compass"],
  D: ["daily", "danger", "darkness", "daughter", "dawn", "decide", "declare", "deeper", "defend", "degree", "deliver", "demand", "depend", "describe", "desert", "design", "detail", "develop", "diamond", "differ", "dinner", "direct", "distance", "district", "divide", "doctor", "domain", "double", "dozen", "during"],
  E: ["eager", "early", "earnest", "easily", "eastern", "echo", "edition", "effort", "eight", "either", "elbow", "elder", "electric", "element", "eleven", "embrace", "emerge", "empty", "endless", "engine", "enough", "enter", "entire", "equal", "escape", "estate", "evening", "event", "exact", "example"],
  F: ["fabric", "factor", "fairly", "falling", "family", "famous", "farmer", "fashion", "faster", "father", "feature", "fellow", "festival", "fiction", "figure", "filter", "finally", "finger", "finish", "flavor", "flight", "flower", "follow", "forest", "formal", "fortune", "forward", "fountain", "freedom", "friend"],
  G: ["gallery", "garden", "gather", "general", "gentle", "genuine", "gesture", "giant", "gift", "given", "glacier", "glass", "global", "golden", "govern", "graceful", "gradual", "granite", "graph", "gravel", "greater", "green", "greet", "ground", "group", "growth", "guard", "guess", "guide", "guitar"],
  H: ["habit", "handle", "happen", "harbor", "harvest", "header", "healthy", "hearing", "heavy", "height", "helper", "herald", "hidden", "higher", "highway", "history", "holding", "holiday", "honest", "honor", "horizon", "hospital", "hotel", "hourly", "household", "housing", "however", "human", "humble", "hundred"],
  I: ["iceberg", "ideal", "identify", "ignore", "imagine", "impact", "import", "improve", "impulse", "inches", "incline", "include", "income", "indeed", "index", "indicate", "indoor", "industry", "infant", "inform", "initial", "inner", "insect", "inside", "insight", "inspect", "install", "instead", "intend", "island"],
  J: ["jacket", "january", "jasmine", "javelin", "jelly", "jersey", "jewel", "jigsaw", "jockey", "joining", "joint", "joker", "jolly", "journal", "journey", "joyful", "judge", "juice", "julian", "jumble", "jumper", "junction", "juncture", "jungle", "junior", "juniper", "jupiter", "jury", "justice", "justify"],
  K: ["keeper", "kernel", "kettle", "keyboard", "kidney", "kilogram", "kinder", "kindly", "kindred", "kingdom", "kitchen", "kite", "kitten", "knapsack", "kneeling", "knight", "knitting", "knocking", "knowing", "knowledge", "known", "koala", "kayak", "keen", "keeping", "kelp", "kerchief", "kestrel", "keystone", "kinship"],
  L: ["label", "laboratory", "ladder", "lagoon", "landing", "language", "lantern", "larger", "lasting", "lateral", "laughter", "launch", "laurel", "lavender", "lawyer", "layer", "leader", "leaflet", "league", "learning", "leather", "lecture", "legacy", "legend", "leisure", "length", "lesson", "letter", "level", "liberty"],
  M: ["machine", "magnet", "mailbox", "mainly", "maintain", "major", "making", "manner", "mantle", "manual", "marble", "margin", "marine", "market", "marvel", "master", "matter", "meadow", "measure", "medal", "median", "meeting", "member", "memory", "mention", "mercy", "merger", "message", "metal", "method"],
  N: ["napkin", "narrow", "nation", "native", "natural", "nature", "nearby", "nearly", "neatly", "necessary", "needle", "neighbor", "neither", "nephew", "nervous", "network", "neutral", "never", "newer", "newspaper", "nickel", "nightfall", "nimble", "nobody", "nominal", "normal", "northern", "notable", "nothing", "notice"],
  O: ["oasis", "object", "oblige", "observe", "obtain", "occasion", "occupy", "ocean", "offer", "office", "often", "olive", "omega", "onward", "opening", "operate", "opinion", "opposite", "optical", "option", "orange", "orbit", "orchard", "ordeal", "order", "ordinary", "organic", "origin", "outdoor", "outline"],
  P: ["package", "paddle", "painter", "palace", "pamphlet", "panel", "paper", "parade", "parcel", "pardon", "parent", "parish", "parking", "partner", "passage", "pasture", "patient", "pattern", "pavement", "payment", "peaceful", "pebble", "pencil", "people", "pepper", "perfect", "perhaps", "period", "permit", "person"],
  R: ["rabbit", "radar", "radio", "rafter", "railway", "rainbow", "raising", "random", "ranger", "rapid", "rather", "reader", "ready", "reason", "rebuild", "recall", "receive", "recent", "recipe", "record", "recover", "reduce", "reflect", "reform", "refuge", "regard", "region", "regular", "relative", "release"],
  S: ["saddle", "safety", "sailor", "salmon", "sample", "sandal", "satisfy", "saturday", "scatter", "scenic", "schedule", "scholar", "science", "scissors", "scratch", "season", "second", "secret", "section", "secure", "seeing", "seldom", "select", "senate", "sender", "senior", "sensible", "sentence", "separate", "series"],
  T: ["table", "tackle", "tactic", "talent", "tallest", "tangle", "target", "tavern", "teacher", "teaspoon", "technical", "telephone", "telling", "temper", "temple", "tenant", "tender", "tennis", "tension", "terminal", "terrace", "terrain", "textile", "texture", "thanking", "theater", "themselves", "theory", "thermal", "thicket"],
  U: ["ultimate", "umbrella", "unable", "uncle", "uncover", "under", "uneven", "unfold", "uniform", "union", "unique", "united", "universe", "unless", "unlike", "unlock", "until", "unusual", "upbeat", "update", "upgrade", "uphill", "upland", "upmost", "upper", "upright", "upstairs", "upward", "urgent", "useful"],
  V: ["vacant", "vacation", "valley", "valuable", "vanilla", "vantage", "vapor", "variable", "variety", "various", "varnish", "vector", "vehicle", "velvet", "vendor", "venture", "verbal", "verdict", "verify", "vernal", "version", "vertical", "vessel", "veteran", "viable", "vibrant", "victory", "video", "viewer", "village"],
  W: ["wagon", "waiting", "walking", "wallet", "walnut", "wander", "warden", "warmer", "warning", "washing", "watchful", "water", "wealth", "weather", "weaving", "wedding", "weekend", "weekly", "welcome", "welfare", "western", "whatever", "wheat", "wheel", "whenever", "whisper", "whistle", "widely", "wilderness", "willing"],
  Y: ["yacht", "yarn", "yawning", "yearbook", "yearly", "yearning", "yellow", "yesterday", "yielding", "yodel", "yoga", "yogurt", "yonder", "younger", "youngest", "yourself", "youthful", "yardstick", "yeoman", "yield", "yonderly", "yearn", "yeast", "yellowish", "yeoman", "yielded", "yoke", "yolk", "yourselves", "youth"],
};

/** Every letter of the payload alphabet must have a bucket, or encoding can fail at runtime. */
export function assertDictionaryCovers(alphabet: string): void {
  const missing = [...alphabet].filter((letter) => !DICTIONARY[letter]?.length);
  if (missing.length) {
    throw new Error(`Dictionary is missing word buckets for: ${missing.join(", ")}`);
  }
}
