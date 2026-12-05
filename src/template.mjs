// Build-time HTML renderer. Everything that depends on a register record is decided here.
export const LOGO = 'assets/luno-logo.png';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const stated = (r) => !!r && r.state === 'stated' && !!r.value;

export function safeUrl(record) {
  if (!stated(record)) return null;
  try { const u = new URL(record.value); return u.protocol === 'https:' ? u : null; } catch { return null; }
}
export function handleOf(record) {
  const u = safeUrl(record);
  return u ? u.pathname.split('/').filter(Boolean)[0] || null : null;
}

const ICON = {
  x: '<svg viewBox="0 0 1200 1227" aria-hidden="true" fill="currentColor"><path d="M714.163 519.284L1160.89 0H1055.03L667.137 450.887L357.328 0H0L468.492 681.821L0 1226.37H105.866L515.491 750.218L842.672 1226.37H1200L714.137 519.284H714.163ZM569.165 687.828L521.697 619.934L144.011 79.6944H306.615L611.412 515.685L658.88 583.579L1055.08 1150.3H892.476L569.165 687.854V687.828Z"/></svg>',
  github: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656"/></svg>',
};

const GLYPH = {
  voice: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  gate: 'M4 21V9l8-6 8 6v12M9 21v-7h6v7',
  drive: 'M4 5h16v11H4zM9 20h6M12 16v4',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4',
  down: 'M12 4v12M6 11l6 6 6-6M5 21h14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  chev: 'M6 9l6 6 6-6',
  scout: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  courier: 'M3 6h18v12H3zM3 7l9 7 9-7',
  pilot: 'M5 3l14 8-6 2-3 6z',
  replay: 'M4 5v5h5M4.500 10a8 8 0 1 1 1 7',
  close: 'M6 6l12 12M18 6L6 18',
};
const glyph = (k, cls = '') => `<svg class="glyph ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${GLYPH[k]}"/></svg>`;

function social(key, record, copy) {
  const u = safeUrl(record);
  const label = copy.social[key];
  if (u) {
    const h = handleOf(record);
    return `<a class="social" data-social="${key}" data-state="stated" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(label + (h ? ` (@${h})` : ''))}">${ICON[key]}</a>`;
  }
  return `<span class="social is-inert" data-social="${key}" data-state="${esc(record.state)}" role="img" aria-label="${esc(`${label}: ${copy.social.pending}`)}">${ICON[key]}</span>`;
}

function appButton(reg, copy, big) {
  const u = safeUrl(reg.app);
  const cls = `btn btn-primary${big ? ' btn-lg' : ''}`;
  return u
    ? `<a class="${cls}" data-app data-state="stated" href="${esc(u.href)}">${glyph('down')}${esc(copy.hero.getLive)}</a>`
    : `<span class="${cls} is-inert" data-app data-state="${esc(reg.app.state)}" aria-disabled="true">${glyph('down')}${esc(copy.hero.get)}</span>`;
}

function caSlot(reg, copy) {
  const on = stated(reg.contract);
  const value = on ? esc(reg.contract.value) : esc(copy.ca.absent);
  return `<div class="ca-row"><button type="button" id="ca" class="ca" data-slot="ca" data-state="${esc(reg.contract.state)}"${on ? '' : ' disabled aria-disabled="true"'}>
<span class="ca-label">${esc(copy.ca.label)}</span><code class="ca-value">${value}</code>${on ? `<span class="ca-hint" aria-live="polite">${esc(copy.ca.hint)}</span>` : ''}</button></div>`;
}

const BARS = [.35, .6, .9, .5, 1, .7, .45, .85, .55, .3, .75, .4];
const holo = (size, cls, alt = '') => `<div class="holo ${cls}"><img src="${LOGO}" alt="${esc(alt)}" width="${size}" height="${size}" data-logo></div>`;
const voice = () => `<svg class="voice" viewBox="0 0 144 44" aria-hidden="true">${BARS.map((h, i) => `<rect x="${i * 12 + 3}" y="${(44 - h * 40) / 2}" width="6" height="${h * 40}" rx="3" style="--i:${i}"/>`).join('')}</svg>`;

const head = (id, eyebrow, a, b, lead, extra = '', tone = 'grad') => `<div class="head" data-reveal>
<p class="eyebrow">${esc(eyebrow)}</p><h2 id="${id}" class="display h2">${esc(a)}<br><span class="${tone}">${esc(b)}</span>${extra}</h2>${lead ? `<p class="lead">${esc(lead)}</p>` : ''}</div>`;

function ownRow(reg, copy) {
  const on = stated(reg.contract);
  const dash = on ? '<i class="sk sk-num"></i>' : esc(copy.board.ownPlaceholder);
  const cell = (k, i) => `<span class="cell c-${k}" data-label="${esc(copy.board.cols[i])}"><b data-num="${k}">${dash}</b></span>`;
  return `<li class="row own" data-own data-state="${esc(reg.contract.state)}" data-spot>
<div class="row-body"><span class="cell c-rank">1</span>
<span class="cell c-token"><span class="avatar" data-own-logo><img src="${LOGO}" alt="" width="40" height="40"></span><span class="names"><b data-own-symbol>${esc(copy.board.own)}</b><small data-own-name>${esc(on ? copy.board.ownTag : copy.board.ownPlaceholder)}</small></span></span>
${cell('price', 2)}${cell('change', 3)}${cell('volume', 4)}${cell('liquidity', 5)}</div></li>`;
}

function skeletonRows() {
  return Array.from({ length: 9 }, (_, i) => `<li class="row is-skeleton" aria-hidden="true"><div class="row-body"><span class="cell c-rank">${i + 2}</span>
<span class="cell c-token"><i class="sk sk-dot"></i><span class="names"><i class="sk sk-a"></i><i class="sk sk-b"></i></span></span>
${['price', 'change', 'volume', 'liquidity'].map((k) => `<span class="cell c-${k}"><i class="sk sk-num"></i></span>`).join('')}</div></li>`).join('');
}

export function render(reg, copy) {
  const boot = {
    register: { contract: stated(reg.contract) ? reg.contract : { state: reg.contract.state, value: null }, market: reg.market, chain: reg.chain },
    copy: { ca: copy.ca, runtime: copy.runtime, board: copy.board, hero: { phrases: copy.hero.phrases }, flow: copy.flow, demo: copy.demo, desks: copy.desks, guard: copy.guard },
    logo: LOGO,
  };
  const c = copy;
  const navLinks = (cls) => c.nav.map(([id, label]) => `<a class="${cls}" href="#${id}">${esc(label)}</a>`).join('');
  const d = c.desks;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.title)}</title>
<meta name="description" content="${esc(c.description)}">
<meta name="theme-color" content="__THEME__">
<meta property="og:title" content="${esc(c.title)}">
<meta property="og:description" content="${esc(c.description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="https://${esc(reg.domain.value)}/">
<meta property="og:image" content="https://${esc(reg.domain.value)}/${LOGO}">
<link rel="icon" type="image/svg+xml" href="favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700&family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="assets/tokens.css">
<link rel="stylesheet" href="assets/styles.css">
<link rel="stylesheet" href="assets/tour.css">
</head>
<body>
<div class="progress" aria-hidden="true"><i id="progress"></i></div>
<a class="skip" href="#main">${esc(c.skip)}</a>
<header class="top" id="top">
<div class="wrap bar">
<a class="brand" href="#main"><img src="${LOGO}" alt="" width="32" height="32" data-logo><span class="display">${esc(reg.name.value)}</span></a>
<nav class="nav" aria-label="Primary">${navLinks('nav-link')}</nav>
<div class="actions">
<button type="button" class="menu-btn" id="menu" aria-expanded="false" aria-controls="drawer" aria-label="${esc(c.menu)}">${glyph('menu')}</button>
<div class="socials">${social('x', reg.x, c)}${social('github', reg.github, c)}</div>
</div>
</div>
<div class="wrap">${caSlot(reg, c)}</div>
<nav class="drawer" id="drawer" aria-label="Mobile" hidden>${navLinks('drawer-link display')}</nav>
</header>
<main id="main">

<section id="intro" class="hero">
<div class="mesh" aria-hidden="true" data-depth="0.2"><i></i><i></i><i></i></div>
<div class="grid-bg" aria-hidden="true" data-depth="0.45"></div>
<svg class="lines" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1200 800"><path class="l1" d="M0 620 L420 380 L1200 700"/><path class="l2" d="M200 0 L760 360 L1200 140"/></svg>
<div class="wrap hero-grid">
<div class="rise">
<p class="eyebrow">${esc(c.hero.eyebrow)}</p>
<h1 class="display h1">${esc(c.hero.h1a)}<br><span class="grad">${esc(c.hero.h1b)}</span></h1>
<p class="hero-lead">${esc(c.hero.lead)}</p>
<div class="cta-row">${appButton(reg, c, true)}<a class="btn btn-ghost btn-lg" href="#rehearsal">${esc(c.hero.peek)} ${glyph('chev')}</a></div>
<a class="status" href="#market" data-feed="connecting"><i class="dot" aria-hidden="true"></i><span data-feed-text>${esc(c.runtime.connecting)}</span></a>
</div>
<div class="orb-col" data-depth="1">
<div class="glow" aria-hidden="true"></div>
<svg class="ring spin-slow" viewBox="0 0 200 200" aria-hidden="true"><circle class="ring-path" cx="100" cy="100" r="96"/><circle class="ring-dot" cx="100" cy="4" r="2.500"/></svg>
<div class="orb floaty">${holo(640, 'hero-holo', c.why.alt)}${voice()}</div>
<div class="say" data-spot><p class="micro accent">${esc(c.hero.heard)}</p><p class="display say-text" id="phrase">“${esc(c.hero.phrases[0])}”</p></div>
<p class="art-note">${esc(c.hero.art)}</p>
</div>
</div>
<div class="ticker" aria-label="${esc(c.board.ticker)}" role="region"><div class="marquee" id="ticker">${'<span class="tick"><i class="sk sk-tick"></i></span>'.repeat(14)}</div></div>
</section>

<section id="market" class="wrap sec" aria-labelledby="market-title">
${head('market-title', c.board.eyebrow, c.board.h2a, c.board.h2b, c.board.lead)}
<div class="panel board" data-reveal>
<div class="board-top"><p class="status" data-feed="connecting" role="status"><i class="dot" aria-hidden="true"></i><span data-feed-text>${esc(c.runtime.connecting)}</span></p><p class="board-note" id="board-note" aria-live="polite"></p></div>
<div class="row-head" aria-hidden="true">${c.board.cols.map((x) => `<span>${esc(x)}</span>`).join('')}</div>
<ol class="rows" id="rows">${ownRow(reg, c)}${skeletonRows()}</ol>
</div>
</section>

<section id="why" class="band" aria-labelledby="why-title">
<div class="glow side" aria-hidden="true"></div>
<div class="wrap sec">
<div class="why-grid">
<figure class="why-fig panel" data-reveal data-spot><div class="why-stage"><div class="grid-fill" aria-hidden="true"></div><div class="horizon" aria-hidden="true"></div><img class="floaty" src="${LOGO}" alt="${esc(c.why.alt)}" width="640" height="640" loading="lazy" data-logo><div class="why-fade" aria-hidden="true"></div></div></figure>
<div class="why-text" data-reveal data-delay="80">
<p class="eyebrow">${esc(c.why.eyebrow)}</p>
<h2 id="why-title" class="display h2 h2-tall">${esc(c.why.h2a)}<br><span class="grad">${esc(c.why.h2b)}</span></h2>
<div class="hairline" aria-hidden="true"></div>
${c.why.paras.map((p) => `<p class="lead">${esc(p)}</p>`).join('')}
</div></div>
<div class="goal" data-reveal data-delay="100"><p class="display goal-text">${esc(c.why.goal)}</p><p class="goal-note">${esc(c.why.note)}</p></div>
</div></section>

<section id="flow" class="band deep" aria-labelledby="flow-title">
<div class="wrap sec flow-grid">
<div>
<div data-reveal><p class="eyebrow">${esc(c.flow.eyebrow)}</p><h2 id="flow-title" class="display h2 h2-big">${esc(c.flow.h2a)}<br>${esc(c.flow.h2b)}</h2></div>
<ol class="steps">${c.flow.steps.map(([t, body], i) => `<li class="step${i === 0 ? ' is-on' : ''}"><button type="button" data-step="${i}" aria-expanded="${i === 0}"><span class="num">0${i + 1}</span><span class="display step-title">${esc(t)}</span></button><div class="step-body"><div><p>${esc(body)}</p></div></div><span class="step-bar"></span></li>`).join('')}</ol>
<button type="button" class="text-btn" id="auto"><i class="play-mark" aria-hidden="true"></i><span>${esc(c.flow.pause)}</span></button>
</div>
<div class="iso-col"><div class="glow soft" aria-hidden="true"></div><svg id="iso" class="iso" viewBox="0 0 400 300" role="img" aria-label="${esc(c.flow.art)}"></svg><p class="micro dim center" id="iso-caption">${esc(c.flow.stage)} 01 / ${esc(c.flow.steps[0][0])}</p></div>
</div></section>

<section id="rehearsal" class="wrap sec" aria-labelledby="demo-title">
${head('demo-title', c.demo.eyebrow, c.demo.h2a, c.demo.h2b, c.demo.lead)}
<div class="tabs" role="tablist" aria-label="${esc(c.demo.eyebrow)}">${c.demo.scenarios.map((s, i) => `<button type="button" role="tab" class="pill-tab" data-scenario="${i}" aria-selected="${i === 0}">${esc(s.tab)}</button>`).join('')}</div>
<div class="panel demo" data-reveal>
<ol class="pipe">${c.demo.pipeline.map((p, i) => `<li><span class="pipe-line"><i></i></span><p><span class="lilac">0${i + 1}</span> <span class="pipe-name">${esc(p)}</span></p></li>`).join('')}</ol>
<div class="demo-grid">
<div class="demo-left">
<div class="utter" data-spot>${holo(64, 'mini-holo')}<div><p class="micro dim" id="utter-state">${esc(c.demo.listening)}</p><p class="display utter-text" id="utter">“${esc(c.demo.scenarios[0].say)}”</p></div></div>
<div id="demo-detail" aria-live="polite"></div>
</div>
<div class="demo-right">
<div class="screen" data-spot><div class="grid-fill faint" aria-hidden="true"></div><div class="screen-body" id="screen" role="img" aria-label="${esc(c.demo.screen)}"></div><span class="stamp">${esc(c.demo.stamp)}</span></div>
<div id="demo-side" aria-live="polite"></div>
<div class="controls"><button type="button" class="chip" id="play">${esc(c.demo.hold)}</button><button type="button" class="chip" id="advance">${esc(c.demo.next)}</button><button type="button" class="chip" id="reset">${esc(c.demo.reset)}</button></div>
</div>
</div></div></section>

<section id="desks" class="desks" aria-labelledby="desk-title">
<div class="grid-bg faint" aria-hidden="true"></div>
<div class="wrap">
<div class="desk-kicker" data-reveal><p class="eyebrow">${esc(d.eyebrow)}</p><span class="badge badge-accent">${esc(d.pill)}</span></div>
<div class="desk-head" data-reveal><h2 id="desk-title" class="display h2 h2-big">${esc(d.h2a)}<br><span class="grad">${esc(d.h2b)}</span></h2><p class="lead">${esc(d.lead)}</p></div>
<div class="desk-grid" data-reveal>
<figure class="panel stage">${d.list.map((x, i) => `<div class="scene scene-${i}${i === 0 ? ' is-on' : ''}" aria-hidden="${i !== 0}"><div class="scene-art" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>`).join('')}
<div class="shade" aria-hidden="true"></div>
<div class="stage-tags"><span class="tag accent">${esc(d.badge)}</span><span class="tag dim">${esc(d.art)}</span></div>
<figcaption class="stage-text" id="desk-text" aria-live="polite"></figcaption></figure>
<div class="rail" role="tablist" aria-label="${esc(d.eyebrow)}">${d.list.map((x, i) => `<button type="button" role="tab" class="thumb lift scene-${i}" data-desk="${i}" aria-selected="${i === 0}" data-spot><span class="display">${esc(x.title)}</span><span class="micro accent">${esc(x.mode)}</span></button>`).join('')}</div>
</div>
<div class="cells four">${d.perks.map(([k, t, body], i) => `<div class="cell-card" data-reveal data-delay="${i * 50}" data-spot><p class="num lilac">${k}</p><h3 class="display h4">${esc(t)}</h3><p class="small dim">${esc(body)}</p></div>`).join('')}</div>
<div class="panel more" data-reveal><button type="button" id="more" aria-expanded="false" aria-controls="more-body"><span class="display">${esc(d.more)}</span>${glyph('chev')}</button>
<div id="more-body" class="more-body" hidden><div><p class="eyebrow">${esc(d.talkTitle)}</p><ol class="talk">${d.talk.map(([who, line]) => `<li><span class="${who === 'you' ? 'accent' : 'lilac'}">${who}</span> ${esc(line)}</li>`).join('')}</ol></div>
<div><p class="eyebrow">${esc(d.rulesTitle)}</p><ul class="rules">${d.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul><p class="stopline">${esc(d.stop)}</p></div></div></div>
<p class="foot-note center">${esc(d.foot)}</p>
</div></section>

<section id="stack" class="wrap sec" aria-labelledby="stack-title">
${head('stack-title', c.stack.eyebrow, c.stack.h2a, c.stack.h2b, c.stack.lead, `<br><span class="ice">${esc(c.stack.h2c)}</span>`, 'plain')}
<div class="cells two">${c.stack.cards.map(([k, t, body, where], i) => `<div class="stack-card" data-reveal data-delay="${i * 50}" data-spot><div class="between">${glyph(k, 'accent big')}<span class="micro dim">${esc(where)}</span></div><h3 class="display h3">${esc(t)}</h3><p class="dim">${esc(body)}</p><span class="underline" aria-hidden="true"></span></div>`).join('')}</div>
<p class="foot-note">${esc(c.stack.foot)}</p></section>

<section id="guard" class="wrap sec guard" aria-labelledby="guard-title">
<div>${head('guard-title', c.guard.eyebrow, c.guard.h2a, c.guard.h2b, c.guard.lead, '', 'accent')}
<div class="keybox" data-spot><kbd>${esc(c.guard.key)}</kbd><p class="small dim">${esc(c.guard.keyText)}</p></div></div>
<div class="panel modes" data-reveal data-delay="80">
<div class="segment" role="radiogroup" aria-label="${esc(c.guard.eyebrow)}"><i class="seg-pill" aria-hidden="true"></i>${c.guard.modes.map((m, i) => `<button type="button" role="radio" data-mode="${i}" aria-checked="${i === 0}">${esc(m.label)}</button>`).join('')}</div>
<ul class="mode-rows" id="mode-rows">${c.guard.modes[0].rows.map(([t, s]) => `<li><span>${esc(t)}</span><span class="badge badge-${s}">${esc(c.guard.badge[s])}</span></li>`).join('')}</ul>
<p class="micro-note">${esc(c.guard.foot)}</p></div></section>

<section id="horizon" class="wrap sec" aria-labelledby="horizon-title">
${head('horizon-title', c.horizon.eyebrow, c.horizon.h2a, c.horizon.h2b, c.horizon.lead)}
<div class="panel banner" data-reveal data-delay="50"><span class="micro accent">${esc(c.horizon.banner)}</span><p class="small dim">${esc(c.horizon.bannerText)}</p></div>
<ol class="cells three">${c.horizon.cards.map(([name, body, ex, rule], i) => `<li class="agent" data-reveal data-delay="${i * 60}" data-spot><div class="between"><span class="num dim">0${i + 1}</span><span class="badge badge-dashed">${esc(c.horizon.status)}</span></div>${glyph(name.toLowerCase(), 'agent-icon')}<h3 class="display h3">${esc(name)}</h3><p class="dim">${esc(body)}</p><figure><figcaption class="micro dim">${esc(c.horizon.example)}</figcaption><blockquote>“${esc(ex)}”</blockquote></figure><p class="rule"><span class="accent" aria-hidden="true">/ </span>${esc(rule)}</p></li>`).join('')}</ol>
<p class="foot-note">${esc(c.horizon.foot)}</p></section>

<section id="join" class="wrap join-wrap"><div class="join" data-reveal data-spot>
<div class="grid-bg" aria-hidden="true"></div><div class="glow under" aria-hidden="true"></div>
<img class="join-logo floaty" src="${LOGO}" alt="" width="56" height="56" loading="lazy">
<h2 class="display h2 h2-huge">${esc(c.close.h2a)}<br>${esc(c.close.h2b)}</h2>
<p class="join-lead">${esc(c.close.lead)}</p>
<div class="cta-row center-row">${appButton(reg, c, true)}<a class="btn btn-ghost btn-lg" href="#market">${esc(c.close.board)}</a></div>
</div></section>
</main>

<footer class="foot"><div class="wrap foot-grid">
<div><div class="brand brand-foot"><img src="${LOGO}" alt="" width="28" height="28"><span class="display">${esc(reg.name.value)}</span></div><p class="small dim about">${esc(c.footer.about)}</p></div>
<div><p class="eyebrow">${esc(c.footer.explore)}</p><ul>${c.nav.map(([id, l]) => `<li><a href="#${id}">${esc(l)}</a></li>`).join('')}</ul></div>
<div><p class="eyebrow">${esc(c.footer.facts)}</p><dl><div><dt>${esc(c.footer.chain)}</dt><dd>${esc(reg.chain.value)}</dd></div><div><dt>${esc(c.footer.domain)}</dt><dd>${esc(reg.domain.value)}</dd></div></dl><p class="micro-note">${esc(c.footer.risk)}</p></div>
</div></footer>
<button type="button" class="tour-replay" id="walk" hidden>${glyph('replay')}<span>${esc(c.walk.open)}</span></button>
<div class="tour-layer" id="tour" role="dialog" aria-modal="true" aria-label="${esc(c.walk.label)}" data-steps="${esc(JSON.stringify(c.walk.steps))}" hidden>
<div class="tour-spot" aria-hidden="true"><i class="tour-corner tl"></i><i class="tour-corner tr"></i><i class="tour-corner bl"></i><i class="tour-corner br"></i><div class="tour-scan"></div></div>
<div class="tour-orb right is-intro" aria-hidden="true"><div class="tour-halo"></div>${holo(400, 'orb-holo')}${voice()}</div>
<div class="tour-controls"><p class="tour-title" id="walk-title" role="status"></p><button type="button" class="tour-skip" id="walk-leave">${glyph('close')}<span>${esc(c.walk.leave)}</span> <kbd>${esc(c.walk.key)}</kbd></button></div>
</div>
<script type="application/json" id="boot">${JSON.stringify(boot).replace(/</g, '\\u003c')}</script>
<script type="module" src="assets/app.js"></script>
</body>
</html>
`;
}
