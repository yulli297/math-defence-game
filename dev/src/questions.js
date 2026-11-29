// ================= 도전 문제 =================
// 기본 문제는 '수학 카드 대전'(class_game_hub/card/game/units)의 단원 파일을 그대로 써요.
// 여기에는 선택형 '도전 문제'만 있어요. 단원마다 challenge 함수 목록이 있어요.
// 각 함수는 { q: 문제 글, ans: {n,d} 정답(분수 꼴), kind: 'int'|'dec'|'frac', fig: 그림(HTML, 선택) } 를 돌려줘요.
// 문제 글 안의 [3/4] 는 분수, [1 3/4] 는 대분수로 그려져요.
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a; };
function R(n, d = 1) { const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; }
// 받침에 따라 조사 붙이기: J(단어, '을') → '사과를' 처럼
function lastSound(w) {
  w = String(w).replace(/<[^>]*>/g, '').trim();
  let m = w.match(/\[(?:\d+ )?(\d+)\/\d+\]$/); // 분수는 분자를 마지막에 읽음
  let ch = m ? m[1].slice(-1) : w.slice(-1);
  if (/[가-힣]/.test(ch)) { const t = (ch.charCodeAt(0) - 0xAC00) % 28; return t === 0 ? 'none' : t === 8 ? 'r' : 'b'; }
  if (/\d/.test(ch)) return '1 7 8'.includes(ch) ? 'r' : '0 3 6'.includes(ch) ? 'b' : 'none';
  return 'none';
}
function J(w, t) {
  const s = lastSound(w), b = s !== 'none';
  const map = { 을: b ? '을' : '를', 은: b ? '은' : '는', 이: b ? '이' : '가', 으로: s === 'b' ? '으로' : '로', 이에요: b ? '이에요' : '예요', 이었어요: b ? '이었어요' : '였어요' };
  return w + map[t];
}
const fr = (n, d) => `[${n}/${d}]`;
const mx = (w, n, d) => `[${w} ${n}/${d}]`;
// n / 10^k 를 소수 글자로
function D(n, k) {
  const neg = n < 0; let s = String(Math.abs(Math.round(n))).padStart(k + 1, '0');
  const ip = s.slice(0, s.length - k) || '0'; let fp = k ? s.slice(s.length - k) : '';
  fp = fp.replace(/0+$/, '');
  return (neg ? '-' : '') + ip + (fp ? '.' + fp : '');
}
function coprime(lo, hi) { // 기약 진분수
  for (;;) { const d = ri(lo, hi), n = ri(1, d - 1); if (gcd(n, d) === 1) return [n, d]; }
}
// 분수 보기 좋게: 가분수면 대분수로
function niceFrac(n, d) {
  const r = R(n, d); if (r.d === 1) return String(r.n);
  if (r.n > r.d) return mx(Math.floor(r.n / r.d), r.n % r.d, r.d);
  return fr(r.n, r.d);
}
function mk(q, n, d = 1, kind, fig) {
  const ans = R(n, d);
  if (!kind) kind = ans.d === 1 ? 'int' : 'frac';
  return { q, ans, kind, fig };
}
const calc = (expr, n, d, kind) => mk(`다음을 계산하세요.<div class="expr">${expr} = ?</div>`, n, d, kind);
const PI_NOTE = '<span class="note">(원주율: 3.1)</span>';   // 원주율은 3.1만 써요

const POLY = { 3: '삼각', 4: '사각', 5: '오각', 6: '육각', 7: '칠각', 8: '팔각', 9: '구각' };
const REG = { 3: '정삼각형', 4: '정사각형', 5: '정오각형', 6: '정육각형' };

// --- 원그래프 그림 ---
function pieData() {
  const names = pick([['떡볶이', '피자', '치킨', '김밥'], ['봄', '여름', '가을', '겨울'], ['축구', '야구', '농구', '배구'], ['강아지', '고양이', '햄스터', '물고기']]);
  for (;;) {
    const p1 = ri(4, 9) * 5, p2 = ri(2, 7) * 5, p3 = ri(1, 5) * 5, p4 = 100 - p1 - p2 - p3;
    if (p4 >= 5) return { names, ps: [p1, p2, p3, p4] };
  }
}
function pieFig(names, ps, hideIdx, title) {
  const cols = ['#ff8a65', '#4fc3f7', '#aed581', '#ffd54f'];
  let acc = 0; const stops = ps.map((p, i) => { const s = `${cols[i]} ${acc}% ${acc + p}%`; acc += p; return s; }).join(',');
  const leg = names.map((nm, i) => `<div><i style="background:${cols[i]}"></i>${nm} : <b>${i === hideIdx ? '□' : ps[i]}</b>%</div>`).join('');
  return `<div class="pie-wrap"><div class="pie" style="background:conic-gradient(${stops})"></div><div class="legend"><div class="ttl">${title}</div>${leg}</div></div>`;
}
// --- 쌓기나무 그림 ---
function gridData(maxH) {
  for (;;) {
    const g = [];
    for (let r = 0; r < 3; r++) { const row = []; for (let c = 0; c < 3; c++) row.push(Math.random() < 0.22 ? 0 : ri(1, maxH)); g.push(row); }
    const nz = g.flat().filter(v => v > 0).length;
    if (nz >= 5 && g.flat().some(v => v >= 2)) return g;
  }
}
function gridFig(g) {
  const rows = g.map(r => '<tr>' + r.map(v => `<td class="${v ? 'on' : ''}">${v || ''}</td>`).join('') + '</tr>').join('');
  return `<div class="grid-wrap"><div class="gcap">위에서 본 모양<br>(칸의 수 = 쌓은 개수)</div><table class="grid">${rows}</table><div class="front">▲ 앞</div></div>`;
}

const UNITS = [
  { id: '1-1', sem: 1, name: '1. 분수의 나눗셈' },
  { id: '1-2', sem: 1, name: '2. 각기둥과 각뿔' },
  { id: '1-3', sem: 1, name: '3. 소수의 나눗셈' },
  { id: '1-4', sem: 1, name: '4. 비와 비율' },
  { id: '1-5', sem: 1, name: '5. 여러 가지 그래프' },
  { id: '1-6', sem: 1, name: '6. 직육면체의 부피와 겉넓이' },
  { id: '2-1', sem: 2, name: '1. 분수의 나눗셈' },
  { id: '2-2', sem: 2, name: '2. 소수의 나눗셈' },
  { id: '2-3', sem: 2, name: '3. 공간과 입체' },
  { id: '2-4', sem: 2, name: '4. 비례식과 비례배분' },
  { id: '2-5', sem: 2, name: '5. 원의 넓이' },
  { id: '2-6', sem: 2, name: '6. 원기둥, 원뿔, 구' },
];

const QB = {
  // ---------- 1학기 1. 분수의 나눗셈 ----------
  '1-1': {
    challenge: [
      () => { const [p, q] = coprime(3, 9), n = ri(2, 6); return mk(`길이가 ${fr(p, q)} m인 리본을 ${n}명이 똑같이 나누어 가지려고 해요. 한 명이 가지는 리본은 몇 m인가요?`, p, q * n, 'frac'); },
      () => { const [p, q] = coprime(3, 9), n = ri(2, 7); return mk(`어떤 수에 ${J(n, '을')} 곱한 값은 ${fr(p, q)}입니다. 어떤 수는 얼마인가요?`, p, q * n, 'frac'); },
      () => { const [p, q] = coprime(2, 7), w = ri(2, 6), n = ri(2, 5); return mk(`넓이가 ${mx(w, p, q)} cm²인 직사각형의 가로가 ${n} cm예요. 세로는 몇 cm인가요?`, w * q + p, q * n, 'frac'); },
      () => { const [p, q] = coprime(2, 6), w = ri(1, 4), n = ri(2, 4), m = ri(2, 3); return mk(`주스 ${mx(w, p, q)} L를 ${n}명이 똑같이 나누어 마신 뒤, 한 명이 받은 주스를 다시 ${m}컵에 똑같이 나누어 담았어요. 한 컵에 담긴 주스는 몇 L인가요?`, w * q + p, q * n * m, 'frac'); },
    ],
  },
  // ---------- 1학기 2. 각기둥과 각뿔 ----------
  '1-2': {
    challenge: [
      () => { const n = ri(3, 9); return mk(`모서리가 ${3 * n}개인 각기둥이 있어요. 이 각기둥의 꼭짓점은 몇 개인가요?`, 2 * n); },
      () => { const n = ri(3, 9); return mk(`꼭짓점이 ${n + 1}개인 각뿔이 있어요. 이 각뿔의 모서리는 몇 개인가요?`, 2 * n); },
      () => { const n = ri(3, 9); return mk(`면이 ${n + 2}개인 각기둥이 있어요. 이 각기둥의 모서리 수와 꼭짓점 수의 합은 몇 개인가요?`, 5 * n); },
      () => { const n = ri(3, 9); return mk(`${POLY[n]}기둥과 ${POLY[n]}뿔의 꼭짓점 수의 차는 몇 개인가요?`, n - 1); },
      () => { const n = ri(4, 9); return mk(`밑면의 모양이 ${POLY[n]}형인 각뿔의 면, 모서리, 꼭짓점 수를 모두 더하면 몇 개인가요?`, (n + 1) + 2 * n + (n + 1)); },
    ],
  },
  // ---------- 1학기 3. 소수의 나눗셈 ----------
  '1-3': {
    challenge: [
      () => { const n = ri(2, 8), m = ri(11, 60); return mk(`우유 ${D(n * m, 1)} L를 ${n}명이 똑같이 나누어 마시려고 해요. 한 명이 마실 수 있는 우유는 몇 L인가요?`, m, 10, 'dec'); },
      () => { const n = ri(2, 9), m = ri(11, 99), n2 = pick([2, 4, 5]); return mk(`어떤 수에 ${J(n, '을')} 곱한 값은 ${D(n * m, 1)}입니다. 어떤 수를 ${J(n2, '으로')} 나눈 몫은 얼마인가요?`, m, 10 * n2, 'dec'); },
      () => { const k = ri(3, 6), m = ri(11, 99); return mk(`둘레가 ${D(k * m, 1)} cm인 ${REG[k]}이 있어요. 한 변의 길이는 몇 cm인가요?`, m, 10, 'dec'); },
      () => { const n = ri(3, 7), m = ri(21, 99); return mk(`무게가 똑같은 사과 ${n}개의 무게는 ${D(n * m, 2)} kg이에요. 사과 한 개의 무게는 몇 kg인가요?`, m, 100, 'dec'); },
    ],
  },
  // ---------- 1학기 4. 비와 비율 ----------
  '1-4': {
    challenge: [
      () => { const price = ri(3, 30) * 400, p = pick([10, 20, 25, 30, 40, 50]); return mk(`${price.toLocaleString()}원짜리 필통을 ${p}% 할인해서 팔아요. 할인한 판매 가격은 몇 원인가요?`, price * (100 - p), 100); },
      () => { const n = pick([20, 25, 40, 50]), k = ri(3, Math.floor(n / 2)); return mk(`타석에 ${n}번 서서 안타를 ${k}개 쳤어요. 타율을 소수로 나타내세요.`, k, n, 'dec'); },
      () => { let w, p, s; do { w = pick([100, 200, 250, 400, 500]); p = ri(2, 30); s = w * p / 100; } while (s !== Math.floor(s)); return mk(`소금 ${s} g을 물에 녹여 소금물 ${w} g을 만들었어요. 이 소금물의 진하기는 몇 %인가요?`, p); },
      () => { let N, p; do { N = pick([20, 25, 40, 50, 200, 300]); p = ri(1, 19) * 5; } while ((N * p) % 100); return mk(`학생 ${N}명 중 ${p}%가 안경을 썼어요. 안경을 쓰지 않은 학생은 몇 명인가요?`, N - N * p / 100); },
    ],
  },
  // ---------- 1학기 5. 여러 가지 그래프 ----------
  '1-5': {
    challenge: [
      () => { const { names, ps } = pieData(), h = ri(0, 3), N = pick([200, 300, 400, 500]); return mk(`학생 ${N}명을 조사해 원그래프로 나타냈어요. ${J(names[h], '을')} 고른 학생은 몇 명인가요?`, N * ps[h] / 100, 1, 'int', pieFig(names, ps, h, `조사한 학생 ${N}명`)); },
      () => { const L = pick([10, 20, 25, 30, 40]), p = ri(1, 19) * 5; return mk(`길이가 ${L} cm인 띠그래프에서 ${p}%를 차지하는 부분의 길이는 몇 cm인가요?`, L * p, 100, 'dec'); },
      () => { let d; do { d = pieData(); } while (d.ps[0] === d.ps[1]); const { names, ps } = d, N = pick([200, 400, 500]); const a = Math.max(ps[0], ps[1]) === ps[0] ? 0 : 1, b = 1 - a; return mk(`학생 ${N}명을 조사한 원그래프예요. ${J(names[a], '을')} 고른 학생은 ${J(names[b], '을')} 고른 학생보다 몇 명 더 많은가요?`, N * (ps[a] - ps[b]) / 100, 1, 'int', pieFig(names, ps, -1, `조사한 학생 ${N}명`)); },
    ],
  },
  // ---------- 1학기 6. 직육면체의 부피와 겉넓이 ----------
  '1-6': {
    challenge: [
      () => { if (Math.random() < 0.5) { const k = ri(2, 9); return mk(`${k} m³는 몇 cm³인가요?`, k * 1000000); } const m = ri(11, 49); return mk(`${D(m, 1)} m³는 몇 cm³인가요?`, m * 100000); },
      () => { const a = ri(2, 10), b = ri(2, 10), c = ri(2, 12); return mk(`부피가 ${a * b * c} cm³인 직육면체의 가로가 ${a} cm, 세로가 ${b} cm예요. 높이는 몇 cm인가요?`, c); },
      () => { const a = ri(2, 10); return mk(`겉넓이가 ${6 * a * a} cm²인 정육면체의 부피는 몇 cm³인가요?`, a * a * a); },
      () => { const a = ri(2, 6) * 100; return mk(`가로 ${a / 100} m, 세로 ${a / 100} m, 높이 ${a / 100} m인 정육면체의 부피는 몇 m³인가요?`, (a / 100) ** 3); },
    ],
  },
  // ---------- 2학기 1. 분수의 나눗셈 ----------
  '2-1': {
    challenge: [
      () => { const [r, s] = coprime(2, 9), k = ri(2, 8); return mk(`주스 ${niceFrac(k * r, s)} L를 ${fr(r, s)} L씩 컵에 나누어 담으면 몇 컵이 되나요?`, k); },
      () => { const [a, b] = coprime(2, 9), [c, d] = coprime(2, 9); return mk(`어떤 수에 ${J(fr(a, b), '을')} 곱한 값은 ${fr(c, d)}입니다. 어떤 수는 얼마인가요?`, c * b, d * a, 'frac'); },
      () => { const w = ri(1, 4), [p, q] = coprime(2, 5), [r, s] = coprime(2, 5); return mk(`${mx(w, p, q)} km를 ${fr(r, s)}시간 동안 걸었어요. 같은 빠르기로 1시간 동안 걸으면 몇 km를 갈 수 있나요?`, (w * q + p) * s, q * r, 'frac'); },
      () => { const [a, b] = coprime(2, 6), k = ri(2, 6); return mk(`넓이가 ${niceFrac(k * a * 3, b * 4)} m²인 직사각형의 세로가 ${fr(3, 4)} m예요. 가로는 몇 m인가요?`, k * a, b, 'frac'); },
    ],
  },
  // ---------- 2학기 2. 소수의 나눗셈 ----------
  '2-2': {
    challenge: [
      () => { const b10 = ri(3, 15), k = ri(3, 9), r10 = ri(1, b10 - 1), a10 = b10 * k + r10; return mk(`물 ${D(a10, 1)} L를 ${D(b10, 1)} L씩 병에 나누어 담으려고 해요. 몇 병까지 가득 담을 수 있나요?`, k); },
      () => { const b10 = ri(3, 15), k = ri(3, 9), r10 = ri(1, b10 - 1), a10 = b10 * k + r10; return mk(`물 ${D(a10, 1)} L를 ${D(b10, 1)} L씩 병에 가득 나누어 담으면, 남는 물은 몇 L인가요?`, r10, 10, 'dec'); },
      () => { const y = pick([2, 4, 5]), t = ri(11, 99); return mk(`어떤 수를 ${J(D(y, 1), '으로')} 나누어야 할 것을 잘못하여 곱했더니 결과가 ${J(D(t * y * y, 3), '이었어요')}. 바르게 계산한 값은 얼마인가요?`, t, 10, 'dec'); },
      () => { const h10 = ri(12, 49), m = ri(11, 60); return mk(`넓이가 ${D(h10 * m, 2)} m²인 직사각형의 세로가 ${D(h10, 1)} m예요. 가로는 몇 m인가요?`, m, 10, 'dec'); },
    ],
  },
  // ---------- 2학기 3. 공간과 입체 ----------
  '2-3': {
    challenge: [
      () => { const g = gridData(4); const s = [0, 1, 2].reduce((a, c) => a + Math.max(g[0][c], g[1][c], g[2][c]), 0); return mk(`이 모양을 앞에서 보면 정사각형 몇 개로 보이나요?`, s, 1, 'int', gridFig(g)); },
      () => { const g = gridData(4); const s = g.reduce((a, r) => a + Math.max(...r), 0); return mk(`이 모양을 오른쪽 옆에서 보면 정사각형 몇 개로 보이나요?`, s, 1, 'int', gridFig(g)); },
      () => { let g; do { g = gridData(4); } while (!g.flat().some(v => v >= 3)); return mk(`쌓기나무로 쌓은 모양이에요. 3층 이상에 있는 쌓기나무는 모두 몇 개인가요?`, g.flat().reduce((a, v) => a + Math.max(0, v - 2), 0), 1, 'int', gridFig(g)); },
      () => { const g = gridData(3); const tot = g.flat().reduce((a, b) => a + b, 0); return mk(`이 모양을 빈칸 없이 3층짜리 직육면체(가로 3, 세로 3, 높이 3)로 만들려면 쌓기나무가 몇 개 더 필요한가요?`, 27 - tot, 1, 'int', gridFig(g)); },
    ],
  },
  // ---------- 2학기 4. 비례식과 비례배분 ----------
  '2-4': {
    challenge: [
      () => { const h = ri(2, 4), v = ri(4, 9) * 10, t = ri(5, 9); return mk(`${h}시간 동안 ${h * v} km를 가는 자동차가 있어요. 같은 빠르기로 ${t}시간 동안 가면 몇 km를 갈 수 있나요?`, t * v); },
      () => { let p, q; do { p = ri(2, 7); q = ri(1, 6); } while (gcd(p, q) !== 1 || p === q); const k = ri(2, 6); return mk(`가로와 세로의 비가 ${p} : ${q}인 직사각형의 둘레가 ${2 * (p + q) * k} cm예요. 가로는 몇 cm인가요?`, p * k); },
      () => { const [a, b] = coprime(2, 6), [c, d] = coprime(2, 6); const x = a * d, y = c * b, g = gcd(x, y); return mk(`${fr(a, b)} : ${J(fr(c, d), '을')} 가장 간단한 자연수의 비로 나타내면 ${x / g} : □입니다. □에 알맞은 수는?`, y / g); },
      () => { let p, q; do { p = ri(2, 7); q = ri(1, 6); } while (gcd(p, q) !== 1 || p <= q); const k = ri(3, 9) * 100, N = (p + q) * k; return mk(`용돈 ${N.toLocaleString()}원을 언니와 내가 ${p} : ${J(q, '으로')} 나누어 가졌어요. 언니는 나보다 몇 원을 더 많이 받았나요?`, (p - q) * k); },
    ],
  },
  // ---------- 2학기 5. 원의 넓이 ----------
  '2-5': {
    challenge: [
      () => { const r = ri(2, 12); return mk(`반지름이 ${r} cm인 반원의 넓이는 몇 cm²인가요? ${PI_NOTE}`, r * r * 310, 200, 'dec'); },
      () => { const r = ri(1, 10); return mk(`원주가 ${D(2 * r * 310, 2)} cm인 원의 넓이는 몇 cm²인가요? ${PI_NOTE}`, r * r * 310, 100, 'dec'); },
      () => { const r = ri(4, 12), r2 = ri(1, r - 1); return mk(`반지름이 ${r} cm인 원의 넓이는 반지름이 ${r2} cm인 원의 넓이보다 몇 cm² 더 넓은가요? ${PI_NOTE}`, (r * r - r2 * r2) * 310, 100, 'dec'); },
      () => { const r = ri(2, 10); return mk(`반지름이 ${r} cm인 반원의 둘레(곡선 부분과 지름을 합한 길이)는 몇 cm인가요? ${PI_NOTE}`, r * 310 + 200 * r, 100, 'dec'); },
    ],
  },
  // ---------- 2학기 6. 원기둥, 원뿔, 구 ----------
  '2-6': {
    challenge: [
      () => { const r = ri(2, 8), h = ri(3, 10); return mk(`밑면의 반지름이 ${r} cm, 높이가 ${h} cm인 원기둥의 옆면의 넓이는 몇 cm²인가요? ${PI_NOTE}`, r * h * 620, 100, 'dec'); },
      () => { const r = ri(2, 6), h = ri(3, 10); return mk(`밑면의 반지름이 ${r} cm, 높이가 ${h} cm인 원기둥의 겉넓이는 몇 cm²인가요? ${PI_NOTE}`, (2 * r * r + 2 * r * h) * 310, 100, 'dec'); },
      () => { const r = ri(2, 8), h = ri(3, 10); return mk(`옆면의 넓이가 ${D(r * h * 620, 2)} cm²이고 높이가 ${h} cm인 원기둥이 있어요. 밑면의 반지름은 몇 cm인가요? ${PI_NOTE}`, r); },
      () => { const r = ri(2, 10); return mk(`밑면의 반지름이 ${r} cm인 원기둥의 한 밑면의 넓이는 몇 cm²인가요? ${PI_NOTE}`, r * r * 310, 100, 'dec'); },
    ],
  },
};

// ---------- 문제 꺼내기 ----------
// 기본 문제: 카드 대전 단원 파일 (유형을 골고루 섞어서 차례로)
const CARD_FILE = { '1-1': 'g6s1u1-fraction-division', '1-2': 'g6s1u2-prism-pyramid', '1-3': 'g6s1u3-decimal-division',
  '1-4': 'g6s1u4-ratio', '1-5': 'g6s1u5-graphs', '1-6': 'g6s1u6-volume-surface', '2-1': 'g6s2u1-fraction-division',
  '2-2': 'g6s2u2-decimal-division', '2-3': 'g6s2u3-space-solid', '2-4': 'g6s2u4-proportion', '2-5': 'g6s2u5-circle-area',
  '2-6': 'g6s2u6-cylinder-cone-sphere' };
const usedQ = new Set();
let typeBag = [], lastCh = -1;
function resetQuestions() { usedQ.clear(); typeBag = []; lastCh = -1; }
function cardAnswerHtml(p) {
  if (p.options) return p.options[p.answer];
  if (p.frac) { const K = __req('_common'); return K.frText(p.frac.n, p.frac.d); }
  const v = p.answer100 !== undefined && p.answer === undefined ? p.answer100 / 100 : p.answer;
  return `${v}${p.unit ? ' ' + p.unit : ''}`;
}
function genBasic(unit) {
  const M = __req(CARD_FILE[unit]);
  for (let t = 0; t < 12; t++) {
    if (!typeBag.length) typeBag = shuffleArr(M.TYPES.slice());
    const type = typeBag.pop(), p = M.makeProblem(type);
    const key = p.text + JSON.stringify(p.options || '');
    if (usedQ.has(key) && t < 11) continue;
    usedQ.add(key);
    const isInt = !p.options && !p.frac && Number.isInteger(p.answer !== undefined ? p.answer : p.answer100 / 100);
    return { level: 'basic', hint: (CARD_HINTS[unit] || {})[type] || DEFAULT_HINT, html: p.text, figs: (p.figs || []).map(f => `<div class="fig">${f.svg}${f.cap ? `<div class="cap">${f.cap}</div>` : ''}</div>`),
      options: p.options || null, kind: p.options ? 'opt' : p.frac ? 'frac' : isInt ? 'int' : 'dec', unit: p.unit || '',
      check: v => M.check(p, v), answerHtml: cardAnswerHtml(p),
      _ans: p.options ? String(p.answer) : p.frac ? __req('_common').fracKey(p.frac.n, p.frac.d).replace(/^(\d*)\|(\d*)\|(\d*)$/, (m, w, n, d) => n ? (w ? `${w} ${n}/${d}` : `${n}/${d}`) : w) : String(p.answer !== undefined ? p.answer : p.answer100 / 100) };
  }
}
// 도전 문제: 아래 QB의 challenge 목록
function genChallenge(unit) {
  const list = QB[unit].challenge;
  for (let t = 0; t < 30; t++) {
    let i = ri(0, list.length - 1);
    if (list.length > 1 && i === lastCh) i = (i + 1) % list.length;
    const Q = list[i](), key = Q.q + (Q.fig || '');
    if (usedQ.has(key) && t < 29) continue;
    usedQ.add(key); lastCh = i;
    return { level: 'challenge', hint: (CH_HINTS[unit] || [])[i] || DEFAULT_HINT, html: fmtMath(Q.q), figs: Q.fig ? [`<div class="fig">${Q.fig}</div>`] : [], options: null, kind: Q.kind, unit: '',
      check: v => Q.kind === 'frac' ? __req('_common').fracCheck({ frac: Q.ans }, v) : checkAns(Q, v), answerHtml: fmtMath(ansText(Q)),
      _ans: ansText(Q).replace(/\[(\d+) (\d+)\/(\d+)\]/, '$1 $2/$3').replace(/\[(\d+)\/(\d+)\]/, '$1/$2') };
  }
}
const genQuestion = (unit, level) => level === 'challenge' ? genChallenge(unit) : genBasic(unit);

// ---------- 정답 확인 ----------
// "3/4", "1 3/4", "2.5", "12" 를 {n,d} 로
function parseAns(s) {
  s = String(s).trim().replace(/\s+/g, ' ').replace(/,/g, '');
  let m;
  if ((m = s.match(/^(\d+) (\d+)\/(\d+)$/))) { const w = +m[1], n = +m[2], d = +m[3]; if (!d) return null; return R(w * d + n, d); }
  if ((m = s.match(/^(\d+)\/(\d+)$/))) { if (!+m[2]) return null; return R(+m[1], +m[2]); }
  if ((m = s.match(/^(\d*)\.(\d+)$/))) { const k = m[2].length; return R(+((m[1] || '0') + m[2]), 10 ** k); }
  if ((m = s.match(/^\d+$/))) return R(+s, 1);
  return null;
}
function checkAns(Q, s) { const a = parseAns(s); return !!a && a.n * Q.ans.d === Q.ans.n * a.d; }
// 정답 보여 주기용 글자
function ansText(Q) {
  const { n, d } = Q.ans;
  if (d === 1) return String(n);
  if (Q.kind === 'dec') { let k = 0, p = 1; while ((p % d) && k < 8) { p *= 10; k++; } if (p % d === 0) return D(n * p / d, k); }
  return niceFrac(n, d);
}
function fmtMath(s) {
  return String(s)
    .replace(/\[(\d+) (\d+)\/(\d+)\]/g, '$1<span class="fr"><i>$2</i><i>$3</i></span>')
    .replace(/\[(\d+)\/(\d+)\]/g, '<span class="fr"><i>$1</i><i>$2</i></span>');
}
