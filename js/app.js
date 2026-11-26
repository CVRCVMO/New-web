// CVRCVMO · experiencia de la página: idioma, precios, WhatsApp, revelados, scroll cinematográfico e interacciones.
import {dirigirCromo} from './cromo.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const EN = window.LANG === 'en';
const WA = '529843182480';

/* ---------------- idioma: el español está en el HTML; el inglés en data-en ---------------- */
if (EN) {
  $$('[data-en]').forEach((el) => { el.innerHTML = el.getAttribute('data-en'); });
  $$('[data-en-href]').forEach((el) => el.setAttribute('href', el.getAttribute('data-en-href')));
  $$('[data-en-aria]').forEach((el) => el.setAttribute('aria-label', el.getAttribute('data-en-aria')));
  $$('[data-en-alt]').forEach((el) => el.setAttribute('alt', el.getAttribute('data-en-alt')));
  $$('[data-en-placeholder]').forEach((el) => el.setAttribute('placeholder', el.getAttribute('data-en-placeholder')));
  $$('[data-en-content]').forEach((el) => el.setAttribute('content', el.getAttribute('data-en-content')));
  $$('[data-en-value]').forEach((el) => { el.value = el.getAttribute('data-en-value'); });
  $('.lang').setAttribute('lang', 'es');
  $('#sealText').textContent = 'CVRCVMO GUARANTEE · PROTECTED DEPOSIT · CVRCVMO GUARANTEE · PROTECTED DEPOSIT ·';
  root.classList.remove('i18n-pending');
}

/* ---------------- WhatsApp: mensajes ya escritos ---------------- */
const MSG = {
  muestra: EN ? "Hi Diego, I saw your website and I'd like a free sample for my business." : 'Hola Diego, vi su página y me gustaría una muestra gratis para mi negocio.',
  hola: EN ? 'Hi Diego, I saw your website and I have a question.' : 'Hola Diego, vi su página y tengo una pregunta.',
  marca: EN ? "Hi Diego, I saw the before & after on your website and I'd like to see how my brand would look." : 'Hola Diego, vi el antes y después en su página y me gustaría ver cómo se vería mi marca.',
  revision: EN ? "Hi Diego, I'd like a free review of my Instagram. My account is: @" : 'Hola Diego, me gustaría una revisión gratis de mi Instagram. Mi cuenta es: @',
};
const waLink = (text) => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;
$$('[data-wa]').forEach((a) => { a.href = waLink(MSG[a.getAttribute('data-wa')]); });
$$('[data-wa-svc]').forEach((a) => {
  const svc = EN ? a.getAttribute('data-en-svc') : a.getAttribute('data-wa-svc');
  a.href = waLink(EN ? `Hi Diego, I saw your website and I'm interested in: ${svc}.` : `Hola Diego, vi su página y me interesa: ${svc}.`);
});
$('#quote').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target, n = f.nombre.value.trim(), b = f.negocio.value.trim(), s = f.servicio.value;
  const text = EN
    ? `Hi Diego, I'm ${n} from ${b}. I saw your website and I'm interested in ${s}.`
    : `Hola Diego, soy ${n} de ${b}. Vi su página y me interesa ${s}.`;
  // enlace real en lugar de window.open: funciona también donde las ventanas emergentes están bloqueadas
  const a = document.createElement('a');
  a.href = waLink(text); a.target = '_blank'; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
});

// Cambio de idioma: si la dirección no trae ?lang, se guarda la preferencia y se recarga la misma página
$('.lang').addEventListener('click', (e) => {
  if (new URLSearchParams(location.search).has('lang')) return;
  try { localStorage.setItem('lang', EN ? 'es' : 'en'); e.preventDefault(); location.reload(); } catch (err) { /* sigue el enlace normal */ }
});

/* ---------------- precios: de lanzamiento hasta el 30 de noviembre; desde el 1 de diciembre, tarifas nuevas ---------------- */
// 1 de diciembre de 2026, 00:00 en Cancún (UTC−5) = 05:00 UTC
const LAUNCH_ENDS = Date.UTC(2026, 11, 1, 5, 0, 0);
const fmt = (n) => '$' + Number(n).toLocaleString('en-US');
if (Date.now() < LAUNCH_ENDS) {
  $('#promo').hidden = false;
  $$('[data-promo]').forEach((el) => { el.hidden = false; });
  $$('[data-launch]').forEach((el) => {
    el.textContent = fmt(el.getAttribute('data-launch'));
    if (!el.hasAttribute('data-note')) return;
    const note = document.createElement('span');
    note.className = 'next-price';
    note.textContent = (EN ? 'From Dec 1: ' : 'Desde el 1 dic: ') + fmt(el.getAttribute('data-p'));
    const price = el.closest('.svc-price');
    if (price) price.appendChild(note);
    else (el.closest('.amt') || el).insertAdjacentElement('afterend', note);
  });
}

/* ---------------- texto que se revela por palabras ---------------- */
function splitWords(el, cls, wrapInner) {
  let i = 0;
  const walk = (node) => {
    [...node.childNodes].forEach((ch) => {
      if (ch.nodeType === 3) {
        const parts = ch.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
          const w = document.createElement('span');
          w.className = cls;
          if (wrapInner) { const s = document.createElement('span'); s.textContent = p; s.style.setProperty('--d', `calc(var(--d0, 0s) + ${Math.min(i, 14) * 0.055}s)`); w.appendChild(s); }
          else w.textContent = p;
          w.dataset.i = i++;
          frag.appendChild(w);
        });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1 && ch.tagName !== 'BR') walk(ch);
    });
  };
  walk(el);
  return i;
}
$$('.split').forEach((el) => splitWords(el, 'w', true));
const statement = $('#statement');
const statementWords = statement ? (splitWords(statement, 'sw', false), $$('.sw', statement)) : [];
if (reduce && statement) statement.classList.add('no-scrub');

/* ---------------- apariciones ---------------- */
const hero = $('.hero h1');
if (hero) hero.style.setProperty('--d0', '.25s');
requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.add('loaded'); hero && hero.classList.add('in'); }));
const revealables = $$('.rise, .split').filter((el) => el !== hero);
if (!reduce && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -8% 0px', threshold: 0.01});
  revealables.forEach((el) => io.observe(el));
  // escalonado dentro de cada grupo
  $$('.svc-list, .packs, .g-list, .niches, .faq-list, .chapters, .ba-notes, .facts').forEach((g) => $$('.rise', g).forEach((el, i) => el.style.setProperty('--d', `${(i % 6) * 0.07}s`)));
} else revealables.forEach((el) => el.classList.add('in'));

/* ---------------- cromo líquido ---------------- */
const cromo = dirigirCromo($('#cromo'), {reduce});

// Foto de Diego: si existe img/diego.jpg se muestra en lugar del cromo
(() => {
  const img = $('#portraitImg'), slot = $('#portraitSlot');
  const probe = new Image();
  probe.onload = () => { img.src = probe.src; img.hidden = false; if (slot) { slot.remove(); cromo && cromo.remove && cromo.remove(slot); } };
  probe.src = img.dataset.src;
})();

/* ---------------- menú en celular ---------------- */
(() => {
  const top = $('#top'), btn = $('#menuBtn');
  const set = (open) => {
    top.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? (EN ? 'Close menu' : 'Cerrar menú') : (EN ? 'Open menu' : 'Abrir menú'));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  btn.addEventListener('click', () => set(!top.classList.contains('open')));
  $$('#nav a').forEach((a) => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
})();

/* ---------------- galería de trabajos ---------------- */
const films = $('#films'), track = $('#filmsTrack'), cards = $$('.film', track), nowEl = $('#filmsNow');
let pinDist = 0;
const pinnedOK = () => !reduce && innerWidth >= 1000;
function layoutFilms() {
  films.classList.toggle('pinned', pinnedOK());
  if (films.classList.contains('pinned')) {
    pinDist = Math.max(0, track.scrollWidth - innerWidth);
    films.style.height = `${pinDist + innerHeight}px`;
  } else { films.style.height = ''; track.style.removeProperty('--x'); pinDist = 0; }
}
let playing = null;
function updateFilms() {
  const vw = innerWidth, mid = vw / 2;
  let best = null, bd = Infinity;
  cards.forEach((c) => {
    const r = c.getBoundingClientRect();
    const cx = r.left + r.width / 2, d = cx - mid;
    if (Math.abs(d) < bd && r.bottom > 0 && r.top < innerHeight) { bd = Math.abs(d); best = c; }
    // carga perezosa del video cuando se acerca
    const v = c.querySelector('video');
    if (!v.src && r.left < vw * 1.6 && r.right > -vw * 0.6 && r.top < innerHeight * 1.5 && r.bottom > -innerHeight * 0.5) { v.src = v.dataset.src; v.preload = 'metadata'; }
    if (!reduce) {
      const k = Math.max(-1, Math.min(1, d / vw));
      c.style.setProperty('--ry', `${(-k * 22).toFixed(2)}deg`);
      c.style.setProperty('--sc', (1 - Math.abs(k) * 0.08).toFixed(3));
    }
  });
  if (best && nowEl) nowEl.textContent = String(cards.indexOf(best) + 1).padStart(2, '0');
  const inView = (() => { const r = films.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })();
  const want = inView && !reduce ? best : null;
  if (want !== playing) {
    if (playing) { const v = playing.querySelector('video'); v.pause(); }
    playing = want;
    if (playing) { const v = playing.querySelector('video'); if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); }
  }
}
track.addEventListener('scroll', () => requestAnimationFrame(updateFilms), {passive: true});

// visor con sonido
(() => {
  const dlg = $('#viewer'), vid = $('#viewerVideo');
  cards.forEach((c) => c.addEventListener('click', () => {
    if (typeof dlg.showModal !== 'function') { window.open(c.dataset.video, '_blank'); return; }
    vid.src = c.dataset.video; vid.muted = false;
    dlg.showModal();
    vid.play().catch(() => {});
  }));
  const close = () => { if (dlg.open) dlg.close(); };
  $('#viewerClose').addEventListener('click', close);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => { vid.pause(); vid.removeAttribute('src'); vid.load(); });
})();

/* ---------------- antes y después ---------------- */
(() => {
  const ba = $('#ba'); if (!ba) return;
  const before = $('#baBefore'), line = $('#baLine'), range = $('#baRange');
  let drag = false, touched = false;
  const set = (p) => { p = Math.max(0, Math.min(100, p)); before.style.clipPath = `inset(0 ${100 - p}% 0 0)`; line.style.left = `${p}%`; range.value = Math.round(p); };
  const at = (e) => { const r = ba.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * 100; };
  ba.addEventListener('pointerdown', (e) => { drag = touched = true; set(at(e)); });
  addEventListener('pointermove', (e) => { if (drag) set(at(e)); });
  addEventListener('pointerup', () => { drag = false; });
  addEventListener('pointercancel', () => { drag = false; });
  range.addEventListener('input', () => { touched = true; set(+range.value); });
  set(50);
  if (!reduce && 'IntersectionObserver' in window) {
    let shown = false;
    new IntersectionObserver((es) => {
      if (!es[0].isIntersecting || shown) return; shown = true;
      const t0 = performance.now();
      const step = (now) => { const k = (now - t0) / 2400; if (touched) return; if (k >= 1) { set(50); return; } set(50 + Math.sin(k * Math.PI * 2) * 28 * (1 - k * 0.3)); requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, {threshold: 0.6}).observe(ba);
  }
})();

/* ---------------- preguntas: abrir y cerrar con suavidad ---------------- */
$$('.faq-list details').forEach((d) => {
  const sum = $('summary', d), ans = $('.ans', d);
  sum.addEventListener('click', (e) => {
    if (reduce || !ans.animate) return;
    e.preventDefault();
    if (d.open) {
      const h = ans.offsetHeight;
      ans.animate([{height: `${h}px`, opacity: 1}, {height: '0px', opacity: 0}], {duration: 420, easing: 'cubic-bezier(.7,0,.2,1)'}).onfinish = () => { d.open = false; };
    } else {
      d.open = true;
      const h = ans.offsetHeight;
      ans.animate([{height: '0px', opacity: 0}, {height: `${h}px`, opacity: 1}], {duration: 560, easing: 'cubic-bezier(.2,.8,.2,1)'});
    }
  });
});

/* ---------------- microinteracciones con el cursor ---------------- */
if (fine && !reduce) {
  $$('.magnet').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--tx', `${((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1)}px`);
      el.style.setProperty('--ty', `${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`);
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--tx', '0px'); el.style.setProperty('--ty', '0px'); });
  });
  $$('.tilt').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`);
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
  });
  const light = $('.hero-light'), heroSec = $('.hero');
  heroSec.addEventListener('pointermove', (e) => {
    const r = heroSec.getBoundingClientRect();
    light.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    light.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  });
}

/* ---------------- scroll cinematográfico (un solo bucle, solo cuando hay scroll) ---------------- */
const topBar = $('#top'), progress = $('#progress'), waFloat = $('#waFloat');
const themed = $$('main > section, .foot');
const windows = $$('.dark.window');
const steps = $('#steps'), stepEls = $$('.step', steps);
const footWord = $('.foot-word'), caseImg = $('.case-media img');
const navLinks = $$('#nav > a');
const navTargets = navLinks.map((a) => $(a.getAttribute('href')));
const contact = $('#contacto');
let ticking = false;

function onScroll() {
  ticking = false;
  const vh = innerHeight, y = scrollY;
  topBar.classList.toggle('scrolled', y > 24);
  const max = document.documentElement.scrollHeight - vh;
  progress.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);

  // ¿qué hay detrás de la cabecera?
  for (const s of themed) {
    const r = s.getBoundingClientRect();
    if (r.top <= 40 && r.bottom > 40) { topBar.classList.toggle('on-dark', s.dataset.theme === 'dark'); break; }
  }
  // ventanas que se abren
  if (!reduce) windows.forEach((s) => {
    const t = s.getBoundingClientRect().top;
    s.style.setProperty('--win', clamp01((t - vh * 0.12) / (vh * 0.72)).toFixed(4));
  });
  // manifiesto: las palabras se encienden con el scroll
  if (statement && !reduce) {
    const r = statement.getBoundingClientRect();
    const p = clamp01((vh * 0.82 - r.top) / (r.height + vh * 0.32));
    const n = Math.round(p * statementWords.length);
    statementWords.forEach((w, i) => w.classList.toggle('lit', i < n));
  }
  // galería fija horizontal
  if (pinDist > 0) {
    const r = films.getBoundingClientRect();
    const p = clamp01(-r.top / pinDist);
    track.style.setProperty('--x', `${(-p * pinDist).toFixed(1)}px`);
  }
  updateFilms();
  // proceso
  if (steps) {
    const r = steps.getBoundingClientRect();
    steps.style.setProperty('--p', clamp01((vh * 0.62 - r.top) / r.height).toFixed(4));
    stepEls.forEach((s) => s.classList.toggle('on', s.getBoundingClientRect().top < vh * 0.62));
  }
  if (!reduce) {
    if (caseImg) { const r = caseImg.parentElement.getBoundingClientRect(); caseImg.style.setProperty('--py', `${((r.top + r.height / 2 - vh / 2) * -0.06).toFixed(1)}px`); }
    if (footWord) footWord.style.setProperty('--fy', `${Math.min(140, (max - y) * 0.22).toFixed(1)}px`);
  }
  // enlace activo del menú
  let active = -1;
  navTargets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < vh * 0.4) active = i; });
  navLinks.forEach((a, i) => a.classList.toggle('on', i === active));
  // WhatsApp flotante: aparece al salir de la portada y se esconde en el contacto
  const cr = contact.getBoundingClientRect();
  waFloat.classList.toggle('show', y > vh * 0.75 && !(cr.top < vh * 0.7 && cr.bottom > 0));
}
const requestTick = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
addEventListener('scroll', requestTick, {passive: true});
let lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth !== lastW || !films.classList.contains('pinned')) { lastW = innerWidth; layoutFilms(); } requestTick(); });
layoutFilms();
onScroll();
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { layoutFilms(); requestTick(); });
