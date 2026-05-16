// pacman.js
// Класс Pacman — исправленная и рабочая версия.
// Зависит от глобальных переменных: oneBlockSize, map, canvasContext, pacmanFrames
// Убедись, что этот файл подключён BEFORE game.js

class Pacman {
  constructor(x, y, width, height, speed) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.speed = speed;
    this.direction = DIRECTION_RIGHT;
    this.nextDirection = this.direction;
    this.currentFrame = 1;
    this.frameCount = 7;

    this._animTimer = setInterval(() => {
      this.changeAnimation();
    }, 100);
  }

  // основной процесс движения
  moveProcess() {
    // пытаемся изменить направление, если игрок нажал клавишу
    this.changeDirectionIfPossible();

    // двигаемся вперёд
    this.moveForwards();

    // если есть столкновение со стеной — откат и ставим в очередь null
    if (this.checkCollision()) {
      this.moveBackwards();
    // если столкнулись, просто откатываемся
    }
  }

  eat() {
    const mapX = this.getMapX();
    const mapY = this.getMapY();
    if (
      mapY >= 0 &&
      mapY < map.length &&
      mapX >= 0 &&
      mapX < map[0].length &&
      (map[mapY][mapX] === 2 || map[mapY][mapX] === 4)
    ) {
      if (map[mapY][mapX] === 2) {
        map[mapY][mapX] = 3;
        score++;
        if (typeof onPelletEaten === "function") onPelletEaten();
      } else if (map[mapY][mapX] === 4) {
        map[mapY][mapX] = 3;
        if (typeof getBonusPoints === "function") {
          score += getBonusPoints();
        } else {
          score += 50;
        }
        if (typeof onBonusEaten === "function") onBonusEaten();
      }
    }
  }

  // откат назад при столкновении
  moveBackwards() {
    switch (this.direction) {
      case DIRECTION_RIGHT:
        this.x -= this.speed;
        break;
      case DIRECTION_LEFT:
        this.x += this.speed;
        break;
      case DIRECTION_UP:
        this.y += this.speed;
        break;
      case DIRECTION_BOTTOM:
        this.y -= this.speed;
        break;
    }
  }

  // движение вперёд
  moveForwards() {
    switch (this.direction) {
      case DIRECTION_RIGHT:
        this.x += this.speed;
        break;
      case DIRECTION_LEFT:
        this.x -= this.speed;
        break;
      case DIRECTION_UP:
        this.y -= this.speed;
        break;
      case DIRECTION_BOTTOM:
        this.y += this.speed;
        break;
    }
  }

  // проверка столкновения с клетками-стенами (четыре угла)
  checkCollision() {
    const mapX = this.getMapX();
    const mapY = this.getMapY();
    const mapXR = this.getMapXRightSide();
    const mapYR = this.getMapYRightSide();

    // если вышли за границы — считаем столкновением (можно изменить)
    if (
      mapY < 0 || mapY >= map.length ||
      mapYR < 0 || mapYR >= map.length ||
      mapX < 0 || mapX >= map[0].length ||
      mapXR < 0 || mapXR >= map[0].length
    ) {
      return true;
    }

    if (
      map[mapY][mapX] === 1 ||
      map[mapYR][mapX] === 1 ||
      map[mapY][mapXR] === 1 ||
      map[mapYR][mapXR] === 1
    ) {
      return true;
    }

    return false;
  }

  // заглушка для столкновения с привидениями
  checkGhostCollision() {
    for(let i = 0; i < ghosts.length; i++) {
      let ghost = ghosts[i]
      if (
        ghost.getMapX() == this.getMapX() &&
        ghost.getMapY() == this.getMapY()
      ) {
        return true
      }
    }
    return false
    }

  // пытаемся сменить направление на nextDirection — без прохода через стену
  changeDirectionIfPossible() {
    if(this.direction == this.nextDirection) return

    let tempDirection = this.direction
    this.direction = this.nextDirection
    this.moveForwards()
    if(this.checkCollision()) {
      this.moveBackwards()
      this.direction = tempDirection
    } else {
      this.moveBackwards()
    }
  }

  // переключение кадра анимации
  changeAnimation() {
    this.currentFrame++;
    if (this.currentFrame > this.frameCount) this.currentFrame = 1;
  }

  // рисование пакмана с поворотом в зависимости от направления
  draw() {
    // сохраняем контекст
    canvasContext.save();

    const centerX = this.x + this.width / 2;
    const centerY = this.y + this.height / 2;

    // перенос в центр спрайта
    canvasContext.translate(centerX, centerY);

    // угол поворота в радианах: direction * 90deg
    // порядок направлений должен соответствовать твоим константам
    // DIRECTION_RIGHT = 4 -> angle 0
    // DIRECTION_BOTTOM = 1 -> 90deg, DIRECTION_LEFT = 2 -> 180deg, DIRECTION_UP = 3 -> -90deg
    let angle = 0;
    switch (this.direction) {
      case DIRECTION_RIGHT:
        angle = 0;
        break;
      case DIRECTION_BOTTOM:
        angle = Math.PI / 2;
        break;
      case DIRECTION_LEFT:
        angle = Math.PI;
        break;
      case DIRECTION_UP:
        angle = -Math.PI / 2;
        break;
      default:
        angle = 0;
    }

    canvasContext.rotate(angle);

    // вернём систему координат, чтобы рисовать кадр с верхнего-левого угла
    canvasContext.translate(-centerX, -centerY);

    // рассчитываем sourceX для drawImage (кадры идут по горизонтали)
    const sourceX = (this.currentFrame - 1) * oneBlockSize;

    // рисуем спрайт
    canvasContext.drawImage(
      pacmanFrames,
      sourceX,
      0,
      oneBlockSize,
      oneBlockSize,
      this.x,
      this.y,
      this.width,
      this.height
    );

    // восстанавливаем
    canvasContext.restore();
  }

  // вспомогательные — получение индексов карты по координатам
  getMapX() {
    return parseInt(this.x / oneBlockSize);
  }
  getMapY() {
    return parseInt(this.y / oneBlockSize);
  }
  getMapXRightSide() {
    return parseInt((this.x + 0.9999 * oneBlockSize) / oneBlockSize);
  }
  getMapYRightSide() {
    return parseInt((this.y + 0.9999 * oneBlockSize) / oneBlockSize);
  }

  destroy() {
    if (this._animTimer) {
      clearInterval(this._animTimer);
      this._animTimer = null;
    }
  }
}

