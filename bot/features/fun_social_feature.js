
/**
 * Nexus — fun_social_feature.js
 * Social, creative and entertainment utilities.
 */

const pick = (items) => items[Math.floor(Math.random() * items.length)];

export const AURAS = [
  { name: 'Golden Aura', color: '#FACC15', description: 'Positive energy and a bright personality.' },
  { name: 'Ocean Aura', color: '#0EA5E9', description: 'Calm, thoughtful and full of depth.' },
  { name: 'Violet Aura', color: '#8B5CF6', description: 'Creative, mysterious and imaginative.' },
  { name: 'Emerald Aura', color: '#10B981', description: 'Balanced, reliable and refreshing.' },
  { name: 'Crimson Aura', color: '#EF4444', description: 'Bold energy and fearless confidence.' },
  { name: 'Silver Aura', color: '#94A3B8', description: 'Quietly unique and independent.' },
  { name: 'Rose Aura', color: '#F472B6', description: 'Friendly, caring and expressive.' },
];

export const NICKNAME_PARTS = [
  'Pixel', 'Shadow', 'Cosmic', 'Turbo', 'Sleepy',
  'Mystic', 'Captain', 'Neon', 'Tiny', 'Legend',
  'Chill', 'Chaos', 'Lucky', 'Frost', 'Sunny',
];

export const NICKNAME_ENDINGS = [
  'Ninja', 'Potato', 'Wizard', 'Penguin', 'Dragon',
  'Master', 'Bean', 'Goblin', 'Panda', 'Legend',
  'Rocket', 'Cookie', 'Ghost', 'Fox', 'Vibes',
];

export const CAPTIONS = [
  'Not everyone gets the vibe.',
  'Creating memories, not explanations.',
  'Main character energy.',
  'Less perfection, more personality.',
  'Some moments deserve their own soundtrack.',
  'Offline mind, online presence.',
  'A little chaos makes life interesting.',
  'No filter needed for this mood.',
  'Currently writing my own story.',
  'Different day, same legendary energy.',
  'Too busy enjoying the moment.',
  'Stay original. The world has enough copies.',
];

export const QUOTES = [
  'Small steps still move you forward.',
  'Your attitude can change your entire day.',
  'Be curious. Keep learning.',
  'Consistency beats occasional perfection.',
  'Make room for better ideas.',
  'A good day starts with a good mindset.',
  'Progress is still progress, no matter the pace.',
  'Stay humble and keep improving.',
  'Every expert was once a beginner.',
  'Choose kindness whenever you can.',
  'Your future is built by what you do today.',
  'Keep going. Your effort matters.',
];

export const FACTS = [
  'Octopuses have three hearts.',
  'Honeybees communicate using movements called waggle dances.',
  'A group of flamingos is called a flamboyance.',
  'Bananas are botanically classified as berries.',
  'The Moon is slowly moving away from Earth.',
  'Sharks existed before trees.',
  'A day on Venus is longer than its year.',
  'Some turtles can breathe through specialized tissue near their tails.',
  'The Eiffel Tower can become slightly taller in hot weather.',
  'Wombats produce cube-shaped droppings.',
  'Butterflies taste using sensors on their feet.',
  'Jellyfish have existed for hundreds of millions of years.',
  'The fingerprints of koalas are remarkably similar to human fingerprints.',
  'A lightning bolt can heat the surrounding air to extremely high temperatures.',
  'Some species of bamboo can grow very quickly under ideal conditions.',
];

export const VIBE_RESULTS = [
  'Chill energy. You make things feel relaxed.',
  'Chaos energy. Something unexpected is always happening.',
  'Creative energy. Your imagination is switched on.',
  'Leader energy. You naturally take initiative.',
  'Mysterious energy. Nobody can predict your next move.',
  'Comedy energy. You bring the entertainment.',
  'Explorer energy. Always ready for something new.',
  'Legendary energy. Simply doing your own thing.',
];

export const ASCII_ART = [
  `(\\__/)
( •.•)
/ >🍪`,
  `  /\\_/\\\\
 ( o.o )
  > ^ <`,
  `   .-.
  (o o)
  | O \\
   \\   \\
    \`~~~'`,
];

export function randomAura() {
  return pick(AURAS);
}

export function generateNickname(username = 'Player') {
  const clean = String(username).replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) || 'Player';
  return `${pick(NICKNAME_PARTS)}${pick(NICKNAME_ENDINGS)}_${clean}`;
}

export function randomCaption() {
  return pick(CAPTIONS);
}

export function randomQuote() {
  return pick(QUOTES);
}

export function randomFact() {
  return pick(FACTS);
}

export function randomVibe() {
  return pick(VIBE_RESULTS);
}

export function vibeScore() {
  return Math.floor(Math.random() * 101);
}

export function shipScore(userId1, userId2) {
  const ids = [String(userId1), String(userId2)].sort();
  const input = `${ids[0]}:${ids[1]}`;

  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) - hash + input.charCodeAt(i)) | 0;
  }

  return Math.abs(hash) % 101;
}

export function getShipMessage(score) {
  if (score >= 90) return 'An iconic duo! Absolutely legendary.';
  if (score >= 75) return 'A fantastic match of personalities!';
  if (score >= 55) return 'A pretty good duo!';
  if (score >= 35) return 'Interesting combination!';
  if (score >= 15) return 'A little unpredictable!';
  return 'Different vibes, and that is okay!';
}

export function fancyText(input) {
  const normal = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const fancy = '𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡';

  const map = new Map(
    [...normal].map((char, index) => [char, [...fancy][index]])
  );

  return [...String(input)].map((char) => map.get(char) ?? char).join('');
}

export function emojify(input) {
  const emojiMap = {
    a: '🇦', b: '🇧', c: '🇨', d: '🇩', e: '🇪',
    f: '🇫', g: '🇬', h: '🇭', i: '🇮', j: '🇯',
    k: '🇰', l: '🇱', m: '🇲', n: '🇳', o: '🇴',
    p: '🇵', q: '🇶', r: '🇷', s: '🇸', t: '🇹',
    u: '🇺', v: '🇻', w: '🇼', x: '🇽', y: '🇾',
    z: '🇿',
    0: '0️⃣', 1: '1️⃣', 2: '2️⃣', 3: '3️⃣',
    4: '4️⃣', 5: '5️⃣', 6: '6️⃣', 7: '7️⃣',
    8: '8️⃣', 9: '9️⃣',
    '?': '❓', '!': '❗',
  };

  return [...String(input).toLowerCase()]
    .map((char) => emojiMap[char] ?? (char === ' ' ? '   ' : char))
    .join(' ');
}

export function randomAscii() {
  return pick(ASCII_ART);
}

export function dailyFact(date = new Date()) {
  const day = Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000
  );

  return FACTS[((day % FACTS.length) + FACTS.length) % FACTS.length];
}

export function getSocialFunStats() {
  return {
    auras: AURAS.length,
    nicknames: NICKNAME_PARTS.length * NICKNAME_ENDINGS.length,
    captions: CAPTIONS.length,
    quotes: QUOTES.length,
    facts: FACTS.length,
    vibes: VIBE_RESULTS.length,
    asciiArt: ASCII_ART.length,
  };
}
