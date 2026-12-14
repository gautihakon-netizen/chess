// ==UserScript==
// @name         chess-arrow
// @namespace    chavixq
// @version      2.3
// @description  best-move arrows + GUI on chess.com (mobile + desktop)
// @author       chavixq
// @match        https://www.chess.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  "use strict";

  let DEPTH = 6;
  const ARROW_COLOR = "#00e5ff";
  let enabled = false;
  let analyzing = false;
  let lastFen = null;
  let panel = null;
  let statusEl = null;
  let moveEl = null;
  let evalEl = null;
  let toggleBtn = null;

  function findBoard() {
    const preferred = document.querySelector("wc-chess-board, chess-board, #board-single, #board");
    if (preferred && preferred.querySelectorAll(".piece, [class*='piece']").length >= 2) return preferred;

    let best = null;
    let bestCount = 0;
    for (const el of document.querySelectorAll("*")) {
      const count = el.querySelectorAll(".piece, [class*='piece']").length;
      if (count > bestCount && count >= 4) {
        best = el;
        bestCount = count;
      }
    }
    return best;
  }

  function squareFromClass(cls) {
    for (const c of cls) {
      let m = c.match(/^square-([1-8])([1-8])$/);
      if (m) {
        const file = "abcdefgh"[parseInt(m[1], 10) - 1];
        return file + m[2];
      }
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

  function buildFen(board) {
    if (!board) return null;

    try {
      if (board.game && typeof board.game.getFEN === "function") {
        const f = board.game.getFEN();
        if (f && f.includes("/")) return { fen: f, parsed: 32, sample: "native" };
      }
    } catch (_) {}

    const pieces = board.querySelectorAll(".piece, [class*='piece']");
    if (pieces.length < 2) return null;

    const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    let parsed = 0;
    let sample = "";

    pieces.forEach(p => {
      const cls = Array.from(p.classList);
      if (!sample && cls.length) sample = cls.slice(0, 4).join(" ");

      let sq = squareFromClass(cls);
      if (!sq) {
        sq = p.getAttribute("data-square") || p.getAttribute("data-sq") || (p.dataset && p.dataset.square);
      }

      const code = pieceFromClass(cls);
      if (!sq || !code) return;

      const file = sq.charCodeAt(0) - 97;
      const rank = 8 - parseInt(sq[1], 10);
      if (file < 0 || file > 7 || rank < 0 || rank > 7) return;

      grid[rank][file] = code[0] === "w" ? code[1].toUpperCase() : code[1];
      parsed++;
    });

    if (parsed < 2) return { fen: null, parsed, sample };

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

    let side = "w";
    try {
      if (board.game && typeof board.game.getTurn === "function") {
        side = board.game.getTurn() || "w";
      }
    } catch (_) {}

    return { fen: fen + ` ${side} - - 0 1`, parsed, sample };
  }

  function isFlipped(board) {
    try {
      if (board.game && board.game.getOptions) {
        return !!(board.game.getOptions() || {}).flipped;
      }
    } catch (_) {}
    return board.classList.contains("flipped") || !!document.querySelector(".flipped");
  }

  function myColor(board) {
    // flipped board usually means we are black
    return isFlipped(board) ? "b" : "w";
  }

  function sideToMove(fen) {
    if (!fen) return "w";
    const parts = fen.split(" ");
    return parts[1] || "w";
  }

  function ensureOverlay(board) {
    let svg = board.querySelector("svg.ca-ov");
    if (svg) return svg;
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("ca-ov");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:999999;";
    if (getComputedStyle(board).position === "static") board.style.position = "relative";
    board.appendChild(svg);
    return svg;
  }

  function sqPct(sq, flipped) {
    let file = sq.charCodeAt(0) - 97;
    let rank = parseInt(sq[1], 10) - 1;
    if (flipped) { file = 7 - file; rank = 7 - rank; }
    return { x: (file + 0.5) * 12.5, y: (7 - rank + 0.5) * 12.5 };
  }

  function drawArrow(board, from, to) {
    try {
      if (board.game && board.game.markings && board.game.markings.addOne) {
        if (board.game.markings.removeAll) board.game.markings.removeAll();
        board.game.markings.addOne({ type: "arrow", data: { color: ARROW_COLOR, from, to } });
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

    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", a.x); line.setAttribute("y1", a.y);
    line.setAttribute("x2", ex); line.setAttribute("y2", ey);
    line.setAttribute("stroke", ARROW_COLOR);
    line.setAttribute("stroke-width", "1.6");
    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("opacity", "0.96");
    
    svg.appendChild(line);

    const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    const lx = ex - ux * head + uy * head * 0.55;
    const ly = ey - uy * head - ux * head * 0.55;
    const rx = ex - ux * head - uy * head * 0.55;
    const ry = ey - uy * head + ux * head * 0.55;
    poly.setAttribute("points", `${b.x},${b.y} ${lx},${ly} ${rx},${ry}`);
    poly.setAttribute("fill", ARROW_COLOR);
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

  async function analyze(fen) {
    if (analyzing) return null;
    analyzing = true;
    updateStatus("Calling Stockfish...");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2800);
    try {
      // fast endpoint first
      let res = await fetch(`https://stockfish.online/api/s/v2.php?fen=${encodeURIComponent(fen)}&depth=${DEPTH}&mode=bestmove`, {
        signal: controller.signal
      });
      if (res.ok) {
        const data = await res.json();
        if (data.bestmove) {
          const m = data.bestmove.match(/bestmove\s+([a-h][1-8][a-h][1-8])/);
          if (m) {
            const uci = m[1];
            return { from: uci.slice(0,2), to: uci.slice(2,4), eval: data.evaluation };
          }
        }
      }

      // fallback
      res = await fetch("https://chess-api.com/v1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fen, depth: DEPTH, variants: 1 }),
        signal: controller.signal
      });
      if (res.ok) {
        const data = await res.json();
        if (data.from && data.to) {
          return { from: data.from, to: data.to, san: data.san || data.move, eval: data.eval };
        }
        const uci = data.move || data.bestmove;
        if (typeof uci === "string" && uci.length >= 4) {
          return { from: uci.slice(0, 2), to: uci.slice(2, 4), san: data.san, eval: data.eval };
        }
      }
    } catch (e) {
      if (e.name === "AbortError") updateStatus("Stockfish timeout");
      else updateStatus("Stockfish error");
    } finally {
      clearTimeout(timeout);
      analyzing = false;
    }
    updateStatus("No move");
    return null;
  }

  function createGUI() {
    if (panel) return;

    panel = document.createElement("div");
    panel.id = "ca-panel";
    panel.style.cssText = `
      position: fixed;
      bottom: 200px;
      right: 16px;
      width: 260px;
      background: rgba(18, 18, 22, 0.94);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid rgba(0, 229, 255, 0.45);
      border-radius: 16px;
      padding: 14px 16px;
      color: #fff;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 14px;
      z-index: 2147483647;
      box-shadow: 0 8px 32px rgba(0,0,0,0.6);
      display: none;
    `;

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <span style="font-weight:700;font-size:15px;color:#00e5ff;">Best Move</span>
        <span id="ca-close" style="cursor:pointer;font-size:18px;opacity:0.7;">×</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
        <div id="ca-toggle" style="
          width:44px;height:24px;background:#555;border-radius:12px;
          position:relative;cursor:pointer;transition:background 0.2s;
        ">
          <div style="
            width:18px;height:18px;background:#fff;border-radius:50%;
            position:absolute;top:3px;left:3px;transition:left 0.2s;
          "></div>
        </div>
        <span id="ca-toggle-label" style="font-size:13px;">Off</span>
      </div>
      <div style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;font-size:12px;opacity:0.75;margin-bottom:4px;">
          <span>Elo</span>
          <span id="ca-elo-val">1600</span>
        </div>
        <input id="ca-elo" type="range" min="4" max="12" value="6" step="1" style="
          width:100%;height:6px;border-radius:3px;background:#222;
          outline:none;-webkit-appearance:none;appearance:none;
          accent-color:#00e5ff;
        ">
        <div style="display:flex;justify-content:space-between;font-size:10px;opacity:0.5;margin-top:2px;">
          <span>800</span><span>2400+</span>
        </div>
      </div>
      <div id="ca-status" style="font-size:12px;opacity:0.8;margin-bottom:6px;line-height:1.35;white-space:pre-line;">Ready</div>
      <div id="ca-move" style="font-size:22px;font-weight:700;letter-spacing:1px;margin:4px 0;">—</div>
      <div id="ca-eval" style="font-size:13px;opacity:0.85;">—</div>
    `;

    document.body.appendChild(panel);
    statusEl = panel.querySelector("#ca-status");
    moveEl = panel.querySelector("#ca-move");
    evalEl = panel.querySelector("#ca-eval");
    toggleBtn = panel.querySelector("#ca-toggle");

    panel.querySelector("#ca-close").addEventListener("click", (e) => {
      e.stopPropagation();
      panel.style.display = "none";
    });

    toggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      setEnabled(!enabled);
    });

    const eloSel = panel.querySelector("#ca-elo");
    const eloVal = panel.querySelector("#ca-elo-val");
    const eloMap = {4:"800",5:"1000",6:"1600",7:"1800",8:"2000",9:"2200",10:"2400",11:"2600",12:"2800+"};
    function syncElo() {
      const v = parseInt(eloSel.value, 10) || 6;
      DEPTH = v;
      if (eloVal) eloVal.textContent = eloMap[v] || v;
    }
    if (eloSel) {
      eloSel.addEventListener("input", (e) => {
        e.stopPropagation();
        syncElo();
        lastFen = null;
      });
      eloSel.addEventListener("change", (e) => {
        e.stopPropagation();
        syncElo();
        lastFen = null;
        if (enabled) runAnalysis();
      });
      syncElo();
    }
  }

  function setEnabled(on) {
    enabled = on;
    const knob = toggleBtn && toggleBtn.querySelector("div");
    const label = panel && panel.querySelector("#ca-toggle-label");
    const outerBtn = document.getElementById("ca-btn");

    if (enabled) {
      if (toggleBtn) toggleBtn.style.background = "#00e5ff";
      if (knob) knob.style.left = "23px";
      if (label) label.textContent = "On";
      if (outerBtn) outerBtn.style.background = "#00e5ff";
      runAnalysis();
    } else {
      if (toggleBtn) toggleBtn.style.background = "#555";
      if (knob) knob.style.left = "3px";
      if (label) label.textContent = "Off";
      if (outerBtn) outerBtn.style.background = "#555";
      clearArrow(findBoard());
      updateStatus("Off");
    }
  }

  function updateStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function updateGUI(best) {
    if (!best) return;
    if (moveEl) moveEl.textContent = best.san || (best.from + best.to);
    if (evalEl) {
      if (best.eval !== undefined) {
        const sign = best.eval > 0 ? "+" : "";
        evalEl.textContent = `Eval: ${sign}${best.eval}`;
      } else if (best.text) {
        evalEl.textContent = best.text.split(":")[0] || best.text;
      } else {
        evalEl.textContent = "";
      }
    }
    updateStatus("Ready");
  }

  async function runAnalysis() {
    if (!enabled) return;
    const board = findBoard();
    if (!board) {
      updateStatus("Board not found");
      return;
    }
    const pieceCount = board.querySelectorAll(".piece, [class*='piece']").length;

    const result = buildFen(board);
    if (!result || !result.fen) {
      updateStatus(`Pieces: ${pieceCount}\nFEN failed`);
      return;
    }

    const me = myColor(board);
    const turn = sideToMove(result.fen);
    if (turn !== me) {
      updateStatus(`Opponent's turn (${turn})`);
      clearArrow(board);
      return;
    }

    if (result.fen === lastFen && !analyzing) {
      updateStatus(`Your turn (${me}) — cached`);
      return;
    }
    lastFen = result.fen;
    updateStatus(`Your turn (${me}) depth ${DEPTH}\nCalling Stockfish...`);
    const best = await analyze(result.fen);
    if (best && enabled) {
      drawArrow(board, best.from, best.to);
      updateGUI(best);
    }
  }

  function createButton() {
    if (document.getElementById("ca-btn")) return;
    const btn = document.createElement("div");
    btn.id = "ca-btn";
    btn.textContent = "A";
    btn.style.cssText = `
      position:fixed;bottom:130px;right:14px;
      width:52px;height:52px;border-radius:50%;
      background:#00e5ff;color:#000;
      font:bold 24px/52px system-ui;
      text-align:center;z-index:2147483647;
      box-shadow:0 4px 16px rgba(0,229,255,0.4);
      user-select:none;-webkit-user-select:none;
      cursor:pointer;
    `;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      createGUI();
      if (panel.style.display === "none" || !panel.style.display) {
        panel.style.display = "block";
      } else {
        panel.style.display = "none";
      }
    });
    document.body.appendChild(btn);
  }

  setInterval(() => {
    if (enabled) runAnalysis();
  }, 2200);

  createButton();
  createGUI();
})();
