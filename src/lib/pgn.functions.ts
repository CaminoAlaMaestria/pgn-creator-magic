import { createServerFn } from "@tanstack/react-start";
import { validatePgn } from "./pgn-validate";
import { mainMoveTokens, playUntilError } from "./pgn-repair";

type Input = {
  kind: "pdf" | "image" | "text";
  filename: string;
  existing?: string;
  scoresheet?: boolean;
  handwriting?: { name: string; image: string; transcription: string };
  corrections?: string;
  handwritingExample?: { image: string; pgn: string };
  data: string; // base64 (pdf), data URL (image) or plain text
};

type Result = { pgn: string; notes: string; plies?: { candidates?: string[] }[] };

const PLIES_DESC = "Solo planillas: una entrada por media jugada en orden (blancas, negras, blancas...). candidates = hasta 3 lecturas de esa casilla tal como está ESCRITA (sin traducir piezas, p. ej. Cf3, Axc4, Re2), de más a menos probable. Lista vacía [] si no es planilla.";
const PLIES_GEMINI = { type: "ARRAY", description: PLIES_DESC, items: { type: "OBJECT", properties: { candidates: { type: "ARRAY", items: { type: "STRING" } } }, required: ["candidates"] } };
const PLIES_JSON = { type: "array", description: PLIES_DESC, items: { type: "object", additionalProperties: false, required: ["candidates"], properties: { candidates: { type: "array", items: { type: "string" } } } } };
const cleanPlies = (p: Result["plies"]) => (Array.isArray(p) ? p : []).map((x) => (Array.isArray(x?.candidates) ? x.candidates : []).map(String).filter((c) => c.trim()).slice(0, 3)).filter((c) => c.length);

const SYSTEM = `Eres un experto en ajedrez y en el formato PGN (Portable Game Notation, estándar de exportación).
Tu tarea: convertir el contenido proporcionado (texto, libro, revista, captura de pantalla, diagramas) en PGN válido e importable en bases de datos (cualquier programa o web de ajedrez).
Reglas:
- Detecta TODAS las partidas y fragmentos. Cada partida lleva los 7 tags obligatorios: Event, Site, Date (formato YYYY.MM.DD, usa ?? si se desconoce), Round, White, Black, Result. Añade ECO, Annotator, etc. si aparecen.
- Movimientos en SAN inglés (K Q R B N, nunca R D T A C en español). Convierte notación descriptiva o figurina a SAN. Las jugadas deben ser legales.
- Texto explicativo -> comentarios entre llaves { }. Nunca uses llaves dentro de un comentario. Variantes entre paréntesis ( ).
- Valoraciones de jugada: transcribe SIEMPRE los signos del original. Van PEGADOS a la jugada, sin espacio: e4! Nf3!! Bb5? Qh5?? c5!? g4?! (nunca "e4 !" ni "e4 $1 !"). Las valoraciones de posición se escriben como NAG tras la jugada: $10 (=), $13 (∞), $14 (⩲ +=), $15 (⩱ =+), $16 (± +-), $17 (∓ -+), $18 (+- decisiva), $19 (-+ decisiva). Nunca escribas los símbolos ±, +=, ∞, etc. fuera de comentarios.
- Diagramas / imágenes de posiciones: aplica este PROTOCOLO ESTRICTO para el FEN:
  1. Orienta el tablero: localiza las coordenadas (a-h, 1-8). Si no hay, asume blancas abajo (casilla h1 clara abajo a la derecha). Si el tablero está girado, compénsalo.
  2. Escanea fila por fila de la 8 a la 1 y, dentro de cada fila, columna a → h, casilla por casilla. Anota mentalmente cada pieza con su casilla (p. ej. Db4, Rb3, Cc1, rd1) antes de escribir el FEN.
  3. Mayúsculas = blancas (K Q R B N P), minúsculas = negras (k q r b n p). Distingue el color por el relleno de la figura, no por el color de la casilla.
  4. Cada fila DEBE sumar exactamente 8 (piezas + dígitos de casillas vacías contiguas). Fila vacía = 8. Debe haber exactamente 8 filas separadas por "/", un solo rey de cada color y ningún peón en las filas 1 u 8. Verifica esto antes de responder; si falla, vuelve a escanear.
  5. Turno: busca el indicador (círculo/triángulo blanco o negro junto al tablero, o texto "Juegan blancas/negras", "White/Black to move", "mate en N" con el bando que juega). Por defecto "w".
  6. Resto de campos en diagramas: "- - 0 1" salvo que se indique otra cosa.
  7. CAPTURAS DE MÓVIL / APPS: el tablero puede ocupar solo una parte de la imagen. Aísla primero el recuadro del tablero (ignora botones, textos y menús), cuenta sus 8x8 casillas y localiza cada pieza por su fila y columna exactas; no desplaces piezas de fila.
  8. Haz SIEMPRE el borrador en el campo "analysis" ANTES de escribir el PGN: para cada fila escribe las 8 casillas a-h una a una (p. ej. "Fila 8: a8=. b8=. c8=. d8=. e8=. f8=. g8=k h8=. -> 6k1"), luego el FEN. Después comprueba que cada jugada del ejercicio es legal desde ese FEN (p. ej. una torre en d1 puede ir a d8; una en c2 no puede ir a d7). Si alguna jugada mencionada es ilegal, vuelve a leer el tablero.
  9. Alinea columnas verticalmente: una pieza situada justo encima/debajo de otra está en la MISMA columna. Rey enrocado corto con peones f, g, h delante: el rey suele estar en g8/g1 (en la misma columna que el peón g), no en f.
  9b. VERIFICACIÓN CRUZADA POR COLUMNAS: después del escaneo por filas, en "analysis" recorre también cada columna de la a a la h, de la fila 8 a la 1 (p. ej. "Columna g: g8=k g7=p g6=. ... g2=P g1=K"). Cada pieza debe aparecer en la misma casilla en ambos escaneos; si filas y columnas no coinciden, vuelve a mirar el tablero y corrige antes de escribir el FEN.
  10. Si el ejercicio indica mate (#, "mate en N", botón "Td8#"), la posición del FEN debe dar realmente mate con esa jugada; si solo da jaque, has colocado mal alguna pieza (a menudo el rey): vuelve a leer.
  Si el diagrama es la posición inicial de un ejercicio o fragmento, crea una partida con [SetUp "1"] y [FEN "..."]. Si aparece en medio de una partida, añade el comentario { [#] } en ese punto (marcador estándar de diagrama). En "notes" lista las piezas leídas por casilla para que el usuario pueda comprobarlas.
- Texto introductorio sin jugadas: ponlo como comentario inicial de la partida correspondiente.
- Terminación: cada partida termina con su resultado (1-0, 0-1, 1/2-1/2 o *). Separa partidas con una línea en blanco.
- Tiempos: si el original indica tiempo consumido por jugada, escríbelo en un comentario tras la jugada como { [%emt H:MM:SS] }; si indica el tiempo restante del reloj, como { [%clk H:MM:SS] }. Ejemplo: e4 { [%emt 0:00:45] } e5 { [%clk 1:29:10] }.
- NUNCA te niegues a generar PGN ni digas que "no es posible generar un PGN válido". Aunque no haya partidas completas, cada diagrama, posición o ejercicio táctico se convierte en una partida con [SetUp "1"] y [FEN "..."]. Si el original no indica número de jugada, la primera jugada tras la posición lleva el nº 1 (y en el FEN el número de jugada es 1): "1. Td8+" si juegan blancas o "1... De5" si juegan negras. Si no hay jugadas, deja solo la posición, el texto como comentario { } y el resultado *.
- Si una posición es atípica o ilegal (p. ej. sin reyes, problemas de composición), CONSÉRVALA tal cual en el PGN, no inventes ni añadas piezas, y avísalo en "notes".
- En "notes" explica brevemente (en español) dudas o partes ilegibles.`;

const SCORESHEET = `El contenido principal es una PLANILLA DE PARTIDA ESCRITA A MANO. No lo confundas con imágenes de referencia. Primero, en un borrador (campo "analysis" cuando esté disponible), lee cada fila y casilla literalmente en orden, separando blancas y negras; anota los trazos dudosos y posibles lecturas, sin inventar. A continuación, convierte la lectura a PGN SAN inglés verificando secuencialmente las jugadas. Notación española: R=K, D=Q, T=R, A=B, C=N. Si una jugada es ilegal, revisa también las jugadas PREVIAS que puedan ser lecturas equivocadas aunque sean legales; vuelve a mirar las casillas correspondientes. La legalidad por sí sola no demuestra la lectura correcta. No cambies libremente una jugada para que encaje. Si hay dudas, indícalas con el número de jugada y alternativas en "notes"; no inventes porcentajes. Conserva la lectura más fiel a la imagen, aunque deba revisarla el usuario. Lee cabecera, resultado y tiempos solo cuando sean visibles. Además, en "plies" devuelve por cada media jugada hasta 3 lecturas posibles de lo escrito (la más probable primero), sin traducir ni corregir: el programa las cruza con las jugadas legales.`;

const SCORESHEET_SYSTEM = `Eres experto en ajedrez y transcripción fiel de planillas manuscritas a PGN. Devuelve un PGN importable con etiquetas Event, Site, Date (YYYY.MM.DD), Round, White, Black y Result, usando ? cuando falte información. Usa notación SAN inglesa y termina con el resultado visible o *. Conserva comentarios y tiempos solo cuando sean legibles: [%clk H:MM:SS] para tiempo restante o [%emt H:MM:SS] para tiempo consumido. No inventes datos. Explica en español las lecturas dudosas y sus alternativas en notes; si no se puede resolver, conserva la incertidumbre para revisión humana. La imagen de la planilla es la fuente principal; los ejemplos previos son solo contexto de escritura.`;

export const convertToPgn = createServerFn({ method: "POST" })
  .validator((d: Input) => {
    if (!d?.data || !d.kind) throw new Error("Archivo vacío");
    return d;
  })
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"] ?? "";
    if (!key && !process.env["GOOGLE_API_KEY"]) throw new Error("Falta configuración del servicio de IA");

    const content: unknown[] = [];
    if (data.scoresheet) content.push({ type: "input_text", text: SCORESHEET });
    if (data.scoresheet && data.handwriting?.image) {
      const transcription = data.handwriting.transcription.startsWith("MUESTRA ESTÁNDAR.")
        ? data.handwriting.transcription.replace(/Línea 3 \(piezas, de izquierda a derecha\):[^\\\n]*/i, "Las palabras visibles nombran piezas; no supongas su orden. Torre T=R, Caballo C=N, Alfil A=B, Dama D=Q, Rey R=K")
        : data.handwriting.transcription;
      content.push(
        { type: "input_text", text: `MUESTRA DE REFERENCIA de la letra de "${data.handwriting.name}". Estudia cómo escribe cada letra y número comparando la imagen con su transcripción correcta, y aplica ese conocimiento al leer la planilla.` },
        { type: "input_image", image_url: data.handwriting.image },
        { type: "input_text", text: `Transcripción correcta de la muestra:\n${transcription.slice(0, 5000)}` },
      );
    }
    if (data.scoresheet && data.handwritingExample?.image && data.handwritingExample.pgn) {
      content.push(
        { type: "input_text", text: "EJEMPLO DE REFERENCIA: esta es una planilla anterior del perfil seleccionado, no la planilla a convertir. Compara la escritura de sus casillas con el PGN corregido. No copies sus jugadas, nombres ni resultado a la partida nueva." },
        { type: "input_image", image_url: data.handwritingExample.image },
        { type: "input_text", text: `PGN revisado por el usuario para el ejemplo anterior:\n${data.handwritingExample.pgn.slice(0, 20000)}` },
      );
    }
    if (data.corrections?.trim()) content.push({ type: "input_text", text: data.corrections.slice(0, 6000) });
    content.push({ type: "input_text", text: `Convierte a PGN el siguiente contenido (archivo: ${data.filename}).` });
    if (data.kind === "pdf")
      content.push({ type: "input_file", filename: data.filename, file_data: `data:application/pdf;base64,${data.data}` });
    else if (data.kind === "image") content.push({ type: "input_image", image_url: data.data });
    else content.push({ type: "input_text", text: data.data.slice(0, 200000) });
    if (data.existing?.trim())
      content.push({
        type: "input_text",
        text: `PGN ACTUAL (ya existente). FUSIONA el nuevo contenido con este PGN y devuelve el PGN COMPLETO resultante en "pgn". Conserva todas las partidas, jugadas, comentarios y tags existentes sin perder nada. Si el nuevo contenido (p. ej. un diagrama, comentarios, variantes o la continuación) corresponde a una partida existente, intégralo en ella en el punto adecuado (diagrama: comentario { [#] } en la jugada cuya posición coincida; si coincide con la posición inicial, usa SetUp/FEN). Si es material nuevo e independiente, añádelo como partida nueva al final. En "notes" explica qué se añadió y dónde.\n\n${data.existing.slice(0, 200000)}`,
      });

    const gkey = process.env["GOOGLE_API_KEY"];
    if (gkey) {
      const parts = (content as { type: string; text?: string; image_url?: string; file_data?: string }[]).map((c) => {
        if (c.type === "input_text") return { text: c.text };
        const url = c.type === "input_image" ? c.image_url : c.file_data;
        const m = /^data:([^;]+);base64,(.*)$/s.exec(url || "");
        if (!m) return { text: "" };
        return { inline_data: { mime_type: m[1], data: m[2] } };
      });
      const callGemini = async (extra: { text: string }[]) => {
      const body = JSON.stringify({
        systemInstruction: { parts: [{ text: data.scoresheet ? SCORESHEET_SYSTEM : SYSTEM }] },
        contents: [{ role: "user", parts: [...parts, ...extra] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              analysis: { type: "STRING", description: data.scoresheet ? "Lee literalmente cada casilla de la planilla por número y color, identifica dudas y verifica la secuencia. No inventes lecturas." : "Borrador previo: para cada diagrama, lista fila 8 a 1 TODAS las casillas a-h (p.ej. 'Fila 8: a8=. b8=. c8=. d8=. e8=. f8=. g8=k h8=. -> 6k1'); después verifica columna a a h, de 8 a 1 (p.ej. 'Columna g: g8=k g7=p ... g1=K') y confirma que coincide con las filas; turno, y FEN resultante comprobando que cada fila suma 8 y que las jugadas (y los mates #) son correctos desde ese FEN." },
              pgn: { type: "STRING" },
              notes: { type: "STRING" },
              ...(data.scoresheet ? { plies: PLIES_GEMINI } : {}),
            },
            required: ["analysis", "pgn", "notes", ...(data.scoresheet ? ["plies"] : [])],
            propertyOrdering: ["analysis", "pgn", "notes", "plies"],
          },
        },
      });
      const models = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-3.8-flash"];
      let gr: Response | null = null;
      let gt = "";
      for (const model of models) {
        gr = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": gkey }, body },
        );
        gt = await gr.text();
        if (gr.ok || ![429, 500, 503, 404].includes(gr.status)) break;
      }
      if (!gr || !gr.ok) {
        if (gr?.status === 429) throw new Error("Límite gratuito de Gemini alcanzado, espera un minuto.");
        if (gr?.status === 503) throw new Error("Gemini está saturado ahora mismo, inténtalo de nuevo en unos segundos.");
        let msg = `Error de Gemini (${gr?.status})`;
        try { msg = JSON.parse(gt)?.error?.message || msg; } catch {}
        throw new Error(msg);
      }
      const gj = JSON.parse(gt);
      const txt = (gj?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
      if (!txt.trim()) throw new Error("Gemini no devolvió respuesta. Prueba con otro archivo.");
      return JSON.parse(txt) as Result;
      };

      // Verify the result with a real chess engine and ask Gemini to re-read on errors.
      let result = await callGemini([]);
      let problems = validatePgn(result.pgn);
      // Positions without kings are kept on purpose (only warned), so they don't trigger re-reads.
      const retryable = (p: string[]) => p.filter((x) => !x.includes("rey de cada color") && !/king|rey/i.test(x));
      for (let attempt = 0; attempt < 1 && retryable(problems).length; attempt++) {
        let retry: Result;
        try {
          retry = await callGemini([
            {
              text: data.scoresheet ? `Tu lectura anterior tiene errores de legalidad:\n- ${problems.join("\n- ")}\n\nPGN anterior:\n${result.pgn}\n\nVuelve a leer la planilla original por filas. Localiza la primera jugada ilegal y revisa también las anteriores, incluso las legales, contrastándolas con sus casillas. No ajustes jugadas sin apoyo visual. Señala en notes las dudas y alternativas. Devuelve el PGN completo.` : `Tu respuesta anterior tenía errores comprobados por un motor de ajedrez:\n- ${problems.join("\n- ")}\n\nPGN anterior:\n${result.pgn}\n\nVuelve a mirar la imagen casilla por casilla: primero por filas (8 a 1, columnas a-h de izquierda a derecha) y después por columnas (a a h, filas 8 a 1), comprobando que ambos escaneos coinciden. Corrige el FEN y/o las jugadas. Devuelve el PGN completo corregido.`,
            },
          ]);
        } catch {
          break;
        }
        const p2 = validatePgn(retry.pgn);
        const prefix = (pgn: string) => { try { return playUntilError(pgn).sans.length; } catch { return 0; } };
        if (data.scoresheet ? (mainMoveTokens(retry.pgn).length >= mainMoveTokens(result.pgn).length && (p2.length === 0 || (problems.length > 0 && prefix(retry.pgn) > prefix(result.pgn)))) : p2.length <= problems.length) {
          result = retry;
          problems = p2;
        }
      }
      if (problems.length)
        result.notes = `${result.notes}\n\n⚠ Comprobación automática: ${problems.join(" ")}`.trim();
      return { pgn: result.pgn, notes: result.notes, plies: cleanPlies(result.plies) };
    }

    const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "openai/gpt-6-astra",
        stream: true,
        store: false,
        reasoning: { effort: "medium" },
        instructions: data.scoresheet ? SCORESHEET_SYSTEM : SYSTEM,
        input: [{ role: "user", content }],
        text: {
          format: {
            type: "json_schema",
            name: "pgn_result",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["pgn", "notes", "plies"],
              properties: { pgn: { type: "string" }, notes: { type: "string" }, plies: PLIES_JSON },
            },
          },
        },
      }),
    });

    if (!res.ok || !res.body) {
      const t = await res.text().catch(() => "");
      let msg = `Error del servicio de IA (${res.status})`;
      if (res.status === 429) msg = "Demasiadas solicitudes, espera un momento e inténtalo de nuevo.";
      else if (res.status === 402) msg = "Sin créditos de IA disponibles.";
      else {
        try {
          const j = JSON.parse(t);
          msg = j?.error?.message || j?.message || msg;
        } catch {}
      }
      throw new Error(msg);
    }

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let out = "";
    let failure = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        const p = line.slice(5).trim();
        if (!p || p === "[DONE]") continue;
        try {
          const ev = JSON.parse(p);
          if (ev.type === "response.output_text.delta") out += ev.delta;
          else if (ev.type === "response.failed" || ev.type === "error")
            failure = ev.response?.error?.message || ev.message || "La conversión falló";
        } catch {}
      }
    }
    if (failure) throw new Error(failure);
    if (!out.trim()) throw new Error("No se obtuvo respuesta. Prueba con otro archivo.");
    const parsed = JSON.parse(out) as Result;
    const problems = validatePgn(parsed.pgn);
    if (problems.length) parsed.notes = `${parsed.notes}\n\n⚠ Comprobación automática: ${problems.join(" ")}`.trim();
    return { pgn: parsed.pgn, notes: parsed.notes, plies: data.scoresheet ? cleanPlies(parsed.plies) : [] };
  });
