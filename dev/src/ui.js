// ================= 화면 · 조작 =================
const $ = id => document.getElementById(id);
const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
let SCALE = 1;
function fit() {
  SCALE = Math.min(innerWidth / W, innerHeight / H);
  stage.style.transform = `scale(${SCALE})`;
  stage.style.left = ((innerWidth - W * SCALE) / 2) + 'px';
  stage.style.top = ((innerHeight - H * SCALE) / 2) + 'px';
}
addEventListener('resize', fit); fit();
function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; }

// ---------- 그림 불러오기 (images 폴더, 없으면 임시 그림) ----------
// 마젠타(#FF00FF) 배경은 자동으로 투명하게 바꿔요.
const IMG = {}, IMGURL = {};
const IMG_NAMES = ['bg_field', 'bg_boss', 'bg_title', 'wall', 'wall_damaged', 'icon_gold', 'icon_heart',
  'shot_gun', 'shot_ice', 'shot_fire', 'fx_boom', 'fx_ice', 'fx_laser', 'fx_frozen'];
TOWER_ORDER.forEach(t => [1, 2, 3].forEach(l => IMG_NAMES.push(`tower_${t}_${l}`)));
Object.values(MONS).forEach(m => IMG_NAMES.push(m.img));
Object.values(BUFFS).forEach(b => IMG_NAMES.push(b.img));
function keyMagenta(img) {
  try {
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i], g = p[i + 1], b = p[i + 2], lo = Math.min(r, b);
      if (r > 150 && b > 150 && g < 110) p[i + 3] = 0;
      else if (r > 100 && b > 100 && g < lo - 40) { p[i + 3] = Math.min(p[i + 3], 90); p[i] = Math.min(r, g + 40); p[i + 2] = Math.min(b, g + 40); }
    }
    x.putImageData(d, 0, 0); return c;
  } catch (e) { return img; } // 파일을 그냥 더블클릭해서 열면 배경 지우기가 안 될 수 있어요
}
IMG_NAMES.forEach(name => {
  const im = new Image();
  im.onload = () => {
    const out = name.startsWith('bg_') ? im : keyMagenta(im);
    IMG[name] = out;
    try { IMGURL[name] = out.toDataURL ? out.toDataURL() : im.src; } catch (e) { IMGURL[name] = im.src; }
    if (state === 'title') buildTitle();
  };
  im.src = `images/${name}.png`;
});
function imgTag(name, emoji) { return IMGURL[name] ? `<img src="${IMGURL[name]}">` : emoji; }

// ---------- 상태 ----------
let G = null, UNIT = null, state = 'title', paused = false, speed = 1, pendingUp = 0, banner = null;
const roundSlots = r => r === 1
  ? [...Array(5)].map(() => ({ kind: 'basic', gold: 10 })).concat([{ kind: 'choice' }, { kind: 'choice' }])
  : [{ kind: 'basic', gold: 10 }, { kind: 'basic', gold: 10 }, { kind: 'choice' }];
function show(id, on = true) { $(id).classList.toggle('show', on); }
function toast(msg, ms = 1800) { const t = $('toast'); t.innerHTML = msg; t.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, ms); }

// ---------- 타이틀 ----------
function buildTitle() {
  ['sem1', 'sem2'].forEach((id, k) => {
    const box = $(id); box.innerHTML = `<h2>6학년 ${k + 1}학기</h2>`;
    UNITS.filter(u => u.sem === k + 1).forEach(u => {
      const b = document.createElement('button'); b.className = 'unit'; b.textContent = u.name;
      b.onclick = () => startGame(u.id); box.appendChild(b);
    });
  });
}
buildTitle();
function goTitle() { state = 'title'; G = null; ['quiz', 'bar', 'event', 'buff', 'end'].forEach(i => show(i, false)); closeMenu(); show('title'); }

function startGame(unit) {
  UNIT = unit; resetQuestions(); G = newGame(); paused = false; speed = 1; pendingUp = 0;
  ['title', 'end', 'bar', 'event', 'buff'].forEach(i => show(i, false)); closeMenu();
  state = 'quiz';
  runQuiz({ title: '라운드 1 준비 문제', slots: roundSlots(1), onDone: enterPrep });
}
function enterPrep() {
  state = 'prep'; G.phase = 'prep';
  const r = G.round + 1;
  const bar = $('bar');
  bar.innerHTML = `<div class="msg">라운드 ${r} 준비 — 성벽의 빈칸을 눌러 타워를 세우거나 강화해요</div><button class="btn red" id="goBtn">⚔ 라운드 ${r} 시작</button>`;
  $('goBtn').onclick = startBattle; show('bar');
  if (r === 1) toast('💰 처음 골드와 문제로 번 골드로 타워를 세워요!', 2600);
}
function startBattle() {
  closeMenu(); startRound(G); state = 'battle'; paused = false;
  const w = WAVES[G.round - 1];
  banner = { text: `라운드 ${G.round}${w.boss ? ' · ' + BOSS_LABEL[MONS[w.boss].boss] + ' 출현!' : ''}`, t: 1.6 };
  const bar = $('bar');
  bar.innerHTML = `<div class="msg">라운드 ${G.round} / ${ROUNDS} 전투 중 — 전투 중에도 타워를 세울 수 있어요</div>`;
  show('bar');
}
function handleEvents() {
  while (G && G.events.length) {
    const e = G.events.shift();
    if (e.type === 'boss') { paused = true; closeMenu(); show('bar', false); showBossEvent(e.mon); return; }
    if (e.type === 'clear') {
      state = 'between'; show('bar', false); closeMenu();
      toast(`🛡 라운드 ${G.round} 방어 성공! 보너스 +${e.bonus}골드`, 1800);
      setTimeout(() => { if (!G) return; state = 'quiz'; runQuiz({ title: `라운드 ${G.round + 1} 준비 문제`, slots: roundSlots(G.round + 1), onDone: enterPrep }); }, 1500);
    }
    if (e.type === 'win' || e.type === 'lose') { state = 'end'; show('bar', false); closeMenu(); setTimeout(() => showEnd(e.type === 'win'), 900); }
  }
}
function showEnd(win) {
  $('endt').textContent = win ? '🏆 성을 지켜냈어요!' : '💥 성벽이 무너졌어요';
  $('endp').textContent = win ? '10라운드를 모두 막아 냈어요. 대단해요!' : `라운드 ${G.round}에서 아쉽게 졌어요. 다시 도전해 봐요!`;
  $('eAgain').onclick = () => startGame(UNIT); $('eHome').onclick = goTitle;
  show('end');
}

// ---------- 보스 등장 · 버프 ----------
function showBossEvent(m) {
  const b = MONS[m.type], n = BOSS_Q[m.boss];
  $('evwarn').textContent = `⚠ ${BOSS_LABEL[m.boss]} 등장! ⚠`;
  $('evname').textContent = b.name;
  $('evimg').innerHTML = IMGURL[b.img] ? `<img class="bimg" src="${IMGURL[b.img]}">` : `<div style="font-size:150px;line-height:1">${b.emoji}</div>`;
  $('evdesc').textContent = `문제 ${n}개! 맞힌 만큼 버프 카드를 얻어요.`;
  $('evgo').onclick = () => {
    show('event', false); state = 'quiz';
    runQuiz({ title: `${BOSS_LABEL[m.boss]} 도전 문제`, boss: true, slots: [...Array(n)].map(() => ({ kind: 'basic', gold: 0 })),
      onDone: c => { state = 'battle'; buffPicks(c); } });
  };
  show('event');
}
function buffPicks(k) {
  if (k <= 0) { show('buff', false); afterBuffs(); return; }
  const ids = shuffleArr(Object.keys(BUFFS)).slice(0, 3);
  $('bleft').textContent = `남은 카드 ${k}장`;
  const box = $('bcards'); box.innerHTML = '';
  ids.forEach(id => {
    const B = BUFFS[id], c = document.createElement('button'); c.className = 'card';
    c.innerHTML = `<div class="ci">${imgTag(B.img, B.emoji)}</div><div>${B.name}</div><small>${B.desc}</small>`;
    c.onclick = () => { if (id === 'upgrade') pendingUp++; else applyBuff(G, id); toast(`${B.emoji} ${B.name}!`); buffPicks(k - 1); };
    box.appendChild(c);
  });
  show('buff');
}
function canUpgradeAny() { return G.towers.some(t => t && t.lv < 3); }
function afterBuffs() {
  if (pendingUp > 0 && !canUpgradeAny()) { G.gold += 50 * pendingUp; toast(`강화할 타워가 없어서 골드 +${50 * pendingUp}으로 바꿨어요`); pendingUp = 0; }
  if (pendingUp > 0) { state = 'pickUp'; show('pickhint'); return; }
  state = 'battle'; paused = false; show('bar');
}

// ---------- 문제 화면 ----------
let QZ = null, input = '';
const KEYS = ['1', '2', '3', '4', '5', '⌫', '6', '7', '8', '9', '0', 'C', '.', '/', 'SP', 'OK'];
(function buildKeys() {
  const k = $('keys');
  KEYS.forEach(c => {
    const b = document.createElement('button');
    if (c === 'SP') { b.textContent = '띄어쓰기'; b.className = 'sm'; b.style.gridColumn = 'span 2'; }
    else if (c === 'OK') { b.textContent = '확인'; b.className = 'ok'; }
    else if (c === 'C') { b.textContent = '지우기'; b.className = 'sm'; }
    else b.textContent = c;
    b.onclick = () => keyIn(c); k.appendChild(b);
  });
})();
function keyIn(c) {
  if (!QZ || $('qfb').classList.contains('show') || $('qmain').style.display === 'none' || (QZ.Q && QZ.Q.options)) return;
  if (c === 'OK') return submit();
  if (c === '⌫') input = input.slice(0, -1);
  else if (c === 'C') input = '';
  else if (input.length < 14) {
    if (c === '.' && (input.includes('.') || input.includes('/'))) return;
    if (c === '/' && (input.includes('/') || input.includes('.') || !/\d$/.test(input))) return;
    if (c === 'SP') { if (input.includes(' ') || input.includes('/') || input.includes('.') || !/\d$/.test(input)) return; input += ' '; }
    else input += c;
  }
  drawInput();
}
function drawInput() {
  let h = input.replace(/ /g, '&nbsp;&nbsp;');
  const m = input.match(/^(?:(\d+) )?(\d+)\/(\d*)$/);
  if (m) h = (m[1] ? m[1] : '') + `<span class="frac"><span>${m[2]}</span><span>${m[3] || '&nbsp;'}</span></span>`;
  $('qans').innerHTML = h + '<span class="cur"></span>';
}
addEventListener('keydown', e => {
  if (state === 'quiz' && $('quiz').classList.contains('show')) {
    if ($('qfb').classList.contains('show')) { if (e.key === 'Enter' && QZ && QZ.wrongNext) { e.preventDefault(); QZ.wrongNext(); } return; }
    if (/^\d$/.test(e.key)) keyIn(e.key);
    else if (e.key === '.') keyIn('.');
    else if (e.key === '/') keyIn('/');
    else if (e.key === ' ') { e.preventDefault(); keyIn('SP'); }
    else if (e.key === 'Backspace') { e.preventDefault(); keyIn('⌫'); }
    else if (e.key === 'Enter') { e.preventDefault(); keyIn('OK'); }
  }
});
function runQuiz(opts) { QZ = Object.assign({ i: 0, correct: 0 }, opts); show('quiz'); nextQ(); }
function nextQ() {
  const z = QZ;
  if (z.i >= z.slots.length) { show('quiz', false); QZ = null; z.onDone(z.correct); return; }
  $('qprog').textContent = `${z.i + 1} / ${z.slots.length}`;
  $('qtitle').textContent = z.title;
  $('qgold').textContent = `💰 ${G.gold}`;
  $('qfb').classList.remove('show');
  const s = z.slots[z.i];
  if (s.kind === 'choice') {
    $('qmain').style.display = 'none'; $('qchoice').style.display = 'flex';
    $('qchoice').querySelectorAll('[data-lv]').forEach(b => b.onclick = () => askQ(b.dataset.lv, b.dataset.lv === 'basic' ? 15 : 30));
  } else askQ('basic', s.gold);
}
function askQ(lv, gold) {
  const z = QZ, Q = genQuestion(UNIT, lv);
  z.Q = Q; z.gold = gold; z.tries = 0; input = '';
  $('qtip').classList.remove('show'); $('qtip').textContent = '';
  $('qchoice').style.display = 'none'; $('qmain').style.display = 'flex';
  const lvEl = $('qlevel');
  lvEl.className = 'qlevel' + (lv === 'challenge' ? ' ch' : '');
  lvEl.textContent = z.boss ? '⚔ 보스 문제 · 맞히면 버프 카드' : (lv === 'challenge' ? '도전 문제' : '기본 문제') + ` · +${gold}골드`;
  const box = $('qbox');
  box.className = 'qbox' + (Q.figs.length ? ' hasfig' : '') + (Q.figs.length > 1 ? ' many' : '');
  box.innerHTML = (Q.figs.length ? `<div class="figs">${Q.figs.join('')}</div>` : '') + `<div class="qtext">${Q.html}</div>`;
  const isOpt = !!Q.options;
  $('qinput').style.display = isOpt ? 'none' : 'flex';
  const ob = $('qopts'); ob.style.display = isOpt ? 'grid' : 'none'; ob.innerHTML = '';
  if (isOpt) {
    const plain = Q.options.map(o => o.replace(/<[^>]+>/g, ''));
    ob.className = 'qopts' + (plain.some(t => t.length > 16) ? ' wide' : '');
    Q.options.forEach((o, i) => {
      const bt = document.createElement('button'); bt.className = 'qopt';
      bt.innerHTML = `<span class="no">${'①②③④'[i]}</span>${o}`;
      bt.onclick = () => { if ($('qfb').classList.contains('show') || bt.classList.contains('used')) return; input = String(i); z.lastBtn = bt; submit(); };
      ob.appendChild(bt);
    });
  }
  $('qunit').textContent = Q.unit || '';
  $('qhint').textContent = isOpt ? '알맞은 것을 골라 누르세요'
    : Q.kind === 'frac' ? '기약분수로 써요 · 3/4, 대분수는 1 띄어쓰기 3/4처럼 · 단위는 쓰지 않아도 돼요'
    : Q.kind === 'dec' ? '소수는 점(.) 키를 써요 · 단위는 쓰지 않아도 돼요' : '숫자만 쓰면 돼요 · 단위는 쓰지 않아도 돼요';
  drawInput(); padClear(true);
}
// 기회는 2번: 처음 틀리면 힌트를 보여 주고 한 번 더, 두 번째도 틀리면 정답을 보여 줘요.
// 두 번째에 맞히면 골드는 절반(올림)을 받아요. 보스 문제는 두 번째에 맞혀도 버프 카드를 받아요.
function submit() {
  const z = QZ; if (!input.trim()) return;
  const Q = z.Q, ok = Q.check(input), fb = $('qfb');
  const next = () => { fb.classList.remove('show'); z.wrongNext = null; z.i++; nextQ(); };
  if (ok) {
    const g = z.gold ? (z.tries ? Math.ceil(z.gold / 2) : z.gold) : 0;
    z.correct++; if (g) G.gold += g;
    fb.innerHTML = `<div class="good">⭕ 정답!</div><div>${g ? `💰 +${g}골드` : '🎁 버프 카드 획득!'}</div>`;
    fb.classList.add('show'); setTimeout(next, 950);
    return;
  }
  if (z.tries === 0) {
    z.tries = 1;
    const retry = () => {
      fb.classList.remove('show'); z.wrongNext = null; input = ''; drawInput();
      if (z.lastBtn) { z.lastBtn.classList.add('used'); z.lastBtn = null; }
      const t = $('qtip'); t.textContent = '💡 ' + Q.hint; t.classList.add('show');
      $('qbox').classList.add('tight');
      const lv = $('qlevel');
      lv.textContent = z.boss ? '⚔ 보스 문제 · 두 번째 기회' : `두 번째 기회 · +${Math.ceil(z.gold / 2)}골드`;
    };
    fb.innerHTML = `<div class="retry">🤔 한 번 더 풀어 봐요!</div><div class="tip">💡 ${Q.hint}</div><button class="btn" id="fbNext">다시 풀기 ▶</button>`;
    fb.classList.add('show'); z.wrongNext = retry; $('fbNext').onclick = retry;
    return;
  }
  const mine = Q.options ? Q.options[+input] : fmtMath(input.replace(/^(\d+) (\d+)\/(\d+)$/, '[$1 $2/$3]').replace(/^(\d+)\/(\d+)$/, '[$1/$2]'));
  z.lastBtn = null;
  fb.innerHTML = `<div class="bad">❌ 아쉬워요</div><div class="ansshow">정답: <b>${Q.answerHtml}</b></div><div class="mine">내 답: ${mine}</div><button class="btn" id="fbNext">다음 ▶</button>`;
  fb.classList.add('show'); z.wrongNext = next; $('fbNext').onclick = next;
}

// ---------- 연습장 ----------
const pad = $('padcv'), pctx = pad.getContext('2d');
let strokes = [], cur = null, padMode = 'pen';
function padPos(e) { const r = pad.getBoundingClientRect(); return { x: (e.clientX - r.left) * pad.width / r.width, y: (e.clientY - r.top) * pad.height / r.height }; }
function padRedraw() {
  pctx.clearRect(0, 0, pad.width, pad.height);
  for (const s of strokes.concat(cur ? [cur] : [])) {
    pctx.globalCompositeOperation = s.mode === 'er' ? 'destination-out' : 'source-over';
    pctx.strokeStyle = '#fff'; pctx.lineWidth = s.mode === 'er' ? 28 : 3.5; pctx.lineCap = pctx.lineJoin = 'round';
    pctx.beginPath(); s.pts.forEach((p, i) => i ? pctx.lineTo(p.x, p.y) : pctx.moveTo(p.x, p.y));
    if (s.pts.length === 1) pctx.lineTo(s.pts[0].x + 0.1, s.pts[0].y);
    pctx.stroke();
  }
  pctx.globalCompositeOperation = 'source-over';
}
function padResize() { const r = pad.getBoundingClientRect(); if (r.width) { pad.width = Math.round(r.width / SCALE); pad.height = Math.round(r.height / SCALE); padRedraw(); } }
pad.addEventListener('pointerdown', e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); cur = { mode: padMode, pts: [padPos(e)] }; padRedraw(); });
pad.addEventListener('pointermove', e => { if (!cur) return; cur.pts.push(padPos(e)); padRedraw(); });
const padEnd = () => { if (cur) { strokes.push(cur); cur = null; padRedraw(); } };
pad.addEventListener('pointerup', padEnd); pad.addEventListener('pointercancel', padEnd);
function padClear(resize) { strokes = []; cur = null; if (resize) padResize(); padRedraw(); }
$('pPen').onclick = () => { padMode = 'pen'; $('pPen').classList.add('on'); $('pEr').classList.remove('on'); };
$('pEr').onclick = () => { padMode = 'er'; $('pEr').classList.add('on'); $('pPen').classList.remove('on'); };
$('pUndo').onclick = () => { strokes.pop(); padRedraw(); };
$('pClr').onclick = () => padClear();
function setLefty(on) { $('quiz').classList.toggle('lefty', on); $('pLeft').classList.toggle('on', on); try { localStorage.setItem('md_lefty', on ? '1' : ''); } catch (e) {} }
$('pLeft').onclick = () => setLefty(!$('quiz').classList.contains('lefty'));
try { if (localStorage.getItem('md_lefty')) setLefty(true); } catch (e) {}

// ---------- 타워 메뉴 ----------
function closeMenu() { $('tmenu').classList.remove('show'); menuSlot = -1; }
let menuSlot = -1;
function openMenu(i) {
  menuSlot = i;
  const m = $('tmenu'), tw = G.towers[i];
  let h = '';
  if (!tw) {
    h = `<h3>타워 세우기 (💰 ${G.gold})</h3>`;
    TOWER_ORDER.forEach(t => {
      const T = TOWERS[t];
      h += `<button class="titem" data-act="build" data-t="${t}" ${G.gold < T.cost[0] ? 'disabled' : ''}><span class="ic" style="background:${T.color}33">${imgTag(`tower_${t}_1`, T.icon)}</span><span class="tx">${T.name}<small>${T.desc}</small></span><span class="cost">💰${T.cost[0]}</span></button>`;
    });
  } else {
    const T = TOWERS[tw.type], c = upgradeCost(tw);
    h = `<h3>${T.name} Lv.${tw.lv} (💰 ${G.gold})</h3>`;
    h += c ? `<button class="titem" data-act="up" ${G.gold < c ? 'disabled' : ''}><span class="ic" style="background:${T.color}33">${imgTag(`tower_${tw.type}_${tw.lv + 1}`, '⬆️')}</span><span class="tx">Lv.${tw.lv + 1}로 강화<small>공격력 ${T.dmg[tw.lv - 1]} → ${T.dmg[tw.lv]}</small></span><span class="cost">💰${c}</span></button>`
           : `<button class="titem" disabled><span class="ic">⭐</span><span class="tx">최고 단계예요</span></button>`;
    h += `<button class="titem sell" data-act="sell"><span class="ic">💸</span><span class="tx">팔기<small>쓴 골드의 절반을 돌려받아요</small></span><span class="cost">+${sellValue(tw)}</span></button>`;
  }
  h += `<button class="btn gray" style="width:100%;font-size:20px;padding:8px;margin-top:4px" data-act="close">닫기</button>`;
  m.innerHTML = h;
  m.querySelectorAll('[data-act]').forEach(b => b.onclick = ev => {
    ev.stopPropagation();
    const a = b.dataset.act;
    if (a === 'build') { if (buildTower(G, i, b.dataset.t)) toast(`${TOWERS[b.dataset.t].icon} ${TOWERS[b.dataset.t].name}를 세웠어요`); }
    else if (a === 'up') { if (upgradeTower(G, i)) toast(`⬆ Lv.${G.towers[i].lv}로 강화!`); }
    else if (a === 'sell') { sellTower(G, i); toast('💸 타워를 팔았어요'); }
    closeMenu();
  });
  m.style.left = (SLOTS[i].x - 400) + 'px';
  m.classList.add('show');
  const hh = m.offsetHeight; m.style.top = Math.max(10, Math.min(H - hh - 10, SLOTS[i].y + 40 - hh / 3)) + 'px';
}
cv.addEventListener('pointerdown', e => {
  if (!G) return;
  const p = toStage(e);
  const i = SLOTS.findIndex(q => Math.abs(p.x - q.x) < 42 && Math.abs(p.y - q.y) < 42);
  if (state === 'pickUp') {
    if (i >= 0 && G.towers[i] && G.towers[i].lv < 3) {
      upgradeTower(G, i, true); pendingUp--; toast(`⬆ 무료 강화! Lv.${G.towers[i].lv}`);
      if (pendingUp <= 0 || !canUpgradeAny()) { pendingUp = 0; show('pickhint', false); state = 'battle'; paused = false; show('bar'); }
    }
    return;
  }
  if ((state === 'prep' || (state === 'battle' && !paused)) && i >= 0) openMenu(i); else closeMenu();
});

// ---------- 그리기 ----------
function drawDefaultBG(boss) {
  const sky = ctx.createLinearGradient(0, 0, 0, 470);
  if (boss) { sky.addColorStop(0, '#4a148c'); sky.addColorStop(1, '#ff7043'); } else { sky.addColorStop(0, '#64b5f6'); sky.addColorStop(1, '#e1f5fe'); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 470);
  ctx.fillStyle = boss ? '#5d4037' : '#81c784';
  ctx.beginPath(); ctx.moveTo(0, 430);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 400 + Math.sin(x / 140) * 30);
  ctx.lineTo(W, 470); ctx.lineTo(0, 470); ctx.fill();
  ctx.fillStyle = boss ? '#558b2f' : '#7cb342'; ctx.fillRect(0, 440, W, H - 440);
  ctx.fillStyle = boss ? '#8d6e63' : '#d7b98a'; ctx.fillRect(0, GROUND_TOP - 20, W, GROUND_BOT - GROUND_TOP + 50);
  ctx.fillStyle = 'rgba(0,0,0,.06)';
  for (let x = 20; x < W; x += 110) ctx.fillRect(x, GROUND_TOP + 40 + (x % 3) * 30, 40, 6);
  ctx.fillStyle = '#2e7d32';
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(-10 + i * 18, 470 - (i % 3) * 22, 40, 0, Math.PI * 2); ctx.fill(); }
}
let bgCastle = false;   // 배경 그림 안에 성이 그려져 있으면 true
function drawBG() {
  const boss = G && state !== 'title' && (G.round === 5 || G.round === 10) && (state === 'battle' || state === 'pickUp' || (state === 'quiz' && QZ && QZ.boss));
  const im = state === 'title' ? (IMG.bg_title || IMG.bg_field) : boss ? (IMG.bg_boss || IMG.bg_field) : IMG.bg_field;
  bgCastle = !!im && state !== 'title';
  if (im) {
    ctx.drawImage(im, 0, 0, W, H);
    if (boss && !IMG.bg_boss) { // 보스 배경 그림이 없으면 기본 배경을 붉고 어둡게
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(120,20,60,.55)'); g.addColorStop(1, 'rgba(40,0,0,.35)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  } else drawDefaultBG(boss);
}
// 성 그리기: 배경 그림에 성이 들어 있으면 금 간 모습만 덧그리고, 배경 그림이 없으면 코드로 성탑을 그려요.
function drawCracks() {
  const r = G.wall / WALL_MAX; if (r >= 0.6) return;
  ctx.save(); ctx.strokeStyle = 'rgba(30,20,15,.85)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  const cracks = [[[1090, 300], [1112, 332], [1100, 360], [1124, 392]], [[1230, 120], [1214, 150], [1228, 176]],
                  [[1170, 330], [1150, 352], [1162, 380], [1142, 410]], [[1240, 400], [1222, 430], [1236, 462], [1220, 490]]];
  cracks.slice(0, r < 0.3 ? 4 : 2).forEach(c => { ctx.beginPath(); c.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); });
  if (r < 0.3) { // 연기
    const t = performance.now() / 1000;
    for (let k = 0; k < 3; k++) { const ph = (t * 0.5 + k / 3) % 1; ctx.fillStyle = `rgba(90,90,90,${0.45 * (1 - ph)})`; ctx.beginPath(); ctx.arc(1160 + k * 30, 120 - ph * 90, 14 + ph * 20, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}
function drawWall() {
  if (bgCastle) { drawCracks(); return; }
  const x0 = WALL_X, x1 = 1262, top = 96, bot = GROUND_BOT + 10;
  ctx.fillStyle = '#9e9e9e'; ctx.fillRect(x0, top, x1 - x0, bot - top);
  ctx.strokeStyle = '#757575'; ctx.lineWidth = 2;
  for (let y = top, r = 0; y < bot; y += 30, r++) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); for (let x = x0 + (r % 2) * 30; x < x1; x += 60) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, Math.min(bot, y + 30)); ctx.stroke(); } }
  ctx.fillStyle = '#9e9e9e';
  for (let x = x0; x < x1; x += 44) ctx.fillRect(x, top - 26, 26, 28);
  ctx.fillStyle = '#5d4037'; ctx.fillRect(x0 + 90, 10, 5, 62);
  ctx.fillStyle = '#1e88e5'; ctx.beginPath(); ctx.moveTo(x0 + 95, 12); ctx.lineTo(x0 + 135, 24); ctx.lineTo(x0 + 95, 36); ctx.fill();
  ctx.fillStyle = '#6d4c41'; ctx.beginPath(); ctx.moveTo(x0 + 40, bot); ctx.lineTo(x0 + 40, bot - 70); ctx.arc(x0 + 95, bot - 70, 55, Math.PI, 0); ctx.lineTo(x0 + 150, bot); ctx.fill();
  ctx.fillStyle = '#7d7d7d';
  [...new Set(SLOTS.map(q => q.y))].forEach(y => ctx.fillRect(x0 - 10, y + 36, x1 - x0, 12));
  drawCracks();
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawTowers() {
  const canBuild = state === 'prep' || state === 'battle';
  G.towers.forEach((tw, i) => {
    const x = SLOTS[i].x, y = SLOTS[i].y;
    if (!tw) {
      if (!canBuild) return;
      ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; rr(x - 34, y - 18, 68, 56, 10); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill(); ctx.setLineDash([]);
      ctx.fillStyle = '#fff'; ctx.font = '34px Jua, "Malgun Gothic", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', x, y + 10); ctx.restore();
      return;
    }
    const T = TOWERS[tw.type], kx = tw.recoil > 0 ? 5 : 0;
    ctx.save();
    if (G.atkMul > 1 && state === 'battle') { ctx.shadowColor = '#ff1744'; ctx.shadowBlur = 22; }
    if (state === 'pickUp' && tw.lv < 3) { ctx.shadowColor = '#ffeb3b'; ctx.shadowBlur = 26 + Math.sin(performance.now() / 120) * 10; }
    let im = null; for (let l = tw.lv; l >= 1 && !im; l--) im = IMG[`tower_${tw.type}_${l}`];
    if (im) { const sc = Math.min(84 / im.width, 88 / im.height), dw = im.width * sc, dh = im.height * sc; ctx.drawImage(im, x - dw / 2 + kx, y + 40 - dh, dw, dh); ctx.restore(); return; }
    else {
      ctx.fillStyle = T.color; rr(x - 34 + kx, y - 28, 68, 56, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#37474f'; ctx.fillRect(x - 56 + kx, y - 6, 24, 12);
      ctx.shadowBlur = 0; ctx.font = '32px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(T.icon, x + kx, y - 2);
    }
    ctx.restore();
    ctx.font = '16px Jua, "Malgun Gothic", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd600'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
    const st = '★'.repeat(tw.lv); ctx.strokeText(st, x, y + 36); ctx.fillText(st, x, y + 36);
  });
}
function drawMons() {
  const list = G.mons.slice().sort((a, b) => a.y - b.y);
  for (const m of list) {
    const b = MONS[m.type], s = m.size;
    const bob = m.attacking ? 0 : Math.abs(Math.sin(m.phase)) * s * 0.09;
    const sx = m.attacking ? Math.sin(G.time * 18) * 4 : 0;
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(m.x, m.y, m.w * 0.42, Math.max(6, s * 0.1), 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    if (m.hitT > 0) ctx.filter = 'brightness(1.35)';
    const im = IMG[b.img];
    if (im) ctx.drawImage(im, m.x - m.w / 2 + sx, m.y - s - bob + s * 0.04, m.w, s);
    else if (m.type === 'slime') {
      const sq = Math.sin(m.phase) * 0.08;
      ctx.translate(m.x + sx, m.y - bob); ctx.fillStyle = '#66bb6a'; ctx.strokeStyle = '#1b5e20'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, -s * 0.36, s * 0.5 * (1 + sq), s * 0.38 * (1 - sq), 0, Math.PI, 0); ctx.lineTo(s * 0.5, 0); ctx.lineTo(-s * 0.5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.08, -s * 0.38, s * 0.1, 0, 7); ctx.arc(s * 0.3, -s * 0.38, s * 0.1, 0, 7); ctx.fill();
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(s * 0.11, -s * 0.37, s * 0.05, 0, 7); ctx.arc(s * 0.33, -s * 0.37, s * 0.05, 0, 7); ctx.fill();
    }
    else { ctx.fillStyle = '#000'; ctx.font = `${s}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.translate(m.x + sx, m.y - bob); ctx.scale(-1, 1); ctx.fillText(b.emoji, 0, s * 0.12); }
    ctx.restore();
    const slowed = G.time < m.slowUntil || G.time < G.freezeUntil;
    if (slowed) { // 얼음: 몬스터 아래쪽 절반만 얼어 붙은 모습
      const left = Math.max(m.slowUntil, G.freezeUntil) - G.time, fa = Math.min(1, left * 3);
      const fh = s * 0.55, fw = Math.max(fh * 0.9, Math.min(m.w * 0.95, fh * 1.4));   // 옆으로 긴 몬스터도 얼음이 너무 늘어나지 않게
      if (IMG.fx_frozen) { ctx.save(); ctx.globalAlpha = 0.92 * fa; ctx.drawImage(IMG.fx_frozen, m.x - fw / 2, m.y - fh + s * 0.06, fw, fh); ctx.restore(); }
      else { ctx.fillStyle = `rgba(129,212,250,${0.35 * fa})`; ctx.beginPath(); ctx.ellipse(m.x, m.y - fh / 2, fw / 2, fh / 2, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    if (!m.boss) {
      const bw = Math.max(36, m.w * 0.7), by = m.y - s - 12 - bob;
      ctx.fillStyle = '#000a'; ctx.fillRect(m.x - bw / 2 - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = '#e53935'; ctx.fillRect(m.x - bw / 2, by, bw * Math.max(0, m.hp / m.maxHp), 5);
    }
  }
}
// 그림이 있으면 그림으로, 없으면 코드로 그려요. (발사체 그림은 오른쪽을 향하게 만들면 날아가는 방향으로 돌려 줘요)
function drawImgAt(name, x, y, size, ang, alpha = 1) {
  const im = IMG[name]; if (!im) return false;
  const w = size, h = size * im.height / im.width;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (ang !== undefined) ctx.rotate(ang);
  ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); return true;
}
function drawShotsFx() {
  for (const s of G.shots) {
    const ang = s.ang !== undefined ? s.ang : Math.PI;
    ctx.save();
    if (s.k === 'gun') {
      if (!drawImgAt('shot_gun', s.x, s.y, 40, ang)) {
        ctx.translate(s.x, s.y); ctx.rotate(ang);
        const g = ctx.createLinearGradient(-34, 0, 0, 0); g.addColorStop(0, 'rgba(255,214,0,0)'); g.addColorStop(1, 'rgba(255,214,0,.9)');
        ctx.fillStyle = g; ctx.fillRect(-34, -2.5, 34, 5);
        ctx.fillStyle = '#fff8e1'; ctx.shadowColor = '#ffd600'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.ellipse(0, 0, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (s.k === 'ice') {
      if (!drawImgAt('shot_ice', s.x, s.y, 50, ang)) {
        ctx.translate(s.x, s.y); ctx.rotate(ang);
        ctx.fillStyle = 'rgba(179,229,252,.35)'; ctx.beginPath(); ctx.ellipse(-14, 0, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.shadowColor = '#81d4fa'; ctx.shadowBlur = 16; ctx.fillStyle = '#e1f5fe'; ctx.strokeStyle = '#4fc3f7'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(0, -8); ctx.lineTo(-10, 0); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (s.k === 'fire') {
      if (!drawImgAt('shot_fire', s.x, s.y, 64, ang)) {
        ctx.translate(s.x, s.y); ctx.rotate(ang);
        for (let k = 3; k >= 1; k--) { ctx.fillStyle = `rgba(255,${90 + k * 30},0,${0.18 * k})`; ctx.beginPath(); ctx.arc(-k * 9, Math.sin(G.time * 30 + k) * 3, 6 + k * 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.shadowColor = '#ff6d00'; ctx.shadowBlur = 20; ctx.fillStyle = '#ff9100'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.arc(2, 0, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  for (const f of G.fx) {
    ctx.save();
    if (f.k === 'flash') { const a = f.t / 0.08; ctx.globalAlpha = a; ctx.fillStyle = '#fff59d'; ctx.shadowColor = '#ffd600'; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(f.x, f.y, 10 + (1 - a) * 6, 0, Math.PI * 2); ctx.fill(); }
    else if (f.k === 'spark') { const a = f.t / 0.18; ctx.globalAlpha = a; ctx.strokeStyle = '#ffee58'; ctx.lineWidth = 3; for (let k = 0; k < 5; k++) { const an = k * 1.26 + f.x; const r1 = 4 + (1 - a) * 6, r2 = 10 + (1 - a) * 12; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(an) * r1, f.y + Math.sin(an) * r1); ctx.lineTo(f.x + Math.cos(an) * r2, f.y + Math.sin(an) * r2); ctx.stroke(); } }
    else if (f.k === 'tracer') { ctx.strokeStyle = '#ffee58'; ctx.lineWidth = 3; ctx.globalAlpha = f.t / 0.07; ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke(); }
    else if (f.k === 'laser' && !IMG.fx_laser) { const a = f.t / 0.22; ctx.globalAlpha = a; ctx.strokeStyle = '#76ff03'; ctx.lineWidth = f.w * 2; ctx.shadowColor = '#76ff03'; ctx.shadowBlur = 20; ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo(f.x2, f.y2); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = f.w * 0.6; ctx.stroke(); }
    else if (f.k === 'boom' && IMG.fx_boom) { const a = f.t / 0.4; drawImgAt('fx_boom', f.x, f.y, f.r * 2.0 * (1.15 - a * 0.35), undefined, Math.min(1, a * 1.6)); }
    else if (f.k === 'icehit' && IMG.fx_ice) { const a = f.t / 0.3; drawImgAt('fx_ice', f.x, f.y, 60 * (1.2 - a * 0.4), undefined, a); }
    else if (f.k === 'laser' && IMG.fx_laser) {
      const a = Math.min(1, f.t / 0.22 * 1.6), im = IMG.fx_laser, ang = Math.atan2(f.y2 - f.y1, f.x2 - f.x1);
      const len = Math.min(1500, Math.abs(f.x1 / Math.cos(ang)) + 60);   // 왼쪽 화면 끝까지
      const h = 54 + f.w * 3;                                           // 단계가 오를수록 굵게
      ctx.globalAlpha = a; ctx.translate(f.x1, f.y1); ctx.rotate(ang);
      ctx.drawImage(im, 0, -h / 2 * (0.75 + 0.25 * a), len, h * (0.75 + 0.25 * a));
    }
    else if (f.k === 'boom') { const a = f.t / 0.4; ctx.globalAlpha = a; const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r); g.addColorStop(0, '#fff59d'); g.addColorStop(.5, '#ff9100'); g.addColorStop(1, 'rgba(255,61,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.2 - a * 0.4), 0, Math.PI * 2); ctx.fill(); }
    else if (f.k === 'icehit') { ctx.globalAlpha = f.t / 0.3; ctx.strokeStyle = '#b3e5fc'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x, f.y, 26 - f.t * 40, 0, Math.PI * 2); ctx.stroke(); }
    else if (f.k === 'pop') { ctx.globalAlpha = f.t / 0.4; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.4 - f.t), 0, Math.PI * 2); ctx.stroke(); }
    else if (f.k === 'wallhit') { ctx.globalAlpha = f.t / 0.3; ctx.fillStyle = '#bdbdbd'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(f.x - k * 8, f.y + (k % 2) * 10, 6 + (0.3 - f.t) * 20, 0, Math.PI * 2); ctx.fill(); } }
    else if (f.k === 'num' || f.k === 'gold') {
      const up = (f.k === 'num' ? 0.7 : 0.9) - f.t; ctx.globalAlpha = Math.min(1, f.t * 3);
      ctx.font = f.k === 'num' ? '20px Jua, "Malgun Gothic", sans-serif' : '22px Jua, "Malgun Gothic", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#000';
      const t = f.k === 'num' ? String(f.v) : `+${f.v}💰`; ctx.fillStyle = f.k === 'num' ? '#fff' : '#ffd740';
      ctx.strokeText(t, f.x, f.y - up * 50); ctx.fillText(t, f.x, f.y - up * 50);
    }
    ctx.restore();
  }
}
function hudText(t, x, y, size, color, align = 'left') { ctx.font = `${size}px Jua, "Malgun Gothic", sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(t, x, y); ctx.fillStyle = color; ctx.fillText(t, x, y); }
function drawHUD() {
  const r = state === 'prep' || (state === 'quiz' && !QZ?.boss) ? G.round + 1 : G.round;
  ctx.fillStyle = 'rgba(0,0,0,.45)'; rr(14, 12, 300, 74, 14); ctx.fill();
  hudText(`라운드 ${Math.min(r, ROUNDS)} / ${ROUNDS}`, 30, 34, 26, '#fff');
  if (IMG.icon_gold) ctx.drawImage(IMG.icon_gold, 28, 50, 30, 30); else hudText('💰', 28, 66, 24, '#fff');
  hudText(`${G.gold} 골드`, 64, 66, 26, '#ffd740');
  // 성벽 체력
  const bx = 440, bw = 400, ratio = G.wall / WALL_MAX;
  ctx.fillStyle = 'rgba(0,0,0,.55)'; rr(bx - 4, 14, bw + 8, 34, 10); ctx.fill();
  ctx.fillStyle = ratio > 0.5 ? '#66bb6a' : ratio > 0.25 ? '#ffca28' : '#ef5350'; rr(bx, 18, Math.max(0, bw * ratio), 26, 8); ctx.fill();
  if (IMG.icon_heart) ctx.drawImage(IMG.icon_heart, bx - 44, 12, 38, 38); else hudText('🏰', bx - 40, 31, 28, '#fff');
  hudText(`성벽 ${Math.ceil(G.wall)} / ${WALL_MAX}`, bx + bw / 2, 31, 22, '#fff', 'center');
  // 보스 체력
  const boss = G.mons.find(m => m.boss);
  if (boss) {
    const B = MONS[boss.type], y = 58;
    ctx.fillStyle = 'rgba(0,0,0,.6)'; rr(bx - 4, y, bw + 8, 28, 10); ctx.fill();
    ctx.fillStyle = '#ab47bc'; rr(bx, y + 4, Math.max(0, bw * boss.hp / boss.maxHp), 20, 6); ctx.fill();
    hudText(`👑 ${B.name}`, bx + bw / 2, y + 14, 19, '#fff', 'center');
  }
  // 버프 표시
  let bxp = 30; const by = 106;
  if (G.atkMul > 1) { hudText(`⚔ 공격력 +${Math.round((G.atkMul - 1) * 100)}%`, bxp, by, 22, '#ff8a80'); bxp += 200; }
  if (G.time < G.freezeUntil) hudText(`❄ 얼음 폭풍 ${Math.ceil(G.freezeUntil - G.time)}초`, bxp, by, 22, '#80d8ff');
  if (banner && banner.t > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, banner.t * 2);
    hudText(banner.text, W / 2 - 60, 260, 64, '#fff', 'center'); ctx.restore();
  }
}
function draw() {
  drawBG();
  if (!G || state === 'title') return;
  drawWall(); drawTowers(); drawMons(); drawShotsFx(); drawHUD();
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G && state === 'battle' && !paused) {
    let t = dt * speed;
    while (t > 0) { const s = Math.min(t, 1 / 60); update(G, s); t -= s; if (G.events.length) break; }
    handleEvents();
  }
  if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
