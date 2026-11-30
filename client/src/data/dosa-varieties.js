/**
 * DOSA AI - Dosa Varieties & Cultural Knowledge Base
 * Structured knowledge for regional dosa types, accompaniments, and history.
 */

export const DOSA_VARIETIES = [
  {
    id: "masala-dosa",
    name: "Masala Dosa",
    origin: "Udupi / Karnataka",
    crispiness: 9,
    description: "The indisputable monarch of breakfast. Crispy golden rice-crepe stuffed with spiced potato mash, served with coconut chutney and piping hot sambar.",
    ingredients: ["Rice batter", "Urad dal", "Spiced potato stuffing (masala)", "Ghee/Oil", "Mustard seeds", "Curry leaves"],
    accompaniments: ["Coconut Chutney", "Kara Chutney", "Sambar"],
    dosaAiRating: 98,
    quote: "Civilization was built on the foundation of a hot Masala Dosa."
  },
  {
    id: "mysore-masala-dosa",
    name: "Mysore Masala Dosa",
    origin: "Mysore, Karnataka",
    crispiness: 10,
    description: "Famous for its vibrant red garlic-chilli chutney smeared inside the crisp wrapper before adding the spiced potato filling. Richly slathered with butter.",
    ingredients: ["Fermented rice batter", "Red garlic-chilli paste", "Potato stuffing", "Generous Butter/Ghee"],
    accompaniments: ["Coconut Chutney", "Sambar"],
    dosaAiRating: 100,
    quote: "If perfection had a red garlic paste inside it, this would be it."
  },
  {
    id: "rava-dosa",
    name: "Rava Dosa",
    origin: "Tamil Nadu / Andhra Pradesh",
    crispiness: 10,
    description: "Unfermented semolina (rava) crepe poured into net-like patterns on hot tawa. Super crisp, laced with black pepper, cumin, green chillies, and cashews.",
    ingredients: ["Semolina (Rava)", "Rice flour", "Maida", "Cumin seeds", "Black pepper", "Cashews"],
    accompaniments: ["Coconut Chutney", "Ginger Chutney", "Sambar"],
    dosaAiRating: 95,
    quote: "Net-like physics. Maximum crunch per square centimeter."
  },
  {
    id: "paper-dosa",
    name: "Paper Masala Dosa",
    origin: "South India",
    crispiness: 10,
    description: "An ultra-thin, extremely long roll of crispy crepe that stretches across two tables. High structural integrity despite light weight.",
    ingredients: ["Super-fine rice batter", "Ghee", "Potato masala (optional center)"],
    accompaniments: ["Tri-color Chutney set", "Sambar"],
    dosaAiRating: 97,
    quote: "Architectural marvel. Engineers cry when they see a 3-foot paper dosa."
  },
  {
    id: "set-dosa",
    name: "Set Dosa",
    origin: "Karnataka",
    crispiness: 4,
    description: "Soft, spongy, fluffy triad of mini dosas. Made with flattened rice (poha) in batter for light texture.",
    ingredients: ["Rice batter", "Poha (Flattened rice)", "Curd"],
    accompaniments: ["Vegetable Saagu", "Coconut Chutney"],
    dosaAiRating: 88,
    quote: "Pillow of the gods. Softness score: 100/100."
  },
  {
    id: "podi-dosa",
    name: "Ghee Podi Dosa",
    origin: "Tamil Nadu",
    crispiness: 9,
    description: "Smothered generously with spiced gun powder (podi) and hot melted ghee, creating a caramelized spicy crust.",
    ingredients: ["Rice batter", "Idli Podi (Gunpowder spices)", "Desi Ghee"],
    accompaniments: ["Coconut Chutney", "Sambar"],
    dosaAiRating: 99,
    quote: "Spicy gunpowder meets liquid gold ghee. Pure euphoria."
  },
  {
    id: "neer-dosa",
    name: "Neer Dosa",
    origin: "Tulu Nadu / Mangalore",
    crispiness: 2,
    description: "Watery unfermented rice-and-coconut crepe. Silky thin, melt-in-the-mouth texture.",
    ingredients: ["Soaked rice", "Fresh grated coconut", "Water"],
    accompaniments: ["Chicken Curry", "Coconut Jaggery Mixture", "Fish Curry"],
    dosaAiRating: 92,
    quote: "Elegance in simplicity. Water batter magic."
  },
  {
    id: "cheese-dosa",
    name: "Cheese Butter Dosa",
    origin: "Modern Fusion / Street Food",
    crispiness: 7,
    description: "Street-style modern adaptation loaded with grated processed cheese, butter, and fusion schezwan sauce.",
    ingredients: ["Dosa batter", "Grated Processed Cheese", "Butter", "Schezwan/Chilli sauce"],
    accompaniments: ["Tomato Ketchup", "Green Chutney"],
    dosaAiRating: 82,
    quote: "Unconventional fusion. Purists protest, but tastebuds celebrate."
  }
];

export const ACCOMPANIMENTS = {
  coconutChutney: {
    name: "Fresh Coconut Chutney",
    role: "Essential Co-pilot",
    description: "Freshly grated coconut tempered with mustard seeds, curry leaves, and green chillies."
  },
  sambar: {
    name: "Aromatic Sambar",
    role: "Ladle of Life",
    description: "Lentil stew simmered with tamarind, drumsticks, pumpkin, and freshly ground sambar masala."
  },
  karaChutney: {
    name: "Spicy Tomato-Onion Chutney",
    role: "The Flame",
    description: "Sautéed onions, tomatoes, and dried red chillies ground into a fiery chutney."
  },
  podi: {
    name: "Gunpowder (Idli/Dosa Podi)",
    role: "The Spice Accelerator",
    description: "Roasted lentils, sesame seeds, chilli, and asafoetida coarsely ground and mixed with oil/ghee."
  }
};
