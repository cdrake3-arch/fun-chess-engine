const game = new Chess();
let board = null;

// Load Stockfish via Blob Worker to bypass CORS restrictions on GitHub Pages
const stockfishUrl = 'https://cloudflare.com';
let stockfish = null;

fetch(stockfishUrl)
  .then(res => res.text())
  .then(script => {
    const blob = new Blob([script], { type: 'application/javascript' });
    stockfish = new Worker(URL.createObjectURL(blob));
    initEngine();
  });

function initEngine() {
  stockfish.postMessage('uci');
  stockfish.onmessage = function(event) {
    const line = event.data;

    // Parse evaluation score and depth
    if (line.startsWith('info depth')) {
      const depthMatch = line.match(/depth (\d+)/);
      const scoreMatch = line.match(/score (cp|mate) (-?\d+)/);

      if (depthMatch) {
        document.getElementById('depth').innerText = depthMatch[1];
      }

      if (scoreMatch) {
        const type = scoreMatch[1];
        let value = parseInt(scoreMatch[2], 10);
        
        // Adjust score perspective so positive always favors White
        if (game.turn() === 'b') value = -value;

        updateEvalBar(type, value);
      }
    }

    // Parse best move
    if (line.startsWith('bestmove')) {
      const bestMove = line.split(' ')[1];
      document.getElementById('best-move').innerText = bestMove || '-';
    }
  };
  analyzePosition();
}

function updateEvalBar(type, value) {
  const scoreEl = document.getElementById('eval-score');
  const barEl = document.getElementById('eval-bar');

  if (type === 'mate') {
    scoreEl.innerText = `M${Math.abs(value)}`;
    barEl.style.height = value > 0 ? '100%' : '0%';
  } else {
    const pawns = (value / 100).toFixed(1);
    scoreEl.innerText = pawns > 0 ? `+${pawns}` : pawns;
    // Clamp visual bar between 5% and 95%
    const percentage = Math.min(Math.max(50 + (value / 100) * 5, 5), 95);
    barEl.style.height = `${percentage}%`;
  }
}

function analyzePosition() {
  if (!stockfish) return;
  stockfish.postMessage('stop');
  stockfish.postMessage(`position fen ${game.fen()}`);
  stockfish.postMessage('go depth 15');
}

function onDragStart(source, piece) {
  if (game.game_over()) return false;
  if ((game.turn() === 'w' && piece.search(/^b/) !== -1) ||
      (game.turn() === 'b' && piece.search(/^w/) !== -1)) {
    return false;
  }
}

function onDrop(source, target) {
  const move = game.move({
    from: source,
    to: target,
    promotion: 'q' // Always promote to queen for simplicity
  });

  if (move === null) return 'snapback';
  analyzePosition();
}

function onSnapEnd() {
  board.position(game.fen());
}

board = Chessboard('board', {
  draggable: true,
  position: 'start',
  pieceTheme: 'https://chessboardjs.com{piece}.png',
  onDragStart: onDragStart,
  onDrop: onDrop,
  onSnapEnd: onSnapEnd
});

// UI Controls
document.getElementById('flip-btn').addEventListener('click', () => board.flip());
document.getElementById('reset-btn').addEventListener('click', () => {
  game.reset();
  board.start();
  analyzePosition();
});
document.getElementById('undo-btn').addEventListener('click', () => {
  game.undo();
  board.position(game.fen());
  analyzePosition();
});
document.getElementById('load-btn').addEventListener('click', () => {
  const input = document.getElementById('pgn-input').value.trim();
  if (game.load(input) || game.load_pgn(input)) {
    board.position(game.fen());
    analyzePosition();
  } else {
    alert('Invalid FEN or PGN');
  }
});
