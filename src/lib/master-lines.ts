// Offline fallback: main theoretical lines used when the online masters database is unavailable.
const LINES = [
  "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6", "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5", "e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6",
  "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6", "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4",
  "e4 e6 d4 d5 Nc3 Nf6", "e4 e6 d4 d5 Nd2 c5", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5", "e4 c6 d4 d5 e5 Bf5",
  "e4 d5 exd5 Qxd5 Nc3 Qa5", "e4 d6 d4 Nf6 Nc3 g6", "e4 g6 d4 Bg7 Nc3 d6",
  "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7", "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4", "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6",
  "d4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O", "d4 Nf6 c4 e6 Nf3 b6 g3 Ba6", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O",
  "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4", "d4 Nf6 c4 c5 d5 b5", "d4 f5 g3 Nf6 Bg2 g6",
  "c4 e5 Nc3 Nf6 Nf3 Nc6", "c4 Nf6 Nc3 e6 e4 c5", "c4 c5 Nf3 Nf6 Nc3 Nc6",
  "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bg5", "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7",
  "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4", "e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7", "e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 Bd3",
  "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3",
  "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5", "e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7",
  "e4 e5 f4 exf4 Nf3 g5", "e4 e5 Nc3 Nf6 f4 d5", "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6",
  "e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3", "e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3", "e4 Nf6 e5 Nd5 d4 d6 Nf3",
  "e4 d5 exd5 Nf6 d4 Nxd5", "d4 d5 c4 e6 Nf3 Nf6 g3 Be7 Bg2 O-O", "d4 d5 Nf3 Nf6 Bf4 e6 e3 c5",
  "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6", "d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3", "d4 Nf6 c4 g6 g3 Bg7 Bg2 O-O Nc3 d6 Nf3",
  "d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6", "d4 Nf6 Bg5 Ne4 Bf4 c5", "d4 Nf6 Nf3 e6 c4 b6 a3 Bb7",
  "d4 e6 c4 f5 g3 Nf6 Bg2", "d4 d6 e4 Nf6 Nc3 g6 f4", "c4 e6 Nc3 d5 d4 Nf6", "c4 g6 Nc3 Bg7 g3 c5 Bg2 Nc6",
  "Nf3 c5 c4 Nc6 Nc3 g6", "b3 e5 Bb2 Nc6 e3 d5", "f4 d5 Nf3 g6 g3 Bg7",
  "Nf3 d5 g3 Nf6 Bg2 c6", "Nf3 Nf6 c4 g6 Nc3 Bg7", "g3 d5 Bg2 Nf6",
];

export const MASTER_LINES_PGN = LINES.map((l) => `[Result "*"]\n\n${l} *`).join("\n\n");
