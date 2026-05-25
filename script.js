(() => {
    const CONFIG = {
        GRID_SIZE: 20,
        BASE_SPEEDS: {
            easy: 5.6,
            normal: 6.8,
            hard: 8.1
        },
        MAX_SPEED: 16,
        SPEED_INCREASE_EVERY: 5,
        SPEED_STEP_PER_TIER: 0.5,
        STORAGE_KEYS: {
            highScore: "blockbuster_high_score_v1",
            theme: "blockbuster_theme_v1",
            settings: "blockbuster_settings_v1"
        }
    };

    const SNAKE_PRESETS = {
        light: {
            forest: { snake: "#0b8f6b", head: "#066650" },
            ink: { snake: "#253453", head: "#0d1a30" },
            teal: { snake: "#007f95", head: "#005467" }
        },
        dark: {
            mint: { snake: "#5af4ba", head: "#2bd39b" },
            cyan: { snake: "#63d8ff", head: "#2ea7f8" },
            white: { snake: "#f6fbff", head: "#dbe7f4" }
        }
    };

    const FOOD_PRESETS = {
        light: {
            red: "#ff4b5f",
            orange: "#ff8e24",
            magenta: "#ff35bb"
        },
        dark: {
            pink: "#ff69d5",
            yellow: "#ffd857",
            orange: "#ff9640"
        }
    };

    const THEME_BASE = {
        light: {
            bg: "#f8fbff",
            grid: "rgba(69, 136, 255, 0.12)"
        },
        dark: {
            bg: "#091325",
            grid: "rgba(88, 173, 255, 0.16)"
        }
    };

    const Direction = {
        UP: { x: 0, y: -1 },
        DOWN: { x: 0, y: 1 },
        LEFT: { x: -1, y: 0 },
        RIGHT: { x: 1, y: 0 }
    };

    const screens = {
        menu: document.getElementById("menuScreen"),
        instructions: document.getElementById("instructionsScreen"),
        settings: document.getElementById("settingsScreen"),
        game: document.getElementById("gameScreen"),
        pause: document.getElementById("pauseScreen"),
        gameOver: document.getElementById("gameOverScreen")
    };

    const elements = {
        startBtn: document.getElementById("startBtn"),
        instructionsBtn: document.getElementById("instructionsBtn"),
        settingsBtn: document.getElementById("settingsBtn"),
        backToMenuBtn: document.getElementById("backToMenuBtn"),
        backFromSettingsBtn: document.getElementById("backFromSettingsBtn"),
        saveSettingsBtn: document.getElementById("saveSettingsBtn"),
        themeToggleBtn: document.getElementById("themeToggleBtn"),
        quitBtn: document.getElementById("quitBtn"),
        quitHint: document.getElementById("quitHint"),
        speedSelect: document.getElementById("speedSelect"),
        lightSnakeSelect: document.getElementById("lightSnakeSelect"),
        lightFoodSelect: document.getElementById("lightFoodSelect"),
        darkSnakeSelect: document.getElementById("darkSnakeSelect"),
        darkFoodSelect: document.getElementById("darkFoodSelect"),
        scoreValue: document.getElementById("scoreValue"),
        highScoreValue: document.getElementById("highScoreValue"),
        finalScoreValue: document.getElementById("finalScoreValue"),
        pauseBtn: document.getElementById("pauseBtn"),
        muteBtn: document.getElementById("muteBtn"),
        resumeBtn: document.getElementById("resumeBtn"),
        pauseToMenuBtn: document.getElementById("pauseToMenuBtn"),
        playAgainBtn: document.getElementById("playAgainBtn"),
        gameOverToMenuBtn: document.getElementById("gameOverToMenuBtn"),
        mobileButtons: document.querySelectorAll(".mobile-controls button"),
        quickHint: document.getElementById("quickHint")
    };

    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");
    const cellSize = canvas.width / CONFIG.GRID_SIZE;

    let snake = [];
    let previousSnake = [];
    let direction = Direction.RIGHT;
    let nextDirection = Direction.RIGHT;
    let inputQueue = [];
    let food = { x: 0, y: 0 };
    let score = 0;
    let highScore = loadHighScore();
    let running = false;
    let paused = false;
    let muted = false;
    let audioCtx = null;
    let accumulator = 0;
    let lastTime = 0;
    let gameSpeed = CONFIG.BASE_SPEEDS.normal;
    let themeName = loadTheme();
    let settings = loadSettings();
    let activeColors = resolveColors();
    let pointer = { active: false, x: 0, y: 0 };
    let touchStart = null;
    let gameOverAnimationUntil = 0;

    function defaultSettings() {
        return {
            difficulty: "normal",
            lightSnake: "forest",
            lightFood: "red",
            darkSnake: "mint",
            darkFood: "pink"
        };
    }

    function loadSettings() {
        const fallback = defaultSettings();
        try {
            const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.settings);
            if (!raw) return fallback;
            const parsed = JSON.parse(raw);
            return {
                difficulty: CONFIG.BASE_SPEEDS[parsed.difficulty] ? parsed.difficulty : fallback.difficulty,
                lightSnake: SNAKE_PRESETS.light[parsed.lightSnake] ? parsed.lightSnake : fallback.lightSnake,
                lightFood: FOOD_PRESETS.light[parsed.lightFood] ? parsed.lightFood : fallback.lightFood,
                darkSnake: SNAKE_PRESETS.dark[parsed.darkSnake] ? parsed.darkSnake : fallback.darkSnake,
                darkFood: FOOD_PRESETS.dark[parsed.darkFood] ? parsed.darkFood : fallback.darkFood
            };
        } catch {
            return fallback;
        }
    }

    function saveSettings() {
        localStorage.setItem(CONFIG.STORAGE_KEYS.settings, JSON.stringify(settings));
    }

    function loadHighScore() {
        const value = Number(localStorage.getItem(CONFIG.STORAGE_KEYS.highScore));
        return Number.isFinite(value) && value >= 0 ? value : 0;
    }

    function saveHighScore(value) {
        localStorage.setItem(CONFIG.STORAGE_KEYS.highScore, String(value));
    }

    function loadTheme() {
        return localStorage.getItem(CONFIG.STORAGE_KEYS.theme) === "light" ? "light" : "dark";
    }

    function saveTheme(theme) {
        localStorage.setItem(CONFIG.STORAGE_KEYS.theme, theme);
    }

    function resolveColors() {
        const snakePreset = themeName === "dark"
            ? SNAKE_PRESETS.dark[settings.darkSnake]
            : SNAKE_PRESETS.light[settings.lightSnake];
        const foodColor = themeName === "dark"
            ? FOOD_PRESETS.dark[settings.darkFood]
            : FOOD_PRESETS.light[settings.lightFood];

        return {
            bg: THEME_BASE[themeName].bg,
            grid: THEME_BASE[themeName].grid,
            snake: snakePreset.snake,
            snakeHead: snakePreset.head,
            food: foodColor
        };
    }

    function applyTheme(theme) {
        themeName = theme === "light" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", themeName);
        activeColors = resolveColors();
        elements.themeToggleBtn.textContent = `Theme: ${themeName === "dark" ? "Dark" : "Light"}`;
    }

    function toggleTheme() {
        applyTheme(themeName === "dark" ? "light" : "dark");
        saveTheme(themeName);
        playThemeSwitchSound();
    }

    function syncSettingsInputs() {
        elements.speedSelect.value = settings.difficulty;
        elements.lightSnakeSelect.value = settings.lightSnake;
        elements.lightFoodSelect.value = settings.lightFood;
        elements.darkSnakeSelect.value = settings.darkSnake;
        elements.darkFoodSelect.value = settings.darkFood;
    }

    function applySettingsFromInputs() {
        settings.difficulty = elements.speedSelect.value;
        settings.lightSnake = elements.lightSnakeSelect.value;
        settings.lightFood = elements.lightFoodSelect.value;
        settings.darkSnake = elements.darkSnakeSelect.value;
        settings.darkFood = elements.darkFoodSelect.value;
        saveSettings();
        activeColors = resolveColors();
        updateSpeedFromScore();
    }

    function setActiveScreen(screenKey) {
        Object.values(screens).forEach((screen) => screen.classList.remove("active"));
        screens[screenKey].classList.add("active");
    }

    function showOverlay(name, show) {
        screens[name].classList.toggle("active", show);
    }

    function ensureAudioContext() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    function beep({ freq = 440, duration = 0.08, type = "triangle", volume = 0.03 }) {
        if (muted) return;
        ensureAudioContext();

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const now = audioCtx.currentTime;

        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + duration);
    }

    function playEatSound() {
        beep({ freq: 720, duration: 0.09, type: "triangle", volume: 0.04 });
    }

    function playGameOverSound() {
        beep({ freq: 220, duration: 0.15, type: "sawtooth", volume: 0.05 });
        setTimeout(() => beep({ freq: 164, duration: 0.18, type: "sawtooth", volume: 0.04 }), 110);
    }

    function playThemeSwitchSound() {
        beep({ freq: 540, duration: 0.05, type: "sine", volume: 0.022 });
        setTimeout(() => beep({ freq: 700, duration: 0.05, type: "sine", volume: 0.022 }), 60);
    }

    function randomInt(max) {
        return Math.floor(Math.random() * max);
    }

    function isOpposite(a, b) {
        return a.x === -b.x && a.y === -b.y;
    }

    function isSnakeCell(x, y, list = snake) {
        return list.some((part) => part.x === x && part.y === y);
    }

    function cloneSnake(source) {
        return source.map((segment) => ({ x: segment.x, y: segment.y }));
    }

    function spawnFood() {
        let x;
        let y;
        do {
            x = randomInt(CONFIG.GRID_SIZE);
            y = randomInt(CONFIG.GRID_SIZE);
        } while (isSnakeCell(x, y));
        return { x, y };
    }

    function updateSpeedFromScore() {
        const base = CONFIG.BASE_SPEEDS[settings.difficulty] || CONFIG.BASE_SPEEDS.normal;
        const tier = Math.floor(score / CONFIG.SPEED_INCREASE_EVERY);
        gameSpeed = Math.min(CONFIG.MAX_SPEED, base + tier * CONFIG.SPEED_STEP_PER_TIER);
    }

    function resetGame() {
        const mid = Math.floor(CONFIG.GRID_SIZE / 2);
        snake = [
            { x: mid - 1, y: mid },
            { x: mid - 2, y: mid },
            { x: mid - 3, y: mid }
        ];
        previousSnake = cloneSnake(snake);
        direction = Direction.RIGHT;
        nextDirection = Direction.RIGHT;
        inputQueue = [];
        food = spawnFood();
        score = 0;
        pointer.active = false;
        accumulator = 0;
        paused = false;
        gameOverAnimationUntil = 0;
        updateSpeedFromScore();
        elements.scoreValue.textContent = String(score);
        elements.highScoreValue.textContent = String(highScore);
        elements.quickHint.textContent = "Use Arrow Keys/WASD, mouse, or swipe. Press P to pause.";
    }

    function getCanvasCoords(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const x = ((clientX - rect.left) / rect.width) * canvas.width;
        const y = ((clientY - rect.top) / rect.height) * canvas.height;
        return { x, y, inside: x >= 0 && x <= canvas.width && y >= 0 && y <= canvas.height };
    }

    function chooseDirectionTowardPointer() {
        if (!pointer.active || !running || paused || snake.length === 0) return;

        const head = snake[0];
        const headCenterX = head.x * cellSize + cellSize / 2;
        const headCenterY = head.y * cellSize + cellSize / 2;
        const dx = pointer.x - headCenterX;
        const dy = pointer.y - headCenterY;
        const deadZone = cellSize * 0.24;
        const axisBias = cellSize * 0.14;
        let candidate = null;

        if (Math.abs(dx) < deadZone && Math.abs(dy) < deadZone) return;

        if (Math.abs(dx) - Math.abs(dy) > axisBias) {
            candidate = dx > 0 ? Direction.RIGHT : Direction.LEFT;
        } else if (Math.abs(dy) - Math.abs(dx) > axisBias) {
            candidate = dy > 0 ? Direction.DOWN : Direction.UP;
        } else {
            candidate = direction.x !== 0
                ? (dy > 0 ? Direction.DOWN : Direction.UP)
                : (dx > 0 ? Direction.RIGHT : Direction.LEFT);
        }

        if (!candidate || isOpposite(direction, candidate)) return;
        nextDirection = candidate;
    }

    function stepGame() {
        if (!running || paused) return;

        chooseDirectionTowardPointer();

        if (inputQueue.length > 0) {
            const queued = inputQueue.shift();
            if (!isOpposite(direction, queued)) {
                direction = queued;
            }
        } else if (!isOpposite(direction, nextDirection)) {
            direction = nextDirection;
        }

        previousSnake = cloneSnake(snake);

        const head = snake[0];
        const newHead = {
            x: head.x + direction.x,
            y: head.y + direction.y
        };

        const hitWall = (
            newHead.x < 0 ||
            newHead.x >= CONFIG.GRID_SIZE ||
            newHead.y < 0 ||
            newHead.y >= CONFIG.GRID_SIZE
        );

        if (hitWall || isSnakeCell(newHead.x, newHead.y)) {
            endGame();
            return;
        }

        snake.unshift(newHead);

        if (newHead.x === food.x && newHead.y === food.y) {
            score += 1;
            elements.scoreValue.textContent = String(score);
            food = spawnFood();
            updateSpeedFromScore();
            playEatSound();
        } else {
            snake.pop();
        }
    }

    function endGame() {
        running = false;
        paused = false;
        gameOverAnimationUntil = performance.now() + 320;
        playGameOverSound();

        if (score > highScore) {
            highScore = score;
            saveHighScore(highScore);
        }

        elements.highScoreValue.textContent = String(highScore);
        elements.finalScoreValue.textContent = String(score);
        showOverlay("pause", false);
        setTimeout(() => showOverlay("gameOver", true), 220);
    }

    function togglePause() {
        if (!running) return;
        paused = !paused;
        showOverlay("pause", paused);
    }

    function startGame() {
        ensureAudioContext();
        resetGame();
        running = true;
        setActiveScreen("game");
        showOverlay("pause", false);
        showOverlay("gameOver", false);
    }

    function goToMenu() {
        running = false;
        paused = false;
        pointer.active = false;
        setActiveScreen("menu");
        showOverlay("pause", false);
        showOverlay("gameOver", false);
        elements.scoreValue.textContent = "0";
        elements.highScoreValue.textContent = String(highScore);
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function getInterpolatedSnake(alpha) {
        const interpolation = Math.max(0, Math.min(1, alpha));
        const result = [];

        for (let i = 0; i < snake.length; i += 1) {
            const current = snake[i];
            const previous = previousSnake[i] || current;
            result.push({
                x: lerp(previous.x, current.x, interpolation) * cellSize + cellSize / 2,
                y: lerp(previous.y, current.y, interpolation) * cellSize + cellSize / 2
            });
        }

        return result;
    }

    function drawBoardBackground() {
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, activeColors.bg);
        gradient.addColorStop(1, themeName === "dark" ? "#050d1c" : "#eaf4ff");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    function drawGrid() {
        ctx.save();
        ctx.strokeStyle = activeColors.grid;
        ctx.lineWidth = 1;

        for (let i = 0; i <= CONFIG.GRID_SIZE; i += 1) {
            const p = i * cellSize;
            ctx.beginPath();
            ctx.moveTo(p, 0);
            ctx.lineTo(p, canvas.height);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(0, p);
            ctx.lineTo(canvas.width, p);
            ctx.stroke();
        }

        ctx.restore();
    }

    function drawFood() {
        const time = performance.now() * 0.006;
        const pulse = Math.sin(time) * 0.08;
        const cx = food.x * cellSize + cellSize / 2;
        const cy = food.y * cellSize + cellSize / 2;
        const radius = cellSize * (0.25 + pulse);

        ctx.save();
        ctx.fillStyle = activeColors.food;
        ctx.shadowColor = activeColors.food;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(255,255,255,0.5)";
        ctx.beginPath();
        ctx.arc(cx - radius * 0.28, cy - radius * 0.24, radius * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function drawSmoothSnake(alpha) {
        const points = getInterpolatedSnake(alpha);
        if (points.length === 0) return;

        const now = performance.now();
        const fade = gameOverAnimationUntil > now
            ? Math.max(0.2, (gameOverAnimationUntil - now) / 320)
            : 1;

        ctx.save();
        ctx.globalAlpha = fade;

        if (points.length > 1) {
            ctx.strokeStyle = activeColors.snake;
            ctx.shadowColor = activeColors.snake;
            ctx.shadowBlur = 14;
            ctx.lineWidth = cellSize * 0.7;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.beginPath();
            ctx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i += 1) {
                ctx.lineTo(points[i].x, points[i].y);
            }
            ctx.stroke();
        }

        for (let i = points.length - 1; i >= 0; i -= 1) {
            const ratio = i / Math.max(1, points.length - 1);
            const radius = cellSize * (0.27 + (1 - ratio) * 0.06);
            ctx.fillStyle = i === 0 ? activeColors.snakeHead : activeColors.snake;
            ctx.beginPath();
            ctx.arc(points[i].x, points[i].y, radius, 0, Math.PI * 2);
            ctx.fill();
        }

        const head = points[0];
        const eyeOffset = cellSize * 0.12;
        let vx = direction.x || 1;
        let vy = direction.y || 0;
        const perpX = -vy;
        const perpY = vx;

        ctx.fillStyle = themeName === "dark" ? "#08111f" : "#ffffff";
        ctx.beginPath();
        ctx.arc(head.x + vx * eyeOffset + perpX * eyeOffset, head.y + vy * eyeOffset + perpY * eyeOffset, cellSize * 0.05, 0, Math.PI * 2);
        ctx.arc(head.x + vx * eyeOffset - perpX * eyeOffset, head.y + vy * eyeOffset - perpY * eyeOffset, cellSize * 0.05, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function render(alpha) {
        drawBoardBackground();
        drawGrid();
        drawSmoothSnake(alpha);
        drawFood();
    }

    function loop(timestamp) {
        if (!lastTime) lastTime = timestamp;
        const delta = (timestamp - lastTime) / 1000;
        lastTime = timestamp;

        if (running && !paused) {
            chooseDirectionTowardPointer();
            accumulator += delta;
            const step = 1 / gameSpeed;

            while (accumulator >= step) {
                stepGame();
                accumulator -= step;
            }

            render(accumulator / step);
        } else {
            render(1);
        }

        requestAnimationFrame(loop);
    }

    function setDirectionFromKey(key) {
        const normalized = key.toLowerCase();
        let newDir = null;

        if (normalized === "arrowup" || normalized === "w") newDir = Direction.UP;
        if (normalized === "arrowdown" || normalized === "s") newDir = Direction.DOWN;
        if (normalized === "arrowleft" || normalized === "a") newDir = Direction.LEFT;
        if (normalized === "arrowright" || normalized === "d") newDir = Direction.RIGHT;
        if (!newDir) return;

        const lastDir = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : direction;
        if (isOpposite(lastDir, newDir)) return;
        inputQueue.push(newDir);
    }

    function updatePointer(clientX, clientY) {
        const coords = getCanvasCoords(clientX, clientY);
        if (!coords.inside) return;
        pointer.active = true;
        pointer.x = coords.x;
        pointer.y = coords.y;
        chooseDirectionTowardPointer();
    }

    function handleSwipeEnd(endX, endY) {
        if (!touchStart) return;

        const dx = endX - touchStart.x;
        const dy = endY - touchStart.y;
        touchStart = null;

        if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;

        nextDirection = Math.abs(dx) > Math.abs(dy)
            ? (dx > 0 ? Direction.RIGHT : Direction.LEFT)
            : (dy > 0 ? Direction.DOWN : Direction.UP);
    }

    elements.startBtn.addEventListener("click", startGame);
    elements.instructionsBtn.addEventListener("click", () => setActiveScreen("instructions"));
    elements.settingsBtn.addEventListener("click", () => {
        syncSettingsInputs();
        setActiveScreen("settings");
    });
    elements.backToMenuBtn.addEventListener("click", () => setActiveScreen("menu"));
    elements.backFromSettingsBtn.addEventListener("click", () => setActiveScreen("menu"));

    elements.saveSettingsBtn.addEventListener("click", () => {
        applySettingsFromInputs();
        setActiveScreen("menu");
    });

    elements.themeToggleBtn.addEventListener("click", toggleTheme);

    elements.quitBtn.addEventListener("click", () => {
        window.close();
        elements.quitHint.classList.remove("hidden");
    });

    elements.pauseBtn.addEventListener("click", togglePause);
    elements.resumeBtn.addEventListener("click", togglePause);
    elements.pauseToMenuBtn.addEventListener("click", goToMenu);
    elements.playAgainBtn.addEventListener("click", startGame);
    elements.gameOverToMenuBtn.addEventListener("click", goToMenu);

    elements.muteBtn.addEventListener("click", () => {
        muted = !muted;
        elements.muteBtn.textContent = `Mute: ${muted ? "On" : "Off"}`;
    });

    elements.mobileButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const dir = btn.dataset.dir;
            if (dir === "up") nextDirection = Direction.UP;
            if (dir === "down") nextDirection = Direction.DOWN;
            if (dir === "left") nextDirection = Direction.LEFT;
            if (dir === "right") nextDirection = Direction.RIGHT;
        });
    });

    canvas.addEventListener("mousemove", (event) => {
        updatePointer(event.clientX, event.clientY);
    });

    canvas.addEventListener("mouseleave", () => {
        pointer.active = false;
    });

    canvas.addEventListener("touchstart", (event) => {
        if (event.touches.length === 0) return;
        const touch = event.touches[0];
        touchStart = { x: touch.clientX, y: touch.clientY };
        updatePointer(touch.clientX, touch.clientY);
        event.preventDefault();
    }, { passive: false });

    canvas.addEventListener("touchmove", (event) => {
        if (event.touches.length === 0) return;
        const touch = event.touches[0];
        updatePointer(touch.clientX, touch.clientY);
        event.preventDefault();
    }, { passive: false });

    canvas.addEventListener("touchend", (event) => {
        if (event.changedTouches.length === 0) return;
        const touch = event.changedTouches[0];
        handleSwipeEnd(touch.clientX, touch.clientY);
        event.preventDefault();
    }, { passive: false });

    window.addEventListener("keydown", (event) => {
        if (event.key === "p" || event.key === "P" || event.key === "Escape") {
            togglePause();
            return;
        }

        setDirectionFromKey(event.key);
    });

    window.addEventListener("beforeunload", () => {
        if (audioCtx) audioCtx.close();
    });

    applyTheme(themeName);
    syncSettingsInputs();
    activeColors = resolveColors();
    elements.highScoreValue.textContent = String(highScore);
    setActiveScreen("menu");
    resetGame();
    requestAnimationFrame(loop);
})();
