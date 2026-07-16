'use strict';

/* ================================================================
   ROLETA DE SORTEIOS
   ----------------------------------------------------------------
   Estrutura do arquivo:
     1. Configuração e estado
     2. Referências de DOM
     3. Validação de nomes
     4. Renderização (lista de itens, roleta SVG, histórico)
     5. Áudio (som de giro + som de vitória)
     6. Lógica de giro da roleta
     7. Eventos
   ================================================================ */

/* ---------- 1. CONFIGURAÇÃO E ESTADO ---------- */

const CONFIG = {
  minNameLength: 3,
  maxNameLength: 30,
  minItemsToSpin: 2,
  wheelRadius: 190,
  wheelCenter: 200,
  spinDurationMs: 4400,      // deve bater com a transition do .wheel no CSS
  minFullSpins: 6,
  maxFullSpins: 8,
};

// Paleta de cores das faixas da roleta (tema "carnaval noturno").
const WHEEL_PALETTE = [
  '#7C4DFF', '#FF6B6B', '#F2B134', '#2FB37C',
  '#3AB0FF', '#FF8C42', '#EC4899', '#5B8DEF',
];

// Regex: letras (com acentuação) e espaços apenas.
const NAME_PATTERN = /^[A-Za-zÀ-ÖØ-öø-ÿ ]+$/;

/** @type {{id: string, name: string}[]} */
let items = [];

/** @type {{id: string, name: string, timestamp: string}[]} */
let history = [];

let currentRotation = 0;
let isSpinning = false;
let spinCompletionGuard = false;
let audioContext = null;

/* ---------- 2. REFERÊNCIAS DE DOM ---------- */

const wheelSvg = document.getElementById('wheel');
const spinButton = document.getElementById('spinButton');
const spinButtonLabel = document.getElementById('spinButtonLabel');
const spinHint = document.getElementById('spinHint');

const addForm = document.getElementById('addForm');
const itemInput = document.getElementById('itemInput');
const itemError = document.getElementById('itemError');

const itemList = document.getElementById('itemList');
const itemsEmptyState = document.getElementById('itemsEmptyState');
const itemCount = document.getElementById('itemCount');
const clearItemsButton = document.getElementById('clearItemsButton');

const historyList = document.getElementById('historyList');
const historyEmptyState = document.getElementById('historyEmptyState');
const historyCount = document.getElementById('historyCount');
const clearHistoryButton = document.getElementById('clearHistoryButton');

const ticketOverlay = document.getElementById('ticketOverlay');
const ticketWinnerName = document.getElementById('ticketWinnerName');
const ticketCloseButton = document.getElementById('ticketCloseButton');

const spinAudio = new Audio('audio.mp3');
spinAudio.loop = true;
spinAudio.volume = 0.55;

/* ---------- 3. VALIDAÇÃO DE NOMES ---------- */

/**
 * Valida um nome digitado pelo usuário.
 * @param {string} rawValue
 * @returns {{valid: boolean, value?: string, message?: string}}
 */
function validateName(rawValue) {
  const value = rawValue.trim().replace(/\s+/g, ' ');

  if (value.length === 0) {
    return { valid: false, message: 'Digite um nome antes de adicionar.' };
  }
  if (value.length < CONFIG.minNameLength) {
    return { valid: false, message: `Use pelo menos ${CONFIG.minNameLength} caracteres.` };
  }
  if (value.length > CONFIG.maxNameLength) {
    return { valid: false, message: `Use no máximo ${CONFIG.maxNameLength} caracteres.` };
  }
  if (!NAME_PATTERN.test(value)) {
    return { valid: false, message: 'Use apenas letras e espaços (sem números ou símbolos).' };
  }
  return { valid: true, value };
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/* ---------- 4. RENDERIZAÇÃO ---------- */

function colorForIndex(index, total) {
  let color = WHEEL_PALETTE[index % WHEEL_PALETTE.length];
  // Evita que a última faixa tenha a mesma cor da primeira quando a roleta "fecha o círculo".
  if (total > 1 && index === total - 1 && color === WHEEL_PALETTE[0]) {
    color = WHEEL_PALETTE[1 % WHEEL_PALETTE.length];
  }
  return color;
}

/** Converte um ângulo (0° = topo, sentido horário) em coordenadas cartesianas. */
function polarToCartesian(cx, cy, radius, angleDeg) {
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
  };
}

function fontSizeForCount(n) {
  if (n <= 6) return 17;
  if (n <= 10) return 14;
  if (n <= 16) return 11.5;
  if (n <= 24) return 9.5;
  return 8;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function renderWheel() {
  wheelSvg.innerHTML = '';
  const { wheelCenter: cx, wheelRadius: r } = CONFIG;
  const n = items.length;

  if (n === 0) {
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', cx);
    circle.setAttribute('cy', cx);
    circle.setAttribute('r', r);
    circle.setAttribute('fill', '#2E1A4D');
    wheelSvg.appendChild(circle);

    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', cx);
    text.setAttribute('y', cx);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'middle');
    text.setAttribute('class', 'wheel-placeholder-text');
    text.textContent = 'Adicione itens';
    wheelSvg.appendChild(text);
    return;
  }

  const anglePerSlice = 360 / n;
  const fontSize = fontSizeForCount(n);
  const textRadius = r * 0.64;

  items.forEach((item, i) => {
    const startAngle = i * anglePerSlice;
    const endAngle = startAngle + anglePerSlice;
    const color = colorForIndex(i, n);

    if (n === 1) {
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', cx);
      circle.setAttribute('cy', cx);
      circle.setAttribute('r', r);
      circle.setAttribute('fill', color);
      wheelSvg.appendChild(circle);
    } else {
      const p1 = polarToCartesian(cx, cx, r, startAngle);
      const p2 = polarToCartesian(cx, cx, r, endAngle);
      const largeArcFlag = anglePerSlice > 180 ? 1 : 0;
      const path = document.createElementNS(SVG_NS, 'path');
      const d = [
        `M ${cx} ${cx}`,
        `L ${p1.x} ${p1.y}`,
        `A ${r} ${r} 0 ${largeArcFlag} 1 ${p2.x} ${p2.y}`,
        'Z',
      ].join(' ');
      path.setAttribute('d', d);
      path.setAttribute('fill', color);
      path.setAttribute('stroke', '#fff8ed');
      path.setAttribute('stroke-width', '2');
      wheelSvg.appendChild(path);
    }

    // ---- Rótulo de texto, alinhado radialmente à faixa ----
    const angleCenter = startAngle + anglePerSlice / 2;
    const pos = polarToCartesian(cx, cx, textRadius, angleCenter);
    const svgRotation = angleCenter - 90; // converte para o sistema de rotação do SVG

    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', pos.x);
    text.setAttribute('y', pos.y);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'middle');
    text.setAttribute('font-size', fontSize);
    text.setAttribute('transform', `rotate(${svgRotation} ${pos.x} ${pos.y})`);
    text.setAttribute('class', 'wheel-label');
    text.textContent = item.name;

    // Comprime o texto para não ultrapassar os limites da faixa.
    const sliceWidthAtRadius = 2 * textRadius * Math.sin((anglePerSlice / 2) * (Math.PI / 180)) * 0.82;
    const estimatedTextWidth = item.name.length * fontSize * 0.58;
    if (estimatedTextWidth > sliceWidthAtRadius && sliceWidthAtRadius > 0) {
      text.setAttribute('textLength', sliceWidthAtRadius.toFixed(1));
      text.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }

    wheelSvg.appendChild(text);
  });
}

function renderItemList() {
  itemList.innerHTML = '';
  itemCount.textContent = String(items.length);

  if (items.length === 0) {
    itemList.appendChild(itemsEmptyState);
    return;
  }

  items.forEach((item, index) => {
    const li = document.createElement('li');
    li.className = 'item-row';
    li.dataset.id = item.id;

    const swatch = document.createElement('span');
    swatch.className = 'item-swatch';
    swatch.style.background = colorForIndex(index, items.length);

    const nameSpan = document.createElement('span');
    nameSpan.className = 'item-name';
    nameSpan.textContent = item.name;

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'icon-button';
    editBtn.title = 'Editar';
    editBtn.setAttribute('aria-label', `Editar ${item.name}`);
    editBtn.textContent = '✏️';
    editBtn.addEventListener('click', () => startEditingItem(item.id));

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'icon-button danger';
    removeBtn.title = 'Remover';
    removeBtn.setAttribute('aria-label', `Remover ${item.name}`);
    removeBtn.textContent = '✕';
    removeBtn.addEventListener('click', () => removeItem(item.id));

    li.append(swatch, nameSpan, editBtn, removeBtn);
    itemList.appendChild(li);
  });
}

function startEditingItem(id) {
  const item = items.find((it) => it.id === id);
  if (!item) return;

  const li = itemList.querySelector(`[data-id="${id}"]`);
  if (!li) return;

  li.innerHTML = '';

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'item-edit-input';
  input.value = item.name;
  input.maxLength = CONFIG.maxNameLength;

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'icon-button success';
  saveBtn.title = 'Salvar';
  saveBtn.textContent = '✓';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'icon-button';
  cancelBtn.title = 'Cancelar';
  cancelBtn.textContent = '✕';

  const commit = () => {
    const result = validateName(input.value);
    if (!result.valid) {
      input.classList.add('invalid');
      input.title = result.message;
      input.focus();
      return;
    }
    item.name = result.value;
    renderItemList();
    renderWheel();
  };

  saveBtn.addEventListener('click', commit);
  cancelBtn.addEventListener('click', () => renderItemList());
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); commit(); }
    if (event.key === 'Escape') { event.preventDefault(); renderItemList(); }
  });

  li.append(input, saveBtn, cancelBtn);
  input.focus();
  input.select();
}

function renderHistory() {
  historyList.innerHTML = '';
  historyCount.textContent = String(history.length);

  if (history.length === 0) {
    historyList.appendChild(historyEmptyState);
    return;
  }

  history.forEach((entry) => {
    const li = document.createElement('li');
    li.className = 'history-item';

    const name = document.createElement('span');
    name.className = 'history-item-name';
    name.textContent = entry.name;

    const time = document.createElement('span');
    time.className = 'history-item-time';
    time.textContent = entry.timestamp;

    li.append(name, time);
    historyList.appendChild(li);
  });
}

function updateSpinAvailability() {
  const hasEnoughItems = items.length >= CONFIG.minItemsToSpin;
  spinButton.disabled = !hasEnoughItems || isSpinning;
  spinHint.style.display = hasEnoughItems ? 'none' : 'block';
}

/* ---------- 5. ÁUDIO ---------- */

function ensureAudioContext() {
  if (!audioContext) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioCtx();
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
  return audioContext;
}

/** Toca uma sequência curta de notas ascendentes para celebrar o resultado. */
function playWinChime() {
  const ctx = ensureAudioContext();
  const notes = [523.25, 659.25, 783.99]; // Dó5, Mi5, Sol5
  const noteDuration = 0.16;

  notes.forEach((freq, i) => {
    const startTime = ctx.currentTime + i * noteDuration;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(0.28, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + noteDuration);

    oscillator.connect(gain);
    gain.connect(ctx.destination);

    oscillator.start(startTime);
    oscillator.stop(startTime + noteDuration + 0.02);
  });
}

function startSpinSound() {
  spinAudio.currentTime = 0;
  spinAudio.play().catch(() => { /* autoplay pode ser bloqueado até haver interação — o clique no botão já garante isso */ });
}

function stopSpinSound() {
  spinAudio.pause();
  spinAudio.currentTime = 0;
}

/* ---------- 6. LÓGICA DE GIRO DA ROLETA ---------- */

function spinWheel() {
  if (isSpinning || items.length < CONFIG.minItemsToSpin) return;

  ensureAudioContext(); // precisa ocorrer durante o gesto do usuário (clique)

  isSpinning = true;
  spinCompletionGuard = false;
  spinButton.disabled = true;
  spinButtonLabel.textContent = 'Girando...';
  hideTicket();

  const n = items.length;
  const anglePerSlice = 360 / n;
  const selectedIndex = Math.floor(Math.random() * n);

  // Ângulo (0° = topo, sentido horário) onde o centro da faixa sorteada está,
  // com uma pequena variação aleatória para o resultado não cair sempre no centro exato.
  const sliceCenterAngle = selectedIndex * anglePerSlice + anglePerSlice / 2;
  const jitter = (Math.random() - 0.5) * anglePerSlice * 0.7;
  const desiredFinalAngle = (360 - (sliceCenterAngle + jitter) + 360) % 360;

  const extraSpins = CONFIG.minFullSpins + Math.floor(Math.random() * (CONFIG.maxFullSpins - CONFIG.minFullSpins + 1));
  const currentMod = ((currentRotation % 360) + 360) % 360;
  const deltaToAlign = (desiredFinalAngle - currentMod + 360) % 360;
  const totalDelta = extraSpins * 360 + deltaToAlign;

  currentRotation += totalDelta;
  wheelSvg.style.transform = `rotate(${currentRotation}deg)`;

  startSpinSound();

  const finishOnce = () => {
    if (spinCompletionGuard) return;
    spinCompletionGuard = true;
    wheelSvg.removeEventListener('transitionend', onTransitionEnd);
    clearTimeout(fallbackTimer);
    onSpinComplete(selectedIndex);
  };

  const onTransitionEnd = (event) => {
    if (event.propertyName === 'transform') finishOnce();
  };
  wheelSvg.addEventListener('transitionend', onTransitionEnd);

  // Rede de segurança caso o evento transitionend não dispare (ex.: aba em segundo plano).
  const fallbackTimer = setTimeout(finishOnce, CONFIG.spinDurationMs + 200);
}

function onSpinComplete(selectedIndex) {
  stopSpinSound();
  playWinChime();

  const winner = items[selectedIndex];
  addHistoryEntry(winner.name);
  showTicket(winner.name);

  isSpinning = false;
  spinButtonLabel.textContent = 'Girar roleta';
  updateSpinAvailability();
}

function addHistoryEntry(name) {
  history.unshift({
    id: makeId(),
    name,
    timestamp: new Date().toLocaleString('pt-BR'),
  });
  renderHistory();
}

function showTicket(name) {
  ticketWinnerName.textContent = name;
  ticketOverlay.classList.add('show');
}

function hideTicket() {
  ticketOverlay.classList.remove('show');
}

/* ---------- 7. EVENTOS ---------- */

function addItem(name) {
  items.push({ id: makeId(), name });
  renderItemList();
  renderWheel();
  updateSpinAvailability();
}

function removeItem(id) {
  items = items.filter((item) => item.id !== id);
  renderItemList();
  renderWheel();
  updateSpinAvailability();
}

addForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const result = validateName(itemInput.value);

  if (!result.valid) {
    itemError.textContent = result.message;
    itemInput.classList.add('invalid');
    return;
  }

  itemError.textContent = '';
  itemInput.classList.remove('invalid');
  addItem(result.value);
  itemInput.value = '';
  itemInput.focus();
});

itemInput.addEventListener('input', () => {
  if (itemInput.classList.contains('invalid')) {
    itemInput.classList.remove('invalid');
    itemError.textContent = '';
  }
});

clearItemsButton.addEventListener('click', () => {
  if (items.length === 0) return;
  if (confirm('Tem certeza que deseja remover todos os itens da roleta?')) {
    items = [];
    renderItemList();
    renderWheel();
    updateSpinAvailability();
  }
});

clearHistoryButton.addEventListener('click', () => {
  if (history.length === 0) return;
  if (confirm('Tem certeza que deseja limpar o histórico de sorteios?')) {
    history = [];
    renderHistory();
  }
});

spinButton.addEventListener('click', spinWheel);
ticketCloseButton.addEventListener('click', hideTicket);
ticketOverlay.addEventListener('click', (event) => {
  if (event.target === ticketOverlay) hideTicket();
});

/* ---------- INICIALIZAÇÃO ---------- */

renderWheel();
renderItemList();
renderHistory();
updateSpinAvailability();