const boardEl = document.getElementById("chessboard");
const arrowsCanvas = document.getElementById("arrows");
const ctx = arrowsCanvas.getContext("2d");

const statusEl = document.getElementById("status");
const difficultyEl = document.getElementById("difficulty");
const resetBtn = document.getElementById("reset");

const chess = new Chess();
let selected = null;
let lastMove = null;
let arrows = []; // Array di frecce disegnate manualmente
let drawingArrow = false;
let arrowStart = null;

const stockfish = new Worker("stockfish.js");
let stockfishReady = false;
let stockfishThinking = false;

stockfish.onmessage = (e) => {
  const msg = e.data;
  console.log("Stockfish:", msg);

  if (msg === "uciok") {
    stockfishReady = true;
    statusEl.textContent = "Motore pronto! Tocca al Bianco.";
  }

  if (msg.startsWith("bestmove")) {
    const move = msg.split(" ")[1];
    stockfishThinking = false;

    if (move) {
      const from = move.slice(0, 2);
      const to = move.slice(2, 4);
      chess.move({ from, to, promotion: "q" });
      lastMove = { from, to };
      drawBoard();
    }
  }
};

stockfish.postMessage("uci");

const pieceIcons = {
  p: "♟", r: "♜", n: "♞", b: "♝", q: "♛", k: "♚",
  P: "♙", R: "♖", N: "♘", B: "♗", Q: "♕", K: "♔"
};

function drawBoard() {
  boardEl.innerHTML = "";
  const board = chess.board();
  const size = boardEl.offsetWidth;
  arrowsCanvas.width = size;
  arrowsCanvas.height = size;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const square = document.createElement("div");
      square.classList.add("square", (r + c) % 2 === 0 ? "light" : "dark");
      const file = "abcdefgh"[c];
      const rank = 8 - r;
      const sq = file + rank;
      square.dataset.square = sq;

      const piece = board[r][c];
      if (piece) {
        square.textContent = pieceIcons[piece.color === "w" ? piece.type.toUpperCase() : piece.type.toLowerCase()];
        square.style.color = piece.color === "w" ? "white" : "black";
      }

      // Evidenzia ultima mossa
      if (lastMove && (sq === lastMove.from || sq === lastMove.to)) {
        square.classList.add("last-move");
      }

      square.addEventListener("click", onSquareClick);
      boardEl.appendChild(square);
    }
  }

  drawAllArrows();
  updateStatus();
}

function updateStatus() {
  if (chess.in_checkmate()) {
    statusEl.textContent = "♚ Scacco Matto! " + (chess.turn() === "w" ? "Vince il Nero!" : "Vince il Bianco!");
    return;
  }
  if (chess.in_stalemate()) {
    statusEl.textContent = "Stallo!";
    return;
  }
  if (stockfishThinking) {
    statusEl.textContent = "🤖 Il computer sta pensando...";
    return;
  }
  statusEl.textContent = `Turno: ${chess.turn() === "w" ? "Bianco (Tu)" : "Nero (Computer)"}`;
}

function onSquareClick(e) {
  const square = e.currentTarget.dataset.square;
  if (chess.turn() === "b") return;
  if (!selected) {
    const moves = chess.moves({ square, verbose: true });
    if (moves.length === 0) return;
    selected = square;
    highlight(moves.map(m => m.to));
  } else {
    const move = chess.move({ from: selected, to: square, promotion: "q" });
    clearHighlights();
    selected = null;

    if (move) {
      lastMove = { from: move.from, to: move.to };
      drawBoard();
      setTimeout(computerMove, 300);
    }
  }
}

function highlight(squares) {
  clearHighlights();
  squares.forEach(sq => {
    const el = document.querySelector(`[data-square='${sq}']`);
    if (el) el.classList.add("highlight");
  });
}

function clearHighlights() {
  document.querySelectorAll(".highlight").forEach(el => el.classList.remove("highlight"));
}

/* 🎯 Disegno frecce con tasto destro */
boardEl.addEventListener("contextmenu", e => e.preventDefault());
boardEl.addEventListener("mousedown", (e) => {
  if (e.button !== 2) return;
  drawingArrow = true;
  arrowStart = getSquareFromMouse(e);
});
boardEl.addEventListener("mouseup", (e) => {
  if (e.button !== 2 || !drawingArrow) return;
  const arrowEnd = getSquareFromMouse(e);
  drawingArrow = false;

  if (arrowStart && arrowEnd && arrowStart !== arrowEnd) {
    // Se esiste già la stessa freccia, rimuovila
    const existing = arrows.find(a => a.from === arrowStart && a.to === arrowEnd);
    if (existing) {
      arrows = arrows.filter(a => a !== existing);
    } else {
      arrows.push({ from: arrowStart, to: arrowEnd });
    }
    drawBoard();
  }
});

function getSquareFromMouse(e) {
  const rect = boardEl.getBoundingClientRect();
  const squareSize = rect.width / 8;
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const file = Math.floor(x / squareSize);
  const rank = Math.floor(y / squareSize);
  const files = "abcdefgh";
  return files[file] + (8 - rank);
}

function drawArrow(from, to, color = "rgba(0, 200, 255, 0.8)") {
  const size = boardEl.offsetWidth / 8;
  const files = "abcdefgh";
  const fromX = files.indexOf(from[0]) * size + size / 2;
  const fromY = (8 - parseInt(from[1])) * size + size / 2;
  const toX = files.indexOf(to[0]) * size + size / 2;
  const toY = (8 - parseInt(to[1])) * size + size / 2;

  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();

  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - 15 * Math.cos(angle - 0.4), toY - 15 * Math.sin(angle - 0.4));
  ctx.lineTo(toX - 15 * Math.cos(angle + 0.4), toY - 15 * Math.sin(angle + 0.4));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawAllArrows() {
  ctx.clearRect(0, 0, arrowsCanvas.width, arrowsCanvas.height);
  arrows.forEach(a => drawArrow(a.from, a.to));
}

function computerMove() {
  if (!stockfishReady || chess.game_over()) return;

  const depth = parseInt(difficultyEl.value);
  const fen = chess.fen();

  stockfishThinking = true;
  updateStatus();

  stockfish.postMessage("ucinewgame");
  stockfish.postMessage(`position fen ${fen}`);
  stockfish.postMessage(`go depth ${depth}`);
}

resetBtn.addEventListener("click", () => {
  chess.reset();
  lastMove = null;
  arrows = [];
  drawBoard();
});

drawBoard();
