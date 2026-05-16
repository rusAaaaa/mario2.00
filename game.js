const canvas = document.getElementById("canvas");
const canvasContext = canvas.getContext("2d");
const pacmanFrames = document.getElementById("animations");
const ghostFrames = document.getElementById("ghosts");

let fps = 30;
let oneBlockSize = 20;
let wallColor = "#3B348FFF";
let wallSpaceWidth = oneBlockSize / 1.5;
let wallOffset = (oneBlockSize - wallSpaceWidth) / 2;
let wallInnerColor = "black";
let foodColor = "#FEB897";
let score = 0;
let ghosts = [];
let ghostsCount = 4;
let lives = 3;
let foodCount = 0;
let pelletsEaten = 0;
let level = 1;
let levelMessageUntil = 0;
let levelMessageText = "";
let basePacmanSpeed = oneBlockSize / 5;
let speedMultiplier = 1;
let bonus = { active: false, x: 0, y: 0, prevValue: 3, despawnAt: 0 };
let bonusSpawnInterval = null;

// Направления
const DIRECTION_RIGHT = 4;
const DIRECTION_UP = 3;
const DIRECTION_LEFT = 2;
const DIRECTION_BOTTOM = 1;

let ghostsLocationc = [
  { x: 0, y: 0 },
  { x: 176, y: 0 },
  { x: 0, y: 121 },
  { x: 176, y: 121 },
];

// Карта
let map = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1],
  [1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1],
  [1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1],
  [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1],
  [1, 2, 1, 1, 1, 2, 1, 2, 1, 1, 1, 1, 1, 2, 1, 2, 1, 1, 1, 2, 1],
  [1, 2, 2, 2, 2, 2, 1, 2, 2, 2, 1, 2, 2, 2, 1, 2, 2, 2, 2, 2, 1],
  [1, 1, 1, 1, 1, 2, 1, 1, 1, 2, 1, 2, 1, 1, 1, 2, 1, 1, 1, 1, 1],
  [0, 0, 0, 0, 1, 2, 1, 2, 2, 2, 2, 2, 2, 2, 1, 2, 1, 0, 0, 0, 0],
  [1, 1, 1, 1, 1, 2, 1, 2, 1, 1, 2, 1, 1, 2, 1, 2, 1, 1, 1, 1, 1],
  [2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 2, 2],
  [1, 1, 1, 1, 1, 2, 1, 2, 1, 2, 2, 2, 1, 2, 1, 2, 1, 1, 1, 1, 1],
  [0, 0, 0, 0, 1, 2, 1, 2, 1, 1, 1, 1, 1, 2, 1, 2, 1, 0, 0, 0, 0],
  [0, 0, 0, 0, 1, 2, 1, 2, 2, 2, 2, 2, 2, 2, 1, 2, 1, 0, 0, 0, 0],
  [1, 1, 1, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1],
  [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1],
  [1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1],
  [1, 2, 2, 2, 1, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 1, 2, 2, 2, 1],
  [1, 1, 2, 2, 1, 2, 1, 2, 1, 1, 1, 1, 1, 2, 1, 2, 1, 2, 2, 1, 1],
  [1, 2, 2, 2, 2, 2, 1, 2, 2, 2, 1, 2, 2, 2, 1, 2, 2, 2, 2, 2, 1],
  [1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1],
  [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

let baseMap = map.map((row) => row.slice());

let recountFood = () => {
  foodCount = 0;
  for (let i = 0; i < map.length; i++) {
    for (let j = 0; j < map[0].length; j++) {
      if (map[i][j] == 2) foodCount++;
    }
  }
};

recountFood();

let randomTargetForGhosts = [
  { x: 1 * oneBlockSize, y: 1 * oneBlockSize },
  { x: 1 * oneBlockSize, y: (map.length - 2) * oneBlockSize },
  { x: (map[0].length - 2) * oneBlockSize, y: oneBlockSize },
  { x: (map[0].length - 2) * oneBlockSize, y: (map.length - 2) * oneBlockSize },
];

// Рисование прямоугольников
let createRect = (x, y, width, height, color) => {
  canvasContext.fillStyle = color;
  canvasContext.fillRect(x, y, width, height);
};

// --- Pacman
let pacman;

// Переменная для хранения интервала игрового цикла
let gameInterval;
let cleanupEntities = () => {
  if (pacman && typeof pacman.destroy === "function") pacman.destroy();
  for (let i = 0; i < ghosts.length; i++) {
    if (ghosts[i] && typeof ghosts[i].destroy === "function") ghosts[i].destroy();
  }
};

// Основной цикл игры
let gameLoop = () => {
    draw();
  update();
};

// Логика обновления
let update = () => {
  if (Date.now() < levelMessageUntil) return;

  if (pacman && typeof pacman.moveProcess === "function") pacman.moveProcess();
  if (pacman && typeof pacman.eat === "function") pacman.eat();

  for (let i = 0; i < ghosts.length; i++) {
    if (ghosts[i] && typeof ghosts[i].moveProcess === "function") ghosts[i].moveProcess();
  }

  if (pacman && typeof pacman.checkGhostCollision === "function" && pacman.checkGhostCollision()) {
    console.log("hit");
    restsrtGame();
  }
  if (bonus.active && Date.now() > bonus.despawnAt) {
    clearBonus();
  }

  if (pelletsEaten >= foodCount) {
    levelUp();
  }
};

let restsrtGame = () => {
  cleanupEntities();
  createNewPacman();
  createGHots();
  lives--;
  if (lives == 0) {
    gameOver();
  }
};

let gameOver = () => {
  clearInterval(gameInterval);
  if (bonusSpawnInterval) {
    clearInterval(bonusSpawnInterval);
    bonusSpawnInterval = null;
  }
  cleanupEntities();
  drawGameOver();
};

let drawGameOver = () => {
    canvasContext.font = "32px Enulogic";
  canvasContext.fillStyle = "white";
  canvasContext.fillText("Game Over!", canvas.width / 2 - 80, canvas.height / 2);
};

let drawWin = () => {
    canvasContext.font = "32px Enulogic";
  canvasContext.fillStyle = "white";
  canvasContext.fillText("Winner Winner,", 0,  200);
    canvasContext.fillText("Chicken dinner!", 0, 230);

};

let drawLives = () => {
  canvasContext.font = "20px Enulogic";
  canvasContext.fillStyle = "white";
  canvasContext.fillText("Lives: ", 220, oneBlockSize * (map.length + 1) + 10);
  for (let i = 0; i < lives; i++) {
    canvasContext.drawImage(
      pacmanFrames,
      2 * oneBlockSize,
      0,
      oneBlockSize,
      oneBlockSize,
      350 + i * oneBlockSize,
      oneBlockSize * map.length + 2,
      oneBlockSize,
      oneBlockSize,
      oneBlockSize
    );
  }
};

let drawFoods = () => {
  for (let i = 0; i < map.length; i++) {
    for (let j = 0; j < map[0].length; j++) {
      if (map[i][j] == 2) {
        createRect(
          j * oneBlockSize + oneBlockSize / 3,
          i * oneBlockSize + oneBlockSize / 3,
          oneBlockSize / 3,
          oneBlockSize / 3,
          foodColor
        );
      }
    }
  }
};

let drawScore = () => {
  canvasContext.font = "20px Enulogic";
  canvasContext.fillStyle = "white";
  canvasContext.fillText(
    "Score: " + score,
    0,
    oneBlockSize * (map.length + 1) + 10
  );
};

let drawLevel = () => {
  canvasContext.font = "20px Enulogic";
  canvasContext.fillStyle = "white";
  canvasContext.fillText(
    "Level: " + level,
    120,
    oneBlockSize * (map.length + 1) + 10
  );
};

let drawGhosts = () => {
  for (let i = 0; i < ghosts.length; i++) {
    ghosts[i].draw();
  }
};

// Рисование игры
let draw = () => {
  createRect(0, 0, canvas.width, canvas.height, "black");
  drawWalls();
  drawFoods();
  drawBonus();
  if (pacman && typeof pacman.draw === "function") pacman.draw();
  drawScore();
  drawLevel();
  drawGhosts();
  drawLives();

  if (Date.now() < levelMessageUntil && levelMessageText) {
    canvasContext.font = "28px Enulogic";
    canvasContext.fillStyle = "white";
    canvasContext.fillText(levelMessageText, 40, 200);
  }
};

// Отрисовка стен
let drawWalls = () => {
  for (let i = 0; i < map.length; i++) {
    for (let j = 0; j < map[0].length; j++) {
      if (map[i][j] === 1) {
        createRect(j * oneBlockSize, i * oneBlockSize, oneBlockSize, oneBlockSize, wallColor);

        if (j > 0 && map[i][j - 1] == 1) {
          createRect(
            j * oneBlockSize,
            i * oneBlockSize + wallOffset,
            wallSpaceWidth + wallOffset,
            wallSpaceWidth,
            wallInnerColor
          );
        }

        if (j < map[0].length - 1 && map[i][j + 1] == 1) {
          createRect(
            j * oneBlockSize + wallOffset,
            i * oneBlockSize + wallOffset,
            wallSpaceWidth + wallOffset,
            wallSpaceWidth,
            wallInnerColor
          );
        }

        if (i > 0 && map[i - 1][j] == 1) {
          createRect(
            j * oneBlockSize + wallOffset,
            i * oneBlockSize,
            wallSpaceWidth,
            wallSpaceWidth + wallOffset,
            wallInnerColor
          );
        }

        if (i < map.length - 1 && map[i + 1][j] == 1) {
          createRect(
            j * oneBlockSize + wallOffset,
            i * oneBlockSize + wallOffset,
            wallSpaceWidth,
            wallSpaceWidth + wallOffset,
            wallInnerColor
          );
        }
      }
    }
  }
};

let drawBonus = () => {
  if (!bonus.active) return;
  const x = bonus.x * oneBlockSize + oneBlockSize / 4;
  const y = bonus.y * oneBlockSize + oneBlockSize / 4;
  createRect(x, y, oneBlockSize / 2, oneBlockSize / 2, "#FF4D4D");
};

// Создание игрока
let createNewPacman = () => {
  pacman = new Pacman(
    oneBlockSize,
    oneBlockSize,
    oneBlockSize,
    oneBlockSize,
    basePacmanSpeed * speedMultiplier
  );
};

let createGHots = () => {
  ghosts = [];
  for (let i = 0; i < ghostsCount; i++) {
    let newGhot = new Ghost(
      9 * oneBlockSize + (i % 2 == 0 ? 0 : 1) * oneBlockSize,
      10 * oneBlockSize + (i % 2 == 0 ? 0 : 1) * oneBlockSize,
      oneBlockSize,
      oneBlockSize,
      pacman.speed / 2,
      ghostsLocationc[i % 4].x,
      ghostsLocationc[i % 4].y,
      124,
      116,
      6 + i
    );
    ghosts.push(newGhot);
  }
};

let resetMapForLevel = () => {
  map = baseMap.map((row) => row.slice());
  recountFood();
  pelletsEaten = 0;
  clearBonus();
};

let levelUp = () => {
  level++;
  speedMultiplier = Math.min(1.8, speedMultiplier + 0.1);
  levelMessageText = "Level " + level;
  levelMessageUntil = Date.now() + 1200;
  cleanupEntities();
  resetMapForLevel();
  createNewPacman();
  createGHots();
};

let clearBonus = () => {
  if (!bonus.active) return;
  if (map[bonus.y] && typeof map[bonus.y][bonus.x] !== "undefined") {
    if (map[bonus.y][bonus.x] === 4) {
      map[bonus.y][bonus.x] = bonus.prevValue;
    }
  }
  bonus.active = false;
  setBonusVisible(false);
};

let spawnBonus = () => {
  if (bonus.active) return;
  const candidates = [];
  for (let y = 0; y < map.length; y++) {
    for (let x = 0; x < map[0].length; x++) {
      if (map[y][x] === 2 || map[y][x] === 3) {
        candidates.push({ x, y });
      }
    }
  }
  if (candidates.length === 0) return;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  bonus.x = pick.x;
  bonus.y = pick.y;
  bonus.prevValue = map[pick.y][pick.x];
  map[pick.y][pick.x] = 4;
  bonus.active = true;
  bonus.despawnAt = Date.now() + 6000;
  setBonusVisible(true);
};

let initBonusSpawner = () => {
  if (bonusSpawnInterval) clearInterval(bonusSpawnInterval);
  bonusSpawnInterval = setInterval(() => {
    if (Date.now() < levelMessageUntil) return;
    spawnBonus();
  }, 12000);
};

var onPelletEaten = () => {
  pelletsEaten++;
};

var getBonusPoints = () => {
  return 10 * level;
};

var onBonusEaten = () => {
  clearBonus();
};

let setBonusVisible = (visible) => {
  const el = document.getElementById("tgs-bonus");
  if (!el) return;
  el.style.display = visible ? "block" : "none";
};

let initTgsBonus = async () => {
  const container = document.getElementById("tgs-bonus");
  if (!container) return;
  if (!window.lottie || !window.pako) return;

  try {
    const res = await fetch("assets/bonus.tgs");
    if (!res.ok) return;
    const buf = await res.arrayBuffer();
    const jsonText = window.pako.inflate(new Uint8Array(buf), { to: "string" });
    const animData = JSON.parse(jsonText);
    window.lottie.loadAnimation({
      container,
      renderer: "svg",
      loop: true,
      autoplay: true,
      animationData: animData
    });
    setBonusVisible(false);
  } catch (e) {
    // ignore missing or invalid tgs
  }
};

createNewPacman();
createGHots();
initBonusSpawner();
initTgsBonus();

gameInterval = setInterval(gameLoop, 1000 / fps);

window.addEventListener("keydown", (event) => {
  let k = event.keyCode;

  setTimeout(() => {
    if (k == 37 || k == 65) {
      // left
      pacman.nextDirection = DIRECTION_LEFT;
    } else if (k == 38 || k == 87) {
      // up
      pacman.nextDirection = DIRECTION_UP;
    } else if (k == 39 || k == 68) {
      // right
      pacman.nextDirection = DIRECTION_RIGHT;
    } else if (k == 40 || k == 83) {
      // bottom
      pacman.nextDirection = DIRECTION_BOTTOM;
    }
  }, 1);
});
