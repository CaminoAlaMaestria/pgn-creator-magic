// Campaign rivals: order = difficulty. Engine strength derives from elo.
export type Legend = { n: number; name: string; era: number; elo: number; emoji: string; quote: string; style: string; book: string[] };

const L = (name: string, elo: number, emoji: string, quote: string, style: string, book: string[] = []) => ({ name, elo, emoji, quote, style, book });

const RAW = [
  // Era 1
  L("Leonardo da Vinci", 400, "🎨", "La sencillez es la máxima sofisticación.", "Inventivo y disperso"),
  L("Miguel de Cervantes", 480, "🪶", "Donde una puerta se cierra, otra se abre.", "Caballero andante", ["Nc3", "Nf3"]),
  L("Isaac Newton", 560, "🍎", "Lo que sabemos es una gota de agua; lo que ignoramos es el océano.", "Gravedad del centro", ["d4"]),
  L("Wolfgang Amadeus Mozart", 640, "🎼", "La música no está en las notas, sino en el silencio entre ellas.", "Armonioso y rápido", ["e4", "Bc4"]),
  L("Napoleón Bonaparte", 720, "🎖️", "En la guerra como en el ajedrez, la victoria favorece al audaz.", "Apertura Napoleón", ["e4", "e5", "Qf3"]),
  L("Ludwig van Beethoven", 800, "🎹", "Nunca rompas el silencio si no es para mejorarlo.", "Peones tormentosos", ["f4"]),
  L("Charles Darwin", 880, "🐢", "No sobrevive el más fuerte, sino el que mejor se adapta al cambio.", "Simplificador", ["c4"]),
  L("Marie Curie", 960, "⚗️", "No hay nada que temer en la vida, solo hay que entenderlo.", "Metódica y tenaz", ["d4", "d5"]),
  L("Nikola Tesla", 1040, "⚡", "El presente es de ellos; el futuro es mío.", "Diagonales eléctricas", ["b3", "g3"]),
  L("Albert Einstein", 1120, "🧠", "La imaginación es más importante que el conocimiento.", "Poco ortodoxo", ["Nf3", "b4"]),
  // Era 2
  L("Ruy López de Segura", 1200, "⛪", "Mira bien la casilla de tu rey antes de lanzarte a la batalla.", "Apertura Española", ["e4", "e5", "Nf3", "Nc6", "Bb5"]),
  L("Gioachino Greco", 1270, "🗡️", "Quien busca la victoria debe estar dispuesto a perder una pieza por la gloria.", "Ataques a f7", ["e4", "e5", "Nf3", "Nc6", "Bc4"]),
  L("François-André Philidor", 1340, "🎻", "Los peones son el alma del ajedrez.", "Defensa Philidor", ["e4", "e5", "Nf3", "d6"]),
  L("Louis de La Bourdonnais", 1410, "🏰", "El tablero es un campo de batalla donde el centro decide el destino.", "Centro de peones", ["e4", "c5"]),
  L("Howard Staunton", 1480, "♟️", "El ajedrez exige orden, disciplina y piezas bien proporcionadas.", "Apertura Inglesa", ["c4"]),
  L("Pierre de Saint-Amant", 1540, "🍷", "La elegancia en el tablero refleja la del espíritu.", "Clásico francés", ["e4", "e6"]),
  L("Adolf Anderssen", 1610, "👑", "El mejor ataque es el que culmina en una inmortal.", "Gambito de Rey", ["e4", "e5", "f4"]),
  L("Joseph Blackburne", 1680, "🖤", "Un sacrificio a tiempo vale más que mil maniobras.", "«La Peste Negra»", ["e4", "e5", "Nf3", "Nc6", "Bc4"]),
  L("Louis Paulsen", 1740, "🛡️", "Una defensa profunda desmonta cualquier ataque precipitado.", "Siciliana Paulsen", ["e4", "c5", "Nf3", "e6"]),
  L("Johannes Zukertort", 1800, "📐", "La precisión matemática en el cálculo vence a la suerte.", "Apertura Zukertort", ["Nf3", "d5", "e3"]),
  // Era 3
  L("Emanuel Lasker", 1850, "🎭", "En el tablero la mentira y la hipocresía no sobreviven mucho tiempo.", "Lucha psicológica", ["e4", "e5"]),
  L("Aron Nimzowitsch", 1910, "🧩", "La amenaza es más fuerte que la ejecución.", "Hipermoderno", ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4"]),
  L("Akiba Rubinstein", 1970, "♜", "La armonía de las piezas conduce al final perfecto.", "Finales de torres", ["d4", "d5", "c4"]),
  L("Wilhelm Steinitz", 2030, "🔬", "El rey es una pieza de combate y debe aprender a defenderse.", "Pequeñas ventajas", ["e4", "e5", "Nc3"]),
  L("Paul Morphy", 2090, "⭐", "Ayuda a tus piezas para que ellas te ayuden a ti.", "Desarrollo relámpago", ["e4", "e5", "Nf3", "Nc6", "Bc4"]),
  L("Max Euwe", 2150, "📏", "La lógica rigurosa es el arma más fiable ante el caos.", "Rigor analítico", ["d4", "Nf6", "c4"]),
  L("Vasily Smyslov", 2200, "🎤", "Buscaré siempre la jugada más natural y armónica.", "Armonía posicional", ["Nf3", "Nf6", "g3"]),
  L("Mikhail Tal", 2250, "🔥", "Debes llevar a tu oponente a un bosque oscuro donde 2+2=5.", "Sacrificios salvajes", ["e4", "c5"]),
  L("Tigran Petrosian", 2300, "🧱", "La mejor jugada es la que destruye las intenciones del adversario.", "Profilaxis pura", ["Nf3", "c4"]),
  L("Mikhail Botvinnik", 2350, "📚", "El ajedrez es el arte del análisis sistemático.", "Preparación profunda", ["c4", "e5", "Nc3"]),
  // Era 4
  L("Boris Spassky", 2420, "🌊", "El mejor ajedrez nace de la flexibilidad universal.", "Universal", ["e4", "e5", "Nf3"]),
  L("Judit Polgár", 2480, "🦁", "En el ajedrez no importan los prejuicios, solo la fuerza de las piezas.", "Táctica demoledora", ["e4", "c5", "Nf3", "d6"]),
  L("Viswanathan Anand", 2540, "🐯", "La rapidez de cálculo no sustituye a la armonía, la amplifica.", "Velocidad y versatilidad", ["e4", "c5"]),
  L("Vladimir Kramnik", 2600, "🧊", "Si controlas la estructura, el rival no tiene opciones de victoria.", "Muro de Berlín", ["e4", "e5", "Nf3", "Nc6", "Bb5", "Nf6"]),
  L("Alexander Alekhine", 2660, "🌪️", "Para ganarme, tienes que ganarme tres veces: apertura, medio juego y final.", "Complejidad dinámica", ["e4", "Nf6"]),
  L("José Raúl Capablanca", 2720, "💎", "Se aprende más de una derrota que de cien victorias.", "Máquina de finales", ["d4", "d5", "c4", "e6"]),
  L("Anatoly Karpov", 2780, "🐍", "El control de las casillas clave asfixia lentamente al rival.", "Boa constrictor", ["e4", "c6"]),
  L("Bobby Fischer", 2840, "🦅", "No creo en la psicología; creo en las buenas jugadas.", "Najdorf y precisión", ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"]),
  L("Garry Kasparov", 2860, "🐻", "El ajedrez es una tortura mental y una lucha por la iniciativa.", "«El Ogro de Bakú»", ["e4", "c5", "Nf3", "d6"]),
  L("Magnus Carlsen", 3200, "🐐", "Algunas personas piensan que si su rival juega hermoso es normal perder. Yo no.", "El Jefe Final · Stockfish sin límites"),
];

export const LEGENDS: Legend[] = RAW.map((r, i) => ({ ...r, n: i + 1, era: Math.floor(i / 10) + 1 }));

export const ERAS = ["Mentes Creativas", "Edad Romántica", "Clásicos y Escuela Soviética", "Olimpo de Campeones"];

export const CHECK_LINES = ["¡Vaya, un jaque! Interesante…", "¿Crees que eso me asusta?", "Hmm, no lo había visto venir."];

/** Engine settings derived from rival elo. */
export function engineSettings(elo: number) {
  if (elo >= 3000) return { skill: 20, depth: 22, randomPct: 0, limitElo: null as number | null };
  const skill = Math.max(0, Math.min(20, Math.round(((elo - 400) / 2460) * 20)));
  const depth = Math.max(1, Math.min(18, Math.round(1 + ((elo - 400) / 2460) * 17)));
  const randomPct = elo < 1300 ? Math.round(((1300 - elo) / 900) * 35) : 0;
  const limitElo = elo >= 1320 ? elo : null;
  return { skill, depth, randomPct, limitElo };
}

const KEY = "legends-progress";
export type Progress = { unlocked: number; record: Record<number, { w: number; d: number; l: number }> };
export function loadProgress(): Progress {
  try { return { unlocked: 1, record: {}, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { unlocked: 1, record: {} }; }
}
export function saveProgress(p: Progress) { localStorage.setItem(KEY, JSON.stringify(p)); }

/** Each era has its own entry point; legacy progress remains playable. */
export function isLegendUnlocked(p: Progress, n: number): boolean {
  if (n < 1 || n > LEGENDS.length) return false;
  return n <= p.unlocked || (n - 1) % 10 === 0 || (p.record[n - 1]?.w ?? 0) > 0;
}

/** Apply a result without opening unrelated eras or skipping their rivals. */
export function applyResult(p: Progress, n: number, res: "w" | "d" | "l"): Progress {
  const r = { w: 0, d: 0, l: 0, ...p.record[n] };
  r[res]++;
  const unlocked = res === "w" && n === p.unlocked && n % 10 !== 0 && n < LEGENDS.length ? n + 1 : p.unlocked;
  return { unlocked, record: { ...p.record, [n]: r } };
}
