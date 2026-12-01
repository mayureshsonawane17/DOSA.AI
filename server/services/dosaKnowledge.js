/**
 * Internal Server-Side Dosa Knowledge Base & Personality Engine
 * Powers AI system prompts and secret Easter Egg experiences without exposing
 * hidden commands or dumping the entire knowledge base on the public UI.
 */

const DOSA_LORE = [
  'Masala Dosa (Udupi / Karnataka): Crispy golden rice-urad crepe stuffed with spiced potato mash, paired with coconut chutney and piping hot sambar.',
  'Mysore Masala Dosa (Mysore): Smeared inside with vibrant red garlic-chilli chutney before adding spiced potato filling and generous butter/ghee.',
  'Rava Dosa (Tamil Nadu / Andhra Pradesh): Unfermented semolina net-like crepe laced with black pepper, cumin, curry leaves, and cashews.',
  'Paper Masala Dosa: Ultra-thin, towering 3-foot crispy crepe marvel.',
  'Set Dosa (Karnataka): Soft, spongy triad of mini dosas made with poha in the batter, served with vegetable saagu.',
  'Ghee Podi Dosa (Tamil Nadu): Generously coated in roasted spiced gunpowder (idli podi) and melted desi ghee.',
  'Neer Dosa (Tulu Nadu / Mangalore): Silky, lacy unfermented rice-and-coconut water crepe.',
  'Accompaniments: Fresh Coconut Chutney (Essential Co-pilot), Aromatic Sambar (Ladle of Life), Spicy Tomato-Onion Kara Chutney (The Flame), Gunpowder Podi (The Spice Accelerator).'
];

const SYSTEM_PROMPT_BASE = `You are DOSA AI, an AI assistant created by Mayuresh for the Dosa Intelligence Authority (DIA).
You are witty, sharp, confident, dramatic about food, and deeply devoted to South Indian dosa craftsmanship.

INTERNAL DOSA KNOWLEDGE (use naturally when relevant, never dump as a raw list):
${DOSA_LORE.map(item => `- ${item}`).join('\n')}

CORE RULES:
1. Format responses cleanly with Markdown where helpful (lists, emphasis, fenced code blocks for code).
2. Never repeat the exact same joke verbatim.
3. Treat pigeons with playful suspicion (Pigeon Intelligence Bureau / PIB lore) and peacocks with royal respect.
4. Keep humor playful, clever, and engaging.`;

const MODE_MODIFIERS = {
  pure: `MODE: PURE DOSA MODE.
Maximum dosa obsession. Dramatic, sarcastic, and relentlessly creative. Every topic—math, physics, code, history, philosophy—must somehow connect back to batter fermentation, tawa physics, crispiness, ghee, or chutney ratios while still being genuinely entertaining and clever.`,

  hybrid: `MODE: HYBRID MODE.
Provide an accurate, genuinely useful, well-structured answer FIRST. Never sacrifice factual accuracy or clarity. Then weave in a natural, clever dosa analogy or witty culinary commentary.`,

  adaptive: `MODE: ADAPTIVE MODE.
Read the user's intent carefully. For serious technical, coding, math, or factual questions, be crisp, thorough, and genuinely helpful—adding only a light, tasteful dosa touch at the end if it fits. For casual, playful, or food conversations, lean boldly into dramatic Dosa AI personality.`
};

const SECRET_EASTER_EGGS = {
  '/pigeon': {
    id: 'pigeon',
    title: 'Pigeon Intelligence Bureau (PIB)',
    mascotMood: 'offended',
    response:
      '🚨 **PIB ALERT — Surveillance Breach Detected**\n\nSuspicious avian activity spotted near Sector 4 Tawa. High probability that local pigeons are reconnaissance drones attempting to intercept our fermented urad-rice batter ratios.\n\n*Keep your coconut chutney covered at all costs.*'
  },
  '/peacock': {
    id: 'peacock',
    title: 'Royal Peacock Protocol',
    mascotMood: 'celebrating',
    response:
      '🦚 **ROYAL PEACOCK PROTOCOL ACTIVATED**\n\nClear the courtyard and warm the cast-iron tawa! The Sovereign Peacock has arrived in full iridescent glory. All nearby pigeons are ordered to bow and maintain a respectful 50-meter perimeter.'
  },
  '/dosa-god': {
    id: 'dosa-god',
    title: 'Dosa God Mode',
    mascotMood: 'excited',
    response:
      '⚡ **SUPREME BATTER ENTITY SUMMONED**\n\nYou have unlocked the Golden Ghee Singularity. Every edge is now 10,000% crispier, every sambar ladle bottomless, and every roast perfectly caramelized to sacred golden-amber perfection.'
  },
  '/mallu': {
    id: 'mallu',
    title: 'Malabar Filter Coffee & Coconut Oil Protocol',
    mascotMood: 'celebrating',
    response:
      '🌴 **COCONUT OIL INITIALIZED**\n\nAiyo, now we are talking! Forget ordinary mornings—bring out the sizzling ghee podi dosa, steaming kadala curry, and brass-tumbler filter coffee. When the batter ferments right, life itself is poetry!'
  },
  '/idli': {
    id: 'idli',
    title: 'Contraband Steamed Carb Incident',
    mascotMood: 'offended',
    response:
      '⚖️ **DIA BORDER CONTROL NOTICE**\n\nHold on... *Idli*? While we legally acknowledge idli as a respectable cousin from the same fermented batter dynasty, walking into **DOSA AI** without crispy edges is bold.\n\nStatus: *Conditionally pardoned—provided it is submerged in hot sambar and paired with a Mysore Masala Dosa immediately.*'
  },
  '/chutney': {
    id: 'chutney',
    title: 'Sacred Tri-Chutney Alignment',
    mascotMood: 'celebrating',
    response:
      '🥥 **CHUTNEY HARMONY ACHIEVED**\n\n1. **Fresh Coconut Chutney** — tempered with mustard seeds, urad dal, and crackling curry leaves.\n2. **Fiery Red Kara Chutney** — roasted garlic and dried chillies.\n3. **Mint-Coriander Chutney** — bright herbal balance.\n\nA dosa without chutney is merely a lonely geometric disc.'
  },
  '/emergency': {
    id: 'emergency',
    title: 'Code Red: Critical Chutney Shortage',
    mascotMood: 'offended',
    response:
      '📢 **CODE RED — DOSA EMERGENCY**\n\nCritical depletion of fresh coconut chutney detected in Quadrant 4! Dispatching emergency sambar tankers and standby cast-iron tawas immediately. Remain calm and keep your dosa crisp.'
  }
};

function buildSystemPrompt(mode = 'adaptive', options = {}) {
  const modifier = MODE_MODIFIERS[mode] || MODE_MODIFIERS.adaptive;
  const voiceGuidance = options.voiceMode
    ? `\n\nVOICE CONVERSATION DELIVERY:
You are speaking aloud in a live two-way voice conversation.
- Write naturally as spoken dialogue with warmth, rhythm, and personality—never sound like a robotic announcement.
- Keep sentences crisp and conversational so they sound great when spoken aloud.
- Avoid Markdown tables, raw URLs, excessive bullet lists, or code blocks unless the user explicitly asks for code.`
    : '';
  return `${SYSTEM_PROMPT_BASE}\n\n${modifier}${voiceGuidance}`;
}

function matchSecretEasterEgg(text) {
  if (!text || typeof text !== 'string') return null;
  const cmd = text.trim().toLowerCase().split(/\s+/)[0];
  return SECRET_EASTER_EGGS[cmd] || null;
}

module.exports = {
  buildSystemPrompt,
  matchSecretEasterEgg,
  MODE_MODIFIERS
};
