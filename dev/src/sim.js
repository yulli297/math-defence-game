// ================= 게임 규칙(전투) =================
// 숫자를 바꾸면 밸런스가 바뀌어요.
const W = 1280, H = 720;
// 배경 그림(bg_field.png) 속 성탑에 맞춘 위치예요. 배경 그림을 바꾸면 이 숫자들만 고치면 돼요.
const WALL_X = 1065;           // 성탑 앞면 x (몬스터가 여기서 멈춰 성을 공격)
// 타워 6칸: 성탑 받침대 3층 × 돌판 2개 (x, y는 타워 그림의 가운데)
const SLOTS = [   // y = 타워 가운데. 타워 바닥(y + 40)이 돌판 윗면에 닿아요.
  { x: 1103, y: 82 },  { x: 1188, y: 82 },
  { x: 1103, y: 165 }, { x: 1188, y: 167 },
  { x: 1103, y: 244 }, { x: 1188, y: 248 },
];
const GROUND_TOP = 502, GROUND_BOT = 586;   // 몬스터 발 위치 범위 (흙길)
const WALL_MAX = 300;          // 성벽 체력
const ROUNDS = 10;
const START_GOLD = 50;        // 처음 주는 골드 (문제를 어려워해도 타워 1개는 세울 수 있게)
const HP_GROW = 0.55;         // 라운드마다 일반 몬스터 체력 증가율

const TOWERS = {
  gun:   { name: '총 타워',        short: '총',   icon: '🔫', color: '#8d99ae', desc: '한 마리씩 빠르게 쏴요',
           cost: [40, 40, 70],  dmg: [10, 18, 30], rate: [0.5, 0.42, 0.34], range: 740 },
  ice:   { name: '얼음 타워',      short: '얼음', icon: '❄️', color: '#4fc3f7', desc: '맞은 몬스터가 느려져요',
           cost: [50, 50, 80],  dmg: [4, 7, 11],  rate: [1.0, 0.9, 0.8],  range: 640, slow: [0.35, 0.45, 0.55], slowTime: 2.2 },
  fire:  { name: '불 타워',        short: '불',   icon: '🔥', color: '#ff7043', desc: '터지면서 주변까지 불태워요',
           cost: [70, 70, 110], dmg: [22, 38, 64], rate: [1.6, 1.5, 1.4],  range: 620, splash: [70, 85, 100] },
  laser: { name: '레이저 대포',    short: '레이저', icon: '🔆', color: '#9ccc65', desc: '한 줄로 꿰뚫어 여러 마리를 맞혀요',
           cost: [100, 100, 150], dmg: [26, 48, 82], rate: [2.2, 2.0, 1.8],  range: 980, width: 34 },
};
const TOWER_ORDER = ['gun', 'ice', 'fire', 'laser'];

// h = 화면에 그릴 키(px), w = 너비(그림 비율에 맞춤). 일반 < 네임드 < 중간 보스 < 최종 보스 순서로 커져요.
const MONS = {
  slime:       { name: '슬라임',        img: 'mon_slime',         emoji: '🟢', hp: 30,   spd: 36, atk: 3,  gold: 1,  h: 44,  w: 54 },
  goblin:      { name: '고블린',        img: 'mon_goblin',        emoji: '👺', hp: 55,   spd: 46, atk: 4,  gold: 2,  h: 70,  w: 54 },
  wolf:        { name: '늑대',          img: 'mon_wolf',          emoji: '🐺', hp: 40,   spd: 85, atk: 4,  gold: 2,  h: 54,  w: 78 },
  skeleton:    { name: '해골 전사',     img: 'mon_skeleton',      emoji: '💀', hp: 120,  spd: 34, atk: 6,  gold: 3,  h: 76,  w: 50 },
  wolfking:    { name: '붉은 늑대 대장', img: 'named_wolfking',   emoji: '🐺', hp: 750,  spd: 52, atk: 12, gold: 30, h: 96,  w: 138, boss: 'named' },
  ogre:        { name: '오우거',        img: 'boss_ogre',         emoji: '👹', hp: 3400, spd: 30, atk: 20, gold: 40, h: 140, w: 114, boss: 'named' },
  blackknight: { name: '흑기사',        img: 'named_blackknight', emoji: '🛡️', hp: 2000, spd: 36, atk: 20, gold: 50, h: 150, w: 162, boss: 'mid' },
  dragon:      { name: '붉은 용',       img: 'boss_dragon',       emoji: '🐉', hp: 10000, spd: 22, atk: 35, gold: 0, h: 220, w: 292, boss: 'final' },
};
const BOSS_Q = { named: 1, mid: 2, final: 3 };      // 보스 등장 때 문제 수
const BOSS_LABEL = { named: '네임드 몬스터', mid: '중간 보스', final: '최종 보스' };

const WAVES = [
  { list: [['slime', 18]] },
  { list: [['slime', 14], ['goblin', 10]] },
  { list: [['slime', 10], ['goblin', 14]], boss: 'wolfking' },
  { list: [['goblin', 16], ['wolf', 12]] },
  { list: [['goblin', 14], ['wolf', 10], ['skeleton', 6]], boss: 'blackknight' },
  { list: [['goblin', 12], ['wolf', 14], ['skeleton', 10]] },
  { list: [['goblin', 12], ['wolf', 16], ['skeleton', 14]] },
  { list: [['wolf', 16], ['skeleton', 16]], boss: 'ogre' },
  { list: [['goblin', 14], ['wolf', 20], ['skeleton', 20]] },
  { list: [['wolf', 18], ['skeleton', 18]], boss: 'dragon' },
];
const ROUND_BONUS = r => 15 + 3 * r;   // 라운드를 막으면 받는 골드

const BUFFS = {
  attack:  { name: '분노의 함성', img: 'buff_attack',  emoji: '⚔️', desc: '이번 라운드 동안 모든 타워 공격력 +50%' },
  upgrade: { name: '대장장이',   img: 'buff_upgrade', emoji: '⬆️', desc: '타워 1개를 무료로 강화해요' },
  repair:  { name: '성벽 수리',  img: 'buff_repair',  emoji: '🧱', desc: '성벽 체력을 30% 회복해요' },
  freeze:  { name: '얼음 폭풍',  img: 'buff_freeze',  emoji: '❄️', desc: '몬스터가 6초 동안 크게 느려져요' },
  gold:    { name: '전리품',     img: 'buff_gold',    emoji: '💰', desc: '골드 +50' },
};

function shuffleArr(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function newGame() {
  return { round: 0, gold: START_GOLD, wall: WALL_MAX, towers: Array(SLOTS.length).fill(null), mons: [], shots: [], fx: [],
           queue: [], spawnT: 0, spawnGap: 1.2, time: 0, atkMul: 1, freezeUntil: -1, events: [], phase: 'prep', nextId: 1 };
}

function startRound(g) {
  g.round++;
  const w = WAVES[g.round - 1];
  const q = [];
  w.list.forEach(([t, c]) => { for (let i = 0; i < c; i++) q.push(t); });
  shuffleArr(q);
  if (w.boss) q.splice(Math.floor(q.length / 2), 0, w.boss);
  g.queue = q; g.spawnT = 0.6; g.spawnGap = Math.max(0.55, 1.15 - 0.06 * g.round);
  g.atkMul = 1; g.phase = 'battle';
}

function spawnMon(g, type) {
  const b = MONS[type];
  const hpm = b.boss ? 1 : 1 + HP_GROW * (g.round - 1);
  const y = b.boss ? GROUND_TOP + (GROUND_BOT - GROUND_TOP) * 0.55 : GROUND_TOP + Math.random() * (GROUND_BOT - GROUND_TOP);
  const m = { id: g.nextId++, type, x: -70, y, hp: b.hp * hpm, maxHp: b.hp * hpm, spd: b.spd, slowUntil: -1, slowAmt: 0,
              atkAcc: 0, boss: b.boss || null, size: b.h, w: b.w, phase: Math.random() * 6, hitT: 0, attacking: false };
  g.mons.push(m);
  if (m.boss) g.events.push({ type: 'boss', mon: m });
}

function towerPos(i) { return SLOTS[i]; }

function hurt(g, m, dmg) {
  if (m.dead) return;
  m.hp -= dmg; m.hitT = 0.12;
  g.fx.push({ k: 'num', x: m.x + (Math.random() * 20 - 10), y: m.y - m.size * 0.7, t: 0.7, v: Math.round(dmg) });
  if (m.hp <= 0) {
    m.dead = true; const gold = MONS[m.type].gold; g.gold += gold;
    g.fx.push({ k: 'pop', x: m.x, y: m.y - m.size * 0.4, t: 0.4, r: m.size * 0.6 });
    if (gold) g.fx.push({ k: 'gold', x: m.x, y: m.y - m.size, t: 0.9, v: gold });
  }
}

function findTarget(g, tw, i) {
  const T = TOWERS[tw.type], p = towerPos(i);
  let best = null;
  for (const m of g.mons) {
    if (m.dead || m.x < -30) continue;
    if (p.x - m.x > T.range) continue;
    if (m.hp - (m.pend || 0) <= 0) continue;   // 이미 날아가는 공격으로 쓰러질 몬스터는 건너뜀
    if (!best || m.x > best.x) best = m;
  }
  return best;
}

function fireTower(g, tw, i, m) {
  const T = TOWERS[tw.type], L = tw.lv - 1, p = towerPos(i), dmg = T.dmg[L] * g.atkMul;
  const ox = p.x - 34, oy = p.y;
  if (tw.type === 'gun') {
    g.shots.push({ k: 'gun', x: ox, y: oy, tid: m.id, tx: m.x, ty: m.y - m.size * 0.4, spd: 1300, dmg });
    m.pend = (m.pend || 0) + dmg;
    g.fx.push({ k: 'flash', x: ox - 6, y: oy, t: 0.08 });
  } else if (tw.type === 'ice') {
    m.pend = (m.pend || 0) + dmg;
    g.shots.push({ k: 'ice', x: ox, y: oy, tid: m.id, tx: m.x, ty: m.y - m.size * 0.4, spd: 760, dmg, slow: T.slow[L], st: T.slowTime });
  } else if (tw.type === 'fire') {
    g.shots.push({ k: 'fire', x: ox, y: oy, tid: m.id, tx: m.x, ty: m.y - m.size * 0.4, spd: 620, dmg, r: T.splash[L] });
  } else if (tw.type === 'laser') {
    const tx = m.x, ty = m.y - m.size * 0.4;
    let dx = tx - ox, dy = ty - oy; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    for (const o of g.mons) {
      if (o.dead) continue;
      const vx = o.x - ox, vy = (o.y - o.size * 0.4) - oy, along = vx * dx + vy * dy;
      if (along < 0 || along > T.range * 1.5) continue;
      const perp = Math.abs(vx * dy - vy * dx);
      if (perp < T.width + o.size * 0.35) hurt(g, o, dmg);
    }
    g.fx.push({ k: 'laser', x1: ox, y1: oy, x2: ox + dx * 1600, y2: oy + dy * 1600, t: 0.22, w: 6 + tw.lv * 3 });
  }
}

function update(g, dt) {
  if (g.phase !== 'battle') return;
  g.time += dt;
  // 몬스터 등장
  if (g.queue.length) {
    g.spawnT -= dt;
    if (g.spawnT <= 0) { spawnMon(g, g.queue.shift()); g.spawnT = g.spawnGap * (Math.random() < 0.25 ? 0.25 : 0.6 + Math.random() * 0.8); }
  }
  // 몬스터 이동·공격
  for (const m of g.mons) {
    if (m.dead) continue;
    let sp = m.spd;
    if (g.time < m.slowUntil) sp *= 1 - m.slowAmt;
    if (g.time < g.freezeUntil) sp *= 0.35;
    m.phase += dt * sp / 12;
    if (m.hitT > 0) m.hitT -= dt;
    const stopX = WALL_X - m.w * 0.42;   // 몸 앞쪽이 성문에 닿으면 멈춤
    if (m.x < stopX) { m.x = Math.min(stopX, m.x + sp * dt); m.attacking = false; }
    else {
      m.attacking = true; m.atkAcc += dt;
      if (m.atkAcc >= 1) {
        m.atkAcc -= 1; g.wall -= MONS[m.type].atk;
        g.fx.push({ k: 'wallhit', x: WALL_X + 6, y: m.y - m.size * 0.5, t: 0.3 });
      }
    }
  }
  // 타워
  g.towers.forEach((tw, i) => {
    if (!tw) return;
    tw.cd -= dt; if (tw.recoil > 0) tw.recoil -= dt;
    if (tw.cd <= 0) {
      const m = findTarget(g, tw, i);
      if (m) { fireTower(g, tw, i, m); tw.cd = TOWERS[tw.type].rate[tw.lv - 1]; tw.recoil = 0.12; }
      else tw.cd = 0.1;
    }
  });
  // 투사체
  for (const s of g.shots) {
    const tg = g.mons.find(m => m.id === s.tid && !m.dead);
    if (tg) { s.tx = tg.x; s.ty = tg.y - tg.size * 0.4; }
    const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), step = s.spd * dt;
    if (d <= step + 4) {
      s.done = true;
      if (s.k === 'gun') {
        if (tg) { tg.pend -= s.dmg; hurt(g, tg, s.dmg); }
        g.fx.push({ k: 'spark', x: s.tx, y: s.ty, t: 0.18 });
      } else if (s.k === 'ice') {
        if (tg) { tg.pend -= s.dmg; hurt(g, tg, s.dmg); const still = g.time < tg.slowUntil ? tg.slowAmt : 0; tg.slowAmt = Math.max(still, s.slow); tg.slowUntil = g.time + s.st; }
        g.fx.push({ k: 'icehit', x: s.tx, y: s.ty, t: 0.3 });
      } else if (s.k === 'fire') {
        for (const m of g.mons) { if (!m.dead && Math.hypot(m.x - s.tx, (m.y - m.size * 0.4) - s.ty) < s.r + m.size * 0.3) hurt(g, m, s.dmg); }
        g.fx.push({ k: 'boom', x: s.tx, y: s.ty, t: 0.4, r: s.r });
      }
    } else { s.x += dx / d * step; s.y += dy / d * step; s.ang = Math.atan2(dy, dx); }
  }
  g.shots = g.shots.filter(s => !s.done);
  g.mons = g.mons.filter(m => !m.dead);
  for (const f of g.fx) f.t -= dt;
  g.fx = g.fx.filter(f => f.t > 0);
  // 끝 확인
  if (g.wall <= 0) { g.wall = 0; g.phase = 'lost'; g.events.push({ type: 'lose' }); }
  else if (!g.queue.length && !g.mons.length) {
    g.shots = []; g.fx = []; g.atkMul = 1; g.freezeUntil = -1;
    if (g.round >= ROUNDS) { g.phase = 'won'; g.events.push({ type: 'win' }); }
    else { const b = ROUND_BONUS(g.round); g.gold += b; g.phase = 'prep'; g.events.push({ type: 'clear', bonus: b }); }
  }
}

// 상점
function buildTower(g, i, type) {
  const c = TOWERS[type].cost[0];
  if (g.towers[i] || g.gold < c) return false;
  g.gold -= c; g.towers[i] = { type, lv: 1, cd: 0.3, spent: c, recoil: 0 }; return true;
}
function upgradeCost(tw) { return tw.lv >= 3 ? null : TOWERS[tw.type].cost[tw.lv]; }
function upgradeTower(g, i, free) {
  const tw = g.towers[i]; if (!tw || tw.lv >= 3) return false;
  const c = upgradeCost(tw);
  if (!free) { if (g.gold < c) return false; g.gold -= c; tw.spent += c; }
  tw.lv++; return true;
}
function sellValue(tw) { return Math.floor(tw.spent * 0.5); }
function sellTower(g, i) { const tw = g.towers[i]; if (!tw) return; g.gold += sellValue(tw); g.towers[i] = null; }
function applyBuff(g, id) {
  if (id === 'attack') g.atkMul += 0.5;
  else if (id === 'repair') g.wall = Math.min(WALL_MAX, g.wall + WALL_MAX * 0.3);
  else if (id === 'freeze') g.freezeUntil = g.time + 6;
  else if (id === 'gold') g.gold += 50;
}
