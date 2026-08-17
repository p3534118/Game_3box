const Game = (() => {
  let secret = [0, 0, 0];
  let score = 0;
  let status = 'idle';
  let history = [];
  let currentGuess = [null, null, null];

  const MAX_SCORE = -5;
  const BOX_COUNT = 3;
  const MIN_DIGIT = 1;
  const MAX_DIGIT = 5;

  const boxEls = [];
  const inputEls = [];
  const submitBtn = document.getElementById('submitBtn');
  const newGameBtn = document.getElementById('newGameBtn');
  const scoreEl = document.getElementById('score');
  const historyList = document.getElementById('historyList');
  const messageEl = document.getElementById('message');
  const confettiRoot = document.getElementById('confetti-root');
  const boxesRow = document.getElementById('boxes');

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setStatusAttr(s) {
    if (document.body) document.body.dataset.status = s;
  }

  function rand(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function generateSecret() {
    return [rand(MIN_DIGIT, MAX_DIGIT), rand(MIN_DIGIT, MAX_DIGIT), rand(MIN_DIGIT, MAX_DIGIT)];
  }

  function checkGuess(guess, sec) {
    const n = guess.length;
    const results = Array(n).fill(null);
    const used = Array(n).fill(false);
    const deltas = Array(n).fill(0);

    for (let i = 0; i < n; i++) {
      if (guess[i] === sec[i]) {
        results[i] = 'green';
        used[i] = true;
        deltas[i] = 1;
      }
    }

    for (let i = 0; i < n; i++) {
      if (results[i] !== null) continue;
      for (let j = 0; j < n; j++) {
        if (used[j]) continue;
        if (i === j) continue;
        if (guess[i] === sec[j]) {
          results[i] = 'orange';
          used[j] = true;
          deltas[i] = 0;
          break;
        }
      }
      if (results[i] === null) {
        results[i] = 'red';
        deltas[i] = -1;
      }
    }

    return { results, deltas };
  }

  function isWon(results) {
    return results.every(r => r === 'green');
  }

  function updateScore(delta) {
    const from = score;
    score += delta;
    animateScore(from, score);
    scoreEl.classList.remove('flash-up', 'flash-down');
    void scoreEl.offsetWidth;
    if (delta > 0) scoreEl.classList.add('flash-up');
    else if (delta < 0) scoreEl.classList.add('flash-down');
  }

  function animateScore(from, to) {
    if (from === to || prefersReducedMotion()) {
      scoreEl.textContent = to;
      return;
    }
    const duration = 420;
    const start = performance.now();
    function tick(now) {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      scoreEl.textContent = Math.round(from + (to - from) * eased);
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- Effects ---------- */

  function spawnBurst(box, verdict) {
    if (prefersReducedMotion() || !document.body) return;
    const palette = {
      green: ['#22c55e', '#4ade80', '#bbf7d0'],
      orange: ['#f97316', '#fdba74', '#ffedd5'],
      red: ['#ef4444', '#fca5a5', '#fecaca'],
    };
    const colors = palette[verdict] || palette.green;
    const rect = box.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    for (let i = 0; i < 14; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      const angle = Math.random() * Math.PI * 2;
      const dist = 42 + Math.random() * 68;
      p.style.setProperty('--tx', Math.cos(angle) * dist + 'px');
      p.style.setProperty('--ty', Math.sin(angle) * dist + 'px');
      p.style.left = cx + 'px';
      p.style.top = cy + 'px';
      p.style.background = colors[i % colors.length];
      const size = 4 + Math.random() * 5;
      p.style.width = size + 'px';
      p.style.height = size + 'px';
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 900);
    }
  }

  function spawnConfetti() {
    if (prefersReducedMotion() || !confettiRoot) return;
    const colors = ['#ffb800', '#ffd166', '#22c55e', '#f97316', '#38bdf8', '#f472b6'];
    for (let i = 0; i < 90; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.animationDelay = (Math.random() * 0.9) + 's';
      c.style.animationDuration = (2.2 + Math.random() * 1.6) + 's';
      confettiRoot.appendChild(c);
      setTimeout(() => c.remove(), 5000);
    }
  }

  function playVictoryWave() {
    if (!boxesRow) return;
    boxesRow.classList.add('victory');
    setTimeout(() => boxesRow.classList.remove('victory'), 1200);
  }

  /* Поражение: красная виньетка, затем коробки падают по очереди */
  function playDefeatCollapse() {
    if (!boxesRow) return;
    showDefeatVignette();
    const boxes = boxesRow.querySelectorAll('.box');
    boxes.forEach((box, i) => {
      setTimeout(() => box.classList.add('collapse'), 350 + i * 220);
    });
  }

  function showDefeatVignette() {
    if (prefersReducedMotion() || !document.body) return;
    const v = document.createElement('div');
    v.className = 'defeat-vignette';
    document.body.appendChild(v);
    setTimeout(() => v.remove(), 1600);
  }

  /* Победа: салюты с двух сторон */

  function launchFirework(side) {
    if (prefersReducedMotion() || !document.body) return;
    const rocket = document.createElement('div');
    rocket.className = 'firework-rocket ' + side;
    const peakVh = 20 + Math.random() * 25; // взрыв на высоте 20–45% экрана
    rocket.style.setProperty('--peak', peakVh + 'vh');
    const palette = ['#ffb800', '#22c55e', '#38bdf8', '#f472b6', '#f97316'];
    const color = palette[Math.floor(Math.random() * palette.length)];
    rocket.style.setProperty('--fw-color', color);
    rocket.addEventListener('animationend', () => {
      const rect = rocket.getBoundingClientRect();
      rocket.remove();
      explodeFirework(rect.left + rect.width / 2, rect.top + rect.height / 2, color);
    });
    document.body.appendChild(rocket);
  }

  function explodeFirework(x, y, color) {
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('div');
      s.className = 'firework-spark';
      const angle = (Math.PI * 2 * i) / 26 + Math.random() * 0.35;
      const dist = 55 + Math.random() * 95;
      s.style.setProperty('--tx', Math.cos(angle) * dist + 'px');
      s.style.setProperty('--ty', (Math.sin(angle) * dist + 26) + 'px'); // лёгкая гравитация
      s.style.left = x + 'px';
      s.style.top = y + 'px';
      s.style.background = color;
      s.style.color = color;
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1400);
    }
  }

  function spawnFireworks() {
    if (prefersReducedMotion()) return;
    const volleys = 3;
    for (let v = 0; v < volleys; v++) {
      setTimeout(() => launchFirework('left'), v * 650);
      setTimeout(() => launchFirework('right'), v * 650 + 320);
    }
  }

  function renderBoxes(results, digits) {
    for (let i = 0; i < BOX_COUNT; i++) {
      const box = boxEls[i];
      const back = box.querySelector('.box-back');
      if (results) {
        back.textContent = digits[i];
        back.className = 'box-back ' + results[i];
        const deltaLabel = document.createElement('div');
        deltaLabel.className = 'delta';
        const delta = digits[i] === secret[i] ? '+1' : (results[i] === 'orange' ? '0' : '-1');
        deltaLabel.textContent = delta;
        back.appendChild(deltaLabel);
      }
    }
  }

  function openBoxesAnimated(results, digits) {
    return new Promise((resolve) => {
      for (let i = 0; i < BOX_COUNT; i++) {
        const box = boxEls[i];
        setTimeout(() => {
          box.classList.add('flipped');
          spawnBurst(box, results[i]);
          const back = box.querySelector('.box-back');
          back.textContent = digits[i];
          back.className = 'box-back ' + results[i];
          const existingDelta = back.querySelector('.delta');
          if (existingDelta) existingDelta.remove();
          const deltaLabel = document.createElement('div');
          deltaLabel.className = 'delta';
          const deltaStr = results[i] === 'green' ? '+1' : (results[i] === 'orange' ? '0' : '-1');
          deltaLabel.textContent = deltaStr;
          back.appendChild(deltaLabel);

          if (i === BOX_COUNT - 1) {
            setTimeout(resolve, 500);
          }
        }, i * 400);
      }
    });
  }

  function closeAllBoxes() {
    for (let i = 0; i < BOX_COUNT; i++) {
      const box = boxEls[i];
      box.classList.remove('flipped', 'collapse');
      const back = box.querySelector('.box-back');
      back.textContent = '';
      back.className = 'box-back';
      const delta = back.querySelector('.delta');
      if (delta) delta.remove();
    }
  }

  function renderHistory() {
    if (history.length === 0) {
      historyList.innerHTML = '<div class="history-empty">Пока нет ходов</div>';
      return;
    }

    let html = '';
    for (let i = 0; i < history.length; i++) {
      const entry = history[i];
      const isLast = i === history.length - 1;
      html += '<div class="history-item' + (isLast ? ' last' : '') + '">';
      html += `<span class="history-turn">#${i + 1}</span>`;
      html += '<div class="history-guess">';
      for (let j = 0; j < entry.results.length; j++) {
        html += `<span class="history-dot ${entry.results[j]}">${entry.digits[j]}</span>`;
      }
      html += '</div>';
      const totalDelta = entry.deltas.reduce((a, b) => a + b, 0);
      let cls = 'zero';
      if (totalDelta > 0) cls = 'positive';
      else if (totalDelta < 0) cls = 'negative';
      html += `<span class="history-delta ${cls}">${totalDelta > 0 ? '+' : ''}${totalDelta}</span>`;
      html += '</div>';
    }
    historyList.innerHTML = html;
    historyList.scrollTop = historyList.scrollHeight;
  }

  function showMessage(type, text, secretReveal) {
    messageEl.className = type;
    messageEl.innerHTML = text;
    if (secretReveal) {
      messageEl.innerHTML += `<div class="secret-reveal">${secretReveal.join(' ')}</div>`;
    }
    messageEl.classList.remove('hidden');
  }

  function hideMessage() {
    messageEl.className = 'hidden';
    messageEl.innerHTML = '';
  }

  function enableInputs(enabled) {
    for (const inp of inputEls) {
      inp.disabled = !enabled;
      if (enabled) inp.value = '';
    }
    if (enabled && status === 'idle') {
      inputEls[0].focus();
    }
  }

  function updateSubmitButton() {
    const allFilled = inputEls.every(inp => inp.value.length === 1);
    submitBtn.disabled = !allFilled || status !== 'idle';
  }

  function handleGuessSubmit(e) {
    e.preventDefault();
    if (status !== 'idle') return;

    const digits = inputEls.map(inp => parseInt(inp.value, 10));
    if (digits.some(isNaN) || digits.some(d => d < MIN_DIGIT || d > MAX_DIGIT)) return;

    currentGuess = digits;
    status = 'checking';
    setStatusAttr('checking');
    submitBtn.disabled = true;
    enableInputs(false);
    hideMessage();

    const { results, deltas } = checkGuess(digits, secret);

    setTimeout(() => {
      openBoxesAnimated(results, digits).then(() => {
        for (let i = 0; i < BOX_COUNT; i++) {
          updateScore(deltas[i]);
        }

        history.push({ digits: [...digits], results: [...results], deltas: [...deltas] });
        renderHistory();

        if (isWon(results)) {
          status = 'won';
          setStatusAttr('won');
          showMessage('win', 'Победа! Вы угадали все числа!');
          playVictoryWave();
          spawnConfetti();
          spawnFireworks();
          submitBtn.classList.add('hidden');
          newGameBtn.classList.remove('hidden');
        } else if (score <= MAX_SCORE) {
          status = 'lost';
          setStatusAttr('lost');
          showMessage('lose', 'Поражение. Счёт достиг −5.', [...secret]);
          playDefeatCollapse();
          submitBtn.classList.add('hidden');
          newGameBtn.classList.remove('hidden');
        } else {
          status = 'idle';
          setStatusAttr('idle');
          enableInputs(true);
          updateSubmitButton();
        }
      });
    }, 200);
  }

  function resetGame() {
    secret = generateSecret();
    score = 0;
    status = 'idle';
    history = [];
    currentGuess = [null, null, null];

    if (!submitBtn) return; // skip DOM ops in test env

    setStatusAttr('idle');
    scoreEl.textContent = '0';
    closeAllBoxes();
    hideMessage();
    enableInputs(true);
    renderHistory();

    submitBtn.classList.remove('hidden');
    newGameBtn.classList.add('hidden');
    submitBtn.disabled = true;

    inputEls[0].focus();
  }

  function init() {
    for (let i = 0; i < BOX_COUNT; i++) {
      boxEls.push(document.querySelector(`.box[data-index="${i}"]`));
      inputEls.push(document.querySelector(`.guess-input[data-index="${i}"]`));
    }

    const form = document.getElementById('guessForm');
    form.addEventListener('submit', handleGuessSubmit);

    newGameBtn.addEventListener('click', resetGame);

    for (const inp of inputEls) {
      inp.addEventListener('input', function () {
        const val = this.value;
        if (val.length > 0) {
          const lastChar = val.slice(-1);
          if (!/^[1-5]$/.test(lastChar)) {
            this.value = val.slice(0, -1);
            this.classList.add('error');
            setTimeout(() => this.classList.remove('error'), 300);
            return;
          }
          this.value = lastChar;
          const idx = parseInt(this.dataset.index, 10);
          if (idx < BOX_COUNT - 1) {
            inputEls[idx + 1].focus();
          }
        }
        updateSubmitButton();
      });

      inp.addEventListener('keydown', function (e) {
        const idx = parseInt(this.dataset.index, 10);
        if (e.key === 'Backspace' && this.value.length === 0 && idx > 0) {
          inputEls[idx - 1].focus();
        }
      });

      inp.addEventListener('paste', function (e) {
        e.preventDefault();
      });
    }

    resetGame();
  }

  // init only when game UI elements exist (skip for test page)
  if (submitBtn) {
    init();
  }

  return {
    checkGuess,
    isWon,
    generateSecret,
    getSecret: () => secret,
    resetGame,
    MIN_DIGIT,
    MAX_DIGIT,
    MAX_SCORE,
    BOX_COUNT,
    rand,
  };
})();
