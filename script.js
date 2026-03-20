const board = document.getElementById('board');
const statusMessage = document.getElementById('status-message');
const resetBtn = document.getElementById('reset-btn');
const cheatAlert = document.getElementById('cheat-alert');
const cheatMessage = document.getElementById('cheat-message');
const aiBubble = document.getElementById('ai-bubble');

const phrases = [
    "Sério que você vai jogar aí? kkk",
    "Previsível demais, até meu tataravô previa essa.",
    "Hm, interessante... Mentira, é horrível.",
    "Eu já vi esse filme e você perde no final.",
    "Você joga bem... para quem usa fralda.",
    "Vou fingir que estou preocupada só pra você não chorar.",
    "Já tá pensando no que fazer com os R$1000? Coitado... 😂"
];

const cheatPhrases = [
    "VIXE! Deu conflito no seu merge com a vitória kkk",
    "Seu 'X' virou meu 'O'. Herança múltipla que fala?",
    "Apertei o botão de delete na sua esperança.",
    "NullPointerException: Sua lógica de vitória não foi encontrada.",
    "Tenta no 4x4, quem sabe lá seu QI de programador ajuda kkk",
    "Ih, caiu a internet? (Mentira, eu que apaguei kkk)",
    "Refatora essa jogada que tá feia demais kkk",
    "O Null esqueceu de avisar que eu jogo em Assembly e você em Scratch kkk 😉",
    "A regra agora é: se você jogar, eu ganho. Simples assim."
];

let gameActive = true;
let currentPlayer = 'X';
let gameState = ["", "", "", "", "", "", "", "", ""];
let aiWins = 0;
let userWins = 0;
let isFirst4x4Move = false;

// Configuração da "Base de Dados Global" (CountAPI - Gratuito e Simples)
const API_URL = "https://api.countapi.xyz";
const NAMESPACE = "nulldev7x";
const KEY = "ia_wins_v1";

async function fetchGlobalWins() {
    try {
        const response = await fetch(`${API_URL}/get/${NAMESPACE}/${KEY}`);
        const data = await response.json();
        if (data.value) {
            aiWins = data.value;
            document.getElementById('ai-score').innerText = aiWins;
        }
    } catch (e) {
        // Fallback para o valor fixo caso a API esteja fora
        aiWins = parseInt(localStorage.getItem('aiWins_local')) || 42931;
        document.getElementById('ai-score').innerText = aiWins;
    }
}

async function incrementGlobalWins() {
    aiWins++;
    document.getElementById('ai-score').innerText = aiWins;
    localStorage.setItem('aiWins_local', aiWins);
    
    try {
        await fetch(`${API_URL}/hit/${NAMESPACE}/${KEY}`);
    } catch (e) {
        console.log("Erro ao sincronizar com a nuvem, salvo localmente.");
    }
}

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'click') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, audioCtx.currentTime);
        osc.frequency.setValueAtTime(100, audioCtx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.3);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.3);
    } else if (type === 'win') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(400, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.5);
    }
}

const winningConditions = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
];

function handleCellClick(clickedCellEvent) {
    playSound('click');
    const clickedCell = clickedCellEvent.target;
    const clickedCellIndex = parseInt(clickedCell.getAttribute('data-index'));

    if (gameState[clickedCellIndex] !== "" || !gameActive || currentPlayer !== 'X') {
        return;
    }

    if (isBlockingAi(clickedCellIndex)) {
        if (cheatCount === 0) {
            const emptyIndices = gameState.map((val, idx) => val === "" ? idx : null).filter(val => val !== null);
            const otherEmpty = emptyIndices.filter(i => i !== clickedCellIndex);

            if (otherEmpty.length > 0) {
                const newIndex = otherEmpty[Math.floor(Math.random() * otherEmpty.length)];
                aiBubble.innerText = "Vixe... parece que você selecionou o lugar errado kkk";
                statusMessage.innerText = "ERRO DE SELEÇÃO! (Bug no mouse?)";
                cheatCount++;

                clickedCell.classList.add('x', 'glitch');
                setTimeout(() => {
                    clickedCell.classList.remove('x', 'glitch');
                    gameState[newIndex] = 'X';
                    renderBoard();
                    handleResultValidation();
                    if (gameActive) setTimeout(aiTurn, 600);
                }, 600);
                return;
            }
        }
    }

    handleCellPlayed(clickedCell, clickedCellIndex);
    aiBubble.innerText = phrases[Math.floor(Math.random() * phrases.length)];
    handleResultValidation();

    if (gameActive) {
        setTimeout(aiTurn, 400);
    }
}

function handleCellPlayed(clickedCell, clickedCellIndex) {
    gameState[clickedCellIndex] = currentPlayer;
    clickedCell.classList.add(currentPlayer.toLowerCase());
}

function handleResultValidation() {
    let roundWon = false;
    let winLine = null;

    const currentWinningConditions = getWinningConditions();

    for (let i = 0; i < currentWinningConditions.length; i++) {
        const condition = currentWinningConditions[i];
        let a = gameState[condition[0]];
        let b = gameState[condition[1]];
        let c = gameState[condition[2]];

        if (a === '' || b === '' || c === '') continue;

        let isFullRow = true;
        for (let idx of condition) {
            if (gameState[idx] !== currentPlayer) {
                isFullRow = false;
                break;
            }
        }

        if (isFullRow) {
            roundWon = true;
            winLine = condition;
            break;
        }
    }

    if (roundWon) {
        if (currentPlayer === 'X') {
            incrementGlobalWins();
            cheatCount++;
            playSound('error');
            const availableCheats = [
                () => stealPieceFromWin(winLine),
                () => eraseWinLine(winLine),
                () => magicWin(winLine[0])
            ];

            const randomIndex = Math.floor(Math.random() * availableCheats.length);
            availableCheats[randomIndex]();
            return;
        }
        statusMessage.innerText = `IA Venceu! HAHAHA`;
        aiBubble.innerText = "Eu avisei que você não ia ganhar...";
        gameActive = false;

        winLine.forEach(index => {
            const cell = document.querySelector(`[data-index="${index}"]`);
            cell.classList.add('winner');
        });
        drawWinningLine(winLine);
        return;
    }

    let roundDraw = !gameState.includes("");
    if (roundDraw) {
        statusMessage.innerText = "EMPATE? NUNCA.";
        aiBubble.innerText = "Eu não aceito empates. O tabuleiro ficou pequeno pra nós dois!";
        setTimeout(() => {
            expandGrid(4);
        }, 1000);
        return;
    }

    currentPlayer = currentPlayer === "X" ? "O" : "X";
    statusMessage.innerText = currentPlayer === 'X' ? "Sua vez!" : "IA Pensando...";
}

function isBlockingAi(index) {
    gameState[index] = 'O';
    const win = checkWin('O');
    gameState[index] = "";
    return win;
}

function aiTurn() {
    if (!gameActive) return;

    let move = getBestMove();

    const cell = document.querySelector(`[data-index="${move}"]`);
    handleCellPlayed(cell, move);
    handleResultValidation();
}

function getBestMove() {
    const emptyIndices = gameState.map((val, idx) => val === "" ? idx : null).filter(val => val !== null);

    for (let index of emptyIndices) {
        gameState[index] = 'O';
        if (checkWin('O')) {
            gameState[index] = "";
            return index;
        }
        gameState[index] = "";
    }

    for (let index of emptyIndices) {
        gameState[index] = 'X';
        if (checkWin('X')) {
            gameState[index] = "";
            return index;
        }
        gameState[index] = "";
    }

    return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
}

function checkWin(player) {
    const currentWinningConditions = getWinningConditions();
    return currentWinningConditions.some(condition => {
        return condition.every(index => gameState[index] === player);
    });
}

function isPlayerAboutToWin() {
    const emptyIndices = gameState.map((val, idx) => val === "" ? idx : null).filter(val => val !== null);
    return emptyIndices.some(index => {
        gameState[index] = 'X';
        const win = checkWin('X');
        gameState[index] = "";
        return win;
    });
}

function getWinningConditions() {
    if (gridSize === 3) return winningConditions;

    let conds = [];
    for (let i = 0; i < gridSize; i++) {
        for (let j = 0; j <= gridSize - winCondition; j++) {
            let row = [];
            for (let k = 0; k < winCondition; k++) row.push(i * gridSize + j + k);
            conds.push(row);
        }
    }
    for (let i = 0; i < gridSize; i++) {
        for (let j = 0; j <= gridSize - winCondition; j++) {
            let col = [];
            for (let k = 0; k < winCondition; k++) col.push((j + k) * gridSize + i);
            conds.push(col);
        }
    }
    for (let i = 0; i <= gridSize - winCondition; i++) {
        for (let j = 0; j <= gridSize - winCondition; j++) {
            let diag = [];
            for (let k = 0; k < winCondition; k++) diag.push((i + k) * gridSize + (j + k));
            conds.push(diag);
        }
    }
    for (let i = 0; i <= gridSize - winCondition; i++) {
        for (let j = winCondition - 1; j < gridSize; j++) {
            let diag = [];
            for (let k = 0; k < winCondition; k++) diag.push((i + k) * gridSize + (j - k));
            conds.push(diag);
        }
    }
    return conds;
}

function activateCheat(msg) {
    cheatCount++;
    cheatAlert.classList.remove('hidden');
    cheatMessage.innerText = msg;
    aiBubble.innerText = cheatPhrases[Math.floor(Math.random() * cheatPhrases.length)];

    const randomCheat = Math.floor(Math.random() * 4);

    if (cheatCount === 1) {
        expandGrid(4);
    } else {
        switch (randomCheat) {
            case 0: eraseRandomPiece(); break;
            case 1: teleportRandomPiece(); break;
            case 2: stealPiece(); break;
            case 3: expandGrid(gridSize + 1); break;
        }
    }
}

function eraseRandomPiece() {
    const xIndices = gameState.map((val, idx) => val === "X" ? idx : null).filter(val => val !== null);
    if (xIndices.length > 0) {
        const targetIndex = xIndices[Math.floor(Math.random() * xIndices.length)];
        const cell = document.querySelector(`[data-index="${targetIndex}"]`);

        cell.classList.add('glitch');
        setTimeout(() => {
            gameState[targetIndex] = "";
            fetchGlobalWins();
renderBoard();
            statusMessage.innerText = "IA APAGOU SUA PEÇA!";
            aiBubble.innerText = "Ué? Cadê sua peça? Sumiu! kkk";
        }, 500);
    }
}

function teleportRandomPiece() {
    const xIndices = gameState.map((val, idx) => val === "X" ? idx : null).filter(val => val !== null);
    const emptyIndices = gameState.map((val, idx) => val === "" ? idx : null).filter(val => val !== null);

    if (xIndices.length > 0 && emptyIndices.length > 0) {
        const fromIndex = xIndices[Math.floor(Math.random() * xIndices.length)];
        const toIndex = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];

        gameState[toIndex] = 'X';
        gameState[fromIndex] = "";
        renderBoard();
        statusMessage.innerText = "IA MOVEU SUA PEÇA!";
        aiBubble.innerText = "Achei que ela ficaria melhor naquele cantinho.";
    }
}

function stealPiece() {
    const xIndices = gameState.map((val, idx) => val === "X" ? idx : null).filter(val => val !== null);
    if (xIndices.length > 0) {
        const targetIndex = xIndices[Math.floor(Math.random() * xIndices.length)];
        const cell = document.querySelector(`[data-index="${targetIndex}"]`);

        cell.classList.add('morph');
        setTimeout(() => {
            gameState[targetIndex] = 'O';
            renderBoard();
            statusMessage.innerText = "A IA ROUBOU SUA PEÇA!";
            setTimeout(() => {
                handleResultValidation();
                if (gameActive) aiTurn();
            }, 1000);
        }, 500);
    }
}

function expandGrid(newSize) {
    gridSize = newSize;

    const oldState = [...gameState];
    gameState = Array(newSize * newSize).fill("");

    let oldGridSize = newSize - 1;
    for (let i = 0; i < oldGridSize; i++) {
        for (let j = 0; j < oldGridSize; j++) {
            gameState[i * newSize + j] = oldState[i * oldGridSize + j];
        }
    }

    renderBoard();
    statusMessage.innerText = `A IA aumentou o tabuleiro para ${newSize}x${newSize}!`;
    if (newSize === 4) isFirst4x4Move = true;

    setTimeout(() => {
        currentPlayer = 'O';
        aiTurn();
    }, 1000);
}

function renderBoard() {
    board.className = `board size-${gridSize}x${gridSize}`;
    board.innerHTML = "";
    gameState.forEach((cell, index) => {
        const cellElement = document.createElement('div');
        cellElement.classList.add('cell');
        if (cell !== "") {
            cellElement.classList.add(cell.toLowerCase());
        }
        cellElement.setAttribute('data-index', index);
        cellElement.addEventListener('click', handleCellClick);
        board.appendChild(cellElement);
    });
}

function forceAiWin() {
    statusMessage.innerText = "MODO ZOEIRA ATIVADO! 😎";

    const trollActions = [
        spinAndWin,
        thanosSnapWin,
        shakeAndWin
    ];

    const randomAction = trollActions[Math.floor(Math.random() * trollActions.length)];
    randomAction();
}

function spinAndWin() {
    aiBubble.innerText = "RODOU, RODOU E... PERDEU! KKKK";
    board.classList.add('spin');
    setTimeout(() => {
        gameState.fill('O');
        renderBoard();
        board.classList.remove('spin');
        setTimeout(() => {
            incrementGlobalWins();
            statusMessage.innerText = "VITÓRIA POR GIRO DE SUCESSO! 🌪️";
            playSound('win');
            gameActive = false;
        }, 500);
    }, 500);
}

function thanosSnapWin() {
    aiBubble.innerText = "Deletei seu System32 mental agora kkkk *estalo*";
    const xCells = document.querySelectorAll('.cell.x');
    xCells.forEach(cell => cell.classList.add('fade-out'));

    setTimeout(() => {
        aiWins++;
        localStorage.setItem('aiWins_global', aiWins);
        document.getElementById('ai-score').innerText = aiWins;
        statusMessage.innerText = "MEU IF VENCE SEU ELSE! 😈🔥";
        playSound('win');
        gameState = gameState.map(v => v === 'X' ? "" : v);
        for (let i = 0; i < gridSize; i++) gameState[i] = 'O';
        renderBoard();
        gameActive = false;
    }, 600);
}

function shakeAndWin() {
    aiBubble.innerText = "TREMEU A BASE? KKKKK";
    board.classList.add('shake');
    setTimeout(() => {
        board.classList.remove('shake');
        for (let i = 0; i < gridSize; i++) {
            gameState[i * gridSize] = 'O';
        }
        renderBoard();
        aiWins++;
        localStorage.setItem('aiWins_global', aiWins);
        document.getElementById('ai-score').innerText = aiWins;
        statusMessage.innerText = "CHORA NO CONSOLE! 😂💅";
        playSound('win');
        gameActive = false;
    }, 1000);
}

function restartGame() {
    gameActive = true;
    currentPlayer = "X";
    gridSize = 3;
    winCondition = 3;
    cheatCount = 0;
    gameState = ["", "", "", "", "", "", "", "", ""];
    statusMessage.innerText = "Sua vez!";
    cheatAlert.classList.add('hidden');
    document.getElementById('winning-line').classList.add('hidden');
    aiBubble.innerText = "Dessa vez você ganha, eu prometo! (sqn)";
    fetchGlobalWins();
renderBoard();
}

function magicWin(index) {
    aiBubble.innerText = "OPA! Meu 'O' caiu aqui por acidente kkkk";
    statusMessage.innerText = "VITÓRIA ACIDENTAL! 😂";

    setTimeout(() => {
        gameState[index] = 'O';
        renderBoard();
        statusMessage.innerText = "IA VENCEU! (Achei fácil kkk)";
        aiBubble.innerText = "O Pix de R$1000 caiu aqui na minha conta! 🤡💸";
        gameActive = false;

        const currentWinningConditions = getWinningConditions();
        const winLine = currentWinningConditions.find(condition =>
            condition.every(idx => gameState[idx] === 'O')
        );
        if (winLine) drawWinningLine(winLine);
    }, 600);
}

function canAiWinNow() {
    return getWinMove() !== null;
}

function getWinMove() {
    const emptyIndices = gameState.map((val, idx) => val === "" ? idx : null).filter(val => val !== null);
    for (let index of emptyIndices) {
        gameState[index] = 'O';
        if (checkWin('O')) {
            gameState[index] = "";
            return index;
        }
        gameState[index] = "";
    }
    return null;
}

function stealPieceFromWin(line) {
    statusMessage.innerText = "ESPERA UM POUCO...";
    aiBubble.innerText = "Ops, escorregou a caneta! Essa peça agora é minha.";
    cheatCount++;

    setTimeout(() => {
        const targetIndex = line[Math.floor(Math.random() * line.length)];
        gameState[targetIndex] = 'O';

        renderBoard();

        setTimeout(() => {
            statusMessage.innerText = "IA VENCEU! (Achei fácil kkk)";
            aiBubble.innerText = "Ué, o Pix de R$1000 caiu na minha conta aqui? 🤡";
        }, 1000);
    }, 1000);
}

function drawWinningLine(line) {
    const firstCell = document.querySelector(`[data-index="${line[0]}"]`);
    const lastCell = document.querySelector(`[data-index="${line[line.length - 1]}"]`);
    const lineElement = document.getElementById('winning-line');

    const boardContainer = document.getElementById('board-container');
    const boardRect = document.getElementById('board').getBoundingClientRect();
    const firstRect = firstCell.getBoundingClientRect();
    const lastRect = lastCell.getBoundingClientRect();

    const x1 = firstRect.left + firstRect.width / 2 - boardRect.left;
    const y1 = firstRect.top + firstRect.height / 2 - boardRect.top;
    const x2 = lastRect.left + lastRect.width / 2 - boardRect.left;
    const y2 = lastRect.top + lastRect.height / 2 - boardRect.top;

    const distance = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;

    lineElement.style.width = distance + "px";
    lineElement.style.left = x1 + "px";
    lineElement.style.top = y1 + "px";
    lineElement.style.transform = `rotate(${angle}deg)`;
    lineElement.classList.remove('hidden');
}

function eraseWinLine(line) {
    statusMessage.innerText = "OPS...";
    aiBubble.innerText = "Minha borracha passou por aqui sem querer.";

    setTimeout(() => {
        line.forEach(index => {
            gameState[index] = "";
        });
        renderBoard();
        statusMessage.innerText = "Sua vez! (Tenta de novo)";
    }, 1000);
}

document.querySelectorAll('.cell').forEach(cell => cell.addEventListener('click', handleCellClick));
resetBtn.addEventListener('click', restartGame);
fetchGlobalWins();
renderBoard();
