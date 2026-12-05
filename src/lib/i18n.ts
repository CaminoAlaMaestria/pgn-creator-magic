/**
 * Traducciones de la app PGN Scribe.
 *
 * La interfaz usa textos con CLAVES (ej. t("subir")) en vez de texto fijo. Aquí
 * está el texto en cada idioma; si a un idioma le falta una clave se usa el
 * inglés, y si tampoco está, el español. El idioma se elige en Ajustes o se
 * detecta del dispositivo la primera vez.
 */
export type LangCode = "es" | "en" | "ru" | "zh" | "hi" | "fr" | "de" | "pt";

export const LANGS: { code: LangCode; label: string; flag: string }[] = [
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "ru", label: "Русский", flag: "🇷🇺" },
  { code: "zh", label: "中文", flag: "🇨🇳" },
  { code: "hi", label: "हिन्दी", flag: "🇮🇳" },
  { code: "pt", label: "Português", flag: "🇵🇹" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "de", label: "Deutsch", flag: "🇩🇪" },
];

type Row = { es: string; en: string; ru?: string; zh?: string; hi?: string; fr?: string; de?: string; pt?: string };

export const TX: Record<string, Row> = {
  // ── general ──
  app_title: { es: "PGN Scribe", en: "PGN Scribe", ru: "PGN Scribe", zh: "PGN Scribe", hi: "PGN Scribe", fr: "PGN Scribe", de: "PGN Scribe", pt: "PGN Scribe" },
  app_sub: { es: "Planillas de ajedrez → PGN", en: "Chess scoresheets → PGN", ru: "Бланки партий → PGN", zh: "棋谱记录 → PGN", hi: "शतरंज स्कोरशीट → PGN", fr: "Feuilles de match → PGN", de: "Partieformulare → PGN", pt: "Folhas de partida → PGN" },
  idioma: { es: "Idioma", en: "Language", ru: "Язык", zh: "语言", hi: "भाषा", fr: "Langue", de: "Sprache", pt: "Idioma" },
  idioma_auto: { es: "Automático (según el dispositivo)", en: "Automatic (device language)", ru: "Автоматически (язык устройства)", zh: "自动（设备语言）", hi: "स्वचालित (डिवाइस भाषा)", fr: "Automatique (appareil)", de: "Automatisch (Gerät)", pt: "Automático (dispositivo)" },
  ajustes: { es: "Ajustes", en: "Settings", ru: "Настройки", zh: "设置", hi: "सेटिंग्स", fr: "Réglages", de: "Einstellungen", pt: "Ajustes" },

  // ── subir archivo ──
  subir: { es: "Subir planilla o documento", en: "Upload scoresheet or document", ru: "Загрузить бланк или документ", zh: "上传记录或文档", hi: "स्कोरशीट या दस्तावेज़ अपलोड करें", fr: "Envoyer une feuille ou un document", de: "Formular oder Dokument hochladen", pt: "Enviar folha ou documento" },
  hacer_foto: { es: "Hacer foto con la cámara", en: "Take a photo", ru: "Сделать фото", zh: "拍照", hi: "फ़ोटो लें", fr: "Prendre une photo", de: "Foto machen", pt: "Tirar foto" },
  planilla_marcar: { es: "Planilla escrita a mano", en: "Handwritten scoresheet", ru: "Рукописный бланк", zh: "手写记录", hi: "हस्तलिखित स्कोरशीट", fr: "Feuille manuscrite", de: "Handschriftliches Formular", pt: "Folha manuscrita" },
  sin_contenido: { es: "Añade más contenido a este PGN", en: "Add more content to this PGN", ru: "Добавить ещё в этот PGN", zh: "为此 PGN 添加更多内容", hi: "इस PGN में और जोड़ें", fr: "Ajouter du contenu à ce PGN", de: "Inhalt zu dieser PGN hinzufügen", pt: "Adicionar mais a este PGN" },
  contenido_anadido: { es: "Contenido añadido al PGN", en: "Content added to the PGN", ru: "Содержимое добавлено в PGN", zh: "内容已添加到 PGN", hi: "PGN में सामग्री जोड़ी गई", fr: "Contenu ajouté au PGN", de: "Inhalt zur PGN hinzugefügt", pt: "Conteúdo adicionado ao PGN" },
  conversion: { es: "Conversión completada", en: "Conversion complete", ru: "Преобразование завершено", zh: "转换完成", hi: "रूपांतरण पूरा हुआ", fr: "Conversion terminée", de: "Umwandlung abgeschlossen", pt: "Conversão concluída" },
  descargar_pgn: { es: "Descargar .pgn", en: "Download .pgn", ru: "Скачать .pgn", zh: "下载 .pgn", hi: ".pgn डाउनलोड करें", fr: "Télécharger .pgn", de: ".pgn herunterladen", pt: "Baixar .pgn" },
  editor_pgn: { es: "Editor PGN", en: "PGN editor", ru: "Редактор PGN", zh: "PGN 编辑器", hi: "PGN संपादक", fr: "Éditeur PGN", de: "PGN-Editor", pt: "Editor PGN" },
  archivo_grande: { es: "El archivo supera 15 MB.", en: "The file is over 15 MB.", ru: "Файл больше 15 МБ.", zh: "文件超过 15 MB。", hi: "फ़ाइल 15 MB से बड़ी है।", fr: "Le fichier dépasse 15 Mo.", de: "Die Datei ist größer als 15 MB.", pt: "O arquivo passa de 15 MB." },
  documento_vacio: { es: "El documento no contiene texto.", en: "The document has no text.", ru: "Документ не содержит текста.", zh: "文档没有文字。", hi: "दस्तावेज़ में कोई पाठ नहीं है।", fr: "Le document ne contient pas de texte.", de: "Das Dokument enthält keinen Text.", pt: "O documento não contém texto." },
  error_convertir: { es: "Error al convertir", en: "Conversion error", ru: "Ошибка преобразования", zh: "转换错误", hi: "रूपांतरण त्रुटि", fr: "Erreur de conversion", de: "Fehler beim Umwandeln", pt: "Erro ao converter" },
  reconstruyendo: { es: "Reconstruyendo la partida con el motor…", en: "Rebuilding the game with the engine…", ru: "Восстанавливаем партию движком…", zh: "正在用引擎重建棋局…", hi: "इंजन से बाजी दोबारा बनाई जा रही है…", fr: "Reconstruction de la partie…", de: "Partie wird neu aufgebaut…", pt: "Reconstruindo a partida…" },

  // ── tablero / navegación ──
  jugada_anterior: { es: "Jugada anterior (←)", en: "Previous move (←)", ru: "Предыдущий ход (←)", zh: "上一步（←）", hi: "पिछला चाल (←)", fr: "Coup précédent (←)", de: "Vorheriger Zug (←)", pt: "Jogada anterior (←)" },
  jugada_siguiente: { es: "Jugada siguiente (→)", en: "Next move (→)", ru: "Следующий ход (→)", zh: "下一步（→）", hi: "अगली चाल (→)", fr: "Coup suivant (→)", de: "Nächster Zug (→)", pt: "Jogada seguinte (→)" },
  editar_tablero: { es: "Editar tablero", en: "Edit board", ru: "Редактировать доску", zh: "编辑棋盘", hi: "बोर्ड संपादित करें", fr: "Modifier l'échiquier", de: "Brett bearbeiten", pt: "Editar tabuleiro" },
  analisis: { es: "Análisis", en: "Analysis", ru: "Анализ", zh: "分析", hi: "विश्लेषण", fr: "Analyse", de: "Analyse", pt: "Análise" },
  arbol: { es: "Árbol", en: "Tree", zh: "树", ru: "Дерево", hi: "ट्री", fr: "Arbre", de: "Baum", pt: "Árvore" },
  torneo: { es: "Torneo", en: "Tournament", ru: "Турнир", zh: "比赛", hi: "टूर्नामेंट", fr: "Tournoi", de: "Turnier", pt: "Torneio" },
  arbol_aperturas: { es: "Árbol de aperturas", en: "Opening tree", ru: "Дерево дебютов", zh: "开局树", hi: "ओपनिंग ट्री", fr: "Arbre des ouvertures", de: "Eröffnungsbaum", pt: "Árvore de aberturas" },
  duelo: { es: "Duelo de Leyendas", en: "Duel of Legends", ru: "Дуэль легенд", zh: "传奇对决", hi: "लीजेंड्स का मुकाबला", fr: "Duel des légendes", de: "Duell der Legenden", pt: "Duelo de Lendas" },
  cerrar_editor: { es: "Cerrar editor", en: "Close editor", ru: "Закрыть редактор", zh: "关闭编辑器", hi: "संपादक बंद करें", fr: "Fermer l'éditeur", de: "Editor schließen", pt: "Fechar editor" },
  sube_doc: { es: "Sube un documento o captura", en: "Upload a document or screenshot", ru: "Загрузите документ или снимок", zh: "上传文档或截图", hi: "दस्तावेज़ या स्क्रीनशॉट अपलोड करें", fr: "Envoyez un document ou une capture", de: "Dokument oder Screenshot hochladen", pt: "Envie um documento ou captura" },
  biblioteca: { es: "Biblioteca", en: "Library", ru: "Библиотека", zh: "图书馆", hi: "पुस्तकालय", fr: "Bibliothèque", de: "Bibliothek", pt: "Biblioteca" },
  base_motores: { es: "Base de motores", en: "Engine base", ru: "База движков", zh: "引擎库", hi: "इंजन आधार", fr: "Base de moteurs", de: "Engine-Basis", pt: "Base de motores" },

  // ── lecturas y reparador ──
  lecturas_alt: { es: "Lecturas alternativas de la planilla", en: "Alternative readings from the scoresheet", ru: "Альтернативные прочтения бланка", zh: "记录的其他读法", hi: "स्कोरशीट की वैकल्पिक व्याख्याएँ", fr: "Autres lectures de la feuille", de: "Alternative Lesarten des Formulars", pt: "Leituras alternativas da folha" },
  lecturas_alt_nota: { es: "Las jugadas marcadas «corregido» se eligieron por parecido o por una segunda lectura:", en: "Moves marked “corrected” were chosen by similarity or a second reading:", ru: "Ходы с пометкой «исправлено» выбраны по сходству или по второму чтению:", zh: "标为“已更正”的着法是通过相似度或二次读取选出的：", hi: "«सुधारा गया» चालें समानता या दूसरी व्याख्या से चुनी गईं:", fr: "Les coups marqués « corrigé » ont été choisis par similarité ou par une seconde lecture :", de: "Als „korrigiert“ markierte Züge wurden nach Ähnlichkeit oder zweiter Lesung gewählt:", pt: "As jogadas marcadas «corrigido» foram escolhidas por semelhança ou segunda leitura:" },
  jugada_revisar: { es: "Jugada a revisar", en: "Move to review", ru: "Ход для проверки", zh: "待检查着法", hi: "जाँचने वाली चाल", fr: "Coup à vérifier", de: "Zu prüfender Zug", pt: "Jogada a rever" },
  jugada_leida: { es: "Esta jugada se leyó", en: "This move was read as", ru: "Этот ход прочитан как", zh: "这一步读作", hi: "यह चाल पढ़ी गई", fr: "Ce coup a été lu", de: "Dieser Zug wurde gelesen als", pt: "Esta jogada foi lida como" },
  escribir_mano: { es: "Escribir la jugada a mano (p. ej. Cg5 o gxf6)", en: "Type the move by hand (e.g. Nf3 or gxf6)", ru: "Введите ход вручную (напр. Кf3 или gxf6)", zh: "手动输入着法（如 Nf3 或 gxf6）", hi: "चाल हाथ से लिखें (जैसे Nf3 या gxf6)", fr: "Écrire le coup à la main (ex. Cf3 ou gxf6)", de: "Zug von Hand eingeben (z. B. Sf3 oder gxf6)", pt: "Escrever a jogada à mão (ex. Cf3 ou gxf6)" },
  aplicar: { es: "Aplicar", en: "Apply", ru: "Применить", zh: "应用", hi: "लागू करें", fr: "Appliquer", de: "Anwenden", pt: "Aplicar" },
  ver_todas: { es: "Ver todas las legales", en: "See all legal moves", ru: "Все легальные ходы", zh: "查看所有合法着法", hi: "सभी वैध चालें देखें", fr: "Voir tous les coups légaux", de: "Alle legalen Züge ansehen", pt: "Ver todas as legais" },
  parecidas: { es: "Jugadas legales parecidas:", en: "Similar legal moves:", ru: "Похожие легальные ходы:", zh: "相似的合法着法：", hi: "मिलती-जुलती वैध चालें:", fr: "Coups légaux similaires :", de: "Ähnliche legale Züge:", pt: "Jogadas legais parecidas:" },
  ver_lecturas: { es: "Otras lecturas de la planilla", en: "Other readings from the scoresheet", ru: "Другие прочтения бланка", zh: "记录的其他读法", hi: "स्कोरशीट की अन्य व्याख्याएँ", fr: "Autres lectures de la feuille", de: "Weitere Lesarten des Formulars", pt: "Outras leituras da folha" },
  corregido: { es: "corregido", en: "corrected", ru: "исправлено", zh: "已更正", hi: "सुधारा", fr: "corrigé", de: "korrigiert", pt: "corrigido" },
  aviso_ilegal: { es: "Sugerencias orientativas por parecido y legalidad; no se basan en la imagen ni son probabilidades. Puedes editar cualquier jugada a mano.", en: "Suggestions based on similarity and legality only; they are not from the image and are not probabilities. You can edit any move by hand.", ru: "Подсказки только по сходству и легальности; они не из изображения и не вероятности. Любой ход можно исправить вручную.", zh: "这些只是按相似度和合法性给出的提示，并非来自图像，也不是概率。任何着法都可手动修改。", hi: "सुझाव केवल समानता और वैधता पर आधारित हैं; ये तस्वीर से नहीं और संभावनाएँ नहीं हैं। कोई भी चाल हाथ से सुधार सकते हैं।", fr: "Suggestions fondées uniquement sur la similarité et la légalité ; elles ne viennent pas de l'image et ne sont pas des probabilités. Tout coup peut être corrigé à la main.", de: "Hinweise nur nach Ähnlichkeit und Legalität; sie stammen nicht vom Bild und sind keine Wahrscheinlichkeiten. Jeder Zug lässt sich von Hand ändern.", pt: "Sugestões apenas por semelhança e legalidade; não vêm da imagem nem são probabilidades. Pode editar qualquer jogada à mão." },
  cambiado: { es: "Cambiado", en: "Changed", ru: "Заменено", zh: "已更改", hi: "बदला गया", fr: "Changé", de: "Geändert", pt: "Alterado" },
  por: { es: "por", en: "to", ru: "на", zh: "为", hi: "से", fr: "par", de: "zu", pt: "por" },
  comprueba_planilla: { es: "Comprueba la planilla.", en: "Check the scoresheet.", ru: "Проверьте бланк.", zh: "请核对记录。", hi: "स्कोरशीट जाँचें।", fr: "Vérifiez la feuille.", de: "Prüfe das Formular.", pt: "Confira a folha." },
  no_legal: { es: "no es una jugada legal aquí", en: "is not a legal move here", ru: "не легальный ход здесь", zh: "在此不是合法着法", hi: "यहाँ वैध चाल नहीं है", fr: "n'est pas un coup légal ici", de: "ist hier kein legaler Zug", pt: "não é uma jogada legal aqui" },
  jugadas_posibles: { es: "jugadas posibles", en: "legal moves available", ru: "возможных ходов", zh: "个可选着法", hi: "वैध चालें उपलब्ध", fr: "coups possibles", de: "mögliche Züge", pt: "jogadas possíveis" },
  escribe_jugada: { es: "Escribe una jugada.", en: "Type a move.", ru: "Введите ход.", zh: "请输入着法。", hi: "चाल लिखें।", fr: "Écrivez un coup.", de: "Gib einen Zug ein.", pt: "Escreva uma jogada." },
  posicion_invalida: { es: "La posición no es válida.", en: "The position is not valid.", ru: "Позиция недействительна.", zh: "局面无效。", hi: "स्थिति मान्य नहीं है।", fr: "La position n'est pas valide.", de: "Die Stellung ist ungültig.", pt: "A posição não é válida." },
  ambigua: { es: "es ambigua", en: "is ambiguous", ru: "неоднозначен", zh: "有歧义", hi: "अस्पष्ट है", fr: "est ambigu", de: "ist mehrdeutig", pt: "é ambígua" },
  bajo_confianza: { es: "Baja confianza", en: "Low confidence", ru: "Низкая надёжность", zh: "可信度低", hi: "कम भरोसा", fr: "Confiance faible", de: "Geringe Sicherheit", pt: "Baixa confiança" },

  // ── leyendas ──
  volver_app: { es: "Volver a PGN Scribe", en: "Back to PGN Scribe", ru: "Назад в PGN Scribe", zh: "返回 PGN Scribe", hi: "PGN Scribe पर वापस", fr: "Retour à PGN Scribe", de: "Zurück zu PGN Scribe", pt: "Voltar ao PGN Scribe" },
  mover_piezas: { es: "Añadir moviendo piezas", en: "Add by moving pieces", ru: "Добавить движением фигур", zh: "移动棋子添加", hi: "मोहरे चलाकर जोड़ें", fr: "Ajouter en déplaçant", de: "Durch Ziehen hinzufügen", pt: "Adicionar movendo peças" },
  mover_piezas_titulo: { es: "Mueve una pieza para añadir la jugada al final de la partida", en: "Move a piece to add the move at the end of the game", ru: "Сделайте ход фигурой — он добавится в конец партии", zh: "移动棋子，将这一步加到棋局末尾", hi: "चाल चलें, वह बाजी के अंत में जुड़ेगी", fr: "Déplacez une pièce pour ajouter le coup à la fin de la partie", de: "Ziehe eine Figur, um den Zug ans Partieende anzuhängen", pt: "Mova uma peça para adicionar a jogada ao fim da partida" },
  mover_piezas_ayuda: { es: "Toca una pieza y luego su casilla para añadir la jugada", en: "Tap a piece, then its square, to add the move", ru: "Коснитесь фигуры, затем поля", zh: "点棋子再点目标格", hi: "मोहरा फिर घर दबाएँ", fr: "Touchez une pièce puis sa case", de: "Figur antippen, dann Zielfeld", pt: "Toque numa peça e depois na casa" },
  deshacer: { es: "Deshacer jugada", en: "Undo move", ru: "Отменить ход", zh: "撤销", hi: "पूर्ववत करें", fr: "Annuler le coup", de: "Zug zurücknehmen", pt: "Desfazer jogada" },
  deshecho: { es: "Jugada deshecha", en: "Move undone", ru: "Ход отменён", zh: "已撤销", hi: "चाल हटा दी", fr: "Coup annulé", de: "Zug zurückgenommen", pt: "Jogada desfeita" },
  jugada_anadida: { es: "Jugada añadida", en: "Move added", ru: "Ход добавлен", zh: "已添加", hi: "चाल जोड़ी गई", fr: "Coup ajouté", de: "Zug hinzugefügt", pt: "Jogada adicionada" },
  cerrar: { es: "Cerrar", en: "Close", ru: "Закрыть", zh: "关闭", hi: "बंद करें", fr: "Fermer", de: "Schließen", pt: "Fechar" },
  jugada_n: { es: "Jugada", en: "Move", ru: "Ход", zh: "第", hi: "चाल", fr: "Coup", de: "Zug", pt: "Jogada" },
  se_transcribio: { es: "se transcribió", en: "was transcribed as", ru: "записан как", zh: "转写为", hi: "इस रूप में लिखा गया", fr: "a été transcrit", de: "wurde geschrieben als", pt: "foi transcrito como" },
  aviso_planilla: { es: "¿Vas a subir una planilla escrita a mano? Activa «Planilla escrita a mano» antes de subirla: la lectura se ancla a los números de fila y no se inventa ninguna jugada.", en: "Uploading a handwritten scoresheet? Turn on “Handwritten scoresheet” before uploading: reading is anchored to row numbers and no move is invented.", ru: "Загружаете рукописный бланк? Включите «Рукописный бланк» перед загрузкой: чтение привязано к номерам строк, ходы не выдумываются.", zh: "要上传手写记录？上传前请打开“手写记录”：读取以行号为准，不会编造着法。", hi: "हस्तलिखित स्कोरशीट अपलोड कर रहे हैं? पहले «हस्तलिखित स्कोरशीट» चालू करें: पढ़ाई पंक्ति संख्याओं पर आधारित है और कोई चाल नहीं बनाई जाती।", fr: "Vous envoyez une feuille manuscrite ? Activez « Feuille manuscrite » avant l'envoi : la lecture s'ancre aux numéros de ligne et aucun coup n'est inventé.", de: "Lädst du ein handschriftliches Formular hoch? Aktiviere „Handschriftliches Formular“: Die Lesung richtet sich nach den Zeilennummern, Züge werden nicht erfunden.", pt: "Vai enviar uma folha manuscrita? Ative «Folha manuscrita» antes de enviar: a leitura segue os números das linhas e nenhuma jogada é inventada." },
  elige_rival: { es: "Elige tu rival", en: "Choose your rival", ru: "Выберите соперника", zh: "选择对手", hi: "अपना प्रतिद्वंद्वी चुनें", fr: "Choisissez votre rival", de: "Wähle deinen Gegner", pt: "Escolha o seu rival" },
  nueva_partida: { es: "Nueva partida", en: "New game", ru: "Новая партия", zh: "新对局", hi: "नई बाजी", fr: "Nouvelle partie", de: "Neue Partie", pt: "Nova partida" },
  reintentar: { es: "Reintentar jugada", en: "Retry move", ru: "Повторить ход", zh: "重试着法", hi: "चाल फिर आज़माएँ", fr: "Réessayer le coup", de: "Zug wiederholen", pt: "Tentar jogada de novo" },
  siguiente_rival: { es: "Siguiente rival", en: "Next rival", ru: "Следующий соперник", zh: "下一位对手", hi: "अगला प्रतिद्वंद्वी", fr: "Rival suivant", de: "Nächster Gegner", pt: "Próximo rival" },
  volver_escuchar: { es: "Volver a escuchar", en: "Listen again", ru: "Послушать снова", zh: "再听一遍", hi: "फिर सुनें", fr: "Réécouter", de: "Nochmal hören", pt: "Ouvir de novo" },
  descargar_pgn_duelo: { es: "Descargar PGN", en: "Download PGN", ru: "Скачать PGN", zh: "下载 PGN", hi: "PGN डाउनलोड करें", fr: "Télécharger le PGN", de: "PGN herunterladen", pt: "Baixar PGN" },
};

/** Texto traducido. `vars` sustituye {n}, {t}, … dentro de la frase. */
export function tr(lang: LangCode, key: string, vars?: Record<string, string | number>): string {
  const row = TX[key];
  if (!row) return key;
  let out = (row[lang] as string | undefined) ?? row.en ?? row.es;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
  return out;
}

/** Idioma del dispositivo → uno de los nuestros. Catalán/gallego se sirven en español. */
export function deviceLang(): LangCode {
  const nav = typeof navigator === "undefined" ? "" : (navigator.language || (navigator as unknown as { userLanguage?: string }).userLanguage || "es");
  const base = nav.slice(0, 2).toLowerCase();
  const known: LangCode[] = ["es", "en", "ru", "zh", "hi", "fr", "de", "pt"];
  return (known as string[]).includes(base) ? (base as LangCode) : "en";
}

const KEY = "pgn-scribe-lang";

export function loadLang(): LangCode | "auto" {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "auto" || (v && LANGS.some((l) => l.code === v))) return v as LangCode | "auto";
  } catch {}
  return "auto";
}
export function saveLang(v: LangCode | "auto") {
  try { localStorage.setItem(KEY, v); } catch {}
}
