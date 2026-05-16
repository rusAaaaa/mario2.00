const DEBUG_GHOST_RANGE = false;

class Ghost {
  constructor(x, y, width, height, speed, imageX, imageY, imageWidth, imageHeight, range) {
    // позиция и размер — приведём к grid-aligned значениям
    this.x = Math.round(x / oneBlockSize) * oneBlockSize;
    this.y = Math.round(y / oneBlockSize) * oneBlockSize;
    this.width = width;
    this.height = height;
    this.speed = speed || 1;

    this.direction = DIRECTION_RIGHT;

    this.imageX = imageX;
    this.imageY = imageY;
    this.imageWidth = imageWidth;
    this.imageHeight = imageHeight;

    // range в клетках (по умолчанию 8)
    this.range = typeof range === "number" ? range : 8;
    this.target = null;

    // флаги для домика/вылезания
    this.inCage = false;
    this.cageExitCell = null; // {x, y} в индексах клетки

    // защита от залипания
    this._stuckCounter = 0;
    this._lastX = this.x;
    this._lastY = this.y;
    this._stuckThreshold = Math.max(6, Math.floor(30 / (this.speed || 1))); // кадры

    // безопасная инициализация randomTargetIndex
    const targetsCount = Array.isArray(randomTargetForGhosts) && randomTargetForGhosts.length > 0
      ? randomTargetForGhosts.length
      : 4;
    this.randomTargetIndex = Math.floor(Math.random() * targetsCount);

    // чтобы привидения не стояли в одном углу — каждые 10 секунд переключаем угол
    this._randomTimer = setInterval(() => {
      if (Array.isArray(randomTargetForGhosts) && randomTargetForGhosts.length > 0) {
        this.randomTargetIndex = (this.randomTargetIndex + 1) % randomTargetForGhosts.length;
      } else {
        this.randomTargetIndex = (this.randomTargetIndex + 1) % 4;
      }
    }, 10000);

    // Если спавн в стене — сдвинуть чуть-чуть вправо, чтобы не застрять
    if (this.checkCollision()) {
      for (let i = 0; i < 8 && this.checkCollision(); i++) {
        this.x += oneBlockSize / 2;
      }
    }

    // Попробуем определить, находимся ли мы внутри "домика" (обёртка центрального квадрата)
    this.detectCageAndSetExit();
  }

  // --- helper: вычисляет клетку-цель из target (поддерживает пиксели и индексы)
  getTargetCell(target) {
    if (!target) return null;

    if (map && map[0]) {
      const cols = map[0].length;
      const rows = map.length;

      // если target дан в индексах клетки
      if (Number.isInteger(target.x) && Number.isInteger(target.y) &&
          target.x >= 0 && target.x < cols && target.y >= 0 && target.y < rows) {
        return { x: target.x, y: target.y };
      }

      // иначе считаем пиксели
      if (typeof target.x === "number" && typeof target.y === "number") {
        return {
          x: Math.floor(target.x / oneBlockSize),
          y: Math.floor(target.y / oneBlockSize)
        };
      }
    }

    // fallback
    if (typeof target.x === "number" && typeof target.y === "number") {
      return {
        x: Math.floor(target.x / oneBlockSize),
        y: Math.floor(target.y / oneBlockSize)
      };
    }
    return null;
  }

  // Попытка обнаружить "домик" по окружению и указать клетку-выход (если есть)
  detectCageAndSetExit() {
    // посмотрим на соседние клетки вокруг старта — если вокруг спавна есть стены (1) с образованием замкнутой области,
    // пометим inCage = true и найдём ближайшую проходную клетку, чтобы сделать её cageExitCell.
    const sx = this.getMapX();
    const sy = this.getMapY();

    // простая эвристика: если сверху/снизу/слева/справа есть стена в 3 из 4 сторон — считаем, что это домик
    let aroundWalls = 0;
    if (map[sy] && map[sy][sx - 1] === 1) aroundWalls++;
    if (map[sy] && map[sy][sx + 1] === 1) aroundWalls++;
    if (map[sy - 1] && map[sy - 1][sx] === 1) aroundWalls++;
    if (map[sy + 1] && map[sy + 1][sx] === 1) aroundWalls++;

    if (aroundWalls >= 3) {
      this.inCage = true;
      // Найдём ближайшую проходную клетку (в радиусе 6) которая граничит с внешним пространством (вокруг неё есть свободная клетка).
      const maxR = 8;
      for (let r = 1; r <= maxR; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const cx = sx + dx;
            const cy = sy + dy;
            if (cy < 0 || cy >= map.length || cx < 0 || cx >= map[0].length) continue;
            if (map[cy][cx] === 1) continue;
            // свободная клетка — проверим, имеет ли сосед не-стену (вне домика)
            const neighs = [
              {x: cx-1,y:cy},{x:cx+1,y:cy},{x:cx,y:cy-1},{x:cx,y:cy+1}
            ];
            for (const n of neighs) {
              if (n.y < 0 || n.y >= map.length || n.x < 0 || n.x >= map[0].length) continue;
              if (map[n.y][n.x] !== 1) {
                // если сосед находится дальше чем наша стартовая клетка — это потенциальный выход
                if (Math.abs(n.x - sx) + Math.abs(n.y - sy) > 0) {
                  // выберем cx,cy как exit
                  this.cageExitCell = { x: cx, y: cy };
                  return;
                }
              }
            }
          }
        }
      }
      // fallback — если не нашли ничего, поставим выход вверх на одну клетку если она свободна
      if (map[sy - 1] && map[sy - 1][sx] !== 1) this.cageExitCell = { x: sx, y: sy - 1 };
    } else {
      this.inCage = false;
    }
  }

  // основной ход — вызывается из game.update
  moveProcess() {
    // если мы ин-кейдж и ещё не вышли — цель = cageExitCell
    if (this.inCage && this.cageExitCell) {
      const destX = this.cageExitCell.x;
      const destY = this.cageExitCell.y;

      const newDir = this.calculateNewDirection(map, destX, destY);
      if (typeof newDir === "number") {
        this.direction = newDir;
      } else {
        // ничего не найдено — попробуем выдавить наружу случайно
        this.changeDirectionRandomly();
      }

      // двигаемся
      this.moveForwards();

      // если достигли выходной клетки — считаем что вышли
      if (this.getMapX() === destX && this.getMapY() === destY) {
        this.inCage = false;
        this.cageExitCell = null;
      } else if (this.checkCollision()) {
        // при столкновении откатываемся и пробуем альтернативу
        this.moveBackwards();
        this.snapToGrid();
        this.changeDirectionRandomly();
      }

      // обновление unstuck
      this._updateUnstuck();
      return;
    }

    // Обычное поведение: цель = pacman если в range, иначе угол
    if (this.isInRangeOfPacman()) {
      this.target = pacman;
    } else if (Array.isArray(randomTargetForGhosts) && randomTargetForGhosts.length > 0) {
      this.target = randomTargetForGhosts[this.randomTargetIndex];
    } else {
      this.target = pacman; // fallback
    }

    // пробуем сменить направление в сторону цели
    if (this.target) this.changeDirectionIfPossible();

    // двигаемся вперед
    this.moveForwards();

    // если столкнулись — откатываемся и пробуем альтернативный ход
    if (this.checkCollision()) {
      this.moveBackwards();
      this.snapToGrid();

      const destCell = this.getTargetCell(this.target);
      let backupDir;
      if (destCell) {
        backupDir = this.calculateNewDirection(map, destCell.x, destCell.y);
      } else {
        backupDir = undefined;
      }

      if (typeof backupDir === "number") {
        this.direction = backupDir;
      } else {
        this.changeDirectionRandomly();
      }

      // небольшой шаг вперед/назад, чтобы не застрять
      this.moveForwards();
      if (this.checkCollision()) {
        this.moveBackwards();
      }
    }

    // обновление unstuck
    this._updateUnstuck();
  }

  // отслеживаем залипание и делаем nudge
  _updateUnstuck() {
    const moved = (Math.abs(this.x - this._lastX) >= 0.5) || (Math.abs(this.y - this._lastY) >= 0.5);
    if (moved) {
      this._stuckCounter = 0;
      this._lastX = this.x;
      this._lastY = this.y;
      return;
    }
    this._stuckCounter++;
    if (this._stuckCounter > this._stuckThreshold) {
      // нуджем: смена направления и снап к сетке
      this._stuckCounter = 0;
      const dirs = [DIRECTION_RIGHT, DIRECTION_LEFT, DIRECTION_UP, DIRECTION_BOTTOM];
      for (let i = 0; i < dirs.length; i++) {
        const d = dirs[(i + Math.floor(Math.random() * dirs.length)) % dirs.length];
        const old = this.direction;
        this.direction = d;
        this.snapToGrid();
        this.moveForwards();
        if (!this.checkCollision()) {
          // удачно — оставляем шаг
          this._lastX = this.x;
          this._lastY = this.y;
          return;
        }
        // иначе откат
        this.moveBackwards();
        this.direction = old;
      }
      // если все неудачно — просто поменяем направление случайно и снапнемся к сетке
      this.changeDirectionRandomly();
      this.snapToGrid();
      this._lastX = this.x;
      this._lastY = this.y;
    }
  }

  moveBackwards() {
    switch (this.direction) {
      case DIRECTION_RIGHT: this.x -= this.speed; break;
      case DIRECTION_LEFT: this.x += this.speed; break;
      case DIRECTION_UP: this.y += this.speed; break;
      case DIRECTION_BOTTOM: this.y -= this.speed; break;
    }
  }

  moveForwards() {
    switch (this.direction) {
      case DIRECTION_RIGHT: this.x += this.speed; break;
      case DIRECTION_LEFT: this.x -= this.speed; break;
      case DIRECTION_UP: this.y -= this.speed; break;
      case DIRECTION_BOTTOM: this.y += this.speed; break;
    }
  }

  changeDirectionRandomly() {
    const dirs = [DIRECTION_RIGHT, DIRECTION_LEFT, DIRECTION_UP, DIRECTION_BOTTOM];
    this.direction = dirs[Math.floor(Math.random() * dirs.length)];
  }

  snapToGrid() {
    this.x = Math.round(this.x / oneBlockSize) * oneBlockSize;
    this.y = Math.round(this.y / oneBlockSize) * oneBlockSize;
  }

  // возвращает true если любая из точек столкновения попадает на стену или выходит за карту
  checkCollision() {
    const mx = this.getMapX();
    const my = this.getMapY();
    const mxr = this.getMapXRightSide();
    const myr = this.getMapYRightSide();

    if (!map || !map[0]) return false;
    if (my < 0 || my >= map.length || myr < 0 || myr >= map.length ||
        mx < 0 || mx >= map[0].length || mxr < 0 || mxr >= map[0].length) {
      return true;
    }

    return (
      map[my][mx] === 1 ||
      map[myr][mx] === 1 ||
      map[my][mxr] === 1 ||
      map[myr][mxr] === 1
    );
  }

  // Попытка сменить направление на тот, который ведёт к target (первая клетка по BFS)
  changeDirectionIfPossible() {
    if (!this.target) return;

    const destCell = this.getTargetCell(this.target);
    if (!destCell) return;

    const destX = destCell.x;
    const destY = destCell.y;

    const oldDirection = this.direction;
    const newDir = this.calculateNewDirection(map, destX, destY);

    if (typeof newDir === "number") {
      this.direction = newDir;
    } else {
      // если путь не найден — если текущее направление невалидно — выбираем случайное
      if (typeof this.direction !== "number") {
        this.changeDirectionRandomly();
      }
      // не возвращаем старое direction принудительно
    }
  }

  // BFS: возвращает направление (DIRECTION_*) для первого шага к destX/destY или undefined
  calculateNewDirection(mapData, destX, destY) {
    if (!mapData || !mapData[0]) return undefined;

    const startX = this.getMapX();
    const startY = this.getMapY();

    if (startX === destX && startY === destY) return undefined;

    // копия карты для пометок
    const mp = [];
    for (let i = 0; i < mapData.length; i++) mp[i] = mapData[i].slice();

    const queue = [{
      x: startX,
      y: startY,
      moves: []
    }];

    // пометка старта как посещённого
    if (mp[startY] && typeof mp[startY][startX] !== "undefined") mp[startY][startX] = 1;

    while (queue.length) {
      const node = queue.shift();

      // дошли до цели
      if (node.x === destX && node.y === destY) {
        return node.moves.length > 0 ? node.moves[0] : undefined;
      }

      const neighbors = this.addNeighbors(node, mp);
      for (let i = 0; i < neighbors.length; i++) {
        const n = neighbors[i];
        // помечаем как посещённый (чтобы не зацикливаться)
        if (mp[n.y] && typeof mp[n.y][n.x] !== "undefined") mp[n.y][n.x] = 1;
        queue.push(n);
      }
    }

    return undefined;
  }

  // Возвращает список соседей (узлы с moves)
  addNeighbors(node, mp) {
    const res = [];
    const rows = mp.length;
    const cols = mp[0].length;

    // left
    if (node.x - 1 >= 0 && mp[node.y][node.x - 1] !== 1) {
      const m = node.moves.slice(); m.push(DIRECTION_LEFT);
      res.push({ x: node.x - 1, y: node.y, moves: m });
    }
    // right
    if (node.x + 1 < cols && mp[node.y][node.x + 1] !== 1) {
      const m = node.moves.slice(); m.push(DIRECTION_RIGHT);
      res.push({ x: node.x + 1, y: node.y, moves: m });
    }
    // up
    if (node.y - 1 >= 0 && mp[node.y - 1][node.x] !== 1) {
      const m = node.moves.slice(); m.push(DIRECTION_UP);
      res.push({ x: node.x, y: node.y - 1, moves: m });
    }
    // down
    if (node.y + 1 < rows && mp[node.y + 1][node.x] !== 1) {
      const m = node.moves.slice(); m.push(DIRECTION_BOTTOM);
      res.push({ x: node.x, y: node.y + 1, moves: m });
    }

    return res;
  }

  // проверка дистанции до Pacman (в клетках)
  isInRangeOfPacman() {
    if (!pacman) return false;
    const xDistance = Math.abs(pacman.getMapX() - this.getMapX());
    const yDistance = Math.abs(pacman.getMapY() - this.getMapY());
    const dist = Math.sqrt(xDistance * xDistance + yDistance * yDistance);
    return dist <= this.range;
  }

  draw() {
    canvasContext.drawImage(
      ghostFrames,
      this.imageX,
      this.imageY,
      this.imageWidth,
      this.imageHeight,
      this.x,
      this.y,
      this.width,
      this.height
    );
    if (DEBUG_GHOST_RANGE) {
      canvasContext.beginPath();
      canvasContext.strokeStyle = "red";
      canvasContext.arc(
        this.x + oneBlockSize / 2,
        this.y + oneBlockSize / 2,
        this.range * oneBlockSize,
        0,
        2 * Math.PI
      );
      canvasContext.stroke();
    }
  }

  getMapX() { return Math.floor(this.x / oneBlockSize); }
  getMapY() { return Math.floor(this.y / oneBlockSize); }
  getMapXRightSide() { return Math.floor((this.x + this.width - 1) / oneBlockSize); }
  getMapYRightSide() { return Math.floor((this.y + this.height - 1) / oneBlockSize); }

  destroy() {
    if (this._randomTimer) {
      clearInterval(this._randomTimer);
      this._randomTimer = null;
    }
  }
}
