// Bear vs Bees - Honey Tower Roguelite
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Disable smoothing for pixelated look
ctx.imageSmoothingEnabled = false;

// Game state
let gameRunning = false;
let currentFloor = 1;
const MAX_FLOORS = 6;
const PIXEL_SIZE = 4;

// Weapon stats: { damage, cooldown, hitboxWidth, hitboxHeight, range (for gun), type }
const WEAPONS = {
  chainsaw: { damage: 40, cooldown: 35, hitboxW: 28, hitboxH: 20, type: 'melee' },
  gun:      { damage: 15, cooldown: 12, hitboxW: 12, hitboxH: 8, type: 'ranged' },
  spear:    { damage: 25, cooldown: 22, hitboxW: 36, hitboxH: 12, type: 'melee' }
};

// Player
const player = {
  x: canvas.width / 2 - 12,
  y: canvas.height / 2 - 12,
  width: 24,
  height: 24,
  speed: 3,
  health: 100,
  maxHealth: 100,
  honey: 0,
  facing: 'right',
  weapon: 'chainsaw',
  attackCooldown: 0,
  attackDuration: 0,
  invincible: 0
};

// Projectiles (for gun)
let projectiles = [];

// Entities
let bees = [];
let honeyDrops = [];
let stairs = null;

// Input
const keys = {};
let mouseX = 0, mouseY = 0;

// Colors
const COLORS = {
  bear: '#8B4513',
  bearDark: '#5D2E0C',
  bearLight: '#A0522D',
  bee: '#FFD700',
  beeDark: '#333',
  honey: '#FFA500',
  honeyLight: '#FFD700',
  floor: '#D2B48C',
  wall: '#654321',
  bg: '#3d2814'
};

function initFloor(floor) {
  bees = [];
  honeyDrops = [];
  projectiles = [];
  stairs = null;

  const beeCount = 3 + floor * 2;
  const honeyCount = 2 + floor;

  for (let i = 0; i < beeCount; i++) {
    bees.push({
      x: 80 + Math.random() * (canvas.width - 160),
      y: 60 + Math.random() * (canvas.height - 120),
      width: 16,
      height: 16,
      health: 20 + floor * 5,
      speed: 1 + floor * 0.3,
      damage: 5 + floor * 2
    });
  }

  for (let i = 0; i < honeyCount; i++) {
    honeyDrops.push({
      x: 60 + Math.random() * (canvas.width - 120),
      y: 80 + Math.random() * (canvas.height - 160),
      width: 12,
      height: 12,
      collected: false
    });
  }

  player.x = canvas.width / 2 - player.width / 2;
  player.y = canvas.height - 80;
  stairs = null;
}

function drawPixelRect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x / PIXEL_SIZE) * PIXEL_SIZE, Math.floor(y / PIXEL_SIZE) * PIXEL_SIZE, w, h);
}

function drawBear() {
  const px = Math.floor(player.x / PIXEL_SIZE) * PIXEL_SIZE;
  const py = Math.floor(player.y / PIXEL_SIZE) * PIXEL_SIZE;
  const w = player.width;
  const h = player.height;

  // Body - pixelated bear
  ctx.fillStyle = COLORS.bear;
  ctx.fillRect(px, py, w, h);

  // Ears
  ctx.fillStyle = COLORS.bearDark;
  ctx.fillRect(px, py, 8, 8);
  ctx.fillRect(px + w - 8, py, 8, 8);

  // Face
  ctx.fillStyle = COLORS.bearLight;
  ctx.fillRect(px + 4, py + 8, w - 8, 12);

  // Eyes
  ctx.fillStyle = '#000';
  const eyeOffset = player.facing === 'right' ? 2 : -2;
  ctx.fillRect(px + 6 + eyeOffset, py + 12, 4, 4);
  ctx.fillRect(px + 14 + eyeOffset, py + 12, 4, 4);

  // Snout
  ctx.fillStyle = COLORS.bearDark;
  ctx.fillRect(px + 8, py + 16, 8, 6);

  // Weapon attack visual
  if (player.attackDuration > 0) {
    const wpn = WEAPONS[player.weapon];
    ctx.fillStyle = player.weapon === 'chainsaw' ? '#888' : player.weapon === 'gun' ? '#666' : '#c0c0c0';
    const weaponX = player.facing === 'right' ? px + w : px - wpn.hitboxW;
    ctx.fillRect(weaponX, py + 6, wpn.hitboxW, wpn.hitboxH);
  }
}

function drawBee(bee) {
  const px = Math.floor(bee.x / PIXEL_SIZE) * PIXEL_SIZE;
  const py = Math.floor(bee.y / PIXEL_SIZE) * PIXEL_SIZE;

  // Body stripes
  ctx.fillStyle = COLORS.bee;
  ctx.fillRect(px, py, 16, 16);
  ctx.fillStyle = COLORS.beeDark;
  ctx.fillRect(px + 4, py, 4, 16);
  ctx.fillRect(px + 12, py, 4, 16);

  // Wings
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(px - 2, py + 2, 6, 6);
  ctx.fillRect(px + 12, py + 2, 6, 6);
}

function drawHoney(drop) {
  if (drop.collected) return;
  const px = Math.floor(drop.x / PIXEL_SIZE) * PIXEL_SIZE;
  const py = Math.floor(drop.y / PIXEL_SIZE) * PIXEL_SIZE;

  ctx.fillStyle = COLORS.honey;
  ctx.fillRect(px, py, 12, 12);
  ctx.fillStyle = COLORS.honeyLight;
  ctx.fillRect(px + 2, py + 2, 4, 4);
}

function drawStairs() {
  if (!stairs) return;
  const px = canvas.width / 2 - 20;
  const py = 20;

  ctx.fillStyle = COLORS.wall;
  ctx.fillRect(px, py, 40, 30);
  ctx.fillStyle = COLORS.floor;
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(px + 5, py + 5 + i * 8, 30, 6);
  }
  ctx.fillStyle = '#ffd700';
  ctx.font = '8px "Press Start 2P"';
  ctx.fillText(currentFloor === 0 ? 'HONEY!' : 'DOWN', px + 2, py + 28);
}

function drawBackground() {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Hexagon pattern - beehive feel
  ctx.strokeStyle = 'rgba(139, 69, 19, 0.3)';
  ctx.lineWidth = 1;
  for (let y = 0; y < canvas.height; y += 30) {
    for (let x = (y / 30) % 2 * 25; x < canvas.width; x += 50) {
      ctx.strokeRect(x, y, 20, 20);
    }
  }

  // Floor label
  ctx.fillStyle = '#ffd700';
  ctx.font = '10px "Press Start 2P"';
  ctx.fillText(`FLOOR ${currentFloor}`, 10, 25);
}

function checkCollision(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
         a.y < b.y + b.height && a.y + a.height > b.y;
}

function update() {
  if (!gameRunning) return;

  // Player movement
  const dx = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  const dy = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);

  if (dx !== 0) player.facing = dx > 0 ? 'right' : 'left';

  if (dx !== 0 || dy !== 0) {
    const len = Math.sqrt(dx * dx + dy * dy);
    player.x += (dx / len) * player.speed;
    player.y += (dy / len) * player.speed;
  }

  // Clamp to canvas
  player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
  player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));

  // Cooldowns
  if (player.attackCooldown > 0) player.attackCooldown--;
  if (player.attackDuration > 0) player.attackDuration--;
  if (player.invincible > 0) player.invincible--;

  const wpn = WEAPONS[player.weapon];

  // Attack (trigger first)
  if (keys['Space'] && player.attackCooldown === 0) {
    player.attackCooldown = wpn.cooldown;
    player.attackDuration = Math.max(12, wpn.cooldown * 0.5);

    if (wpn.type === 'ranged') {
      projectiles.push({
        x: player.facing === 'right' ? player.x + player.width : player.x - 12,
        y: player.y + player.height / 2 - 4,
        width: 12,
        height: 8,
        vx: player.facing === 'right' ? 8 : -8,
        vy: 0,
        damage: wpn.damage
      });
    }
  }

  // Melee attack hitbox - active for most of the attack animation
  const attackActive = player.attackDuration > 2;
  const attackBox = attackActive && wpn.type === 'melee' ? {
    x: player.facing === 'right' ? player.x + player.width : player.x - wpn.hitboxW,
    y: player.y + 6,
    width: wpn.hitboxW,
    height: wpn.hitboxH
  } : null;

  // Update projectiles (gun)
  projectiles = projectiles.filter(p => {
    p.x += p.vx;
    p.y += p.vy;
    if (p.x < -20 || p.x > canvas.width + 20) return false;
    for (const bee of bees) {
      if (checkCollision(p, bee)) {
        bee.health -= p.damage;
        return false;
      }
    }
    return true;
  });

  // Update bees
  bees = bees.filter(bee => bee.health > 0);
  for (const bee of bees) {
    const ax = player.x + player.width / 2 - bee.x - bee.width / 2;
    const ay = player.y + player.height / 2 - bee.y - bee.height / 2;
    const dist = Math.sqrt(ax * ax + ay * ay) || 1;
    bee.x += (ax / dist) * bee.speed;
    bee.y += (ay / dist) * bee.speed;

    // Melee attack damage
    if (attackBox && checkCollision(bee, attackBox)) {
      bee.health -= wpn.damage;
    }

    // Bee damages player
    if (player.invincible === 0 && checkCollision(player, bee)) {
      player.health -= bee.damage;
      player.invincible = 60;
      if (player.health <= 0) {
        gameOver();
      }
    }
  }

  // Honey collection
  for (const drop of honeyDrops) {
    if (!drop.collected && checkCollision(player, drop)) {
      drop.collected = true;
      player.honey++;
      player.health = Math.min(player.maxHealth, player.health + 15);
      updateUI();
    }
  }

  // Spawn stairs when all bees dead
  if (bees.length === 0 && !stairs) {
    stairs = { x: canvas.width / 2 - 20, y: 20, width: 40, height: 30 };
  }

  // Stairs collision - floor 0 stairs = ultimate honey = victory
  if (stairs && checkCollision(player, stairs)) {
    if (currentFloor === 0) {
      victory();
    } else {
      currentFloor--;
      document.getElementById('floor-transition').classList.remove('hidden');
      document.getElementById('transition-text').textContent = `Floor ${currentFloor}`;
      setTimeout(() => {
        document.getElementById('floor-transition').classList.add('hidden');
        initFloor(currentFloor);
        updateUI();
      }, 1500);
    }
  }
}

function gameOver() {
  gameRunning = false;
  document.getElementById('final-stats').textContent = `You reached Floor ${currentFloor} with ${player.honey} honey`;
  document.getElementById('game-over-screen').classList.remove('hidden');
}

function victory() {
  gameRunning = false;
  document.getElementById('victory-screen').classList.remove('hidden');
}

function updateUI() {
  document.getElementById('health-display').textContent = `❤️ ${Math.max(0, player.health)}`;
  document.getElementById('honey-display').textContent = `🍯 ${player.honey}`;
  document.getElementById('floor-display').textContent = `⬇️ Floor ${currentFloor}`;
}

function render() {
  drawBackground();
  honeyDrops.forEach(drawHoney);
  (projectiles || []).forEach(p => {
    ctx.fillStyle = '#ffdd00';
    ctx.fillRect(Math.floor(p.x / PIXEL_SIZE) * PIXEL_SIZE, Math.floor(p.y / PIXEL_SIZE) * PIXEL_SIZE, p.width, p.height);
  });
  bees.forEach(drawBee);
  drawStairs();
  if (player.invincible % 8 < 4) drawBear();
}

function gameLoop() {
  update();
  render();
  requestAnimationFrame(gameLoop);
}

function startGame(weapon) {
  if (weapon) player.weapon = weapon;

  currentFloor = MAX_FLOORS;
  player.health = 100;
  player.maxHealth = 100;
  player.honey = 0;
  player.invincible = 0;

  document.getElementById('menu-screen').classList.add('hidden');
  document.getElementById('weapon-select-screen').classList.add('hidden');
  document.getElementById('game-over-screen').classList.add('hidden');
  document.getElementById('victory-screen').classList.add('hidden');

  initFloor(currentFloor);
  updateUI();
  gameRunning = true;
  document.getElementById('game-canvas').focus();
}

function showWeaponSelect() {
  document.getElementById('menu-screen').classList.add('hidden');
  document.getElementById('weapon-select-screen').classList.remove('hidden');
}

// Event listeners
document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
});

document.addEventListener('keyup', e => keys[e.code] = false);

document.getElementById('start-btn').addEventListener('click', showWeaponSelect);

document.querySelectorAll('.weapon-btn').forEach(btn => {
  btn.addEventListener('click', () => startGame(btn.dataset.weapon));
});

document.getElementById('restart-btn').addEventListener('click', () => showWeaponSelect());
document.getElementById('victory-restart-btn').addEventListener('click', () => showWeaponSelect());

canvas.addEventListener('click', () => { if (gameRunning) canvas.focus(); });

gameLoop();
