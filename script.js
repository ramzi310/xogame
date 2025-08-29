(() => {
  const boardEl = document.getElementById('board');
  const cells = Array.from(boardEl.querySelectorAll('.cell'));
  const p1ScoreEl = document.getElementById('p1Score');
  const p2ScoreEl = document.getElementById('p2Score');
  const tieScoreEl = document.getElementById('tieScore');
  const p1Label = document.getElementById('p1Label');
  const p2Label = document.getElementById('p2Label');
  const statusEl = document.getElementById('status');

  const newRoundBtn = document.getElementById('newRoundBtn');
  const resetScoresBtn = document.getElementById('resetScoresBtn');
  const settingsBtn = document.getElementById('settingsBtn');

  const setupModal = document.getElementById('setupModal');
  const setupForm = document.getElementById('setupForm');

  const themeToggle = document.getElementById('themeToggle');

  // Game state
  let mode = '1p'; // '1p' or '2p'
  let human = 'X';
  let ai = 'O';
  let current = 'X';
  let board = Array(9).fill(null);
  let scores = { p1: 0, p2: 0, tie: 0 };
  let gameOver = false;
  let nextStarter = 'X'; // persists who starts next round

  // Load persistent scores & theme
  try {
    const saved = JSON.parse(localStorage.getItem('neonxo-scores'));
    if (saved) scores = saved;
  } catch (e) { /* ignore */ }

  const savedTheme = localStorage.getItem('neonxo-theme');
  if (savedTheme) document.documentElement.setAttribute('data-theme', savedTheme);

  // ===== UI Init =====
  function syncScoresToUI() {
    p1ScoreEl.textContent = scores.p1;
    p2ScoreEl.textContent = scores.p2;
    tieScoreEl.textContent = scores.tie;
  }
  syncScoresToUI();

  themeToggle.addEventListener('click', () => {
    const now = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', now);
    localStorage.setItem('neonxo-theme', now);
  });

  // ===== Helpers =====
  const WIN_LINES = [
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6]
  ];

  function winner(b) {
    for (const [a, c, d] of WIN_LINES) {
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return { mark: b[a], line: [a, c, d] };
    }
    if (b.every(Boolean)) return { mark: 'TIE', line: null };
    return null;
  }

  function setStatus(msg) { statusEl.textContent = msg; }

  function renderBoard() {
    cells.forEach((cell, i) => {
      const val = board[i];
      cell.textContent = val ? val : '';
      cell.classList.toggle('X', val === 'X');
      cell.classList.toggle('O', val === 'O');
      cell.classList.remove('win');
      cell.disabled = gameOver || Boolean(val);
    });
  }

  function highlightWin(line) {
    if (!line) return;
    for (const idx of line) cells[idx].classList.add('win');
  }

  function persistScores() {
    try { localStorage.setItem('neonxo-scores', JSON.stringify(scores)); } catch (e) {}
  }

  function updateScores(result) {
    if (result === 'TIE') scores.tie++;
    else if (mode === '2p') {
      // In 2P, X is player1, O is player2
      if (result === 'X') scores.p1++; else scores.p2++;
    } else {
      // 1P: human vs AI
      if (result === human) scores.p1++; else scores.p2++;
    }
    syncScoresToUI();
    persistScores();
  }

  function resetBoard(starter = 'X') {
    board = Array(9).fill(null);
    current = starter;
    gameOver = false;
    setStatus(`${labelFor(current)} to move`);
    renderBoard();
    if (mode === '1p' && current === ai) setTimeout(aiPlays, 350);
  }

  function labelFor(mark) {
    if (mode === '2p') return mark === 'X' ? 'Player 1 (X)' : 'Player 2 (O)';
    return mark === human ? 'You' : 'AI';
  }

  // ===== Minimax AI with Alpha-Beta (perfect play) =====
  // Add depth penalty so AI prefers faster wins / slower losses
  function bestMove() {
    let bestScore = -Infinity; let move = -1;
    for (let i = 0; i < 9; i++) {
      if (!board[i]) {
        board[i] = ai;
        const score = minimax(board, false, -Infinity, Infinity, 0);
        board[i] = null;
        if (score > bestScore) { bestScore = score; move = i; }
      }
    }
    return move;
  }

  function minimax(b, isMax, alpha, beta, depth) {
    const res = winner(b);
    if (res) {
      if (res.mark === ai) return 10 - depth;
      if (res.mark === human) return depth - 10;
      return 0;
    }

    if (isMax) {
      let maxEval = -Infinity;
      for (let i = 0; i < 9; i++) if (!b[i]) {
        b[i] = ai;
        const evalScore = minimax(b, false, alpha, beta, depth + 1);
        b[i] = null;
        maxEval = Math.max(maxEval, evalScore);
        alpha = Math.max(alpha, evalScore);
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (let i = 0; i < 9; i++) if (!b[i]) {
        b[i] = human;
        const evalScore = minimax(b, true, alpha, beta, depth + 1);
        b[i] = null;
        minEval = Math.min(minEval, evalScore);
        beta = Math.min(beta, evalScore);
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }

  function handleCellClick(e) {
    const idx = +e.currentTarget.dataset.idx;
    if (gameOver || board[idx]) return;

    board[idx] = current;
    renderBoard();

    const res = winner(board);
    if (res) return endRound(res);

    current = current === 'X' ? 'O' : 'X';
    setStatus(`${labelFor(current)} to move`);

    if (mode === '1p' && current === ai) setTimeout(aiPlays, 280);
  }

  function aiPlays() {
    const move = bestMove();
    if (move !== -1) {
      board[move] = ai;
      renderBoard();
      const res = winner(board);
      if (res) return endRound(res);
      current = human;
      setStatus(`${labelFor(current)} to move`);
    }
  }

  function endRound(res) {
    gameOver = true;
    if (res.mark === 'TIE') {
      setStatus("It's a tie ✨");
    } else {
      setStatus(`${labelFor(res.mark)} wins! ✨`);
      highlightWin(res.line);
    }
    updateScores(res.mark);
    // Alternate next starter for the following round
    nextStarter = nextStarter === 'X' ? 'O' : 'X';
    // Disable cells until a new round
    cells.forEach(c => c.disabled = true);
  }

  // ===== Events =====
  cells.forEach(c => c.addEventListener('click', handleCellClick));

  newRoundBtn.addEventListener('click', () => {
    resetBoard(nextStarter);
  });

  resetScoresBtn.addEventListener('click', () => {
    scores = { p1: 0, p2: 0, tie: 0 };
    persistScores();
    syncScoresToUI();
  });

  settingsBtn.addEventListener('click', () => openSetup());

  // Modal behaviors: show/hide, outside click, Escape, and adapt fields
  function openSetup() {
    setupModal.setAttribute('aria-hidden', 'false');
  }
  function closeSetup() {
    setupModal.setAttribute('aria-hidden', 'true');
  }

  setupForm.addEventListener('change', () => {
    const modeVal = new FormData(setupForm).get('mode');
    setupForm.querySelectorAll('fieldset[data-only]')
      .forEach(fs => fs.style.display = (fs.getAttribute('data-only') === modeVal) ? '' : 'none');
  });

  setupForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(setupForm);
    const chosenMode = data.get('mode');
    const chosenSymbol = data.get('symbol') || 'X';

    startGame(chosenMode, chosenSymbol);
    closeSetup();
  });

  // Click outside modal to close
  setupModal.addEventListener('click', (ev) => {
    if (ev.target === setupModal) closeSetup();
  });
  // Escape to close
  window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeSetup(); });

  function startGame(chosenMode, chosenSymbol) {
    mode = chosenMode;
    if (mode === '1p') {
      human = chosenSymbol;
      ai = human === 'X' ? 'O' : 'X';
      p1Label.textContent = 'You';
      p2Label.textContent = 'AI';
    } else {
      p1Label.textContent = 'Player 1 (X)';
      p2Label.textContent = 'Player 2 (O)';
      // keep human/ai occupancies consistent but unused
      human = 'X'; ai = 'O';
    }
    // Start with the current nextStarter
    resetBoard(nextStarter);
    // If AI should start immediately
    if (mode === '1p' && nextStarter === ai) setTimeout(aiPlays, 350);
  }

  // Launch the setup modal on first load
  openSetup();
})();

