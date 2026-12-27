// ==UserScript==
// @name         chess-arrow
// @namespace    chavixq
// @version      4.3
// @description  best-move arrow, mate finder, brilliant finder, openings book, big draggable gui (chess.com)
// @author       chavixq
// @match        https://www.chess.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// chess.com detects engine use in live games and bans for it. analysis, puzzles and bots only.

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const API = "https://stockfish.online/api/s/v2.php";
  const STORE_KEY = "ca-settings-v4";
  const BOARD_SEL = "wc-chess-board, chess-board, #board-single, #board";
  const PIECE_VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const FILES = "abcdefgh";
  const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const PRESETS = [
    { label: "Easy", elo: "depth 5", depth: 5 },
    { label: "Medium", elo: "depth 6", depth: 6 },
    { label: "Strong", elo: "depth 8", depth: 8 },
    { label: "Max", elo: "depth 12", depth: 12 }
  ];

  // opening lines in SAN. a line that fails to parse is cut at the bad move, never crashes.
  const OPENINGS = [
    { eco: "C50", side: "w", name: "Giuoco Pianissimo", moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6" },
    { eco: "C54", side: "w", name: "Giuoco Piano", moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Qe7 d4 exd4 cxd4 Bb6" },
    { eco: "C51", side: "w", name: "Evans Gambit", moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 d6" },
    { eco: "C57", side: "b", name: "Two Knights Defence", moves: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5" },
    { eco: "C57", side: "w", name: "Fried Liver Attack", moves: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke7" },
    { eco: "C84", side: "w", name: "Ruy Lopez Closed", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O" },
    { eco: "C92", side: "b", name: "Ruy Lopez Chigorin", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8" },
    { eco: "C78", side: "b", name: "Ruy Lopez Breyer", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8 d4 Nbd7" },
    { eco: "C89", side: "b", name: "Ruy Lopez Marshall", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5" },
    { eco: "C65", side: "b", name: "Ruy Lopez Berlin", moves: "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8" },
    { eco: "C68", side: "w", name: "Ruy Lopez Exchange", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4" },
    { eco: "C45", side: "w", name: "Scotch Game", moves: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4" },
    { eco: "C45", side: "w", name: "Scotch Gambit", moves: "e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 Nc3" },
    { eco: "C47", side: "w", name: "Four Knights Game", moves: "e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4" },
    { eco: "C42", side: "b", name: "Petrov's Defence", moves: "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7" },
    { eco: "C41", side: "b", name: "Philidor Defence", moves: "e4 d6 d4 Nf6 Nc3 e5 Nf3 Nbd7" },
    { eco: "C25", side: "w", name: "Vienna Game", moves: "e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Bc5" },
    { eco: "C21", side: "w", name: "Center Game", moves: "e4 e5 d4 exd4 Qxd4 Nc6 Qe3 Nf6 Nc3 Bb4" },
    { eco: "C21", side: "w", name: "Danish Gambit", moves: "e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2" },
    { eco: "C44", side: "w", name: "Ponziani Opening", moves: "e4 e5 Nf3 Nc6 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2" },
    { eco: "C23", side: "w", name: "Bishop's Opening", moves: "e4 e5 Bc4 Bc5 c3 Nf6 d3 d6" },
    { eco: "C33", side: "w", name: "King's Gambit Accepted", moves: "e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5" },
    { eco: "C30", side: "b", name: "King's Gambit Declined", moves: "e4 e5 f4 Bc5 Nf3 d6 Bc4" },
    { eco: "B01", side: "b", name: "Scandinavian Defence", moves: "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6" },
    { eco: "B01", side: "b", name: "Scandinavian Modern", moves: "e4 d5 exd5 Nf6 d4 Nxd5 Nf3 Bg4" },
    { eco: "B02", side: "b", name: "Alekhine's Defence", moves: "e4 Nf6 e5 Nd5 d4 d6 Nf3 dxe5 dxe5 Nb6" },
    { eco: "B04", side: "b", name: "Alekhine Modern Variation", moves: "e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 Nc3 dxe5 dxe5 Bg4" },
    { eco: "B07", side: "b", name: "Pirc Defence", moves: "e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6" },
    { eco: "B09", side: "w", name: "Pirc Austrian Attack", moves: "e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O Bd3 c5" },
    { eco: "B06", side: "b", name: "Modern Defence", moves: "e4 g6 d4 Bg7 Nc3 d6 Be3 Nf6 f3 O-O" },
    { eco: "B00", side: "b", name: "Owen's Defence", moves: "e4 b6 d4 Bb7 Nc3 e6 Nf3 Nf6" },
    { eco: "B02", side: "b", name: "Nimzowitsch Defence", moves: "e4 Nc6 d4 d5 e5 Bf5 Nf3 e6 Be2" },
    { eco: "B18", side: "b", name: "Caro-Kann Classical", moves: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3" },
    { eco: "B12", side: "w", name: "Caro-Kann Advance", moves: "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5" },
    { eco: "B12", side: "w", name: "Caro-Kann Panov-Botvinnik", moves: "e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 Nc6 Nf3 e6" },
    { eco: "B13", side: "w", name: "Caro-Kann Two Knights", moves: "e4 c6 Nc3 d5 Nf3 Bg4 h3 Bh5 g4 Bg6" },
    { eco: "C15", side: "b", name: "French Winawer", moves: "e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7" },
    { eco: "C02", side: "w", name: "French Advance", moves: "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6" },
    { eco: "C01", side: "w", name: "French Exchange", moves: "e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O" },
    { eco: "C11", side: "w", name: "French Tarrasch", moves: "e4 e6 d4 d5 Nd2 c5 exd5 exd5 Ngf3 Nc6" },
    { eco: "B90", side: "b", name: "Sicilian Najdorf", moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6" },
    { eco: "B70", side: "b", name: "Sicilian Dragon", moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O" },
    { eco: "B34", side: "b", name: "Sicilian Accelerated Dragon", moves: "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4 Bg7 Be3 Nf6" },
    { eco: "B33", side: "b", name: "Sicilian Sveshnikov", moves: "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6" },
    { eco: "B23", side: "w", name: "Sicilian Alapin", moves: "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 cxd4 d6" },
    { eco: "B42", side: "b", name: "Sicilian Open", moves: "e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7" },
    { eco: "B60", side: "b", name: "Sicilian Taimanov", moves: "e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7 Be3 a6" },
    { eco: "B60", side: "w", name: "Sicilian Richter-Rauzer", moves: "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 d6 Bg5 e6 Qd2 a6" },
    { eco: "B25", side: "w", name: "Sicilian Closed", moves: "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6" },
    { eco: "B21", side: "w", name: "Sicilian Smith-Morra Gambit", moves: "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 Nf6" },
    { eco: "B42", side: "b", name: "Sicilian Kan", moves: "e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 Bd3 Nf6" },
    { eco: "B21", side: "w", name: "Sicilian Grand Prix", moves: "e4 c5 Nc3 Nc6 f4 g6 Nf3 Bg7 Bc4 e6" },
    { eco: "D54", side: "b", name: "Queen's Gambit Declined Orthodox", moves: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7" },
    { eco: "D58", side: "b", name: "Queen's Gambit Tarrasch", moves: "d4 d5 c4 e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 g3 Nf6 Bg2 Be7 O-O O-O" },
    { eco: "D20", side: "b", name: "Queen's Gambit Accepted", moves: "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6" },
    { eco: "D10", side: "b", name: "Slav Defence", moves: "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4" },
    { eco: "D43", side: "b", name: "Semi-Slav Defence", moves: "d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 h6 Bh4 dxc4 e4 g5 Bg3 b5" },
    { eco: "D15", side: "w", name: "Slav Exchange", moves: "d4 d5 c4 c6 cxd5 cxd5 Nc3 Nc6 Nf3 Nf6 Bf4 Bf5" },
    { eco: "E04", side: "w", name: "Catalan Opening", moves: "d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2" },
    { eco: "E05", side: "w", name: "Catalan Open Variation", moves: "d4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3 Be7 O-O b5" },
    { eco: "D02", side: "w", name: "London System", moves: "d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6" },
    { eco: "D05", side: "w", name: "Colle System", moves: "d4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6 Nbd2" },
    { eco: "E61", side: "b", name: "King's Indian Classical", moves: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6" },
    { eco: "E70", side: "b", name: "King's Indian Fianchetto", moves: "d4 Nf6 c4 g6 g3 Bg7 Bg2 O-O Nc3 d6 Nf3 Nbd7" },
    { eco: "E90", side: "w", name: "King's Indian Samisch", moves: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5" },
    { eco: "E32", side: "b", name: "Nimzo-Indian Defence", moves: "d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O" },
    { eco: "E32", side: "b", name: "Nimzo-Indian Classical", moves: "d4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6" },
    { eco: "E40", side: "b", name: "Nimzo-Indian Rubinstein", moves: "d4 Nf6 c4 e6 Nc3 Bb4 e3 c5 Bd3 Nc6 Nf3 d5" },
    { eco: "E15", side: "b", name: "Queen's Indian Defence", moves: "d4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 O-O O-O" },
    { eco: "E11", side: "b", name: "Bogo-Indian Defence", moves: "d4 Nf6 c4 e6 Nf3 Bb4+ Bd2 Qe7 g3" },
    { eco: "D80", side: "b", name: "Grünfeld Defence", moves: "d4 Nf6 c4 g6 Nc3 d5 Bf4 Bg7 e3 O-O Rc1 c6" },
    { eco: "A60", side: "b", name: "Modern Benoni", moves: "d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6" },
    { eco: "A57", side: "b", name: "Benko Gambit", moves: "d4 Nf6 c4 c5 d5 b5 cxb5 a6 bxa6 Bxa6" },
    { eco: "A80", side: "b", name: "Dutch Defence", moves: "d4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6" },
    { eco: "A81", side: "b", name: "Dutch Stonewall", moves: "d4 f5 c4 Nf6 g3 e6 Bg2 Be7 Nf3 O-O O-O d5" },
    { eco: "A87", side: "b", name: "Dutch Leningrad", moves: "d4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6 Nc3" },
    { eco: "A45", side: "w", name: "Trompowsky Attack", moves: "d4 Nf6 Bg5 Ne4 Bf4 c5 e3 Qb6" },
    { eco: "A46", side: "w", name: "Torre Attack", moves: "d4 Nf6 Nf3 e6 Bg5 h6 Bh4 d5 e3" },
    { eco: "A04", side: "w", name: "Réti Opening", moves: "Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7 O-O O-O" },
    { eco: "A10", side: "w", name: "English Opening", moves: "c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6" },
    { eco: "A30", side: "w", name: "English Symmetrical", moves: "c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 e6" },
    { eco: "A02", side: "w", name: "Bird's Opening", moves: "f4 d5 Nf3 Nf6 e3 g6 b3 Bg7 Bb2 O-O" },
    { eco: "A01", side: "w", name: "Larsen's Opening", moves: "b3 e5 Bb2 Nc6 e3 d5" },
    { eco: "D00", side: "w", name: "Blackmar-Diemer Gambit", moves: "d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3" },
    { eco: "D08", side: "b", name: "Albin Countergambit", moves: "d4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Bg4" },
    { eco: "A52", side: "b", name: "Budapest Gambit", moves: "d4 Nf6 c4 e5 dxe5 Ng4 Nf3 Bc5 e3 Nc6" }
  ];

  const DEFAULTS = {
    depth: 6,
    arrowColor: "#00e5ff",
    showEval: true,
    mateFinder: true,
    mateMax: 3,
    brilliantFinder: false,
    brilliantMinSac: 3,
    holdTolerance: 0.3,
    showArrow: true,
    fast: false,
    side: "w",
    opening: "",
    pos: null
  };

  const state = {
    cfg: { ...DEFAULTS },
    enabled: false,
    tab: "analysis",
    board: null,
    observed: null,
    observer: null,
    key: null,
    reqId: 0,
    controller: null,
    timer: null,
    cache: new Map(),
    result: null,            // { fen, best, mate, brilliant }
    lastFen: null,           // last board position read, used by the opening readout
    retries: 0,
    lastPlacement: null,     // flattened board of the last read, for side-to-move inference
    lastSide: "w",
    castle: "",           // castling rights read from the board history
    ep: "-",              // en passant target read from the board history
    path: null,           // pathname of the last read; a change resets the history
    status: "ready",
    ui: {}
  };

  let BOOKS = null;          // parsed opening lines, built on first use

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // squares as flat indexes: 0 = a8 ... 63 = h1. flatten() turns a placement into 64 chars, dot = empty.
  const CASTLE_LOSS = { e1: "KQ", a1: "Q", h1: "K", e8: "kq", a8: "q", h8: "k" };
  const sqIndex = sq => (8 - Number(sq[1])) * 8 + FILES.indexOf(sq[0]);
  const sqName = i => FILES[i % 8] + (8 - Math.floor(i / 8));
  const flatten = placement => placement.split("/").map(row => row.replace(/[1-8]/g, d => ".".repeat(Number(d)))).join("");

  // castling rights a placement allows: king and rook still standing on their home squares
  function homeRights(now) {
    let r = "";
    if (now[sqIndex("e1")] === "K") {
      if (now[sqIndex("h1")] === "R") r += "K";
      if (now[sqIndex("a1")] === "R") r += "Q";
    }
    if (now[sqIndex("e8")] === "k") {
      if (now[sqIndex("h8")] === "r") r += "k";
      if (now[sqIndex("a8")] === "r") r += "q";
    }
    return r;
  }

  // ---------- settings ----------
  function sanitize(raw) {
    const c = { ...DEFAULTS, ...(raw || {}) };
    c.depth = clamp(Math.round(Number(c.depth)) || DEFAULTS.depth, 4, 14);
    c.mateMax = clamp(Math.round(Number(c.mateMax)) || DEFAULTS.mateMax, 1, 9);
    c.brilliantMinSac = clamp(Math.round(Number(c.brilliantMinSac)) || DEFAULTS.brilliantMinSac, 1, 9);
    c.arrowColor = /^#[0-9a-f]{6}$/i.test(c.arrowColor) ? c.arrowColor : DEFAULTS.arrowColor;
    c.showEval = !!c.showEval;
    c.mateFinder = !!c.mateFinder;
    delete c.checkmateMode;
    c.side = c.side === "b" ? "b" : "w";
    c.brilliantFinder = !!c.brilliantFinder;
    c.showArrow = !!c.showArrow;
    c.fast = !!c.fast;
    c.holdTolerance = Number.isFinite(Number(c.holdTolerance)) ? clamp(Number(c.holdTolerance), 0, 1.5) : DEFAULTS.holdTolerance;
    if (typeof c.opening !== "string" || !OPENINGS.some(o => o.name === c.opening && o.side === c.side)) c.opening = "";
    if (!c.pos || !Number.isFinite(c.pos.x) || !Number.isFinite(c.pos.y)) c.pos = null;
    return c;
  }

  function loadSettings() {
    try { state.cfg = sanitize(JSON.parse(localStorage.getItem(STORE_KEY) || "{}")); }
    catch (_) { state.cfg = sanitize({}); }
  }

  function saveSettings() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.cfg)); } catch (_) {}
  }

  // patch settings, persist, re-run analysis when the change affects it
  function setCfg(patch, rerun) {
    state.cfg = sanitize({ ...state.cfg, ...patch });
    saveSettings();
    if (rerun) {
      state.key = null;
      if (state.enabled) scheduleRun(0);
    }
    renderAll();
  }

  // ---------- board lookup (O(n), no per-element scans) ----------
  function findBoard() {
    if (state.board && state.board.isConnected) return state.board;
    state.board = null;

    const direct = document.querySelector(BOARD_SEL);
    if (direct && direct.querySelector(".piece")) { state.board = direct; return direct; }

    let el = document.querySelector(".piece");
    for (let i = 0; el && i < 5; i++, el = el.parentElement) {
      if (el.querySelectorAll(".piece").length >= 4) { state.board = el; return el; }
    }
    return null;
  }

  // ---------- fen building ----------
  function squareFromClass(cls) {
    for (const c of cls) {
      let m = c.match(/^square-([1-8])([1-8])$/);
      if (m) return FILES[parseInt(m[1], 10) - 1] + m[2];
      m = c.match(/^square-([a-h][1-8])$/i);
      if (m) return m[1].toLowerCase();
      m = c.match(/([a-h][1-8])/i);
      if (m && /square|sq/i.test(c)) return m[1].toLowerCase();
    }
    return null;
  }

  function pieceFromClass(cls) {
    for (const c of cls) {
      if (/^[wb][pnbrqk]$/i.test(c)) return c.toLowerCase();
    }
    return null;
  }

  // no game object on this board, so the side to move, castling rights and en passant square come from
  // what changed since the last read. the piece that landed on a changed square belongs to the side that
  // just moved. a home square that changed kills the rights it anchors. a pawn that landed two ranks past
  // its start leaves the square it skipped as the en passant target. first read: it is my move, rights
  // come from the home squares, no en passant.
  function trackHistory(placement, firstSide) {
    const now = flatten(placement);
    const before = state.lastPlacement;
    if (!before) {
      state.lastSide = firstSide;
      state.castle = homeRights(now);
      state.ep = "-";
    } else if (before !== now) {
      let landed = -1;
      for (let i = 0; i < 64 && landed < 0; i++) {
        if (now[i] !== "." && now[i] !== before[i]) landed = i;
      }
      if (landed >= 0) {
        const white = now[landed] === now[landed].toUpperCase();
        state.lastSide = white ? "b" : "w";
        let castle = state.castle;
        for (const sq of Object.keys(CASTLE_LOSS)) {
          const i = sqIndex(sq);
          if (before[i] !== now[i]) for (const ch of CASTLE_LOSS[sq]) castle = castle.replace(ch, "");
        }
        state.castle = castle;
        state.ep = "-";
        const from = landed + (white ? 16 : -16);
        if (now[landed].toLowerCase() === "p" && from >= 0 && from < 64 &&
            before[from] === now[landed] && now[from] === ".") {
          state.ep = sqName((landed + from) / 2);
        }
      }
    }
    state.lastPlacement = now;
    return { side: state.lastSide, castle: state.castle, ep: state.ep };
  }

  function resetHistory() {
    state.lastPlacement = null;
    state.castle = "";
    state.ep = "-";
  }

  function buildFen(board, me) {
    try {
      if (board.game && typeof board.game.getFEN === "function") {
        const f = board.game.getFEN();
        if (f && f.includes("/")) return { fen: f };
      }
    } catch (_) {}

    const pieces = board.querySelectorAll(".piece, [class*='piece']");
    if (pieces.length < 2) return null;

    const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    let parsed = 0;

    pieces.forEach(p => {
      const cls = Array.from(p.classList);
      let sq = squareFromClass(cls);
      if (!sq) sq = p.getAttribute("data-square") || p.getAttribute("data-sq");
      const code = pieceFromClass(cls);
      if (!sq || !code) return;

      const file = sq.charCodeAt(0) - 97;
      const rank = 8 - parseInt(sq[1], 10);
      if (file < 0 || file > 7 || rank < 0 || rank > 7) return;

      grid[rank][file] = code[0] === "w" ? code[1].toUpperCase() : code[1];
      parsed++;
    });

    if (parsed < 2) return null;

    let fen = "";
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let f = 0; f < 8; f++) {
        if (grid[r][f]) {
          if (empty) { fen += empty; empty = 0; }
          fen += grid[r][f];
        } else empty++;
      }
      if (empty) fen += empty;
      if (r < 7) fen += "/";
    }

    const hist = trackHistory(fen, me);
    let side = null;
    try {
      if (board.game && typeof board.game.getTurn === "function") side = board.game.getTurn() || null;
    } catch (_) {}
    return { fen: `${fen} ${side || hist.side} ${hist.castle || "-"} ${hist.ep} 0 1` };
  }

  // only the board itself or its ancestors count. a document-wide .flipped match used to
  // read unrelated page elements as board orientation and flip the arrow to the wrong side.
  function isFlipped(board) {
    try {
      if (board.game && board.game.getOptions) return !!(board.game.getOptions() || {}).flipped;
    } catch (_) {}
    if (board.classList.contains("flipped")) return true;
    return !!(board.parentElement && board.parentElement.closest(".flipped"));
  }

  function myColor(board) { return isFlipped(board) ? "b" : "w"; }
  function sideToMove(fen) { return fen.split(" ")[1] || "w"; }
  function posKey(fen) { return fen.split(" ").slice(0, 2).join(" "); }

  // applies one move to a fen. handles castling (rook), en passant, promotion piece and castling rights.
  // returns the new fen plus what moved and what died. null when the source square is empty.
  function applyMove(fen, from, to, promo) {
    const parts = fen.split(" ");
    const rows = parts[0].split("/");
    if (rows.length !== 8) return null;

    const grid = rows.map(row => {
      const out = [];
      for (const ch of row) {
        if (ch >= "1" && ch <= "8") for (let i = 0; i < Number(ch); i++) out.push(null);
        else out.push(ch);
      }
      return out;
    });

    const side = parts[1] || "w";
    const white = side === "w";
    const a = { f: from.charCodeAt(0) - 97, r: 8 - Number(from[1]) };
    const b = { f: to.charCodeAt(0) - 97, r: 8 - Number(to[1]) };
    const moving = grid[a.r] && grid[a.r][a.f];
    if (!moving) return null;
    const lower = moving.toLowerCase();

    let captured = grid[b.r][b.f];
    // en passant: pawn steps diagonally onto an empty square, the captured pawn sits beside it
    if (lower === "p" && a.f !== b.f && !captured) {
      captured = grid[a.r][b.f];
      grid[a.r][b.f] = null;
    }
    // castling: king moves two files, rook jumps over
    if (lower === "k" && Math.abs(b.f - a.f) === 2) {
      const rookFrom = b.f > a.f ? 7 : 0;
      const rookTo = b.f > a.f ? b.f - 1 : b.f + 1;
      grid[a.r][rookTo] = grid[a.r][rookFrom];
      grid[a.r][rookFrom] = null;
    }

    grid[b.r][b.f] = moving;
    grid[a.r][a.f] = null;
    if (lower === "p" && (b.r === 0 || b.r === 7)) {
      const pr = promo && "qrbn".includes(promo.toLowerCase()) ? promo.toLowerCase() : "q";
      grid[b.r][b.f] = white ? pr.toUpperCase() : pr;
    }

    // castling rights: a king or rook leaving home (or a rook taken on its home square) kills them
    let rights = parts[2] && parts[2] !== "-" ? parts[2] : "";
    for (const sq of [from, to]) for (const ch of CASTLE_LOSS[sq] || "") rights = rights.replace(ch, "");
    rights = rights || "-";
    // a pawn that double-steps leaves the square it passed as the en passant target
    const ep = lower === "p" && Math.abs(b.r - a.r) === 2 ? FILES[a.f] + (8 - (a.r + b.r) / 2) : "-";

    const placement = grid.map(row => {
      let s = "", e = 0;
      for (const cell of row) {
        if (cell) { if (e) { s += e; e = 0; } s += cell; }
        else e++;
      }
      if (e) s += e;
      return s;
    }).join("/");

    const full = Number(parts[5]) || 1;
    return {
      fen: `${placement} ${white ? "b" : "w"} ${rights} ${ep} 0 ${white ? full : full + 1}`,
      moved: lower,
      captured: captured ? captured.toLowerCase() : null
    };
  }

  // ---------- san resolver (for the openings book) ----------
  function fenGrid(fen) {
    return fen.split(" ")[0].split("/").map(row => {
      const out = [];
      for (const ch of row) {
        if (ch >= "1" && ch <= "8") for (let i = 0; i < Number(ch); i++) out.push(null);
        else out.push(ch);
      }
      return out;
    });
  }

  function isOwn(ch, white) { return (ch === ch.toUpperCase()) === white; }

  function pathClear(grid, f, r, tf, tr) {
    const sf = Math.sign(tf - f), sr = Math.sign(tr - r);
    let cf = f + sf, cr = r + sr;
    while (cf !== tf || cr !== tr) {
      if (grid[cr][cf]) return false;
      cf += sf; cr += sr;
    }
    return true;
  }

  // can a piece of `type` standing on (f, r) move to (tf, tr)? geometry + blocking only,
  // which is enough for book lines (they are legal by construction and SAN is unambiguous).
  function canReach(type, grid, f, r, tf, tr, white, isCapture) {
    const target = grid[tr][tf];
    if (target && isOwn(target, white)) return false;
    const df = tf - f, dr = tr - r, adf = Math.abs(df), adr = Math.abs(dr);

    if (type === "p") {
      const dir = white ? -1 : 1;
      if (adf === 0) {
        if (isCapture || target) return false;
        if (dr === dir) return true;
        return r === (white ? 6 : 1) && dr === 2 * dir && !grid[r + dir][f];
      }
      return adf === 1 && dr === dir && isCapture;
    }
    if (type === "n") return adf * adr === 2;
    if (type === "k") return Math.max(adf, adr) === 1;
    if (type === "b") return adf === adr && adf > 0 && pathClear(grid, f, r, tf, tr);
    if (type === "r") return (adf === 0) !== (adr === 0) && pathClear(grid, f, r, tf, tr);
    if (type === "q") return (adf === adr || adf === 0 || adr === 0) && adf + adr > 0 && pathClear(grid, f, r, tf, tr);
    return false;
  }

  // "Nbd7", "exd5", "O-O", "e8=Q" -> { from, to, promo } for the side to move, or null
  function resolveSan(fen, san) {
    const white = sideToMove(fen) === "w";
    const clean = san.replace(/[+#!?]/g, "");
    if (clean === "O-O" || clean === "O-O-O") {
      const rk = white ? "1" : "8";
      return { from: "e" + rk, to: (clean === "O-O" ? "g" : "c") + rk, promo: null };
    }
    const m = clean.match(/^([NBRQK]?)([a-h]?[1-8]?)(x?)([a-h][1-8])(?:=?([NBRQ]))?$/);
    if (!m) return null;
    const type = m[1] ? m[1].toLowerCase() : "p";
    const dis = m[2];
    const isCapture = !!m[3];
    const to = m[4];
    const promo = m[5] ? m[5].toLowerCase() : null;
    const grid = fenGrid(fen);
    const tf = FILES.indexOf(to[0]), tr = 8 - Number(to[1]);
    const want = white ? type.toUpperCase() : type;

    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      if (grid[r][f] !== want) continue;
      let ok = true;
      for (const ch of dis) {
        if (/[a-h]/.test(ch) && FILES.indexOf(ch) !== f) ok = false;
        if (/[1-8]/.test(ch) && 8 - Number(ch) !== r) ok = false;
      }
      if (ok && canReach(type, grid, f, r, tf, tr, white, isCapture)) {
        return { from: FILES[f] + (8 - r), to, promo };
      }
    }
    return null;
  }

  // every opening parsed once: keys[i] is the position before line[i], keys[line.length] the end
  function bookBuild() {
    if (BOOKS) return BOOKS;
    BOOKS = OPENINGS.map(o => {
      const line = [];
      const keys = [];
      let fen = START_FEN;
      keys.push(posKey(fen));
      for (const san of o.moves.split(" ")) {
        const mv = resolveSan(fen, san);
        if (!mv) break;
        const nxt = applyMove(fen, mv.from, mv.to, mv.promo);
        if (!nxt) break;
        line.push({ from: mv.from, to: mv.to, promo: mv.promo, san });
        fen = nxt.fen;
        keys.push(posKey(fen));
      }
      return { eco: o.eco, name: o.name, line, keys };
    });
    return BOOKS;
  }

  // only: a selected opening name (follow its line, start included) or null (detect any opening).
  // returns { name, eco, ply, next } for the deepest match, next = the book move to play from here.
  function bookAt(fen, only) {
    const key = posKey(fen);
    let hit = null;
    for (const b of bookBuild()) {
      if (only && b.name !== only) continue;
      for (let i = b.keys.length - 1; i >= (only ? 0 : 1); i--) {
        if (b.keys[i] !== key) continue;
        if (!hit || i > hit.ply) hit = { name: b.name, eco: b.eco, ply: i, next: b.line[i] || null };
        break;
      }
    }
    return hit;
  }

  // ---------- drawing ----------
  function ensureOverlay(board) {
    let svg = board.querySelector("svg.ca-ov");
    if (svg) return svg;
    svg = document.createElementNS(SVG_NS, "svg");
    svg.classList.add("ca-ov");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:999999;";
    if (getComputedStyle(board).position === "static") board.style.position = "relative";
    board.appendChild(svg);
    return svg;
  }

  // square -> % coords (0..100), flipped when we play black
  function sqPct(sq, flipped) {
    let file = sq.charCodeAt(0) - 97;
    let rank = parseInt(sq[1], 10) - 1;
    if (flipped) { file = 7 - file; rank = 7 - rank; }
    return { x: (file + 0.5) * 12.5, y: (7 - rank + 0.5) * 12.5 };
  }

  function drawArrow(board, from, to) {
    const color = state.cfg.arrowColor;
    try {
      if (board.game && board.game.markings && board.game.markings.addOne) {
        if (board.game.markings.removeAll) board.game.markings.removeAll();
        board.game.markings.addOne({ type: "arrow", data: { color, from, to } });
        return;
      }
    } catch (_) {}

    const svg = ensureOverlay(board);
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    const flipped = isFlipped(board);
    const a = sqPct(from, flipped);
    const b = sqPct(to, flipped);
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const head = 4.2;
    const ex = b.x - ux * head * 0.65;
    const ey = b.y - uy * head * 0.65;

    const line = document.createElementNS(SVG_NS, "line");
    line.setAttribute("x1", a.x); line.setAttribute("y1", a.y);
    line.setAttribute("x2", ex);  line.setAttribute("y2", ey);
    line.setAttribute("stroke", color);
    line.setAttribute("stroke-width", "1.6");
    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("opacity", "0.96");
    svg.appendChild(line);

    const poly = document.createElementNS(SVG_NS, "polygon");
    const lx = ex - ux * head + uy * head * 0.55;
    const ly = ey - uy * head - ux * head * 0.55;
    const rx = ex - ux * head - uy * head * 0.55;
    const ry = ey - uy * head + ux * head * 0.55;
    poly.setAttribute("points", `${b.x},${b.y} ${lx},${ly} ${rx},${ry}`);
    poly.setAttribute("fill", color);
    poly.setAttribute("opacity", "0.96");
    svg.appendChild(poly);
  }

  function clearArrow(board) {
    try {
      if (board && board.game && board.game.markings && board.game.markings.removeAll) {
        board.game.markings.removeAll();
      }
    } catch (_) {}
    const svg = board && board.querySelector("svg.ca-ov");
    if (svg) while (svg.firstChild) svg.removeChild(svg.firstChild);
  }

  // ---------- engine ----------
  // stockfish.online: evaluation is from side-to-move's view (pawns).
  // mate: +N = side to move mates in N, -N = side to move gets mated in N.
  function cancelInFlight() {
    state.reqId++;
    if (state.controller) { state.controller.abort(); state.controller = null; }
  }

  function uciFrom(text) {
    const m = String(text || "").match(/([a-h][1-8][a-h][1-8][qrbn]?)/);
    return m ? m[1] : null;
  }

  function parseEval(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function parseMate(v) {
    if (v === null || v === undefined || v === "") return null;
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) && n !== 0 ? n : null;
  }

  async function getBest(fen, depth) {
    const key = depth + "|" + fen;
    if (state.cache.has(key)) return state.cache.get(key);

    if (state.controller) state.controller.abort();
    const controller = new AbortController();
    state.controller = controller;
    const timer = setTimeout(() => controller.abort(), state.cfg.fast ? 3000 + depth * 400 : 5000 + depth * 700);

    try {
      const url = `${API}?fen=${encodeURIComponent(fen)}&depth=${depth}&mode=bestmove`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;
      const data = await res.json();
      const uci = uciFrom(data.bestmove) || uciFrom(data.continuation);
      if (!uci) return null;

      const best = {
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promo: uci.length > 4 ? uci[4] : null,
        eval: parseEval(data.evaluation),
        mate: parseMate(data.mate)
      };
      state.cache.set(key, best);
      if (state.cache.size > 300) state.cache.delete(state.cache.keys().next().value);
      return best;
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
      if (state.controller === controller) state.controller = null;
    }
  }

  // material balance from `me`'s point of view (uppercase = white)
  function balance(fen, me) {
    let v = 0;
    for (const ch of fen.split(" ")[0]) {
      const k = ch.toLowerCase();
      if (!(k in PIECE_VALUE)) continue;
      const mine = (ch === ch.toUpperCase()) === (me === "w");
      v += mine ? PIECE_VALUE[k] : -PIECE_VALUE[k];
    }
    return v;
  }

  // brilliant = our best move gives up real material (measured after the engine's best reply)
  // and the position still holds within holdTolerance, scored after that reply too.
  // two extra engine calls: the reply, then the position after it with us to move.
  async function isBrilliant(fen, depth, best, me, engine = getBest) {
    if (best.mate !== null || best.eval === null) return false;
    const after = applyMove(fen, best.from, best.to, best.promo);
    if (!after) return false;

    const reply = await engine(after.fen, depth);
    if (!reply || reply.mate !== null || reply.eval === null) return false;
    const after2 = applyMove(after.fen, reply.from, reply.to, reply.promo);
    if (!after2) return false;

    const given = balance(fen, me) - balance(after2.fen, me);
    if (given < state.cfg.brilliantMinSac) return false;

    const held = await engine(after2.fen, depth);
    if (!held) return false;
    if (held.mate !== null) return held.mate > 0;
    if (held.eval === null) return false;
    return held.eval >= best.eval - state.cfg.holdTolerance;
  }

  // ---------- main loop ----------
  function scheduleRun(delay) {
    clearTimeout(state.timer);
    state.timer = setTimeout(runAnalysis, delay == null ? 250 : delay);
  }

  async function runAnalysis() {
    if (!state.enabled) return;

    const board = findBoard();
    if (!board) { setStatus("waiting for board…"); return; }

    const me = myColor(board);
    const built = buildFen(board, me);
    if (!built) { setStatus("can't read board"); return; }

    const turn = sideToMove(built.fen);
    const depth = state.cfg.depth;
    state.lastFen = built.fen;
    // orientation is part of the key: flipping the board has to redraw the arrow
    const key = depth + "|" + me + "|" + built.fen;
    if (key === state.key) return;
    state.key = key;

    if (turn !== me) {
      cancelInFlight();
      clearArrow(board);
      state.result = null;
      setStatus("opponent to move");
      renderAll();
      return;
    }

    const myReq = ++state.reqId;
    setStatus(`your move · depth ${depth}\nthinking…`);
    renderAll();

    let best = await getBest(built.fen, depth);
    if (myReq !== state.reqId || !state.enabled) return;
    if (!best) {
      // engine busy or timed out: retry the same position a few times, then wait for a board change
      if (state.retries++ < 3) {
        state.key = null;
        setStatus("engine busy, retrying…");
        scheduleRun(2000);
      } else {
        state.retries = 0;
        setStatus("no answer from engine");
      }
      renderAll();
      return;
    }
    state.retries = 0;

    // mate finder: the normal search may not reach a mate N moves deep, so probe deeper
    let mate = best.mate;
    if (state.cfg.mateFinder && mate === null) {
      const md = clamp(2 * state.cfg.mateMax + 2, depth, state.cfg.fast ? depth + 2 : 14);
      if (md > depth) {
        const probe = await getBest(built.fen, md);
        if (myReq !== state.reqId || !state.enabled) return;
        if (probe && probe.mate !== null) { best = probe; mate = probe.mate; }
      }
    }

    // openings book: when the board sits in the selected line, play its next move instead of the engine's.
    // a forced mate always wins over the book.
    let bookUsed = false;
    if (state.cfg.opening && mate === null) {
      const hit = bookAt(built.fen, state.cfg.opening);
      if (hit && hit.next) {
        best = { ...best, from: hit.next.from, to: hit.next.to, promo: hit.next.promo, book: true };
        bookUsed = true;
      }
    }

    state.result = { fen: built.fen, best, mate, brilliant: false };
    if (state.cfg.showArrow) drawArrow(board, best.from, best.to);
    else clearArrow(board);
    setStatus(`your move · depth ${depth}`);
    renderAll();

    if (state.cfg.brilliantFinder && !state.cfg.fast && mate === null && !bookUsed) {
      const brill = await isBrilliant(built.fen, depth, best, me);
      if (myReq !== state.reqId || !state.enabled) return;
      if (state.result && state.result.fen === built.fen) {
        state.result.brilliant = brill;
        renderAll();
      }
    }
  }

  // re-binds the observer when chess.com swaps the board node
  function watchBoard() {
    const board = findBoard();
    if (!board || board === state.observed) return false;

    if (state.observer) state.observer.disconnect();
    state.observed = board;
    state.observer = new MutationObserver(muts => {
      if (!state.enabled) return;
      const relevant = muts.some(m => {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        return !(t && t.closest && t.closest("svg.ca-ov"));
      });
      if (relevant) scheduleRun(state.cfg.fast ? 120 : 350);
    });
    state.observer.observe(board, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    return true;
  }

  // ---------- state setters ----------
  function setEnabled(on) {
    state.enabled = on;
    if (on) {
      state.key = null;
      state.retries = 0;
      setStatus("starting…");
      scheduleRun(0);
    } else {
      cancelInFlight();
      clearArrow(findBoard());
      state.result = null;
      state.lastFen = null;
      setStatus("off");
    }
    renderAll();
  }

  function setStatus(text) {
    state.status = text;
    if (state.ui.status) state.ui.status.textContent = text;
  }

  function fmtEval(r) {
    if (!r) return "";
    if (r.mate !== null && r.mate !== undefined) return r.mate > 0 ? `mate in ${r.mate}` : `mated in ${-r.mate}`;
    if (!state.cfg.showEval || r.best.eval === null || r.best.book) return "";
    return `eval ${r.best.eval > 0 ? "+" : ""}${r.best.eval}`;
  }

  // one readout line for the card: which opening the board is in, and the book move when it applies
  function bookLine() {
    const fen = state.lastFen;
    if (!fen || !state.enabled) return "";
    const only = state.cfg.opening ? bookAt(fen, state.cfg.opening) : null;
    if (only) {
      if (!only.next) return `${only.eco} ${only.name} · line complete`;
      const shown = state.result && state.result.fen === fen && state.result.best.book;
      return shown
        ? `book · ${only.eco} ${only.name} · ${only.next.san}`
        : `following ${only.eco} ${only.name} · next ${only.next.san}`;
    }
    if (state.cfg.opening) return "off book · engine";
    const any = bookAt(fen, null);
    return any ? `${any.eco} ${any.name}` : "";
  }

  function renderOpeningList() {
    const u = state.ui;
    if (!u.opList) return;
    const q = u.opSearch.value.trim().toLowerCase();
    const sel = state.cfg.opening;
    const side = state.cfg.side;
    const key = side + "|" + q + "|" + sel;
    if (key === u.opKey) return;
    u.opKey = key;

    const pool = OPENINGS.filter(o => o.side === side);
    const hits = pool.filter(o => !q || (o.eco + " " + o.name + " " + o.moves).toLowerCase().includes(q));
    u.opCount.textContent = `${hits.length} of ${pool.length} ${side === "w" ? "white" : "black"} openings`;
    u.opList.textContent = "";
    const frag = document.createDocumentFragment();
    for (const o of hits) {
      const b = document.createElement("button");
      b.className = "ca-op" + (o.name === sel ? " sel" : "");
      b.dataset.name = o.name;
      const top = document.createElement("b");
      const eco = document.createElement("em");
      eco.textContent = o.eco;
      top.appendChild(eco);
      top.appendChild(document.createTextNode(o.name));
      const sm = document.createElement("small");
      sm.textContent = o.moves;
      b.appendChild(top);
      b.appendChild(sm);
      frag.appendChild(b);
    }
    u.opList.appendChild(frag);
  }

  function renderAll() {
    const u = state.ui;
    if (!u.panel) return;
    const c = state.cfg, r = state.result;

    u.switch.classList.toggle("on", state.enabled);
    u.stateTxt.textContent = state.enabled ? "On" : "Off";
    u.button.classList.toggle("off", !state.enabled);

    u.move.textContent = r ? `${r.best.from} → ${r.best.to}` : "—";
    u.eval.textContent = r ? fmtEval(r) : "";
    u.status.textContent = state.status;
    u.book.textContent = bookLine();

    u.chips.querySelectorAll(".ca-chip").forEach(b => {
      b.classList.toggle("sel", Number(b.dataset.depth) === c.depth);
    });
    if (document.activeElement !== u.depth) u.depth.value = c.depth;
    u.depthVal.textContent = c.depth;
    u.evalCk.checked = c.showEval;
    u.color.value = c.arrowColor;
    u.mateCk.checked = c.mateFinder;
    u.sides.querySelectorAll(".ca-side").forEach(b => b.classList.toggle("sel", b.dataset.side === c.side));
    if (document.activeElement !== u.mateRange) u.mateRange.value = c.mateMax;
    u.mateVal.textContent = c.mateMax;
    u.brCk.checked = c.brilliantFinder;
    if (document.activeElement !== u.brRange) u.brRange.value = c.brilliantMinSac;
    u.brVal.textContent = c.brilliantMinSac;
    u.showArrow.checked = c.showArrow;
    u.fast.checked = c.fast;
    if (document.activeElement !== u.hold) u.hold.value = c.holdTolerance;
    u.holdVal.textContent = c.holdTolerance;

    const selObj = OPENINGS.find(o => o.name === c.opening);
    u.opSel.textContent = selObj ? `${selObj.eco} ${selObj.name}` : "none";
    renderOpeningList();

    let banner = null;
    if (r) {
      const m = r.mate;
      if (c.mateFinder && m !== null) {
        if (m > 0 && m <= c.mateMax) banner = ["good", `CHECKMATE · mate in ${m}`];
        else if (m < 0) banner = ["bad", `DANGER · mated in ${-m} even with best play`];
      }
      if (!banner && c.brilliantFinder && r.brilliant) {
        banner = ["brill", `BRILLIANT · ${r.best.from} → ${r.best.to} gives material and holds`];
      }
    }
    u.banner.className = "ca-banner" + (banner ? ` show ${banner[0]}` : "");
    u.banner.textContent = banner ? banner[1] : "";
    u.button.classList.toggle("alert", !!banner);

    u.tabs.querySelectorAll(".ca-tab").forEach(t => t.classList.toggle("sel", t.dataset.tab === state.tab));
    u.panes.forEach(p => p.classList.toggle("sel", p.dataset.pane === state.tab));
  }

  function togglePanel(force) {
    const p = state.ui.panel;
    if (!p) return;
    const open = force === undefined ? !p.classList.contains("open") : force;
    p.classList.toggle("open", open);
  }

  function placePanel(x, y) {
    const p = state.ui.panel;
    p.style.left = x + "px";
    p.style.top = y + "px";
    p.style.right = "auto";
  }

  function bindDrag() {
    const handle = state.ui.drag, panel = state.ui.panel;
    let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0;

    handle.addEventListener("pointerdown", e => {
      if (e.target.id === "ca-close") return;
      dragging = true;
      const r = panel.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
      handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener("pointermove", e => {
      if (!dragging) return;
      placePanel(
        clamp(ox + e.clientX - sx, 0, window.innerWidth - 80),
        clamp(oy + e.clientY - sy, 0, window.innerHeight - 40)
      );
    });

    const end = () => {
      if (!dragging) return;
      dragging = false;
      const r = panel.getBoundingClientRect();
      setCfg({ pos: { x: Math.round(r.left), y: Math.round(r.top) } }, false);
    };
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }

  // ---------- ui ----------
  function injectStyle() {
    const css = `
      #ca-btn{position:fixed;right:16px;bottom:120px;width:48px;height:48px;border-radius:14px;
        background:#3ddc97;color:#06150e;display:flex;align-items:center;justify-content:center;
        font:700 18px system-ui,sans-serif;cursor:pointer;z-index:2147483647;
        box-shadow:0 6px 18px rgba(0,0,0,.35);user-select:none;-webkit-user-select:none;touch-action:manipulation}
      #ca-btn.off{background:#2a2d35;color:#9aa3b2}
      #ca-btn.alert{animation:caPulse 1.2s infinite}
      @keyframes caPulse{50%{box-shadow:0 0 0 8px rgba(61,220,151,0)}}

      #ca-panel{position:fixed;right:16px;top:64px;width:min(360px,94vw);max-height:calc(100vh - 90px);
        display:none;flex-direction:column;background:#14161b;border:1px solid #262a33;border-radius:14px;
        box-shadow:0 16px 40px rgba(0,0,0,.5);color:#e6e9ef;
        font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;z-index:2147483647;
        box-sizing:border-box;overflow:hidden}
      #ca-panel.open{display:flex}
      .ca-top{display:flex;align-items:center;gap:8px;padding:12px 14px;cursor:move;user-select:none;
        touch-action:none;border-bottom:1px solid #222630}
      .ca-logo{font-weight:700;font-size:14px}
      .ca-ver{font-size:11px;color:#6b7280;background:#1d2029;border-radius:6px;padding:1px 6px}
      .ca-close{margin-left:auto;cursor:pointer;font-size:20px;color:#6b7280;padding:0 4px;line-height:1}
      .ca-close:hover{color:#e6e9ef}
      .ca-body{overflow-y:auto;padding:12px 14px 16px}

      .ca-power{display:flex;align-items:center;gap:10px;margin-bottom:10px}
      .ca-switch{position:relative;width:42px;height:24px;border:0;border-radius:12px;background:#2e333d;
        cursor:pointer;padding:0;transition:background .2s;flex:none}
      .ca-switch i{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#e6e9ef;transition:left .2s}
      .ca-switch.on{background:#3ddc97}
      .ca-switch.on i{left:21px;background:#06150e}
      .ca-state{font-weight:600}
      .ca-hint{font-size:11px;color:#6b7280;margin-left:auto}

      .ca-card{border-radius:10px;background:#1a1d24;padding:12px;text-align:center}
      .ca-move{font-size:26px;font-weight:700;letter-spacing:.5px;font-variant-numeric:tabular-nums;min-height:34px}
      .ca-eval{color:#9aa3b2;min-height:18px}
      .ca-status{font-size:11px;color:#6b7280;white-space:pre-line;min-height:16px;margin-top:4px}
      .ca-book{font-size:11px;color:#7dd3fc;min-height:16px;margin-top:2px}
      .ca-banner{display:none;margin-top:8px;padding:7px 10px;border-radius:8px;font-weight:700;font-size:12px}
      .ca-banner.show{display:block}
      .ca-banner.good{background:rgba(61,220,151,.14);color:#3ddc97}
      .ca-banner.bad{background:rgba(248,113,113,.14);color:#f87171}
      .ca-banner.brill{background:rgba(250,204,21,.14);color:#facc15}

      .ca-tabs{display:flex;gap:2px;margin:12px 0 4px;background:#1a1d24;border-radius:10px;padding:3px}
      .ca-tab{flex:1;border:0;background:transparent;color:#8b93a3;padding:7px 0;border-radius:7px;
        cursor:pointer;font:600 11px system-ui,sans-serif;letter-spacing:.4px}
      .ca-tab:hover{color:#e6e9ef}
      .ca-tab.sel{background:#262a33;color:#e6e9ef}
      .ca-pane{display:none}
      .ca-pane.sel{display:block}
      .ca-sec{font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.6px;margin:14px 0 6px}
      .ca-chips{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
      .ca-chip{border:1px solid #262a33;background:#1a1d24;color:inherit;border-radius:8px;padding:7px 0;
        cursor:pointer;text-align:center;font:inherit}
      .ca-chip:hover{border-color:#3a404d}
      .ca-chip b{display:block;font-size:12px}
      .ca-chip small{font-size:10px;color:#6b7280}
      .ca-chip.sel{border-color:#3ddc97;background:rgba(61,220,151,.1)}
      .ca-chip.sel small{color:#3ddc97}

      .ca-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #1f232b}
      .ca-row label{flex:1;cursor:pointer}
      .ca-val{font-weight:600;color:#3ddc97;min-width:22px;text-align:right;font-variant-numeric:tabular-nums}
      .ca-range{flex:1.4;accent-color:#3ddc97}
      .ca-row input[type=checkbox]{accent-color:#3ddc97;width:16px;height:16px;cursor:pointer}
      .ca-row input[type=color]{width:40px;height:26px;border:0;background:none;padding:0;cursor:pointer}
      .ca-btn{width:100%;border:1px solid #2e333d;background:#1a1d24;color:#e6e9ef;border-radius:8px;
        padding:8px;cursor:pointer;font:600 12px system-ui,sans-serif;margin-top:8px}
      .ca-btn:hover{border-color:#3ddc97;color:#3ddc97}
      .ca-btn-row{display:flex;gap:8px}
      .ca-btn-row .ca-btn{margin-top:8px}
      .ca-area{width:100%;height:140px;box-sizing:border-box;background:#0d0f13;color:#c9d1d9;
        border:1px solid #262a33;border-radius:8px;padding:8px;font:11px ui-monospace,Consolas,monospace;
        resize:vertical;margin-top:4px}
      .ca-hint2{font-size:11px;color:#6b7280;margin-top:8px;line-height:1.5}

      .ca-opsel{font-weight:600;color:#3ddc97;min-height:18px}
      .ca-search{width:100%;box-sizing:border-box;background:#0d0f13;color:#e6e9ef;border:1px solid #262a33;
        border-radius:8px;padding:8px 10px;font:13px system-ui,sans-serif;outline:none}
      .ca-search:focus{border-color:#3ddc97}
      .ca-opcount{font-size:11px;color:#6b7280;margin-top:6px}
      .ca-sides{display:grid;grid-template-columns:1fr 1fr;gap:6px}
      .ca-side{border:1px solid #262a33;background:#1a1d24;color:#8b93a3;border-radius:8px;padding:7px 0;cursor:pointer;font:600 12px system-ui,sans-serif}
      .ca-side:hover{border-color:#3a404d;color:#e6e9ef}
      .ca-side.sel{border-color:#3ddc97;background:rgba(61,220,151,.1);color:#3ddc97}
      .ca-oplist{max-height:250px;overflow-y:auto;margin-top:6px;display:flex;flex-direction:column;gap:4px}
      .ca-op{display:block;width:100%;text-align:left;border:1px solid #232730;background:#1a1d24;color:inherit;
        border-radius:8px;padding:7px 9px;cursor:pointer;font:inherit}
      .ca-op:hover{border-color:#3a404d}
      .ca-op.sel{border-color:#3ddc97;background:rgba(61,220,151,.1)}
      .ca-op b{display:block;font-size:12px}
      .ca-op em{font-style:normal;color:#3ddc97;font-weight:600;font-size:11px;margin-right:6px}
      .ca-op small{display:block;font-size:10px;color:#6b7280;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    `;
    const style = document.createElement("style");
    style.id = "ca-style";
    style.textContent = css;
    document.head.appendChild(style);
  }

  function createButton() {
    if (document.getElementById("ca-btn")) return;
    const btn = document.createElement("div");
    btn.id = "ca-btn";
    btn.textContent = "A";
    btn.title = "chess-arrow (Alt+A on/off, Alt+M panel)";
    btn.addEventListener("click", e => {
      e.stopPropagation();
      e.preventDefault();
      togglePanel();
    });
    document.body.appendChild(btn);
    state.ui.button = btn;
  }

  function createPanel() {
    if (document.getElementById("ca-panel")) return;
    const panel = document.createElement("div");
    panel.id = "ca-panel";
    panel.innerHTML = `
      <div class="ca-top" id="ca-top">
        <span class="ca-logo">chess-arrow</span>
        <span class="ca-ver">v4.3</span>
        <span class="ca-close" id="ca-close" title="close">×</span>
      </div>
      <div class="ca-body">
        <div class="ca-power">
          <button class="ca-switch" id="ca-switch" aria-label="toggle"><i></i></button>
          <span class="ca-state" id="ca-state">Off</span>
          <span class="ca-hint">Alt+A</span>
        </div>
        <div class="ca-card">
          <div class="ca-move" id="ca-move">—</div>
          <div class="ca-eval" id="ca-eval"></div>
          <div class="ca-banner" id="ca-banner"></div>
          <div class="ca-status" id="ca-status">ready</div>
          <div class="ca-book" id="ca-book"></div>
        </div>
        <div class="ca-tabs" id="ca-tabs">
          <button class="ca-tab sel" data-tab="analysis">ANALYSIS</button>
          <button class="ca-tab" data-tab="finders">FINDERS</button>
          <button class="ca-tab" data-tab="openings">OPENINGS</button>
          <button class="ca-tab" data-tab="config">CONFIG</button>
        </div>

        <div class="ca-pane sel" data-pane="analysis">
          <div class="ca-sec">strength</div>
          <div class="ca-chips" id="ca-chips"></div>
          <div class="ca-sec">engine depth</div>
          <div class="ca-row">
            <label for="ca-depth">depth</label>
            <input type="range" class="ca-range" id="ca-depth" min="4" max="14" step="1">
            <span class="ca-val" id="ca-depth-val">6</span>
          </div>
          <div class="ca-sec">speed</div>
          <div class="ca-row">
            <label for="ca-fast">fast mode</label>
            <input type="checkbox" id="ca-fast">
          </div>
          <div class="ca-hint2">fast skips the brilliant check, probes mates shallower and refreshes sooner. for analysis, puzzles and bot games.</div>
          <div class="ca-sec">display</div>
          <div class="ca-row">
            <label for="ca-evalck">show eval</label>
            <input type="checkbox" id="ca-evalck">
          </div>
          <div class="ca-row">
            <label for="ca-showarrow">show arrow</label>
            <input type="checkbox" id="ca-showarrow">
          </div>
          <div class="ca-row">
            <label for="ca-color">arrow color</label>
            <input type="color" id="ca-color">
          </div>
        </div>

        <div class="ca-pane" data-pane="finders">
          <div class="ca-sec">checkmate finder</div>
          <div class="ca-row">
            <label for="ca-matectk">flag mates</label>
            <input type="checkbox" id="ca-matectk">
          </div>
          <div class="ca-row">
            <label for="ca-mate">within moves</label>
            <input type="range" class="ca-range" id="ca-mate" min="1" max="9" step="1">
            <span class="ca-val" id="ca-mate-val">3</span>
          </div>
          <div class="ca-sec">brilliant finder</div>
          <div class="ca-row">
            <label for="ca-brck">flag brilliants</label>
            <input type="checkbox" id="ca-brck">
          </div>
          <div class="ca-row">
            <label for="ca-brsac">min material given</label>
            <input type="range" class="ca-range" id="ca-brsac" min="1" max="9" step="1">
            <span class="ca-val" id="ca-brsac-val">3</span>
          </div>
          <div class="ca-row">
            <label for="ca-hold">hold tolerance (pawns)</label>
            <input type="range" class="ca-range" id="ca-hold" min="0" max="1.5" step="0.1">
            <span class="ca-val" id="ca-hold-val">0.3</span>
          </div>
          <div class="ca-hint2">brilliant = best move gives up material (checked after the engine's best reply) and the position still holds within hold tolerance. heuristic, not a real classifier. costs up to two extra engine calls per move.</div>
        </div>

        <div class="ca-pane" data-pane="openings">
          <div class="ca-sec">following</div>
          <div class="ca-opsel" id="ca-opsel">none</div>
          <div class="ca-btn-row">
            <button class="ca-btn" id="ca-opclear">stop following</button>
          </div>
          <div class="ca-sec">side</div>
          <div class="ca-sides" id="ca-sides">
            <button class="ca-side" data-side="w">white</button>
            <button class="ca-side" data-side="b">black</button>
          </div>
          <div class="ca-sec">pick an opening</div>
          <input type="search" class="ca-search" id="ca-opsearch" placeholder="name, eco or moves" autocomplete="off" spellcheck="false">
          <div class="ca-opcount" id="ca-opcount"></div>
          <div class="ca-oplist" id="ca-oplist"></div>
          <div class="ca-hint2">on your turn, while the board is in the chosen line, the arrow shows the book move. off book it falls back to the engine. tap the same opening again to stop following.</div>
        </div>

        <div class="ca-pane" data-pane="config">
          <div class="ca-sec">config json</div>
          <textarea class="ca-area" id="ca-json" spellcheck="false"></textarea>
          <div class="ca-btn-row">
            <button class="ca-btn" id="ca-export">export</button>
            <button class="ca-btn" id="ca-import">import</button>
            <button class="ca-btn" id="ca-reset">reset</button>
          </div>
          <div class="ca-hint2">Alt+A on/off · Alt+M panel · drag the header to move</div>
        </div>
      </div>
    `;
    document.body.appendChild(panel);

    const $ = s => panel.querySelector(s);
    const u = state.ui;
    u.panel = panel;
    u.drag = $("#ca-top");
    u.switch = $("#ca-switch");
    u.stateTxt = $("#ca-state");
    u.move = $("#ca-move");
    u.eval = $("#ca-eval");
    u.banner = $("#ca-banner");
    u.status = $("#ca-status");
    u.book = $("#ca-book");
    u.tabs = $("#ca-tabs");
    u.panes = [...panel.querySelectorAll(".ca-pane")];
    u.chips = $("#ca-chips");
    u.depth = $("#ca-depth");
    u.depthVal = $("#ca-depth-val");
    u.evalCk = $("#ca-evalck");
    u.color = $("#ca-color");
    u.mateCk = $("#ca-matectk");
    u.mateRange = $("#ca-mate");
    u.mateVal = $("#ca-mate-val");
    u.brCk = $("#ca-brck");
    u.brRange = $("#ca-brsac");
    u.brVal = $("#ca-brsac-val");
    u.showArrow = $("#ca-showarrow");
    u.fast = $("#ca-fast");
    u.hold = $("#ca-hold");
    u.holdVal = $("#ca-hold-val");
    u.opSel = $("#ca-opsel");
    u.opSearch = $("#ca-opsearch");
    u.opCount = $("#ca-opcount");
    u.opList = $("#ca-oplist");
    u.sides = $("#ca-sides");
    u.opKey = null;
    u.config = $("#ca-json");

    $("#ca-close").addEventListener("click", () => togglePanel(false));
    u.switch.addEventListener("click", () => setEnabled(!state.enabled));

    u.tabs.addEventListener("click", e => {
      const t = e.target.closest(".ca-tab");
      if (!t) return;
      state.tab = t.dataset.tab;
      renderAll();
    });

    PRESETS.forEach(p => {
      const b = document.createElement("button");
      b.className = "ca-chip";
      b.dataset.depth = String(p.depth);
      b.innerHTML = `<b>${p.label}</b><small>${p.elo}</small>`;
      b.addEventListener("click", () => setCfg({ depth: p.depth }, true));
      u.chips.appendChild(b);
    });

    u.depth.addEventListener("input", () => { u.depthVal.textContent = u.depth.value; });
    u.depth.addEventListener("change", () => setCfg({ depth: Number(u.depth.value) }, true));

    u.evalCk.addEventListener("change", () => setCfg({ showEval: u.evalCk.checked }, false));
    u.color.addEventListener("change", () => setCfg({ arrowColor: u.color.value }, true));

    u.mateCk.addEventListener("change", () => setCfg({ mateFinder: u.mateCk.checked }, true));
    u.mateRange.addEventListener("input", () => { u.mateVal.textContent = u.mateRange.value; });
    u.mateRange.addEventListener("change", () => setCfg({ mateMax: Number(u.mateRange.value) }, true));

    u.brCk.addEventListener("change", () => setCfg({ brilliantFinder: u.brCk.checked }, true));
    u.brRange.addEventListener("input", () => { u.brVal.textContent = u.brRange.value; });
    u.brRange.addEventListener("change", () => setCfg({ brilliantMinSac: Number(u.brRange.value) }, true));
    u.hold.addEventListener("input", () => { u.holdVal.textContent = u.hold.value; });
    u.hold.addEventListener("change", () => setCfg({ holdTolerance: Number(u.hold.value) }, true));
    u.showArrow.addEventListener("change", () => setCfg({ showArrow: u.showArrow.checked }, true));
    u.fast.addEventListener("change", () => setCfg({ fast: u.fast.checked }, true));

    // openings: click a line to follow it, click it again to stop
    u.opList.addEventListener("click", e => {
      const b = e.target.closest(".ca-op");
      if (!b) return;
      const name = b.dataset.name;
      setCfg({ opening: state.cfg.opening === name ? "" : name }, true);
    });
    u.sides.addEventListener("click", e => {
      const b = e.target.closest(".ca-side");
      if (b) setCfg({ side: b.dataset.side }, true);
    });
    u.opSearch.addEventListener("input", renderOpeningList);
    $("#ca-opclear").addEventListener("click", () => setCfg({ opening: "" }, true));

    $("#ca-export").addEventListener("click", () => {
      u.config.value = JSON.stringify(state.cfg, null, 2);
    });
    $("#ca-import").addEventListener("click", () => {
      try {
        const obj = JSON.parse(u.config.value);
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("not an object");
        setCfg(obj, true);
        u.config.value = JSON.stringify(state.cfg, null, 2);
        setStatus("config loaded");
      } catch (_) {
        setStatus("bad json");
      }
      renderAll();
    });
    $("#ca-reset").addEventListener("click", () => {
      setCfg({ ...DEFAULTS, pos: state.cfg.pos }, true);
      u.config.value = JSON.stringify(state.cfg, null, 2);
      setStatus("defaults restored");
    });

    bindDrag();
  }

  function bindHotkeys() {
    document.addEventListener("keydown", e => {
      if (!e.altKey) return;
      if (e.code === "KeyA") { e.preventDefault(); setEnabled(!state.enabled); }
      else if (e.code === "KeyM") { e.preventDefault(); togglePanel(); }
    });
  }

  // ---------- init ----------
  function init() {
    loadSettings();
    injectStyle();
    createButton();
    createPanel();
    if (state.cfg.pos) {
      placePanel(clamp(state.cfg.pos.x, 0, window.innerWidth - 80), clamp(state.cfg.pos.y, 0, window.innerHeight - 40));
    }
    bindHotkeys();
    renderAll();
    state.path = location.pathname;
    setInterval(() => {
      if (location.pathname !== state.path) {
        // new page or new game: the board history belongs to the old one
        state.path = location.pathname;
        resetHistory();
        state.key = null;
        if (state.enabled) scheduleRun(0);
      }
      if (watchBoard() && state.enabled) scheduleRun(0);
    }, 1500);
  }

  init();
})();
