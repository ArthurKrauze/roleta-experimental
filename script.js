// ---------- DADOS ----------
const prizes = [
    { name: "MINI GELADEIRA", quantity: 1, priority: 1, remaining: 1 },
    { name: "MALA DE VIAGEM", quantity: 1, priority: 1, remaining: 1 },
    { name: "PIPOQUEIRA", quantity: 1, priority: 1, remaining: 1 },
    { name: "BOLA OFICIAL", quantity: 1, priority: 1, remaining: 1 },
    { name: "ABRIDOR DE VINHO", quantity: 1, priority: 1, remaining: 1 },
    { name: "COPO TÉRMICO", quantity: 2, priority: 1, remaining: 2 },
    { name: "KIT CANETA", quantity: 2, priority: 2, remaining: 2 },
    { name: "MOLESKINE", quantity: 3, priority: 2, remaining: 3 },
    { name: "BONÉS", quantity: 2, priority: 2, remaining: 2 },
    { name: "KIT MINI GARRAFAS", quantity: 3, priority: 2, remaining: 3 },
    { name: "TENTE OUTRA VEZ", quantity: 3, priority: 2, remaining: 3 },
    { name: "NÃO FOI DESTA VEZ", quantity: 3, priority: 2, remaining: 3 }
];

// ---------- ESTADO ----------
let winners = [];
let isSpinning = false;
let currentRotation = 0;

// ---------- DOM ----------
const wheel = document.getElementById('wheel');
const spinButton = document.getElementById('spinButton');
const brokerCode = document.getElementById('brokerCode');
const participantName = document.getElementById('participantName');
const resultDisplay = document.getElementById('resultDisplay');
const prizeResult = document.getElementById('prizeResult');
const winnerResult = document.getElementById('winnerResult');
const brokerResult = document.getElementById('brokerResult');
const winnersList = document.getElementById('winnersList');
const clearButton = document.getElementById('clearButton');

// 🔊 Sons (coloque tick.mp3 e win.mp3 na mesma pasta)
const tickSound = new Audio('audio.mp3');
const winSound = new Audio('win.mp3');

// ---------- HELPERS ----------
function getAvailablePrizes() {  
    let available = prizes.filter(p => p.priority === 1 && p.remaining > 0);
    if (available.length === 0) available = prizes.filter(p => p.priority === 2 && p.remaining > 0);
    return available;
}

// ---------- RENDER DA ROLETA ----------
function createWheel() {
    const availablePrizes = getAvailablePrizes();
    wheel.innerHTML = ''; // limpa


    if (availablePrizes.length === 0) {
        wheel.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;background:#6b7280;color:white;font-weight:bold;">SORTEIOS ENCERRADOS</div>`;
        return;
    }

    const segmentCount = 12;
    const segmentAngle = 360 / segmentCount;
    const colors = ['#dc2626', '#ffffff'];

    // Cria o conic-gradient (fatias coloridas)
    const gradParts = [];
    for (let i = 0; i < segmentCount; i++) {
        const start = i * segmentAngle;
        const end = (i + 1) * segmentAngle;
        gradParts.push(`${colors[i % 2]} ${start}deg ${end}deg`);
    }
    wheel.style.background = `conic-gradient(${gradParts.join(',')})`;

    // calcula o raio para posicionar as labels (texto)
    const rect = wheel.getBoundingClientRect();
    const radius = rect.width / 2; // ou rect.height / 2


    // cria labels
for (let i = 0; i < segmentCount; i++) {
    const prize = availablePrizes[i % availablePrizes.length];
    const angleCenter = i * segmentAngle + segmentAngle / 2;

    const label = document.createElement('div');
    label.className = 'segment-label';

    // Posiciona o label como um raio saindo do centro
    label.style.position = 'absolute';
    label.style.left = '50%';
    label.style.top = '50%';
    label.style.transformOrigin = '0 0';
    label.style.transform = `
        rotate(${angleCenter}deg)
        translate(${radius - 150}px, 0)

    `;

    label.innerHTML = `<span class="label-text">${prize.name}</span>`;
    wheel.appendChild(label);
}


}


// ---------- VALIDAÇÃO ----------
function validateFields() {
    const code = brokerCode.value.trim();
    const name = participantName.value.trim();
    const isValid = code !== '' && name !== '' && code.length <= 6 && !isNaN(code);
    spinButton.disabled = !isValid || isSpinning;
}

// ---------- GIRO ----------
function spinWheel() {
    if (isSpinning) return;

    const availablePrizes = getAvailablePrizes();
    if (availablePrizes.length === 0) {
        alert('Todos os prêmios já foram sorteados!');
        return;
    }

    isSpinning = true;
    spinButton.disabled = true;
    resultDisplay.classList.remove('show');

    const selectedPrize = availablePrizes[Math.floor(Math.random() * availablePrizes.length)];

    // efeito de som "tick" enquanto gira
    let tickInterval = setInterval(() => {
        try {
            tickSound.currentTime = 0;
            tickSound.play().catch(() => {});
        } catch (e) {}
    }, 150);

    // rotação: algumas voltas + ângulo final aleatório
    const spins = 5 + Math.random() * 3; // 5-8 voltas
    const finalAngle = Math.floor(Math.random() * 360);
    currentRotation += spins * 360 + finalAngle;

    // aplica a rotação (transição definida no CSS)
    wheel.style.transform = `rotate(${currentRotation}deg)`;
    
    tickSound.pause();
    tickSound.currentTime = 0;

    // quando terminar (tempo condizente com sua animação CSS - por padrão 5s)
    setTimeout(() => {
        clearInterval(tickInterval);
        try { winSound.play().catch(() => {}); } catch (e) {}
        showResult(selectedPrize);
        updatePrizeQuantity(selectedPrize);
        addWinner(selectedPrize);
        clearFields();
        createWheel(); // recria com prêmios atualizados
        isSpinning = false;
        validateFields();
    }, 5000); // mantenha sincronizado com a duração da transição (5s)
}

// ---------- RESULTADOS E LISTA ----------
function showResult(prize) {
    prizeResult.textContent = `🎉 ${prize.name}`;
    winnerResult.querySelector('strong').textContent = participantName.value;
    brokerResult.querySelector('strong').textContent = brokerCode.value;
    resultDisplay.classList.add('show');
}

function updatePrizeQuantity(selectedPrize) {
    const prize = prizes.find(p => p.name === selectedPrize.name);
    if (prize) prize.remaining = Math.max(0, prize.remaining - 1);
}

function addWinner(prize) {
    winners.unshift({
        name: participantName.value,
        broker: brokerCode.value,
        prize: prize.name,
        timestamp: new Date().toLocaleString('pt-BR')
    });
    updateWinnersList();
}

function updateWinnersList() {
    if (winners.length === 0) {
        winnersList.innerHTML = '<div class="empty-state">Nenhum sorteio realizado ainda</div>';
        return;
    }
    winnersList.innerHTML = winners.map(w =>
        `<div class="winner-item">
            <strong>${w.prize}</strong><br>
            Ganhador: ${w.name} | Corretora: ${w.broker}<br>
            <small>Sorteado em: ${w.timestamp}</small>
        </div>`
    ).join('');
}

function clearFields() {
    brokerCode.value = '';
    participantName.value = '';
}

function clearWinnersList() {
    if (confirm('Tem certeza que deseja limpar toda a lista de premiados?')) {
        winners = [];
        updateWinnersList();
    }
}

// ---------- EVENTOS ----------
brokerCode.addEventListener('input', validateFields);
participantName.addEventListener('input', validateFields);
spinButton.addEventListener('click', spinWheel);
clearButton.addEventListener('click', clearWinnersList);

// ---------- INICIALIZAÇÃO ----------
createWheel();
validateFields();
