const checkBtn = document.getElementById('check-btn');
    if (checkBtn) checkBtn.onclick = function() {
        const resultDiv = document.getElementById('result');
        if (!isComplete(puzzle)) {
            resultDiv.innerHTML = '<span class="fw-bold text-danger">⚠️ Fill all cells!</span>';
            resultDiv.className = 'mt-2 text-danger';
            return;
        }
        if (isValidSudoku(puzzle)) {
            resultDiv.innerHTML = '<span class="fw-bold text-success">🎉 Congratulations! You solved the puzzle!</span>';
            resultDiv.className = 'mt-2 text-success';
            updateBestTime(document.getElementById('difficulty').value);
            clearInterval(timerInterval);
        } else {
            resultDiv.innerHTML = '<span class="fw-bold text-danger">❌ Incorrect solution. Please check your entries!';
            resultDiv.className = 'mt-2 text-danger';
        }
    };
const PUZZLES = {
    easy: [
        [
            [5,3,0,0,7,0,0,0,0],
            [6,0,0,1,9,5,0,0,0],
            [0,9,8,0,0,0,0,6,0],
            [8,0,0,0,6,0,0,0,3],
            [4,0,0,8,0,3,0,0,1],
            [7,0,0,0,2,0,0,0,6],
            [0,6,0,0,0,0,2,8,0],
            [0,0,0,4,1,9,0,0,5],
            [0,0,0,0,8,0,0,7,9]
        ]
    ],
    medium: [
        [
            [0,0,0,0,0,0,2,0,0],
            [0,8,0,0,0,7,0,9,0],
            [6,0,2,0,0,0,5,0,0],
            [0,7,0,0,6,0,0,0,0],
            [0,0,0,9,0,1,0,0,0],
            [0,0,0,0,2,0,0,4,0],
            [0,0,5,0,0,0,6,0,3],
            [0,9,0,4,0,0,0,7,0],
            [0,0,6,0,0,0,0,0,0]
        ]
    ],
    hard: [
        [
            [0,0,0,0,0,0,0,1,2],
            [0,0,0,0,0,7,0,0,0],
            [0,0,1,0,9,0,0,0,0],
            [0,0,0,0,0,0,0,0,0],
            [0,0,0,5,0,9,0,0,0],
            [0,0,0,0,0,0,4,0,0],
            [0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0]
        ]
    ]
};

let puzzle = [];
let fixedCells = [];
let solution = [];
let timerInterval = null;
let secondsElapsed = 0;
let bestTimes = { easy: null, medium: null, hard: null };
let undoStack = [];
let redoStack = [];
let hintCount = 0;
let timerStarted = false;

function deepCopy(arr) {
    return arr.map(row => row.slice());
}

function loadPuzzle() {
    const difficulty = document.getElementById('difficulty')?.value || 'easy';
    const puzzles = PUZZLES[difficulty];
    puzzle = deepCopy(puzzles[Math.floor(Math.random() * puzzles.length)]);
    fixedCells = puzzle.map(row => row.map(cell => cell !== 0));
    solution = solveSudoku(deepCopy(puzzle));
    undoStack = [];
    redoStack = [];
    secondsElapsed = 0;
    hintCount = 0;
    timerStarted = false;
    updateTimer();
    renderBoard();
    document.getElementById('result').textContent = '';
    document.getElementById('timer').textContent = '00:00';
    document.getElementById('best-time').textContent = bestTimes[difficulty] ? bestTimes[difficulty] : '--:--';
    clearInterval(timerInterval);
}

function renderBoard() {
    const board = document.getElementById('sudoku-board');
    board.innerHTML = '';
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const input = document.createElement('input');
            input.type = 'text';
            input.maxLength = 1;
            input.className = 'sudoku-cell form-control';
            if (c % 3 === 0) input.classList.add('block-left');
            if (r % 3 === 0) input.classList.add('block-top');
            if (c === 8) input.classList.add('block-right');
            if (r === 8) input.classList.add('block-bottom');

            if (fixedCells[r][c]) {
                input.value = puzzle[r][c];
                input.disabled = true;
                input.classList.add('fixed');
            } else {
                input.value = puzzle[r][c] ? puzzle[r][c] : '';
                input.addEventListener('input', (e) => {
                    let val = e.target.value.replace(/[^1-9]/g, '');
                    e.target.value = val;
                    if (!val.match(/^[1-9]?$/)) {
                        e.target.value = '';
                        return;
                    }
                    if (!timerStarted && val) {
                        timerStarted = true;
                        timerInterval = setInterval(() => {
                            secondsElapsed++;
                            updateTimer();
                        }, 1000);
                    }
                    // Only push to undoStack if value actually changes
                    const prevVal = puzzle[r][c];
                    const nextVal = val ? parseInt(val) : 0;
                    if (prevVal !== nextVal) {
                        undoStack.push({ r, c, prev: prevVal, next: nextVal });
                        redoStack = [];
                    }
                    puzzle[r][c] = nextVal;
                    highlightErrors();
                });
            }
            input.addEventListener('focus', () => input.select());
            board.appendChild(input);
        }
    }
    highlightErrors();
}
function highlightErrors() {
    const board = document.getElementById('sudoku-board');
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const idx = r * 9 + c;
            const input = board.children[idx];
            if (!fixedCells[r][c] && puzzle[r][c] !== 0 && !isCellValid(r, c, puzzle[r][c])) {
                input.classList.add('error');
            } else {
                input.classList.remove('error');
            }
        }
    }
}

function isCellValid(row, col, val) {
    for (let c = 0; c < 9; c++) if (c !== col && puzzle[row][c] === val) return false;
    for (let r = 0; r < 9; r++) if (r !== row && puzzle[r][col] === val) return false;
    let br = Math.floor(row / 3) * 3, bc = Math.floor(col / 3) * 3;
    for (let r = br; r < br + 3; r++) for (let c = bc; c < bc + 3; c++) if ((r !== row || c !== col) && puzzle[r][c] === val) return false;
    return true;
}
function updateTimer() {
    const min = String(Math.floor(secondsElapsed / 60)).padStart(2, '0');
    const sec = String(secondsElapsed % 60).padStart(2, '0');
    document.getElementById('timer').textContent = `${min}:${sec}`;
}
function updateBestTime(difficulty) {
    if (!bestTimes[difficulty] || secondsElapsed < bestTimes[difficulty]) {
        bestTimes[difficulty] = secondsElapsed;
        localStorage.setItem('sudoku-best-' + difficulty, secondsElapsed);
        const min = String(Math.floor(secondsElapsed / 60)).padStart(2, '0');
        const sec = String(secondsElapsed % 60).padStart(2, '0');
        document.getElementById('best-time').textContent = `${min}:${sec}`;
    }
}
function solveSudoku(board) {
    function isSafe(r, c, n) {
        for (let i = 0; i < 9; i++) {
            if (board[r][i] === n || board[i][c] === n) return false;
        }
        let br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
        for (let i = br; i < br + 3; i++) for (let j = bc; j < bc + 3; j++) if (board[i][j] === n) return false;
        return true;
    }
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (board[r][c] === 0) {
                for (let n = 1; n <= 9; n++) {
                    if (isSafe(r, c, n)) {
                        board[r][c] = n;
                        if (solveSudoku(board)) return board;
                        board[r][c] = 0;
                    }
                }
                return false;
            }
        }
    }
    return board;
}

function isValidSudoku(board) {
    for (let i = 0; i < 9; i++) {
        let row = new Set(), col = new Set(), block = new Set();
        for (let j = 0; j < 9; j++) {
            if (board[i][j] !== 0) {
                if (row.has(board[i][j])) return false;
                row.add(board[i][j]);
            }
            if (board[j][i] !== 0) {
                if (col.has(board[j][i])) return false;
                col.add(board[j][i]);
            }
            let br = 3 * Math.floor(i / 3) + Math.floor(j / 3);
            let bc = 3 * (i % 3) + (j % 3);
            if (board[br][bc] !== 0) {
                if (block.has(board[br][bc])) return false;
                block.add(board[br][bc]);
            }
        }
    }
    return true;
}

function isComplete(board) {
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (board[r][c] === 0) return false;
        }
    }
    return true;
}

document.getElementById('hint-btn').onclick = function() {
    if (hintCount >= 5) {
        document.getElementById('result').textContent = 'No more hints allowed this round!';
        return;
    }
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (!fixedCells[r][c] && puzzle[r][c] === 0 && solution && solution[r][c]) {
                puzzle[r][c] = solution[r][c];
                hintCount++;
                renderBoard();
                return;
            }
        }
    }
    updateBestTime(document.getElementById('difficulty').value);
};

window.onload = function() {
    ['easy','medium','hard'].forEach(d => {
        const t = localStorage.getItem('sudoku-best-' + d);
        if (t) bestTimes[d] = t;
    });
    const newBtn = document.getElementById('new-btn');
    if (newBtn) newBtn.onclick = loadPuzzle;
    const diffSel = document.getElementById('difficulty');
    if (diffSel) diffSel.onchange = loadPuzzle;
    const hintBtn = document.getElementById('hint-btn');
    if (hintBtn) hintBtn.onclick = function() {
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                if (!fixedCells[r][c] && puzzle[r][c] === 0 && solution && solution[r][c]) {
                    puzzle[r][c] = solution[r][c];
                    renderBoard();
                    return;
                }
            }
        }
    };
    const undoBtn = document.getElementById('undo-btn');
    if (undoBtn) undoBtn.onclick = function() {
        if (undoStack.length === 0) return;
        const last = undoStack.pop();
        puzzle[last.r][last.c] = last.prev;
        redoStack.push(last);
        renderBoard();
    };
    const redoBtn = document.getElementById('redo-btn');
    if (redoBtn) redoBtn.onclick = function() {
        if (redoStack.length === 0) return;
        const last = redoStack.pop();
        puzzle[last.r][last.c] = last.next;
        undoStack.push(last);
        renderBoard();
    };
    const darkBtn = document.getElementById('darkmode-btn');
    if (darkBtn) darkBtn.onclick = function() {
        document.body.classList.toggle('dark-mode');
    };
    loadPuzzle();
};
