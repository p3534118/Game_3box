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
    score += delta;
    scoreEl.textContent = score;
    scoreEl.classList.remove('flash-up', 'flash-down');
    void scoreEl.offsetWidth;
    if (delta > 0) scoreEl.classList.add('flash-up');
    else if (delta < 0) scoreEl.classList.add('flash-down');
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
      box.classList.remove('flipped');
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
          showMessage('win', '🎉 Победа! Вы угадали все числа!');
          submitBtn.classList.add('hidden');
          newGameBtn.classList.remove('hidden');
        } else if (score <= MAX_SCORE) {
          status = 'lost';
          showMessage('lose', '💀 Поражение! Счёт достиг -5.', [...secret]);
          submitBtn.classList.add('hidden');
          newGameBtn.classList.remove('hidden');
        } else {
          status = 'idle';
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
