/**
 * Pure helpers for ingredient names. Used by the seed script and by the
 * "create recipe" action, so recipe ingredients and fridge items match.
 */

/** Words that describe preparation or size, not a different ingredient. */
const DESCRIPTORS = new Set([
  "fresh", "freshly", "chopped", "minced", "sliced", "diced", "grated", "crushed", "ground",
  "large", "small", "medium", "free", "range", "organic", "dried", "frozen", "extra", "virgin",
  "plain", "boneless", "skinless", "whole", "raw", "ripe", "finely", "roughly", "peeled",
  "unwaxed", "good", "quality",
]);

/** Trailing words naming a part/cut of something you'd still call by its base name. */
const PARTS = new Set([
  "clove", "leave", "leaf", "sprig", "stalk", "stick", "fillet", "breast", "thigh", "leg",
  "drumstick", "wing",
]);

/** Same thing, different name. Keys on the left map to keys on the right. */
const ALIASES: Record<string, string> = {
  "egg plant": "aubergine",
  eggplant: "aubergine",
  zucchini: "courgette",
  cilantro: "coriander",
  scallion: "spring onion",
  "green onion": "spring onion",
  "garbanzo bean": "chickpea",
  shrimp: "prawn",
  "king prawn": "prawn",
  "sea salt": "salt",
  "kosher salt": "salt",
  "table salt": "salt",
  "rock salt": "salt",
  "greek yoghurt": "greek yogurt",
  yoghurt: "yogurt",
  "natural yogurt": "yogurt",
  "caster sugar": "sugar",
  "granulated sugar": "sugar",
  "white sugar": "sugar",
  "spaghetti pasta": "spaghetti",
};

/**
 * Normalised matching key, so recipe ingredients line up with fridge items:
 * "Tomatoes" -> "tomato", "Garlic Cloves" -> "garlic", "Free-range Eggs" -> "egg",
 * "Egg Plants" -> "aubergine", "Extra Virgin Olive Oil" -> "olive oil".
 */
export function ingredientKey(name: string): string {
  let words = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    // Letters of any script, so Hebrew and Russian names get a key too.
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  if (words.length === 0) return "";

  words = singularLast(words);
  const core = words.filter((w) => !DESCRIPTORS.has(w));
  if (core.length) words = core;
  while (words.length > 1 && PARTS.has(words[words.length - 1])) {
    words = singularLast(words.slice(0, -1));
  }
  const key = words.join(" ");
  return ALIASES[key] ?? key;
}

function singularLast(words: string[]): string[] {
  return [...words.slice(0, -1), singular(words[words.length - 1])];
}

function singular(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.endsWith("oes")) return word.slice(0, -2);
  if (/(ches|shes|xes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith("s") && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
  return word;
}

export function prettyName(name: string): string {
  const trimmed = name.replace(/\s+/g, " ").trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

const STAPLES = new Set(
  [
    "salt",
    "sea salt",
    "kosher salt",
    "table salt",
    "pepper",
    "black pepper",
    "ground black pepper",
    "water",
    "cold water",
    "warm water",
    "boiling water",
    "olive oil",
    "extra virgin olive oil",
    "vegetable oil",
    "sunflower oil",
    "canola oil",
    "rapeseed oil",
    "oil",
    "cooking oil",
  ].map(ingredientKey),
);

export function isStaple(key: string): boolean {
  return STAPLES.has(key);
}

export const INGREDIENT_CATEGORIES = [
  "Vegetables",
  "Fruit",
  "Meat & fish",
  "Dairy & eggs",
  "Grains & bread",
  "Herbs & spices",
  "Pantry",
  "Other",
] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

/** Checked in order — earlier rules win ("chicken stock" is Pantry, not Meat). */
const RULES: [IngredientCategory, string[]][] = [
  // Overrides for names a later rule would get wrong ("minced garlic" is not mince).
  ["Herbs & spices", ["garlic powder", "onion powder", "garlic salt", "onion salt"]],
  ["Vegetables", ["garlic", "onion", "egg plant", "eggplant", "butternut"]],
  ["Dairy & eggs", ["salted butter", "unsalted butter"]],
  [
    "Herbs & spices",
    [
      "salt", "black pepper", "white pepper", "peppercorn", "cayenne", "paprika", "cumin",
      "turmeric", "cinnamon", "nutmeg", "clove", "cardamom", "allspice", "star anise",
      "garam masala", "curry powder", "chilli powder", "chili powder", "chilli flake",
      "chili flake", "garlic powder", "onion powder", "five spice", "saffron", "oregano",
      "basil", "thyme", "rosemary", "parsley", "coriander", "cilantro", "mint", "dill",
      "sage", "tarragon", "chive", "bay leaf", "bay leave", "marjoram", "fenugreek",
      "fennel seed", "cumin seed", "mustard seed", "vanilla", "herb", "spice", "sumac",
      "za atar", "lemongrass",
    ],
  ],
  [
    "Pantry",
    [
      "stock", "broth", "sauce", "paste", "puree", "ketchup", "mayonnaise", "mustard",
      "vinegar", "oil", "honey", "syrup", "sugar", "jam", "tahini", "pesto", "salsa",
      "wine", "beer", "water", "yeast", "baking powder", "baking soda", "bicarbonate",
      "cocoa", "chocolate", "gelatin", "gelatine", "cornstarch", "cornflour", "starch",
      "peanut butter", "coconut milk", "coconut cream", "almond", "peanut", "cashew",
      "walnut", "pecan", "pistachio", "hazelnut", "pine nut", "sesame", "seed", "nut",
      "treacle", "molasses", "stock cube", "bouillon", "custard", "tinned", "canned",
      "chopped tomato", "passata", "breadcrumb",
    ],
  ],
  [
    "Dairy & eggs",
    [
      "milk", "cheese", "butter", "cream", "yogurt", "yoghurt", "egg", "cheddar",
      "parmesan", "mozzarella", "feta", "ricotta", "mascarpone", "creme fraiche", "ghee",
      "brie", "gruyere", "paneer", "buttermilk", "halloumi", "gouda", "stilton",
      "camembert", "quark", "kefir", "fromage",
    ],
  ],
  [
    "Meat & fish",
    [
      "chicken", "beef", "pork", "lamb", "bacon", "sausage", "ham", "turkey", "duck",
      "salmon", "tuna", "fish", "prawn", "shrimp", "cod", "haddock", "mince", "steak",
      "chorizo", "anchovy", "mussel", "squid", "crab", "lobster", "veal", "goat",
      "venison", "kidney", "liver", "pancetta", "prosciutto", "salami", "mackerel",
      "sardine", "scallop", "clam", "oyster", "monkfish", "trout", "tilapia", "halibut",
      "sea bass", "pepperoni", "brisket", "rib", "fillet", "chop", "goose", "rabbit",
      "pheasant", "partridge", "oxtail", "meat", "kipper", "seafood",
    ],
  ],
  [
    "Grains & bread",
    [
      "rice", "pasta", "spaghetti", "noodle", "flour", "bread", "oat", "couscous",
      "quinoa", "tortilla", "penne", "macaroni", "lasagne", "lasagna", "linguine",
      "fettuccine", "tagliatelle", "pastry", "dough", "barley", "bulgur", "polenta",
      "cornmeal", "wrap", "pitta", "pita", "baguette", "bun", "cracker", "biscuit",
      "rigatoni", "fusilli", "farfalle", "orzo", "gnocchi", "ciabatta", "brioche",
      "naan", "semolina", "vermicelli", "udon", "ramen", "cereal", "muesli",
    ],
  ],
  [
    "Fruit",
    [
      "apple", "banana", "lemon", "lime", "orange", "berry", "strawberry", "raspberry",
      "blueberry", "mango", "pineapple", "peach", "pear", "grape", "cherry", "plum",
      "apricot", "raisin", "sultana", "date", "fig", "coconut", "kiwi", "melon",
      "pomegranate", "cranberry", "rhubarb", "currant", "nectarine", "papaya",
      "passion fruit", "clementine", "satsuma", "grapefruit", "prune", "fruit",
    ],
  ],
  [
    "Vegetables",
    [
      "onion", "garlic", "tomato", "potato", "carrot", "pepper", "spinach", "lettuce",
      "cabbage", "broccoli", "cauliflower", "mushroom", "courgette", "zucchini",
      "aubergine", "eggplant", "egg plant", "cucumber", "celery", "leek", "pea", "bean",
      "corn", "chilli", "chili", "shallot", "kale", "asparagus", "beetroot", "squash",
      "pumpkin", "avocado", "radish", "ginger", "scallion", "lentil", "chickpea", "okra",
      "artichoke", "fennel", "parsnip", "turnip", "swede", "rocket", "watercress",
      "chard", "pak choi", "bok choy", "sprout", "jalapeno", "olive", "caper", "salad",
      "tofu", "edamame", "yam", "cassava", "plantain", "vegetable", "greens",
    ],
  ],
];

const compiled = RULES.map(
  ([category, words]) =>
    [category, new RegExp(`\\b(${words.map(escape).join("|")})`, "i")] as const,
);

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function categorize(key: string): IngredientCategory {
  if (key === "pepper" || key === "salt") return "Herbs & spices";
  for (const [category, re] of compiled) {
    if (re.test(key)) return category;
  }
  return "Other";
}

export function ingredientThumb(name: string): string {
  return `https://www.themealdb.com/images/ingredients/${encodeURIComponent(name)}-small.png`;
}
