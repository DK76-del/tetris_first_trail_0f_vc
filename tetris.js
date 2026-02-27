(() => {
  "use strict";

  /** @type {HTMLCanvasElement} */
  const canvas = document.getElementById("game");
  /** @type {CanvasRenderingContext2D} */
  const ctx = canvas.getContext("2d", { alpha: false });

  /** @type {HTMLCanvasElement} */
  const nextCanvas = document.getElementById("next");
  /** @type {CanvasRenderingContext2D} */
  const nextCtx = nextCanvas.getContext("2d", { alpha: false });

  /** @type {HTMLCanvasElement} */
  const holdCanvas = document.getElementById("hold");
  /** @type {CanvasRenderingContext2D} */
  const holdCtx = holdCanvas.getContext("2d", { alpha: false });

  const $score = document.getElementById("score");
  const $level = document.getElementById("level");
  const $lines = document.getElementById("lines");
  const $best = document.getElementById("best");

  const $btnPause = document.getElementById("btnPause");
  const $btnNew = document.getElementById("btnNew");
  const $btnOverlayResume = document.getElementById("btnOverlayResume");
  const $btnOverlayNew = document.getElementById("btnOverlayNew");

  const $overlay = document.getElementById("overlay");
  const $overlayTitle = document.getElementById("overlayTitle");
  const $overlayHint = document.getElementById("overlayHint");

  const $padLeft = document.getElementById("padLeft");
  const $padRight = document.getElementById("padRight");
  const $padRotate = document.getElementById("padRotate");
  const $padDown = document.getElementById("padDown");
  const $padDrop = document.getElementById("padDrop");
  const $padHold = document.getElementById("padHold");

  const COLS = 10;
  const ROWS = 20;
  const BLOCK = 30;

  const BG = "#070a14";
  const GRID = "rgba(255,255,255,0.06)";
  const GHOST = "rgba(255,255,255,0.12)";

  /**
   * Pieces in 4x4 (or 3x3) matrices; 1 denotes filled.
   * We'll rotate by matrix transforms.
   */
  const SHAPES = {
    I: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    O: [
      [1, 1],
      [1, 1],
    ],
    T: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    S: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    Z: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    J: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    L: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
  };

  const COLORS = {
    I: ["#1ee3ff", "#11b9d2"],
    O: ["#ffd24d", "#d9aa2f"],
    T: ["#b794f4", "#7c5bd6"],
    S: ["#4ade80", "#22c55e"],
    Z: ["#fb7185", "#e11d48"],
    J: ["#60a5fa", "#2563eb"],
    L: ["#fb923c", "#ea580c"],
  };

  const TYPES = /** @type {const} */ (["I", "O", "T", "S", "Z", "J", "L"]);

  function clamp(n, lo, hi) {
    return Math.max(lo, Math.min(hi, n));
  }

  function deepCopyMatrix(m) {
    return m.map((r) => r.slice());
  }

  function rotateMatrixCW(m) {
    const h = m.length;
    const w = m[0].length;
    const out = Array.from({ length: w }, () => Array(h).fill(0));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        out[x][h - 1 - y] = m[y][x];
      }
    }
    return out;
  }

  function rotateMatrixCCW(m) {
    const h = m.length;
    const w = m[0].length;
    const out = Array.from({ length: w }, () => Array(h).fill(0));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        out[w - 1 - x][y] = m[y][x];
      }
    }
    return out;
  }

  function makeEmptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function getDropIntervalMs(level) {
    // Simple and punchy speed curve; keep it playable on touch.
    const base = 800;
    const dec = 60;
    return clamp(base - (level - 1) * dec, 90, 800);
  }

  function roundRect(ctx2, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx2.beginPath();
    ctx2.moveTo(x + rr, y);
    ctx2.arcTo(x + w, y, x + w, y + h, rr);
    ctx2.arcTo(x + w, y + h, x, y + h, rr);
    ctx2.arcTo(x, y + h, x, y, rr);
    ctx2.arcTo(x, y, x + w, y, rr);
    ctx2.closePath();
  }

  function drawCell(ctx2, x, y, colorA, colorB, alpha = 1) {
    const px = x * BLOCK;
    const py = y * BLOCK;
    const pad = 2;
    const w = BLOCK - pad * 2;
    const h = BLOCK - pad * 2;
    const r = 7;

    ctx2.save();
    ctx2.globalAlpha = alpha;

    // Body
    const grad = ctx2.createLinearGradient(px, py, px + BLOCK, py + BLOCK);
    grad.addColorStop(0, colorA);
    grad.addColorStop(1, colorB);
    roundRect(ctx2, px + pad, py + pad, w, h, r);
    ctx2.fillStyle = grad;
    ctx2.fill();

    // Shine
    const shine = ctx2.createLinearGradient(px, py, px, py + BLOCK);
    shine.addColorStop(0, "rgba(255,255,255,0.28)");
    shine.addColorStop(0.35, "rgba(255,255,255,0.10)");
    shine.addColorStop(1, "rgba(0,0,0,0.12)");
    roundRect(ctx2, px + pad + 1, py + pad + 1, w - 2, h - 2, r - 1);
    ctx2.fillStyle = shine;
    ctx2.fill();

    // Stroke
    roundRect(ctx2, px + pad, py + pad, w, h, r);
    ctx2.strokeStyle = "rgba(0,0,0,0.35)";
    ctx2.lineWidth = 1;
    ctx2.stroke();

    ctx2.restore();
  }

  function drawGrid(ctx2) {
    ctx2.save();
    ctx2.strokeStyle = GRID;
    ctx2.lineWidth = 1;
    for (let x = 1; x < COLS; x++) {
      ctx2.beginPath();
      ctx2.moveTo(x * BLOCK + 0.5, 0);
      ctx2.lineTo(x * BLOCK + 0.5, ROWS * BLOCK);
      ctx2.stroke();
    }
    for (let y = 1; y < ROWS; y++) {
      ctx2.beginPath();
      ctx2.moveTo(0, y * BLOCK + 0.5);
      ctx2.lineTo(COLS * BLOCK, y * BLOCK + 0.5);
      ctx2.stroke();
    }
    ctx2.restore();
  }

  function drawBoard(ctx2, board) {
    ctx2.fillStyle = BG;
    ctx2.fillRect(0, 0, COLS * BLOCK, ROWS * BLOCK);

    // Soft vignette
    const vignette = ctx2.createRadialGradient(
      COLS * BLOCK * 0.5,
      ROWS * BLOCK * 0.2,
      30,
      COLS * BLOCK * 0.5,
      ROWS * BLOCK * 0.6,
      ROWS * BLOCK * 0.9,
    );
    vignette.addColorStop(0, "rgba(110,231,255,0.07)");
    vignette.addColorStop(0.5, "rgba(167,139,250,0.05)");
    vignette.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx2.fillStyle = vignette;
    ctx2.fillRect(0, 0, COLS * BLOCK, ROWS * BLOCK);

    drawGrid(ctx2);

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const cell = board[y][x];
        if (!cell) continue;
        const [a, b] = COLORS[cell];
        drawCell(ctx2, x, y, a, b, 1);
      }
    }
  }

  function collide(board, piece, ox = 0, oy = 0, matrixOverride = null) {
    const m = matrixOverride ?? piece.matrix;
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m[y].length; x++) {
        if (!m[y][x]) continue;
        const bx = piece.x + x + ox;
        const by = piece.y + y + oy;
        if (bx < 0 || bx >= COLS || by >= ROWS) return true;
        if (by >= 0 && board[by][bx]) return true;
      }
    }
    return false;
  }

  function merge(board, piece) {
    const m = piece.matrix;
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m[y].length; x++) {
        if (!m[y][x]) continue;
        const by = piece.y + y;
        const bx = piece.x + x;
        if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) {
          board[by][bx] = piece.type;
        }
      }
    }
  }

  function clearLines(board) {
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (board[y].every(Boolean)) {
        board.splice(y, 1);
        board.unshift(Array(COLS).fill(null));
        cleared++;
        y++; // re-check same index after shift
      }
    }
    return cleared;
  }

  function computeGhostY(board, piece) {
    let gy = piece.y;
    while (!collide(board, piece, 0, gy - piece.y + 1)) {
      gy++;
    }
    return gy;
  }

  function drawPiece(ctx2, piece, offsetX = 0, offsetY = 0, alpha = 1) {
    const [a, b] = COLORS[piece.type];
    const m = piece.matrix;
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m[y].length; x++) {
        if (!m[y][x]) continue;
        const bx = piece.x + x + offsetX;
        const by = piece.y + y + offsetY;
        if (by < 0) continue;
        drawCell(ctx2, bx, by, a, b, alpha);
      }
    }
  }

  function drawGhost(ctx2, board, piece) {
    const gy = computeGhostY(board, piece);
    const m = piece.matrix;
    ctx2.save();
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m[y].length; x++) {
        if (!m[y][x]) continue;
        const bx = piece.x + x;
        const by = gy + y;
        if (by < 0) continue;
        const px = bx * BLOCK;
        const py = by * BLOCK;
        const pad = 3;
        roundRect(ctx2, px + pad, py + pad, BLOCK - pad * 2, BLOCK - pad * 2, 7);
        ctx2.fillStyle = GHOST;
        ctx2.fill();
        ctx2.strokeStyle = "rgba(255,255,255,0.12)";
        ctx2.stroke();
      }
    }
    ctx2.restore();
  }

  function drawMini(ctx2, type) {
    ctx2.fillStyle = "#070a14";
    ctx2.fillRect(0, 0, ctx2.canvas.width, ctx2.canvas.height);
    if (!type) return;

    const m0 = SHAPES[type];
    const m = deepCopyMatrix(m0);
    const [a, b] = COLORS[type];

    // Find bounding box of filled cells
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m[y].length; x++) {
        if (!m[y][x]) continue;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
    if (!isFinite(minX)) return;
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;

    const cell = Math.floor(Math.min(ctx2.canvas.width / 5, ctx2.canvas.height / 5));
    const ox = Math.floor((ctx2.canvas.width - bw * cell) / 2);
    const oy = Math.floor((ctx2.canvas.height - bh * cell) / 2);

    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m[y].length; x++) {
        if (!m[y][x]) continue;
        const px = ox + (x - minX) * cell;
        const py = oy + (y - minY) * cell;

        const grad = ctx2.createLinearGradient(px, py, px + cell, py + cell);
        grad.addColorStop(0, a);
        grad.addColorStop(1, b);
        ctx2.fillStyle = grad;
        const pad = Math.max(2, Math.floor(cell * 0.12));
        const r = Math.max(6, Math.floor(cell * 0.26));
        roundRect(ctx2, px + pad, py + pad, cell - pad * 2, cell - pad * 2, r);
        ctx2.fill();
        ctx2.strokeStyle = "rgba(0,0,0,0.35)";
        ctx2.stroke();
      }
    }
  }

  class Bag {
    constructor() {
      this.queue = [];
    }
    refill() {
      const bag = TYPES.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      this.queue.push(...bag);
    }
    next() {
      if (this.queue.length < 7) this.refill();
      return this.queue.shift();
    }
    peek() {
      if (this.queue.length < 7) this.refill();
      return this.queue[0];
    }
  }

  function makePiece(type) {
    const base = deepCopyMatrix(SHAPES[type]);
    const size = base[0].length;
    // Spawn near center; I and O have special offsets for nicer entry.
    let x = Math.floor((COLS - size) / 2);
    let y = type === "I" ? -1 : -2;
    if (type === "O") y = -1;
    return { type, matrix: base, x, y };
  }

  function attemptRotate(board, piece, dir) {
    if (piece.type === "O") return true;
    const nextMatrix = dir === "cw" ? rotateMatrixCW(piece.matrix) : rotateMatrixCCW(piece.matrix);

    const kicks = piece.type === "I" ? [0, -1, 1, -2, 2, -3, 3] : [0, -1, 1, -2, 2];
    for (const dx of kicks) {
      if (!collide(board, piece, dx, 0, nextMatrix)) {
        piece.matrix = nextMatrix;
        piece.x += dx;
        return true;
      }
    }
    return false;
  }

  const STORAGE_KEY_BEST = "tetris_best_v1";
  function loadBest() {
    const raw = localStorage.getItem(STORAGE_KEY_BEST);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  }
  function saveBest(n) {
    localStorage.setItem(STORAGE_KEY_BEST, String(n));
  }

  const state = {
    board: makeEmptyBoard(),
    bag: new Bag(),
    current: null,
    nextType: null,
    holdType: null,
    canHold: true,
    paused: false,
    gameOver: false,
    score: 0,
    level: 1,
    lines: 0,
    best: loadBest(),
    // timing
    lastTs: 0,
    acc: 0,
    softDropping: false,
  };

  function setOverlay(on, title, hint) {
    $overlay.hidden = !on;
    if (title) $overlayTitle.textContent = title;
    if (hint) $overlayHint.textContent = hint;
  }

  function syncUI() {
    $score.textContent = String(state.score);
    $level.textContent = String(state.level);
    $lines.textContent = String(state.lines);
    $best.textContent = String(state.best);
    drawMini(nextCtx, state.nextType);
    drawMini(holdCtx, state.holdType);
    $btnPause.textContent = state.paused ? "继续" : "暂停";
  }

  function addScore(delta) {
    state.score += delta;
    if (state.score > state.best) {
      state.best = state.score;
      saveBest(state.best);
    }
  }

  function spawn() {
    if (!state.nextType) state.nextType = state.bag.next();
    const type = state.nextType;
    state.nextType = state.bag.next();
    state.current = makePiece(type);
    state.canHold = true;
    if (collide(state.board, state.current, 0, 0)) {
      state.gameOver = true;
      setOverlay(true, "游戏结束", "按 R 重新开始");
    }
  }

  function resetGame() {
    state.board = makeEmptyBoard();
    state.bag = new Bag();
    state.current = null;
    state.nextType = null;
    state.holdType = null;
    state.canHold = true;
    state.paused = false;
    state.gameOver = false;
    state.score = 0;
    state.level = 1;
    state.lines = 0;
    state.lastTs = 0;
    state.acc = 0;
    state.softDropping = false;
    setOverlay(false);
    spawn();
    syncUI();
  }

  function togglePause(force = null) {
    if (state.gameOver) return;
    state.paused = force === null ? !state.paused : Boolean(force);
    if (state.paused) {
      setOverlay(true, "暂停", "按 P / 空格 继续");
    } else {
      setOverlay(false);
      state.lastTs = 0; // avoid big dt jump
      state.acc = 0;
    }
    syncUI();
  }

  function tryMove(dx, dy) {
    const p = state.current;
    if (!p || state.paused || state.gameOver) return false;
    if (!collide(state.board, p, dx, dy)) {
      p.x += dx;
      p.y += dy;
      return true;
    }
    return false;
  }

  function lockAndContinue() {
    const p = state.current;
    if (!p) return;
    merge(state.board, p);
    const cleared = clearLines(state.board);
    if (cleared > 0) {
      const lineScoreBase = [0, 100, 300, 500, 800][cleared] || 0;
      addScore(lineScoreBase * state.level);
      state.lines += cleared;
      const newLevel = 1 + Math.floor(state.lines / 10);
      if (newLevel !== state.level) state.level = newLevel;
    }
    spawn();
    syncUI();
  }

  function stepDrop() {
    if (!tryMove(0, 1)) {
      lockAndContinue();
    }
  }

  function hardDrop() {
    const p = state.current;
    if (!p || state.paused || state.gameOver) return;
    let moved = 0;
    while (tryMove(0, 1)) moved++;
    if (moved > 0) addScore(moved * 2);
    lockAndContinue();
  }

  function hold() {
    const p = state.current;
    if (!p || state.paused || state.gameOver) return;
    if (!state.canHold) return;
    state.canHold = false;

    const curType = p.type;
    if (!state.holdType) {
      state.holdType = curType;
      spawn();
      // spawn() will reset canHold=true; keep it locked until next piece is placed
      state.canHold = false;
    } else {
      const swap = state.holdType;
      state.holdType = curType;
      state.current = makePiece(swap);
      if (collide(state.board, state.current, 0, 0)) {
        state.gameOver = true;
        setOverlay(true, "游戏结束", "按 R 重新开始");
      }
    }
    syncUI();
  }

  function rotate(dir) {
    const p = state.current;
    if (!p || state.paused || state.gameOver) return;
    attemptRotate(state.board, p, dir);
  }

  function onKeyDown(e) {
    if (e.repeat) {
      // allow repeats for movement; block repeats for toggles
      if (e.code === "KeyP" || e.code === "KeyR") return;
    }

    if (e.code === "KeyR") {
      resetGame();
      return;
    }

    if (e.code === "KeyP") {
      togglePause();
      return;
    }

    if (state.gameOver) return;

    if (e.code === "Space") {
      if (state.paused) {
        togglePause(false);
      } else {
        hardDrop();
      }
      e.preventDefault();
      return;
    }

    if (state.paused) return;

    switch (e.code) {
      case "ArrowLeft":
        tryMove(-1, 0);
        e.preventDefault();
        break;
      case "ArrowRight":
        tryMove(1, 0);
        e.preventDefault();
        break;
      case "ArrowDown":
        state.softDropping = true;
        e.preventDefault();
        break;
      case "ArrowUp":
      case "KeyX":
        rotate("cw");
        e.preventDefault();
        break;
      case "KeyZ":
        rotate("ccw");
        e.preventDefault();
        break;
      case "ShiftLeft":
      case "ShiftRight":
      case "KeyC":
        hold();
        e.preventDefault();
        break;
      default:
        break;
    }
  }

  function onKeyUp(e) {
    if (e.code === "ArrowDown") state.softDropping = false;
  }

  function bindTap(btn, action) {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      action();
    });
  }

  function bindHoldRepeat(btn, action, initialDelayMs = 220, intervalMs = 55) {
    let timer = null;
    let interval = null;
    const clear = () => {
      if (timer) window.clearTimeout(timer);
      if (interval) window.clearInterval(interval);
      timer = null;
      interval = null;
    };
    const start = (e) => {
      e.preventDefault();
      action();
      clear();
      timer = window.setTimeout(() => {
        interval = window.setInterval(action, intervalMs);
      }, initialDelayMs);
    };
    btn.addEventListener("pointerdown", start);
    btn.addEventListener("pointerup", clear);
    btn.addEventListener("pointercancel", clear);
    btn.addEventListener("pointerleave", clear);
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // UI wiring
  $btnNew.addEventListener("click", () => resetGame());
  $btnPause.addEventListener("click", () => togglePause());
  $btnOverlayResume.addEventListener("click", () => togglePause(false));
  $btnOverlayNew.addEventListener("click", () => resetGame());

  bindHoldRepeat($padLeft, () => tryMove(-1, 0));
  bindHoldRepeat($padRight, () => tryMove(1, 0));
  bindTap($padRotate, () => rotate("cw"));
  bindHoldRepeat($padDown, () => {
    if (state.current && !state.paused && !state.gameOver) {
      if (tryMove(0, 1)) addScore(1); // soft drop points
    }
  }, 0, 55);
  bindTap($padDrop, () => hardDrop());
  bindTap($padHold, () => hold());

  // Prevent page scrolling on mobile when tapping controls
  document.addEventListener(
    "touchmove",
    (e) => {
      if (e.target === canvas) e.preventDefault();
    },
    { passive: false },
  );

  window.addEventListener("keydown", onKeyDown, { passive: false });
  window.addEventListener("keyup", onKeyUp, { passive: true });

  function render() {
    drawBoard(ctx, state.board);

    const p = state.current;
    if (p && !state.gameOver) {
      drawGhost(ctx, state.board, p);
      drawPiece(ctx, p, 0, 0, 1);
    }
  }

  function tick(ts) {
    if (state.lastTs === 0) state.lastTs = ts;
    const dt = ts - state.lastTs;
    state.lastTs = ts;

    if (!state.paused && !state.gameOver) {
      const interval = state.softDropping ? 45 : getDropIntervalMs(state.level);
      state.acc += dt;
      while (state.acc >= interval) {
        state.acc -= interval;
        if (state.softDropping) {
          if (tryMove(0, 1)) addScore(1);
          else lockAndContinue();
        } else {
          stepDrop();
        }
      }
    }

    render();
    requestAnimationFrame(tick);
  }

  // Init
  ctx.imageSmoothingEnabled = true;
  nextCtx.imageSmoothingEnabled = true;
  holdCtx.imageSmoothingEnabled = true;
  state.best = loadBest();
  resetGame();
  syncUI();
  requestAnimationFrame(tick);
})();

