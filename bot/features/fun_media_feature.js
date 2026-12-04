/**
 * Nexus — fun_media_feature.js
import { randomFact as randomSocialFact, getSocialFunStats } from './fun_social_feature.js';
import { getTriviaQuestionCount } from './games_feature.js';
 *
 * Small helpers for animal images, memes, jokes, roasts, compliments,
 * and color utilities. Uses public free APIs with graceful fallback where
 * available, and embedded arrays where deterministic responses are safer.
 */

import axios from 'axios';
import { randomFact as randomSocialFact, getSocialFunStats } from './fun_social_feature.js';
import { getTriviaQuestionCount } from './games_feature.js';

const TIMEOUT = 6_000;

const randomItem = (items) => items[Math.floor(Math.random() * items.length)];

async function fetchJson(url, headers = {}) {
  const res = await axios.get(url, { timeout: TIMEOUT, headers });
  return res.data;
}

const ANIMAL_FETCHERS = {
  dog: async () => {
    const d = await fetchJson('https://dog.ceo/api/breeds/image/random');
    return d.message;
  },
  cat: async () => {
    const d = await fetchJson('https://api.thecatapi.com/v1/images/search');
    return d[0]?.url;
  },
  fox: async () => {
    const d = await fetchJson('https://randomfox.ca/floof/');
    return d.image;
  },
  panda: async () => {
    const d = await fetchJson('https://some-random-api.com/animal/panda');
    return d.image;
  },
  bird: async () => {
    const d = await fetchJson('https://some-random-api.com/animal/birb');
    return d.image;
  },
  wolf: async () => {
  const d = await fetchJson('https://some-random-api.com/animal/wolf');
  return d.image;
},
rabbit: async () => {
  const d = await fetchJson('https://api.bunnies.io/v2/loop/random/?limit=1');
  return d.media?.[0]?.gif || d.media?.[0]?.mp4;
},
duck: async () => {
  const d = await fetchJson('https://random-d.uk/api/v2/random');
  return d.url;
},
koala: async () => {
  const d = await fetchJson('https://some-random-api.com/animal/koala');
  return d.image;
},
kangaroo: async () => {
  const d = await fetchJson('https://some-random-api.com/animal/kangaroo');
  return d.image;
},
raccoon: async () => {
  const d = await fetchJson('https://some-random-api.com/animal/raccoon');
  return d.image;
},
redpanda: async () => {
  const d = await fetchJson('https://some-random-api.com/animal/red_panda');
  return d.image;
 },
};

export async function fetchAnimalImage(kind) {
  const fn = ANIMAL_FETCHERS[kind];
  if (!fn) throw new Error(`Unknown animal type: ${kind}`);
  try {
    const url = await fn();
    if (!url) throw new Error('Empty URL');
    return url;
  } catch {
    return null;
  }
}

export async function fetchMeme() {
  try {
    const d = await fetchJson('https://meme-api.com/gimme');
    return { title: d.title ?? 'Meme', url: d.url, postLink: d.postLink ?? null };
  } catch {
    return null;
  }
}

// ────────────────────────────────────────────────────────────
// Embedded fallbacks (deterministic, offline-safe)
// ────────────────────────────────────────────────────────────

const JOKES = [
  // Programming jokes
  'Why do programmers prefer dark mode? Because light attracts bugs.',
  'A SQL query walks into a bar, sees two tables, and asks: "May I join you?"',
  'Why do Java developers wear glasses? Because they don\'t C#.',
  'There are 10 types of people: those who understand binary and those who don\'t.',
  'I would tell you a UDP joke, but you might not get it.',
  'Why was the JavaScript developer sad? Because they didn\'t Node how to Express themselves.',
  'Why do programmers hate nature? It has too many bugs.',
  'A programmer\'s wife says: "Go to the store and buy a loaf of bread. If they have eggs, buy a dozen." He comes home with 12 loaves.',
  'Why did the developer go broke? Because he used up all his cache.',
  'There are two hard things in programming: naming things and fixing bugs.',

  // Gaming jokes
  'Why did the gamer bring a ladder? To reach the next level.',
  'My gaming PC is so slow, even the loading screen needs a loading screen.',
  'Why did the player uninstall the game? The tutorial boss had a PhD.',
  'I have a 100% win rate. I just don\'t play ranked.',
  'My aim is so bad, even the walls feel safe.',
  'Why do gamers make terrible chefs? They always rage quit when things get heated.',
  'Lag is not an excuse. It is a lifestyle.',
  'My teammate said "trust me" and immediately fell off the map.',
  'What is a gamer\'s favourite subject? History, because they keep respawning.',
  'I don\'t need therapy. I need better teammates.',

  // School jokes
  'Why was the maths book sad? It had too many problems.',
  'Teacher: Why are you late? Student: Because of the sign. Teacher: What sign? Student: School Ahead, Go Slow.',
  'Why did the student eat his homework? Because the teacher said it was a piece of cake.',
  'My homework and I have something in common: we both get ignored.',
  'Why did the computer go to school? To improve its memory.',
  'Exam halls are the only places where everyone suddenly becomes religious.',
  'My favourite exercise is flipping the exam paper to check how many questions are left.',

  // General jokes
  'Why don\'t skeletons fight each other? They don\'t have the guts.',
  'What do you call fake spaghetti? An impasta.',
  'Why did the bicycle fall over? It was two-tired.',
  'What do you call a sleeping bull? A bulldozer.',
  'Why can\'t your nose be 12 inches long? Because then it would be a foot.',
  'What did one wall say to the other? I\'ll meet you at the corner.',
  'Why did the coffee file a police report? It got mugged.',
  'What do clouds wear under their clothes? Thunderwear.',
  'I told my computer I needed a break. Now it won\'t stop sending me KitKat ads.',
  'My Wi-Fi is like my motivation: disappears when I need it most.',
  'What do you call cheese that isn\'t yours? Nacho cheese.',
  'Why did the scarecrow win an award? He was outstanding in his field.',
  'I started a diet today. I already lost my motivation.',
  'Why did the phone need glasses? It lost its contacts.',
  'What is orange and sounds like a parrot? A carrot.', 
 
     // More programming jokes
  'Why did the programmer quit his job? He didn\'t get arrays.',
  'Why do programmers always mix up Halloween and Christmas? Because Oct 31 == Dec 25.',
  'A programmer was found dead in his house. The police found a note saying: "404: Motivation Not Found."',
  'Why was the computer cold? It left its Windows open.',
  'What is a programmer\'s favourite place? The Foo Bar.',
  'Why did the developer go outside? To get some fresh air.exe.',
  'Why do programmers prefer Git? Because they like commitment.',
  'My code works perfectly. I just don\'t know why.',
  'Why did the function break up with the variable? It needed more space.',
  'A bug in production is just an undocumented feature.',

  // More gaming jokes
  'My enemy has perfect aim. My teammate has perfect excuses.',
  'I play games to relax, then I play ranked.',
  'Why do gamers love elevators? Because they always want to level up.',
  'My character has better movement than I do in real life.',
  'The only thing I carry in ranked is disappointment.',
  'I asked my squad for backup. They sent a goodbye message.',
  'My reaction time is measured in business days.',
  'I have legendary loot and common sense.',
  'The boss fight was easy. My teammates were the real final boss.',
  'I don\'t rage quit. I strategically disconnect.',
  'Why did the gamer bring a pencil? To draw first blood.',
  'My K/D ratio is a mystery even to me.',
  'The game said easy mode. My teammates disagreed.',
  'I was born to play games, forced to do homework.',
  'My gaming chair deserves more XP than me.',

  // More general jokes
  'Why did the tomato blush? Because it saw the salad dressing.',
  'What do you call a fish wearing a bowtie? Sofishticated.',
  'Why was the belt arrested? It held up a pair of pants.',
  'What do you call a bear with no teeth? A gummy bear.',
  'Why did the banana go to the doctor? It wasn\'t peeling well.',
  'What did the ocean say to the beach? Nothing, it just waved.',
  'Why did the cookie visit the doctor? It felt crummy.',
  'What kind of music do planets like? Neptunes.',
  'Why was the math teacher suspicious? Something didn\'t add up.',
  'What do you call a dinosaur with an extensive vocabulary? A thesaurus.',
  'Why did the picture go to jail? It was framed.',
  'What do you call a factory that makes okay products? A satisfactory.',
  'Why did the clock get kicked out? It kept tocking.',
  'What did the zero say to the eight? Nice belt!',
  'Why are elevators so good at jokes? They work on many levels.',

  // Discord jokes
  'Why did the Discord server go to therapy? Too many unresolved threads.',
  'My notification settings are more complicated than my life.',
  'I joined a quiet server. Now I am the notification problem.',
  'Why did the bot get promoted? It had excellent command skills.',
  'The server owner said be active. I typed "active" and left.',
  'Discord friendships are 10% conversation and 90% sending memes.',
  'Why did the moderator bring a broom? To clean up the chat.',
  'I muted the server, but the drama still reached me.',
  'My Discord status has been online longer than my social life.',
  'I went AFK for five minutes. I returned to 300 messages.'
];

const ROASTS = [
  'You bring everyone so much joy… when you leave the room.',
  'You are proof that even AI has off days.',
  'Your keyboard must hate you by now.',
  'If laziness were an Olympic sport, you\'d get silver — you wouldn\'t bother going for gold.',
  'Your Wi-Fi has more stability than your decisions.',
  'Even Google doesn\'t know what you are searching for.',
  'You have the confidence of someone who never reads the instructions.',
  'Your brain has too many tabs open and none of them are responding.',
  'You are the human version of a 404 error.',
  'Your logic needs a software update.',
  'You could lose a staring contest with a loading screen.',
  'Even autocorrect has given up on you.',
  'You are not slow, you are just running on power-saving mode.',
  'Your plans have more bugs than a beta release.',
  'You make NPCs look unpredictable.',
  'Your luck needs a factory reset.',
  'You are the reason tutorials have a skip button.',
  'Your excuses deserve their own Netflix series.',
  'Even your shadow needs personal space.',
  'You have mastered the art of being confidently incorrect.',
  'Your brain is buffering. Please wait.',
  'You bring chaos to a perfectly organised spreadsheet.',
  'Your aim is sponsored by random number generation.',
  'You are built different. Unfortunately, no one knows why.',
  'Your decision-making process needs an emergency update.',
    'Your brain has entered airplane mode.',
  'You have the reaction speed of a Windows update.',
  'Even your loading screen is waiting for you.',
  'You are the plot twist nobody requested.',
  'Your strategy is just vibes and hope.',
  'You have the confidence of a disconnected controller.',
  'Your keyboard has more intelligence than your last decision.',
  'You are running on 2% battery and 0% logic.',
  'Even the tutorial is confused by your gameplay.',
  'Your internet connection called. It wants some distance.',
  'You could make a straight line look complicated.',
  'Your plans have a higher failure rate than beta software.',
  'You are a limited edition mistake in the algorithm.',
  'Your brain is still installing the latest update.',
  'You are the reason the server needs maintenance.',
  'Your gaming skills are still in the loading phase.',
  'You have mastered doing nothing with confidence.',
  'Your aim has its own travel destination.',
  'Even your NPCs are asking for better teammates.',
  'Your comeback is taking longer than a software download.',
  'You are a walking patch note nobody understands.',
  'Your strategy needs a strategy.',
  'Your luck is currently under maintenance.',
  'You make random matchmaking look organised.',
  'Your common sense has disconnected from the server.'
];

const COMPLIMENTS = [
  'You make the server brighter just by being here.',
  'Your energy is contagious in the best way.',
  'You have great taste in Discord bots.',
  'You are doing better than you think.',
  'Never underestimate the impact you have on others.',
  'Your presence makes every conversation better.',
  'You have an awesome sense of humour.',
  'You deserve all the good things coming your way.',
  'You make teamwork look effortless.',
  'Your creativity is something special.',
  'You have the power to make someone\'s day better.',
  'Keep being the amazing person you are.',
  'Your positivity is a rare achievement.',
  'You are a valuable part of this community.',
  'Your ideas deserve to be heard.',
  'You have main character energy.',
  'You make even ordinary moments memorable.',
  'Your determination is impressive.',
  'You are more capable than you realise.',
  'The server would be less fun without you.',
  'You have an incredible ability to make people laugh.',
  'Your kindness never goes unnoticed.',
  'You are a walking good-vibes generator.',
  'You bring something unique to every conversation.',
  'Keep growing, keep learning, and keep shining.',
  'You are an absolute legend.',
  'Your teamwork deserves an MVP award.',
  'You make this community feel welcoming.',
  'You have a talent for turning bad days around.',
  'Never stop believing in your potential.',  'You are the MVP of good vibes.',
  'Your presence makes the community stronger.',
  'You have an amazing ability to bring people together.',
  'You are a walking achievement unlocked.',
  'Your personality deserves a five-star rating.',
  'You make teamwork feel natural.',
  'Your enthusiasm is genuinely inspiring.',
  'You are someone people are lucky to know.',
  'You turn ordinary conversations into great memories.',
  'Your creativity has no limits.',
  'You have the heart of a champion.',
  'You are an absolute asset to this community.',
  'Your humour deserves its own channel.',
  'You make difficult things look possible.',
  'You have legendary teammate energy.',
  'Your kindness is your superpower.',
  'You deserve a permanent VIP role.',
  'You make every squad better.',
  'Your determination is worth celebrating.',
  'You are a rare legendary drop.',
  'Your ideas can make great things happen.',
  'You are proof that good people still exist.',
  'Your positive attitude is contagious.',
  'You bring excellent energy wherever you go.',
  'You are one of the best parts of this community.'
];

const JOKE_CATEGORIES = {};
export function randomJoke(category = 'all') {
  if (category === 'all') {
    return randomItem(JOKES);
  }

  const jokes = JOKE_CATEGORIES[category];

  if (!jokes?.length) {
    return randomItem(JOKES);
  }

  return randomItem(jokes);
}
export function randomRoast() {
  return ROASTS[Math.floor(Math.random() * ROASTS.length)];
}
export function randomCompliment() {
  return COMPLIMENTS[Math.floor(Math.random() * COMPLIMENTS.length)];
}

// ────────────────────────────────────────────────────────────
// Color helpers
// ────────────────────────────────────────────────────────────

export function randomHex() {
  return `#${Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, '0')
    .toUpperCase()}`;
}

export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const int = parseInt(clean, 16);
  return { r: (int >> 16) & 0xff, g: (int >> 8) & 0xff, b: int & 0xff };
}

export function colorGrid() {
  const palette = ['🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '⬛', '⬜', '🟫'];
  const rows = [];
  for (let i = 0; i < 4; i++) {
    rows.push(Array.from({ length: 5 }, () => palette[Math.floor(Math.random() * palette.length)]).join(' '));
  }
  return rows.join('\n');
}
// ─────────────────────────────────────────────
// Pickup lines, motivation and fun statistics
// ─────────────────────────────────────────────

const PICKUP_LINES = [
  'Are you a notification? Because you just made my day.',
  'Are you Wi-Fi? Because I feel connected.',
  'You must be a rare achievement because you are one of a kind.',
  'Are you a keyboard? Because you are just my type.',
  'Are you a star? Because you light up the whole server.',
  'You must be a good update because everything feels better now.',
  'Are you a Discord ping? Because you got my attention.',
  'You are like a perfect playlist: impossible to skip.'
];

const MOTIVATIONAL_QUOTES = [
  'Small progress is still progress. Keep going.',
  'Every expert was once a beginner.',
  'Your future is built by what you do today.',
  'Do not let one difficult day define your journey.',
  'Consistency turns small efforts into big results.',
  'Learn from yesterday and make today count.',
  'Progress takes patience. Trust the process.',
  'You are capable of learning more than you imagine.'
];

export function randomPickupLine() {
  return randomItem(PICKUP_LINES);
}

export function randomMotivationalQuote() {
  return randomItem(MOTIVATIONAL_QUOTES);
}

export function randomFact() {
  return randomSocialFact();
}

export function getFunStats() {
  const socialStats = getSocialFunStats();

  const stats = {
    jokes: JOKES.length,
    roasts: ROASTS.length,
    compliments: COMPLIMENTS.length,
    pickupLines: PICKUP_LINES.length,
    motivationalQuotes: MOTIVATIONAL_QUOTES.length,
    facts: socialStats.facts,
    riddles: 0,
    trivia: getTriviaQuestionCount()
  };

  stats.total = Object.values(stats).reduce(
    (sum, count) => sum + count,
    0
  );

  return stats;
}
