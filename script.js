/**
 * Canvas context and DOM elements
 */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('highScore');

/**
 * Game constants
 */
const GRID_SIZE = 20;
const TILE_SIZE = 30; // Adjusted for 600x600 canvas

/**
 * Game variables
 */
let snake = [];
let dx = TILE_SIZE;
let dy = 0;
let food = null;
let cop = null;
let score = 0;
let baseSpeed = 150;
let currentSpeed = baseSpeed;
let gameInterval = null;
let copInterval = null;
let isGameOver = false;

// Powerup states
let activePowerup = null;
let powerupTimeLeft = 0;
let powerupIntervalId = null;
let powerupTimeoutId = null;

// Initialize High Score
let highScore = localStorage.getItem('snakeHighScore') || 0;
highScoreElement.innerText = highScore;

/**
 * Initializes and starts the game.
 */
function initGame() {
    snake = [
        { x: TILE_SIZE * 5, y: TILE_SIZE * 5 },
        { x: TILE_SIZE * 4, y: TILE_SIZE * 5 },
        { x: TILE_SIZE * 3, y: TILE_SIZE * 5 }
    ];
    dx = TILE_SIZE;
    dy = 0;
    score = 0;
    currentSpeed = baseSpeed;
    isGameOver = false;
    scoreElement.innerText = score;

    clearTimeout(powerupTimeoutId);
    clearInterval(powerupIntervalId);
    activePowerup = null;
    powerupTimeLeft = 0;
    updatePowerupUI();

    spawnFood();
    spawnCop();

    if (gameInterval) clearInterval(gameInterval);
    if (copInterval) clearInterval(copInterval);

    gameInterval = setTimeout(gameLoop, currentSpeed);
    copInterval = setInterval(moveCop, 2000);
}

/**
 * The main game loop that updates game state and renders visuals.
 */
function gameLoop() {
    if (isGameOver) return;

    if (hasGameEnded()) {
        endGame();
        return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground();
    
    drawFood();
    drawCop();
    moveSnake();
    drawSnake();

    if (!isGameOver) {
        gameInterval = setTimeout(gameLoop, currentSpeed);
    }
}

/**
 * Draws a clean, simple checkered background.
 */
function drawBackground() {
    for (let row = 0; row < GRID_SIZE; row++) {
        for (let col = 0; col < GRID_SIZE; col++) {
            // Simple flat alternating colors
            ctx.fillStyle = (row + col) % 2 === 0 ? '#dd7891' : '#f78adb';
            ctx.fillRect(col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }
    }
}

/**
 * Ends the game, saves the high score, and stops loops.
 */
function endGame() {
    isGameOver = true;
    clearInterval(copInterval);
    clearTimeout(gameInterval);
    clearTimeout(powerupTimeoutId);
    clearInterval(powerupIntervalId);
    
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('snakeHighScore', highScore);
        highScoreElement.innerText = highScore;
    }

    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.fillStyle = "#ff6b6b";
    ctx.font = "900 45px 'Nunito', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 20);
    
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 26px 'Nunito', sans-serif";
    ctx.fillText(`High Score: ${highScore}`, canvas.width / 2, canvas.height / 2 + 25);
    ctx.font = "800 22px 'Nunito', sans-serif";
    ctx.fillText(`Score: ${score}`, canvas.width / 2, canvas.height / 2 + 60);
}

/**
 * Generates a random coordinate aligned to the grid size.
 * @returns {number} A random multiple of TILE_SIZE.
 */
function randomCoord() {
    return Math.floor(Math.random() * GRID_SIZE) * TILE_SIZE;
}

/**
 * Spawns a new food item of a random type.
 * Normal (red) = 40%, Gold (yellow) = 20%, Slow (blue) = 20%, Fast (orange) = 20%.
 */
function spawnFood() {
    const chance = Math.random();
    let type = 'normal';
    let icon = '\uf5d1'; // fa-apple-alt
    let color = '#ff4757';

    if (chance > 0.8) {
        type = 'gold';
        icon = '\uf005'; // fa-star (Bonus)
        color = '#feca57';
    } else if (chance > 0.6) {
        type = 'slow';
        icon = '\uf2dc'; // fa-snowflake (Slows down)
        color = '#48dbfb';
    } else if (chance > 0.4) {
        type = 'fast';
        icon = '\uf0e7'; // fa-bolt (Speeds up)
        color = '#ff9f43';
    }

    food = {
        x: randomCoord(),
        y: randomCoord(),
        type: type,
        icon: icon,
        color: color
    };

    // Ensure food doesn't spawn on snake
    snake.forEach(part => {
        if (part.x === food.x && part.y === food.y) spawnFood();
    });
}

/**
 * Spawns the Cop enemy away from the snake.
 */
function spawnCop() {
    cop = {
        x: randomCoord(),
        y: randomCoord()
    };
}

/**
 * Intercepts snake hitting walls, itself, or the cop.
 * @returns {boolean} True if the game is over, false otherwise.
 */
function hasGameEnded() {
    const head = snake[0];

    // Wall collision
    const hitLeftWall = head.x < 0;
    const hitRightWall = head.x >= canvas.width;
    const hitTopWall = head.y < 0;
    const hitBottomWall = head.y >= canvas.height;

    // Self collision
    let hitSelf = false;
    for (let i = 1; i < snake.length; i++) {
        if (head.x === snake[i].x && head.y === snake[i].y) {
            hitSelf = true;
        }
    }

    // Cop collision
    const hitCop = cop && (head.x === cop.x && head.y === cop.y);

    return hitLeftWall || hitRightWall || hitTopWall || hitBottomWall || hitSelf || hitCop;
}

/**
 * Moves the snake by creating a new head and updating the array.
 */
function moveSnake() {
    const head = { x: snake[0].x + dx, y: snake[0].y + dy };
    snake.unshift(head);

    // Check food collision
    if (head.x === food.x && head.y === food.y) {
        handleFoodEaten();
        spawnFood();
    } else {
        snake.pop(); // Remove tail if no food eaten
    }
}

/**
 * Applies effects based on the food type eaten.
 */
function handleFoodEaten() {
    if (food.type === 'normal') {
        score += 10;
    } else if (food.type === 'gold') {
        score += 50;
    } else if (food.type === 'slow') {
        score += 10;
        activatePowerup('slow', 5000, 220); // 5s duration, 220ms logic speed
    } else if (food.type === 'fast') {
        score += 10;
        activatePowerup('fast', 5000, 70); // 5s duration, 70ms logic speed
    }
    
    scoreElement.innerText = score;
}

/**
 * Activates a speed modifier powerup.
 * @param {string} type 'slow' or 'fast'
 * @param {number} duration milliseconds
 * @param {number} speed new interval speed
 */
function activatePowerup(type, duration, speed) {
    clearTimeout(powerupTimeoutId);
    clearInterval(powerupIntervalId);
    
    activePowerup = type;
    powerupTimeLeft = duration / 1000;
    currentSpeed = speed;
    updatePowerupUI();

    powerupIntervalId = setInterval(() => {
        powerupTimeLeft--;
        updatePowerupUI();
        if (powerupTimeLeft <= 0) {
            clearInterval(powerupIntervalId);
        }
    }, 1000);

    powerupTimeoutId = setTimeout(() => {
        currentSpeed = baseSpeed;
        activePowerup = null;
        updatePowerupUI();
    }, duration);
}

/**
 * Updates the powerup timer in the UI.
 */
function updatePowerupUI() {
    const el = document.getElementById('powerupDisplay');
    if (!el) return;
    if (activePowerup) {
        const name = activePowerup === 'slow' ? '❄️ SLOW' : '⚡ FAST';
        el.style.color = activePowerup === 'slow' ? '#48dbfb' : '#ff9f43';
        el.innerText = `${name} (${powerupTimeLeft}s)`;
    } else {
        el.innerText = '';
    }
}

/**
 * Moves the cop one tile closer to the snake's head every tick.
 */
function moveCop() {
    if (isGameOver || !cop || snake.length === 0) return;

    const head = snake[0];
    
    // Simplistic AI deciding to move either in X or Y direction explicitly
    const xDiff = head.x - cop.x;
    const yDiff = head.y - cop.y;

    if (Math.abs(xDiff) > Math.abs(yDiff)) {
        cop.x += xDiff > 0 ? TILE_SIZE : -TILE_SIZE;
    } else {
        cop.y += yDiff > 0 ? TILE_SIZE : -TILE_SIZE;
    }

    // Checking collision immediately after cop moves
    if (cop.x === head.x && cop.y === head.y) {
        endGame();
    }
}

/**
 * Draws the cat on the canvas (formerly snake).
 */
function drawSnake() {
    snake.forEach((part, index) => {
        const isHead = index === 0;
        
        // Draw characters larger than TILE_SIZE as requested
        const charDrawSize = TILE_SIZE * 1.3; 
        const offset = (TILE_SIZE - charDrawSize) / 2;
        const centerX = part.x + TILE_SIZE / 2;
        const centerY = part.y + TILE_SIZE / 2;

        // Draw body/head (Cat orange colors)
        ctx.fillStyle = isHead ? '#e67e22' : '#d35400';
        
        if (isHead) {
            // Draw Cat Ears
            ctx.beginPath();
            
            // Adjust ears based on direction
            if (dx === TILE_SIZE || dx === -TILE_SIZE) { // Facing horizontal
                // Top ear
                ctx.moveTo(centerX - 8, centerY - charDrawSize/2);
                ctx.lineTo(centerX - 12, centerY - charDrawSize/2 - 10);
                ctx.lineTo(centerX, centerY - charDrawSize/3);
                
                // Bottom ear
                ctx.moveTo(centerX - 8, centerY + charDrawSize/2);
                ctx.lineTo(centerX - 12, centerY + charDrawSize/2 + 10);
                ctx.lineTo(centerX, centerY + charDrawSize/3);
            } else { // Facing vertical
                // Left ear
                ctx.moveTo(centerX - charDrawSize/2, centerY - 8);
                ctx.lineTo(centerX - charDrawSize/2 - 10, centerY - 12);
                ctx.lineTo(centerX - charDrawSize/3, centerY);
                
                // Right ear
                ctx.moveTo(centerX + charDrawSize/2, centerY - 8);
                ctx.lineTo(centerX + charDrawSize/2 + 10, centerY - 12);
                ctx.lineTo(centerX + charDrawSize/3, centerY);
            }
            ctx.fill();

            // Draw Head
            ctx.beginPath();
            ctx.arc(centerX, centerY, charDrawSize / 1.8, 0, 2 * Math.PI);
            ctx.fill();
        } else {
            // Draw body parts
            ctx.beginPath();
            ctx.roundRect(part.x + offset, part.y + offset, charDrawSize, charDrawSize, 12);
            ctx.fill();
            
            // Draw small stripes on body to look like a tabby cat
            ctx.strokeStyle = '#a04000';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(centerX - charDrawSize/4, centerY - charDrawSize/4);
            ctx.lineTo(centerX - charDrawSize/4, centerY + charDrawSize/4);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(centerX, centerY - charDrawSize/4);
            ctx.lineTo(centerX, centerY + charDrawSize/4);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(centerX + charDrawSize/4, centerY - charDrawSize/4);
            ctx.lineTo(centerX + charDrawSize/4, centerY + charDrawSize/4);
            ctx.stroke();
        }
        
        // Draw eyes and features if it's the head
        if (isHead) {
            ctx.fillStyle = 'white';
            // Scale eyes up based on TILE_SIZE
            const eyeSize = 5;
            let eyeOffsetX1 = 6, eyeOffsetY1 = -6;
            let eyeOffsetX2 = 6, eyeOffsetY2 = 6;
            let noseOffsetX = 10, noseOffsetY = 0;
            
            if (dx === -TILE_SIZE) { 
                eyeOffsetX1 = -6; eyeOffsetX2 = -6; 
                noseOffsetX = -10; 
            }
            if (dy === -TILE_SIZE) { 
                eyeOffsetY1 = -7; eyeOffsetY2 = -7; eyeOffsetX1 = -6; eyeOffsetX2 = 6;
                noseOffsetX = 0; noseOffsetY = -10;
            }
            if (dy === TILE_SIZE) { 
                eyeOffsetY1 = 7; eyeOffsetY2 = 7; eyeOffsetX1 = -6; eyeOffsetX2 = 6;
                noseOffsetX = 0; noseOffsetY = 10;
            }

            ctx.beginPath(); ctx.arc(centerX + eyeOffsetX1, centerY + eyeOffsetY1, eyeSize, 0, Math.PI*2); ctx.fill();
            ctx.beginPath(); ctx.arc(centerX + eyeOffsetX2, centerY + eyeOffsetY2, eyeSize, 0, Math.PI*2); ctx.fill();

            // Pupils (slitted for cat)
            ctx.fillStyle = 'black';
            ctx.beginPath(); 
            if (dx !== 0) {
                // Horizontal movement, vertical slit
                ctx.ellipse(centerX + eyeOffsetX1, centerY + eyeOffsetY1, 1.5, eyeSize/1.2, 0, 0, Math.PI*2);
                ctx.fill();
                ctx.beginPath(); 
                ctx.ellipse(centerX + eyeOffsetX2, centerY + eyeOffsetY2, 1.5, eyeSize/1.2, 0, 0, Math.PI*2);
            } else {
                // Vertical movement, horizontal slit
                ctx.ellipse(centerX + eyeOffsetX1, centerY + eyeOffsetY1, eyeSize/1.2, 1.5, 0, 0, Math.PI*2);
                ctx.fill();
                ctx.beginPath(); 
                ctx.ellipse(centerX + eyeOffsetX2, centerY + eyeOffsetY2, eyeSize/1.2, 1.5, 0, 0, Math.PI*2);
            }
            ctx.fill();
            
            // Cute pink nose
            ctx.fillStyle = 'pink';
            ctx.beginPath();
            ctx.arc(centerX + noseOffsetX, centerY + noseOffsetY, 3, 0, Math.PI*2);
            ctx.fill();
        }
    });
}

/**
 * Draws the food on the canvas using modern icon icons font (Font Awesome).
 */
function drawFood() {
    ctx.fillStyle = food.color;
    ctx.font = `900 ${TILE_SIZE * 1.2}px "Font Awesome 6 Free"`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Adding slight shadow to make modern icons pop
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.fillText(food.icon, food.x + TILE_SIZE / 2, food.y + TILE_SIZE / 2 + 2);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
}

/**
 * Draws the cop on the canvas using a modern icon.
 */
function drawCop() {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${TILE_SIZE * 1.3}px "Font Awesome 6 Free"`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,0.4)";
    ctx.shadowBlur = 8;
    ctx.fillText('\uf6e2', cop.x + TILE_SIZE / 2, cop.y + TILE_SIZE / 2 + 2); // Font Awesome Cop
    ctx.shadowBlur = 0;
}

/**
 * Changes the snake's direction based on key inputs.
 * @param {KeyboardEvent | string} event The input event or string command
 */
function changeDirection(event) {
    const direction = typeof event === 'string' ? event : event.key;

    const goingUp = dy === -TILE_SIZE;
    const goingDown = dy === TILE_SIZE;
    const goingRight = dx === TILE_SIZE;
    const goingLeft = dx === -TILE_SIZE;

    if ((direction === 'ArrowUp' || direction === 'UP') && !goingDown) {
        dx = 0; dy = -TILE_SIZE;
    }
    if ((direction === 'ArrowDown' || direction === 'DOWN') && !goingUp) {
        dx = 0; dy = TILE_SIZE;
    }
    if ((direction === 'ArrowLeft' || direction === 'LEFT') && !goingRight) {
        dx = -TILE_SIZE; dy = 0;
    }
    if ((direction === 'ArrowRight' || direction === 'RIGHT') && !goingLeft) {
        dx = TILE_SIZE; dy = 0;
    }
}

// Event Listeners for Keyboard
document.addEventListener('keydown', changeDirection);

// Event Listeners for HTML Buttons (Mobile/Touch)
document.getElementById('btnUp').addEventListener('click', () => changeDirection('UP'));
document.getElementById('btnDown').addEventListener('click', () => changeDirection('DOWN'));
document.getElementById('btnLeft').addEventListener('click', () => changeDirection('LEFT'));
document.getElementById('btnRight').addEventListener('click', () => changeDirection('RIGHT'));

// Restart Button
document.getElementById('btnRestart').addEventListener('click', initGame);

// Tutorial & Start Logic
const tutorialOverlay = document.getElementById('tutorialOverlay');
const step1 = document.getElementById('step1');
const step2 = document.getElementById('step2');
const btnNextTutorial = document.getElementById('btnNextTutorial');
const btnBackTutorial = document.getElementById('btnBackTutorial');
const btnStartGame = document.getElementById('btnStartGame');
const btnViewTutorial = document.getElementById('btnViewTutorial');

let tutorialSeen = localStorage.getItem('snakeTutorialSeen');
let gameStarted = false;

function startGameWithFonts() {
    if (document.fonts) {
        document.fonts.ready.then(initGame);
    } else {
        initGame();
    }
}

btnNextTutorial.addEventListener('click', () => {
    step1.classList.add('hidden');
    step2.classList.remove('hidden');
    btnNextTutorial.classList.add('hidden');
    btnBackTutorial.classList.remove('hidden');
    btnStartGame.classList.remove('hidden');
});

btnBackTutorial.addEventListener('click', () => {
    step2.classList.add('hidden');
    step1.classList.remove('hidden');
    btnBackTutorial.classList.add('hidden');
    btnStartGame.classList.add('hidden');
    btnNextTutorial.classList.remove('hidden');
});

btnStartGame.addEventListener('click', () => {
    tutorialOverlay.classList.add('hidden');
    localStorage.setItem('snakeTutorialSeen', 'true');
    if (!gameStarted) {
        gameStarted = true;
        startGameWithFonts();
    }
});

btnViewTutorial.addEventListener('click', () => {
    tutorialOverlay.classList.remove('hidden');
    step1.classList.remove('hidden');
    step2.classList.add('hidden');
    btnNextTutorial.classList.remove('hidden');
    btnBackTutorial.classList.add('hidden');
    btnStartGame.classList.add('hidden');
    btnStartGame.innerText = 'CLOSE';
});

if (!tutorialSeen) {
    tutorialOverlay.classList.remove('hidden');
    step1.classList.remove('hidden');
    step2.classList.add('hidden');
    btnNextTutorial.classList.remove('hidden');
    btnBackTutorial.classList.add('hidden');
    btnStartGame.classList.add('hidden');
    btnStartGame.innerText = 'PLAY';
} else {
    gameStarted = true;
    startGameWithFonts();
}
