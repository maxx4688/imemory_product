// Card outlines, ported from CardShape.swift so the site cuts cards exactly like the app.
const SHAPES = ['stamp', 'rounded', 'ticket', 'chamfer', 'squircle', 'wave', 'zigzag', 'notched', 'asymmetric'];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

function outline(shape, w, h, k = 1) {
  const r = 20 * k, n = 12 * k, f = v => +v.toFixed(2);
  const poly = p => 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';
  // A rounded rectangle with half circles bitten out of both sides at each y.
  const bitten = ys => {
    const down = ys.map(y => `V${f(y - n)}A${n} ${n} 0 0 0 ${w} ${f(y + n)}`).join('');
    const up = [...ys].reverse().map(y => `V${f(y + n)}A${n} ${n} 0 0 0 0 ${f(y - n)}`).join('');
    return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}${down}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}${up}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
  };
  switch (shape) {
    case 'rounded': return bitten([]);
    case 'ticket': return bitten([n + (h - 2 * n) * .83]);
    case 'notched': return bitten([h * .2, h * .8]);
    case 'chamfer': return poly([[r, 0], [w - r, 0], [w, r], [w, h - r], [w - r, h], [r, h], [0, h - r], [0, r]]);
    case 'asymmetric': return poly([[r * 2, 0], [w, 0], [w, h - r * 2], [w - r * 2, h], [0, h], [0, r * 2]]);
    case 'squircle': {
      const c = Math.min(r * 2.2 * 1.35, w / 2), a = c * .3;
      return `M${f(c)} 0H${f(w - c)}C${f(w - a)} 0 ${w} ${f(a)} ${w} ${f(c)}V${f(h - c)}C${w} ${f(h - a)} ${f(w - a)} ${h} ${f(w - c)} ${h}H${f(c)}C${f(a)} ${h} 0 ${f(h - a)} 0 ${f(h - c)}V${f(c)}C0 ${f(a)} ${f(a)} 0 ${f(c)} 0Z`;
    }
    case 'zigzag': {
      const t = k < 1 ? 8 : 24, p = [];
      for (let i = 0; i <= t; i++) p.push([i * w / t, i % 2 ? 0 : r]);
      for (let i = t; i >= 0; i--) p.push([i * w / t, i % 2 ? h : h - r]);
      return poly(p);
    }
    case 'wave': {
      const s = k < 1 ? 4 : 8, d = w / s;
      let p = `M0 ${r}`;
      for (let i = 0; i < s; i++) p += `Q${f((i + .5) * d)} ${i % 2 ? r * 2 : 0} ${f((i + 1) * d)} ${r}`;
      p += `L${w} ${h - r}`;
      for (let i = s - 1; i >= 0; i--) p += `Q${f((i + .5) * d)} ${i % 2 ? h - r * 2 : h} ${f(i * d)} ${h - r}`;
      return p + 'Z';
    }
    default: { // stamp
      const top = 12 * k, edge = 16 * k, gap = 15 * k, use = w - edge * 2;
      const count = Math.max(1, Math.floor(use / (24 * k + gap))), bite = (use - gap * (count - 1)) / count, b = bite / 2;
      const low = top + n, y = low + (h - 2 * low) * .83, xs = [...Array(count).keys()].map(i => edge + i * (bite + gap));
      return `M0 ${top}` + xs.map(x => `H${f(x)}A${f(b)} ${f(b)} 0 0 0 ${f(x + bite)} ${top}`).join('') +
        `H${w}V${f(y - n)}A${n} ${n} 0 0 0 ${w} ${f(y + n)}V${h - top}` +
        xs.reverse().map(x => `H${f(x + bite)}A${f(b)} ${f(b)} 0 0 0 ${f(x)} ${h - top}`).join('') +
        `H0V${f(y + n)}A${n} ${n} 0 0 0 0 ${f(y - n)}Z`;
    }
  }
}

// Blending two outlines: the same number of points on each of the four sides, as the app does.
const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
function points(shape, w, h) {
  probe.setAttribute('d', outline(shape, w, h));
  const len = probe.getTotalLength(), raw = [];
  for (let i = 0; i < 900; i++) { const p = probe.getPointAtLength(len * i / 900); raw.push([p.x, p.y]); }
  const at = [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => {
    let best = 0, d = 1e9;
    raw.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; best = i; } });
    return best;
  });
  const out = [];
  at.forEach((from, s) => {
    const span = (at[(s + 1) % 4] - from + 900) % 900;
    for (let i = 0; i < 150; i++) {
      const u = from + span * i / 150, a = raw[Math.floor(u) % 900], b = raw[(Math.floor(u) + 1) % 900], t = u % 1;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
}

class Card {
  constructor({ photo, src = `images/${photo}.jpg`, alt, place, date, quote, shape, develop }) {
    this.shape = shape;
    this.el = document.createElement('div');
    this.el.className = 'card';
    this.el.innerHTML = `<div class="card-in"><div class="cut">
      <div class="photo${develop ? ' develop' : ''}"><img draggable="false"></div>
      <div class="row"><span class="sign">Memory</span><svg class="logo" aria-hidden="true"><use href="#mark"/></svg></div>
      <div class="meta"><svg aria-hidden="true"><use href="#i-place"/></svg><b></b><svg class="d" aria-hidden="true"><use href="#i-date"/></svg><span></span></div>
      <svg class="tear" aria-hidden="true"><line x1="1" x2="100%" y1="11" y2="11" stroke="#009688" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="3 4"/></svg>
      <svg class="q" aria-hidden="true"><use href="#i-quote"/></svg>
      <p class="said"></p></div></div>`;
    this.$ = s => this.el.querySelector(s);
    const img = this.$('img');
    img.src = src;
    img.alt = alt;
    this.$('.meta span').textContent = date;
    this.set({ place, quote });
  }
  set({ place, quote }) {
    if (place !== undefined) this.$('b').textContent = place || 'Somewhere';
    if (quote !== undefined) this.$('.said').textContent = quote || 'a captured memory';
    if (this.h) this.fit();
  }
  mount(parent) { parent.append(this.el); this.fit(); return this; }
  fit() {
    this.h = this.$('.cut').offsetHeight;
    this.el.style.setProperty('--h', this.h);
    this.cut(outline(this.shape, 372, this.h));
  }
  cut(d) { this.$('.cut').style.clipPath = `path('${d}')`; }
  morph(to) {
    const from = this.shape;
    this.shape = to;
    cancelAnimationFrame(this.raf);
    if (still || from === to) return this.fit();
    const a = points(from, 372, this.h), b = points(to, 372, this.h), t0 = performance.now();
    const step = now => {
      const x = Math.min(1, (now - t0) / 550);
      if (x === 1) return this.fit();
      const t = 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; // settles with a slight spring
      this.cut('M' + a.map((p, i) => `${(p[0] + (b[i][0] - p[0]) * t).toFixed(1)} ${(p[1] + (b[i][1] - p[1]) * t).toFixed(1)}`).join('L') + 'Z');
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
}

// Sounds
const sounds = {};
function click(name) {
  const a = sounds[name] ||= new Audio(`audio/${name}.mp3`);
  a.currentTime = 0;
  a.play().catch(() => {});
}

// Hero: sample memories, dealt by the shutter
const MEMORIES = [
  { photo: 'taj', alt: 'The Taj Mahal reflected in its long pool at dawn', place: 'Agra, India', date: '2026.11.14', quote: 'Worth the 5 am alarm.', shape: 'stamp' },
  { photo: 'beach', alt: 'Sunrise over a calm turquoise sea', place: 'Goa, India', date: '2026.08.22', quote: 'Salt in everything.', shape: 'wave' },
  { photo: 'dog', alt: 'A black pug in a grey knitted jumper', place: 'The good sofa', date: '2026.07.09', quote: 'Someone hid the biscuits.', shape: 'zigzag' },
  { photo: 'coffee', alt: 'Three friends touching coffee cups together', place: 'Corner café', date: '2026.10.03', quote: 'One more before we go?', shape: 'ticket' },
  { photo: 'stars', alt: 'The Milky Way above snowy mountains', place: 'Spiti Valley', date: '2026.05.30', quote: 'We forgot to be cold.', shape: 'notched' },
  { photo: 'flowers', alt: 'Orange poppies against a blue sky', place: 'Roadside', date: '2026.03.18', quote: 'Stopped the car for these.', shape: 'asymmetric' },
  { photo: 'road', alt: 'A desert road running between red rocks', place: 'Somewhere', date: '2026.01.02', quote: 'No signal, no problem.', shape: 'chamfer' },
];
const pile = document.getElementById('pile');
let cards = [], next = 0;
const order = () => cards.forEach((c, i) => { c.el.dataset.p = i; c.el.inert = i > 0; });
function deal(develop, memory = MEMORIES[next++ % MEMORIES.length]) {
  const card = new Card({ ...memory, develop }).mount(pile);
  cards.unshift(card);
  if (develop && !still) { card.el.classList.add('new'); card.el.offsetWidth; card.el.classList.remove('new'); }
  order();
  if (cards.length > 4) cards.pop().el.remove();
  return card;
}
document.getElementById('shutter').addEventListener('click', () => {
  click('audio');
  deal(true);
  ownLine.hidden = true; // the visitor's card is no longer on top
  document.querySelector('.shutter-hint').classList.add('gone');
});

// Hero: the visitor's own photo, read locally and never sent anywhere
const ownFile = document.getElementById('own-file'), ownLine = document.getElementById('own-line'), ownNote = document.getElementById('own-note');
const ownText = ownNote.textContent;
let mine, ownUrl;
document.getElementById('own').addEventListener('click', () => ownFile.click());
ownFile.addEventListener('change', async () => {
  const file = ownFile.files[0];
  if (!file) return;
  ownFile.value = ''; // so the same photo can be picked again
  const src = URL.createObjectURL(file), test = new Image();
  test.src = src;
  try { await test.decode(); } catch {
    URL.revokeObjectURL(src);
    ownNote.textContent = 'This browser can’t open that file. Try a JPEG or PNG.';
    return;
  }
  // Replace the last own card, so only one photo is held in memory.
  if (mine) { cards = cards.filter(c => c !== mine); mine.el.remove(); URL.revokeObjectURL(ownUrl); }
  ownUrl = src;
  const d = new Date(), two = n => String(n).padStart(2, '0');
  click('audio');
  mine = deal(true, { src, alt: 'Your photo', place: 'Right here', date: `${d.getFullYear()}.${two(d.getMonth() + 1)}.${two(d.getDate())}`, quote: '', shape: 'stamp' });
  ownNote.textContent = ownText;
  document.getElementById('own-label').textContent = 'Try another photo';
  ownLine.value = '';
  ownLine.hidden = false;
  if (matchMedia('(hover: hover)').matches) ownLine.focus({ preventScroll: true });
  document.querySelector('.stage').scrollIntoView({ block: 'nearest' });
});
ownLine.addEventListener('input', () => mine.set({ quote: ownLine.value.trim() }));

// Shape bench
const bench = document.getElementById('bench'), picker = document.getElementById('picker');
let live;
SHAPES.forEach((s, i) => {
  const label = document.createElement('label');
  label.innerHTML = `<input type="radio" name="shape" value="${s}"${i ? '' : ' checked'}><svg viewBox="0 0 64 88" aria-hidden="true"><path d="${outline(s, 64, 88, .4)}"/></svg><span>${s[0].toUpperCase() + s.slice(1)}</span>`;
  picker.append(label);
});
picker.addEventListener('change', e => live.morph(e.target.value));
document.getElementById('f-quote').addEventListener('input', e => live.set({ quote: e.target.value.trim() }));
document.getElementById('f-place').addEventListener('input', e => live.set({ place: e.target.value.trim() }));
document.getElementById('f-logo').addEventListener('change', e => live.$('.logo').classList.toggle('off', !e.target.checked));

// The card leans towards the pointer, as it does on the Mac.
if (!still && matchMedia('(hover: hover)').matches) {
  bench.addEventListener('pointermove', e => {
    const b = live.el.getBoundingClientRect(), lim = v => Math.max(-1, Math.min(1, v));
    const x = lim((e.clientX - b.left) / b.width * 2 - 1), y = lim((e.clientY - b.top) / b.height * 2 - 1);
    live.el.style.transition = 'transform .15s linear';
    live.el.style.transform = `perspective(1100px) rotateY(${x * 6}deg) rotateX(${-y * 5}deg)`;
  });
  bench.addEventListener('pointerleave', () => {
    live.el.style.transition = 'transform .7s cubic-bezier(.16, 1, .3, 1)';
    live.el.style.transform = '';
  });
}

document.getElementById('keys').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  click(b.dataset.s);
  document.querySelectorAll('#keys button').forEach(o => o.classList.toggle('on', o === b));
});

// On an Android phone, the Android ticket comes first.
if (/Android/i.test(navigator.userAgent)) {
  const mac = document.querySelector('.tk-main'), droid = document.querySelector('.tk [href$=".apk"]').closest('.tk');
  mac.classList.remove('tk-main');
  droid.classList.add('tk-main');
  mac.querySelector('.btn').classList.replace('btn-teal', 'btn-ink');
  droid.querySelector('.btn').classList.replace('btn-ink', 'btn-teal');
  mac.before(droid);
}

live = new Card({ photo: 'cat', alt: 'A black and white cat with its paws on a table', place: 'Home', date: '2026.12.20', quote: 'He owns the table now.', shape: 'stamp' }).mount(bench);
pile.classList.add('set'); // the opening hand is already dealt
next = 2; deal(); next = 1; deal(); next = 0; deal(); next = 3;
pile.offsetWidth; pile.classList.remove('set');
// Text height settles once the card typefaces arrive.
document.fonts.ready.then(() => { cards.forEach(c => c.fit()); live.fit(); });
