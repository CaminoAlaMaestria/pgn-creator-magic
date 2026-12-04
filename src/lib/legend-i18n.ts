/**
 * Textos del Duelo de leyendas en varios idiomas: frases de los rivales,
 * biografías y palabras sueltas (victoria, derrota…). Si un idioma no tiene
 * biografía, se usa la inglesa y, si tampoco, la española.
 */
import type { LangCode } from "./i18n";
import type { Legend } from "./legends";

const BITS: Record<LangCode, { victoria: string; derrota: string; tablas: string; enhorabuena: string }> = {
  es: { victoria: "¡Victoria!", derrota: "Derrota", tablas: "Tablas", enhorabuena: "¡Enhorabuena! Has vencido a" },
  en: { victoria: "Victory!", derrota: "Defeat", tablas: "Draw", enhorabuena: "Congratulations! You have beaten" },
  ru: { victoria: "Победа!", derrota: "Поражение", tablas: "Ничья", enhorabuena: "Поздравляем! Вы победили" },
  zh: { victoria: "胜利！", derrota: "失败", tablas: "和棋", enhorabuena: "恭喜！你战胜了" },
  hi: { victoria: "जीत!", derrota: "हार", tablas: "बराबरी", enhorabuena: "बधाई! आपने हराया" },
  pt: { victoria: "Vitória!", derrota: "Derrota", tablas: "Empate", enhorabuena: "Parabéns! Venceste" },
  fr: { victoria: "Victoire !", derrota: "Défaite", tablas: "Nulle", enhorabuena: "Bravo ! Tu as battu" },
  de: { victoria: "Sieg!", derrota: "Niederlage", tablas: "Remis", enhorabuena: "Glückwunsch! Du hast besiegt" },
};

const QUOTES_ES: Record<string, string> = {
  "Leonardo da Vinci": "La sencillez es la máxima sofisticación.",
  "Miguel de Cervantes": "Donde una puerta se cierra, otra se abre.",
  "Isaac Newton": "Lo que sabemos es una gota de agua; lo que ignoramos es el océano.",
  "Wolfgang Amadeus Mozart": "La música no está en las notas, sino en el silencio entre ellas.",
  "Napoleón Bonaparte": "En la guerra como en el ajedrez, la victoria favorece al audaz.",
  "Ludwig van Beethoven": "Nunca rompas el silencio si no es para mejorarlo.",
  "Charles Darwin": "No sobrevive el más fuerte, sino el que mejor se adapta al cambio.",
  "Marie Curie": "No hay nada que temer en la vida, solo hay que entenderlo.",
  "Nikola Tesla": "El presente es de ellos; el futuro es mío.",
  "Albert Einstein": "La imaginación es más importante que el conocimiento.",
  "Ruy López de Segura": "Mira bien la casilla de tu rey antes de lanzarte a la batalla.",
  "Gioachino Greco": "Quien busca la victoria debe estar dispuesto a perder una pieza por la gloria.",
  "François-André Philidor": "Los peones son el alma del ajedrez.",
  "Louis de La Bourdonnais": "El tablero es un campo de batalla donde el centro decide el destino.",
  "Howard Staunton": "El ajedrez exige orden, disciplina y piezas bien proporcionadas.",
  "Pierre de Saint-Amant": "La elegancia en el tablero refleja la del espíritu.",
  "Adolf Anderssen": "El mejor ataque es el que culmina en una inmortal.",
  "Joseph Blackburne": "Un sacrificio a tiempo vale más que mil maniobras.",
  "Louis Paulsen": "Una defensa profunda desmonta cualquier ataque precipitado.",
  "Johannes Zukertort": "La precisión matemática en el cálculo vence a la suerte.",
  "Emanuel Lasker": "En el tablero la mentira y la hipocresía no sobreviven mucho tiempo.",
  "Aron Nimzowitsch": "La amenaza es más fuerte que la ejecución.",
  "Akiba Rubinstein": "La armonía de las piezas conduce al final perfecto.",
  "Wilhelm Steinitz": "El rey es una pieza de combate y debe aprender a defenderse.",
  "Paul Morphy": "Ayuda a tus piezas para que ellas te ayuden a ti.",
  "Max Euwe": "La lógica rigurosa es el arma más fiable ante el caos.",
  "Vasily Smyslov": "Buscaré siempre la jugada más natural y armónica.",
  "Mikhail Tal": "Debes llevar a tu oponente a un bosque oscuro donde 2+2=5.",
  "Tigran Petrosian": "La mejor jugada es la que destruye las intenciones del adversario.",
  "Mikhail Botvinnik": "El ajedrez es el arte del análisis sistemático.",
  "Boris Spassky": "El mejor ajedrez nace de la flexibilidad universal.",
  "Judit Polgár": "En el ajedrez no importan los prejuicios, solo la fuerza de las piezas.",
  "Viswanathan Anand": "La rapidez de cálculo no sustituye a la armonía, la amplifica.",
  "Vladimir Kramnik": "Si controlas la estructura, el rival no tiene opciones de victoria.",
  "Alexander Alekhine": "Para ganarme, tienes que ganarme tres veces: apertura, medio juego y final.",
  "José Raúl Capablanca": "Se aprende más de una derrota que de cien victorias.",
  "Anatoly Karpov": "El control de las casillas clave asfixia lentamente al rival.",
  "Bobby Fischer": "No creo en la psicología; creo en las buenas jugadas.",
  "Garry Kasparov": "El ajedrez es una tortura mental y una lucha por la iniciativa.",
  "Magnus Carlsen": "Algunas personas piensan que si su rival juega hermoso es normal perder. Yo no.",
};

const QUOTES_EN: Record<string, string> = {
  "Leonardo da Vinci": "Simplicity is the ultimate sophistication.",
  "Miguel de Cervantes": "When one door closes, another opens.",
  "Isaac Newton": "What we know is a drop; what we ignore is the ocean.",
  "Wolfgang Amadeus Mozart": "Music is not in the notes, but in the silence between them.",
  "Napoleón Bonaparte": "In war as in chess, victory favours the bold.",
  "Ludwig van Beethoven": "Never break the silence unless it makes things better.",
  "Charles Darwin": "It is not the strongest that survives, but the one who adapts best to change.",
  "Marie Curie": "Nothing in life is to be feared, only understood.",
  "Nikola Tesla": "The present is theirs; the future is mine.",
  "Albert Einstein": "Imagination is more important than knowledge.",
  "Ruy López de Segura": "Look well at your king's square before rushing into battle.",
  "Gioachino Greco": "Whoever seeks victory must be ready to lose a piece for glory.",
  "François-André Philidor": "Pawns are the soul of chess.",
  "Louis de La Bourdonnais": "The board is a battlefield where the centre decides the fate.",
  "Howard Staunton": "Chess demands order, discipline and well-proportioned pieces.",
  "Pierre de Saint-Amant": "Elegance on the board reflects the elegance of the spirit.",
  "Adolf Anderssen": "The best attack is the one that ends in an immortal.",
  "Joseph Blackburne": "A timely sacrifice is worth more than a thousand manoeuvres.",
  "Louis Paulsen": "A deep defence dismantles any hasty attack.",
  "Johannes Zukertort": "Mathematical precision in calculation beats luck.",
  "Emanuel Lasker": "Lies and hypocrisy do not survive long on the board.",
};

const BIOS_ES: string[] = [
  "¡Has ganado a Leonardo da Vinci! Leonardo era un señor muy curioso que siempre llevaba un cuaderno. Pintaba cuadros preciosos, como la Gioconda, que sonríe un poquito. ¡Y soñaba con volar como los pájaros! Por eso dibujó máquinas voladoras hace muchísimo tiempo.",
  "¡Bravo! Has vencido a Miguel de Cervantes. Miguel escribió el Quijote, la historia de un caballero muy soñador que veía gigantes donde había molinos de viento. Su amigo Sancho Panza siempre le decía: ¡que no son gigantes, que son molinos!",
  "¡Genial! Has ganado a Isaac Newton. Cuentan que un día, sentado bajo un árbol, le cayó una manzana. Y Newton pensó: ¿por qué las cosas caen hacia abajo? Así descubrió la gravedad, la fuerza invisible que nos mantiene pegados al suelo.",
  "¡Muy bien! Has vencido a Mozart. Cuando tenía solo cinco años, ¡ya inventaba canciones! Tocaba el piano con los ojos vendados y viajó por muchos países con su hermana. Su música es tan alegre que todavía la escuchamos hoy.",
  "¡Victoria! Has ganado a Napoleón. Napoleón era un general francés no muy alto, pero con muchísima energía. Llegó a ser emperador de Francia. Y además le encantaba jugar al ajedrez con sus soldados en los ratos libres.",
  "¡Fantástico! Has vencido a Beethoven. Beethoven componía música muy poderosa. Cuando se hizo mayor se quedó sordo y no podía oír nada. ¡Pero no se rindió! Sentía la música por dentro y siguió creando canciones maravillosas.",
  "¡Lo has conseguido! Has ganado a Charles Darwin. Darwin viajó en un barco por todo el mundo y llegó a unas islas con tortugas gigantes. Se preguntó por qué los animales son tan distintos, y así descubrió cómo cambian poco a poco con el tiempo.",
  "¡Increíble! Has vencido a Marie Curie. Marie estudiaba en un laboratorio y descubrió unos materiales que brillaban en la oscuridad. Fue muy valiente y trabajadora, y ganó dos premios Nobel, ¡los premios más importantes de la ciencia!",
  "¡Chispas! Has ganado a Nikola Tesla. Tesla era un inventor que jugaba con rayos y electricidad. Gracias a sus ideas, la luz llega hoy a nuestras casas por los cables. ¡Soñaba con enviar energía por el aire, como si fuera magia!",
  "¡Eres un crack! Has vencido a Albert Einstein, el científico del pelo despeinado. De niño le encantaba hacerse preguntas, como qué pasaría si viajara montado en un rayo de luz. Con su imaginación cambió lo que sabemos del universo.",
  "¡Bien hecho! Has ganado a Ruy López, un cura de Extremadura que adoraba el ajedrez. Escribió uno de los primeros libros para enseñar a jugar. Una apertura lleva su nombre, y los grandes maestros la siguen jugando hoy.",
  "¡Genial! Has vencido a Gioachino Greco. Greco viajaba de palacio en palacio jugando contra reyes y príncipes. Le encantaba preparar trampas en el tablero para pillar a sus rivales. ¡Sus partidas son como trucos de magia!",
  "¡Bravo! Has ganado a Philidor. Philidor era músico y también el mejor jugador de su tiempo. Él decía que los peones son el alma del ajedrez. ¡Así que cuida bien a tus peoncitos, que son muy importantes!",
  "¡Muy bien! Has vencido a La Bourdonnais, un campeón francés. Jugó muchísimas partidas contra su gran rival inglés, McDonnell. Se pasaban horas pensando, y la gente se reunía para ver quién ganaba cada día.",
  "¡Estupendo! Has ganado a Howard Staunton. Staunton organizó el primer gran torneo con jugadores de muchos países. Y las piezas de ajedrez que usamos casi todos tienen su nombre: ¡se llaman piezas Staunton!",
  "¡Victoria! Has vencido a Saint-Amant. Saint-Amant era actor y vendía vino en París. Jugaba en un café famoso lleno de ajedrecistas. Era el mejor jugador de Francia y muy simpático con todos.",
  "¡Fenomenal! Has ganado a Adolf Anderssen, un profesor alemán. Le encantaba sacrificar sus piezas para atacar al rey contrario. Jugó una partida tan bonita que la llamaron la Inmortal, porque nunca se olvidará.",
  "¡Bien jugado! Has vencido a Joseph Blackburne. Lo llamaban la Peste Negra porque atacaba sin parar. ¡Podía jugar a la vez contra muchas personas sin mirar el tablero! Solo con la memoria.",
  "¡Muy bien! Has ganado a Louis Paulsen. Paulsen era muy paciente y defendía muy bien. Enseñó que no siempre hay que atacar deprisa: a veces es mejor esperar el momento justo, como un gato que acecha.",
  "¡Genial! Has vencido a Zukertort. Zukertort hablaba muchos idiomas y tenía una memoria asombrosa. Jugó el primer campeonato del mundo de la historia contra Steinitz. ¡Qué emoción de partida!",
  "¡Increíble! Has ganado a Emanuel Lasker. Lasker era matemático y le gustaba pensar mucho. Fue campeón del mundo durante veintisiete años, ¡más tiempo que nadie! Decía que hay que jugar con valor y sin miedo.",
  "¡Bravo! Has vencido a Aron Nimzowitsch. Nimzowitsch escribió un libro muy famoso llamado Mi sistema. Tenía ideas nuevas y un poco raras, como dominar el centro del tablero desde lejos. ¡Era un inventor del ajedrez!",
  "¡Estupendo! Has ganado a Akiba Rubinstein. Rubinstein era un hombre tímido que jugaba de forma muy limpia y ordenada. Era un mago de los finales con torres, cuando ya quedan pocas piezas en el tablero.",
  "¡Victoria! Has vencido a Wilhelm Steinitz, ¡el primer campeón del mundo! Steinitz enseñó que se puede ganar juntando pequeñas ventajas, como quien guarda monedas en una hucha hasta tener un tesoro.",
  "¡Qué maravilla! Has ganado a Paul Morphy. Morphy aprendió a jugar de niño solo mirando a su papá. Cruzó el mar y ganó a los mejores jugadores de Europa. ¡Movía sus piezas rápido y con mucha alegría!",
  "¡Muy bien! Has vencido a Max Euwe, un profesor de matemáticas de Holanda. Fue campeón del mundo y luego ayudó a que el ajedrez llegara a niños y niñas de todos los países.",
  "¡Bravo! Has ganado a Vasily Smyslov. Smyslov cantaba ópera con una voz preciosa. Y jugaba al ajedrez igual que cantaba: suave y bonito, poniendo cada pieza en su sitio como notas de una canción.",
  "¡Asombroso! Has vencido a Mikhail Tal, el Mago de Riga. Tal hacía jugadas tan sorprendentes que parecía magia. Sacrificaba piezas y sus rivales se quedaban con la boca abierta. ¡Le encantaba divertirse jugando!",
  "¡Genial! Has ganado a Tigran Petrosian. Petrosian era como un escudo: adivinaba los planes de su rival antes de que los hiciera. Era tan difícil ganarle que lo llamaban Tigran de hierro.",
  "¡Fantástico! Has vencido a Mikhail Botvinnik. Botvinnik era ingeniero y muy disciplinado. Fue campeón del mundo tres veces y abrió una escuela donde enseñó a niños que luego también fueron campeones.",
  "¡Muy bien! Has ganado a Boris Spassky. Spassky sabía jugar de todas las maneras: atacando, defendiendo o con calma. Jugó un duelo muy famoso contra Bobby Fischer que vio el mundo entero.",
  "¡Increíble! Has vencido a Judit Polgár, ¡la mejor jugadora de la historia! Judit aprendió de pequeña con sus dos hermanas. Jugaba con mucha valentía y ganó a varios campeones del mundo. ¡Las niñas pueden llegar a lo más alto!",
  "¡Bravo! Has ganado a Viswanathan Anand, el Tigre de Madrás. Anand fue el primer gran maestro de la India. Pensaba rapidísimo, como un tigre veloz, y fue campeón del mundo muchas veces.",
  "¡Genial! Has vencido a Vladimir Kramnik. Kramnik era muy tranquilo y listo. Para ganar a Kaspárov preparó una defensa tan fuerte que la llamaron el muro de Berlín. ¡No había forma de pasar!",
  "¡Estupendo! Has ganado a Alexander Alekhine. Alekhine tenía una imaginación enorme y estudiaba el ajedrez de día y de noche. Le gustaba crear ataques llenos de sorpresas. ¡Fue campeón del mundo dos veces!",
  "¡Maravilloso! Has vencido a José Raúl Capablanca, el genio de Cuba. Capablanca aprendió a jugar con solo cuatro años mirando a su papá. Jugaba tan fácil y tan natural que parecía una máquina de ajedrez.",
  "¡Victoria! Has ganado a Anatoly Karpov. Karpov jugaba como una serpiente boa: poco a poco iba apretando a su rival hasta que no podía moverse. Ganó más torneos que casi nadie en la historia.",
  "¡Increíble! Has vencido a Bobby Fischer. Bobby empezó a jugar con seis años, con un ajedrez que le regaló su hermana. Estudiaba todo el día y llegó a ser campeón del mundo. ¡Hasta inventó un reloj de ajedrez!",
  "¡Eres una estrella! Has ganado a Garry Kaspárov. Kaspárov fue campeón del mundo con solo veintidós años y fue el número uno durante muchísimo tiempo. Incluso jugó contra un ordenador gigante llamado Deep Blue.",
  "¡Lo lograste, campeón! Has vencido a Magnus Carlsen, el mejor de todos. Magnus empezó de niño en Noruega y jugaba como si fuera un juego divertido, con una sonrisa. ¡Ahora tú también eres una leyenda del ajedrez!",
];

const BIOS_EN: string[] = [
  "You beat Leonardo da Vinci! Leonardo was a very curious man who always carried a notebook. He painted beautiful pictures, like the Mona Lisa, who smiles just a little. And he dreamed of flying like the birds — that is why he drew flying machines long, long ago.",
  "Bravo! You beat Miguel de Cervantes. Miguel wrote Don Quixote, the story of a dreamy knight who saw giants where there were windmills. His friend Sancho Panza always told him: those aren't giants, they're windmills!",
  "Great! You beat Isaac Newton. They say that one day, sitting under a tree, an apple fell on him. And Newton wondered: why do things fall down? That is how he discovered gravity, the invisible force that keeps us on the ground.",
  "Well done! You beat Mozart. When he was only five years old he was already making up songs! He played the piano blindfolded and travelled to many countries with his sister. His music is so joyful that we still listen to it today.",
  "Victory! You beat Napoleon. Napoleon was a French general who was not very tall but had lots of energy. He became Emperor of France. And he loved playing chess with his soldiers in his free time.",
  "Fantastic! You beat Beethoven. Beethoven wrote very powerful music. When he grew older he went deaf and could hear nothing. But he did not give up! He felt the music inside and kept creating wonderful songs.",
  "You did it! You beat Charles Darwin. Darwin travelled on a ship around the world and reached islands with giant tortoises. He wondered why animals are so different, and that is how he discovered how they change little by little over time.",
  "Amazing! You beat Marie Curie. Marie worked in a laboratory and discovered materials that glowed in the dark. She was very brave and hard-working, and she won two Nobel prizes, the most important prizes in science!",
  "Wow! You beat Nikola Tesla. Tesla was an inventor who played with lightning and electricity. Thanks to his ideas, light reaches our homes through cables today. He dreamed of sending energy through the air, as if it were magic!",
  "You are a star! You beat Albert Einstein, the scientist with messy hair. As a child he loved asking questions, like what would happen if he rode on a ray of light. With his imagination he changed what we know about the universe.",
  "Well done! You beat Ruy López, a priest from Extremadura who loved chess. He wrote one of the first books teaching how to play. An opening is named after him, and grandmasters still play it today.",
  "Great! You beat Gioachino Greco. Greco travelled from palace to palace playing kings and princes. He loved setting traps on the board to catch his rivals. His games are like magic tricks!",
  "Bravo! You beat Philidor. Philidor was a musician and also the best player of his time. He said pawns are the soul of chess. So take good care of your little pawns — they are very important!",
  "Well done! You beat La Bourdonnais, a French champion. He played a huge number of games against his great English rival McDonnell. They spent hours thinking, and people gathered to see who would win each day.",
  "Splendid! You beat Howard Staunton. Staunton organised the first big tournament with players from many countries. And the chess pieces almost all of us use are named after him: they are called Staunton pieces!",
  "Victory! You beat Saint-Amant. Saint-Amant was an actor who sold wine in Paris. He played in a famous café full of chess players. He was the best player in France and very friendly to everyone.",
  "Phenomenal! You beat Adolf Anderssen, a German teacher. He loved sacrificing his pieces to attack the enemy king. He played such a beautiful game that they called it the Immortal, because it will never be forgotten.",
  "Nice one! You beat Joseph Blackburne. They called him the Black Death because he attacked non-stop. He could play many people at once without looking at the board! Just from memory.",
  "Well done! You beat Louis Paulsen. Paulsen was very patient and defended brilliantly. He taught that you don't always have to attack quickly: sometimes it is better to wait for the right moment, like a cat on the prowl.",
  "Great! You beat Zukertort. Zukertort spoke many languages and had an amazing memory. He played the first world championship in history against Steinitz. What an exciting match!",
  "Amazing! You beat Emanuel Lasker. Lasker was a mathematician and loved to think deeply. He was world champion for twenty-seven years, longer than anyone! He said you must play with courage and without fear.",
  "Bravo! You beat Aron Nimzowitsch. Nimzowitsch wrote a very famous book called My System. He had new and slightly strange ideas, like controlling the centre of the board from far away. He was an inventor of chess!",
  "Splendid! You beat Akiba Rubinstein. Rubinstein was a shy man who played in a very clean and tidy way. He was a magician in rook endgames, when only a few pieces are left on the board.",
  "Victory! You beat Wilhelm Steinitz, the first world champion! Steinitz taught that you can win by collecting small advantages, like someone saving coins in a piggy bank until they have a treasure.",
  "Wonderful! You beat Paul Morphy. Morphy learned to play as a child just by watching his father. He crossed the sea and beat the best players in Europe. He moved his pieces fast and with great joy!",
  "Well done! You beat Max Euwe, a maths teacher from Holland. He was world champion and then helped chess reach boys and girls in every country.",
  "Bravo! You beat Vasily Smyslov. Smyslov sang opera with a beautiful voice. And he played chess the way he sang: soft and lovely, placing each piece like the notes of a song.",
  "Astounding! You beat Mikhail Tal, the Magician from Riga. Tal made such surprising moves that it seemed like magic. He sacrificed pieces and his rivals were left open-mouthed. He loved having fun playing!",
  "Great! You beat Tigran Petrosian. Petrosian was like a shield: he guessed his rival's plans before they made them. He was so hard to beat that they called him Iron Tigran.",
  "Fantastic! You beat Mikhail Botvinnik. Botvinnik was an engineer and very disciplined. He was world champion three times and opened a school where he taught children who later became champions too.",
  "Well done! You beat Boris Spassky. Spassky knew how to play every way: attacking, defending or calmly. He played a very famous duel against Bobby Fischer that the whole world watched.",
  "Amazing! You beat Judit Polgár, the best female player in history! Judit learned as a little girl with her two sisters. She played with great courage and beat several world champions. Girls can reach the very top!",
  "Bravo! You beat Viswanathan Anand, the Tiger of Madras. Anand was the first grandmaster from India. He thought super fast, like a swift tiger, and was world champion many times.",
  "Great! You beat Vladimir Kramnik. Kramnik was very calm and clever. To beat Kasparov he prepared such a strong defence that they called it the Berlin Wall. There was no way through!",
  "Splendid! You beat Alexander Alekhine. Alekhine had a huge imagination and studied chess day and night. He loved creating attacks full of surprises. He was world champion twice!",
  "Marvellous! You beat José Raúl Capablanca, the genius from Cuba. Capablanca learned to play at only four years old by watching his father. He played so easily and naturally that he seemed like a chess machine.",
  "Victory! You beat Anatoly Karpov. Karpov played like a boa snake: little by little he squeezed his rival until they could not move. He won more tournaments than almost anyone in history.",
  "Amazing! You beat Bobby Fischer. Bobby started playing at six, with a chess set his sister gave him. He studied all day and became world champion. He even invented a chess clock!",
  "You are a star! You beat Garry Kasparov. Kasparov was world champion at only twenty-two and was number one for a very long time. He even played against a giant computer called Deep Blue.",
  "You did it, champion! You beat Magnus Carlsen, the best of all. Magnus started as a boy in Norway and played as if it were a fun game, with a smile. Now you are a chess legend too!",
];

export function legendText(lang: LangCode, key: "victoria" | "derrota" | "tablas" | "enhorabuena"): string {
  return BITS[lang]?.[key] ?? BITS.en[key];
}

export function legendQuote(lang: LangCode, rival: Legend): string {
  if (lang === "en") return QUOTES_EN[rival.name] ?? rival.quote;
  if (lang === "es") return rival.quote;
  return QUOTES_EN[rival.name] ?? rival.quote;
}

export function legendBio(lang: LangCode, n: number): string {
  const es = BIOS_ES[n - 1] ?? "";
  const en = BIOS_EN[n - 1] ?? es;
  return lang === "es" ? es : en;
}
