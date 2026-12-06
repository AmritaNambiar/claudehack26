// Clawd Scholar: a screen buddy that perches on the claude.ai prompt box.
(() => {
  if (window.__clawdScholar) return;
  window.__clawdScholar = true;

  const DAY = 864e5;
  const classify = globalThis.clawdClassify;

  // ---- storage (chrome.storage when present, memory otherwise) ----
  const mem = {};
  const store = {
    async get() {
      try { return (await chrome.storage.local.get('clawd')).clawd || {}; } catch { return mem.clawd || {}; }
    },
    async set(v) {
      try { await chrome.storage.local.set({ clawd: v }); } catch { mem.clawd = v; }
    },
  };
  let state = { log: [], hidden: false };
  store.get().then(v => { state = { log: [], hidden: false, ...v }; renderPanel(); place(); });
  const save = () => store.set({ ...state, log: state.log.filter(e => e.at > Date.now() - 60 * DAY) });

  // ---- DOM (shadow root keeps claude.ai's styles and ours apart) ----
  const host = document.createElement('div');
  host.id = 'clawd-scholar';
  host.style.cssText = 'position:fixed;z-index:2147483000;left:0;top:0;width:0;height:0';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
<style>
  :host{all:initial}
  *{box-sizing:border-box;font-family:ui-rounded,"SF Pro Rounded",Nunito,system-ui,sans-serif}
  .buddy{position:fixed;width:104px;height:92px;cursor:pointer;transition:left .25s,top .25s;filter:drop-shadow(0 4px 6px #0004)}
  .buddy svg{width:100%;height:100%;overflow:visible}
  .say{position:fixed;max-width:260px;background:#fff;color:#1b2133;border-radius:14px;padding:9px 12px;font-size:13.5px;line-height:1.3;
       box-shadow:0 6px 24px #0003;opacity:0;transform:translateY(6px);transition:opacity .25s,transform .25s;pointer-events:none}
  .say.on{opacity:1;transform:none}
  .peek{position:fixed;right:18px;bottom:18px;width:44px;height:44px;border-radius:50%;border:0;background:#D97757;color:#fff;font-size:22px;
        cursor:pointer;box-shadow:0 4px 14px #0004;display:none;padding:0;margin:0;line-height:44px;text-align:center}
  .peek:hover{transform:scale(1.08)}
  .hidden .buddy,.hidden .say,.hidden .panel{display:none!important}
  .hidden .peek{display:block}
  .say small{display:block;color:#6b7387;margin-top:4px;font-size:11.5px}
  .panel{position:fixed;width:300px;max-height:60vh;overflow:auto;background:#fff;color:#1b2133;border-radius:16px;padding:14px 16px;
         box-shadow:0 12px 40px #0004;display:none;font-size:14px}
  .panel.on{display:block}
  @media (prefers-color-scheme:dark){.say,.panel{background:#20263a;color:#eef1f8}.say small{color:#a3abc0}}
  h3{margin:0 0 8px;font-size:15px}
  .bar{height:10px;border-radius:6px;background:#8881;overflow:hidden;display:flex;margin:6px 0}
  .bar i{height:100%}.g{background:#3fa56b}.b{background:#d4574a}
  .muted{color:#7a8296;font-size:12.5px}
  ul{list-style:none;padding:0;margin:6px 0 10px}
  li{padding:5px 0;border-bottom:1px dashed #8884}
  li::before{content:"✓ ";color:#3fa56b;font-weight:800}
  button{font:600 13px inherit;border:1px solid #8885;background:transparent;color:inherit;border-radius:9px;padding:6px 10px;cursor:pointer;margin-right:6px}
  #clawd{transform-origin:50% 90%;animation:bob 3s ease-in-out infinite}
  .eyes{transform-box:fill-box;transform-origin:center;animation:blink 4.5s infinite}
  .happy #clawd{animation:hop .5s ease-out 3,bob 3s ease-in-out 1.5s infinite}
  .uneasy #clawd{animation:shiver .12s linear 8,bob 4s ease-in-out 1s infinite}
  .spark,.sweat,.hap,.une{opacity:0;transition:opacity .3s}
  .happy .spark,.happy .hap,.uneasy .sweat,.uneasy .une{opacity:1}
  .happy .norm,.uneasy .norm{opacity:0}
  .spark{animation:tw 1.2s ease-in-out infinite}.sweat{animation:drip 1.6s ease-in infinite}
  #tassel{transform-origin:70px 22px;animation:swing 3s ease-in-out infinite}
  @keyframes bob{50%{transform:translateY(-3px)}}
  @keyframes hop{40%{transform:translateY(-16px)}80%{transform:translateY(0) scaleY(.95)}}
  @keyframes shiver{25%{transform:translateX(-2px)}75%{transform:translateX(2px)}}
  @keyframes blink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}
  @keyframes tw{50%{transform:scale(.6);opacity:.4}}
  @keyframes drip{0%{transform:translateY(-3px);opacity:0}30%{opacity:1}100%{transform:translateY(10px);opacity:0}}
  @keyframes swing{50%{transform:rotate(9deg)}}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
<div id="wrap"><button class="peek" id="peek" title="Bring Clawd back" aria-label="Bring Clawd back">🎓</button>
<div class="say" id="say"></div>
<div class="panel" id="panel"></div>
<div class="buddy calm" id="buddy" title="Clawd Scholar: click for your weekly list" role="button" tabindex="0" aria-label="Clawd Scholar">
  <svg viewBox="0 0 140 122" shape-rendering="crispEdges" aria-hidden="true">
    <g id="clawd">
      <g fill="#D97757"><rect x="40" y="94" width="7" height="14"/><rect x="53" y="94" width="7" height="14"/><rect x="80" y="94" width="7" height="14"/><rect x="93" y="94" width="7" height="14"/>
      <rect x="20" y="66" width="14" height="14"/><rect x="106" y="66" width="14" height="14"/><rect x="34" y="42" width="72" height="54"/></g>
      <rect x="34" y="88" width="72" height="8" fill="#b95f42"/><rect x="34" y="42" width="72" height="4" fill="#f0a283"/>
      <g class="eyes norm" fill="#1b1b1f"><rect x="50" y="56" width="7" height="14"/><rect x="83" y="56" width="7" height="14"/></g>
      <g class="hap" fill="none" stroke="#1b1b1f" stroke-width="4"><path d="M47 66 l6-7 6 7"/><path d="M80 66 l6-7 6 7"/></g>
      <g class="hap" fill="#f59b80"><rect x="42" y="74" width="8" height="4"/><rect x="90" y="74" width="8" height="4"/></g>
      <g class="une" fill="#1b1b1f"><rect x="50" y="64" width="7" height="8"/><rect x="83" y="64" width="7" height="8"/><path d="M47 58 l12-4 v3 l-12 4z"/><path d="M93 58 l-12-4 v3 l12 4z"/></g>
      <rect x="46" y="30" width="48" height="14" fill="#232633"/>
      <polygon points="70,8 118,24 70,40 22,24" fill="#2e3242" shape-rendering="auto"/>
      <polygon points="70,8 118,24 70,26 22,24" fill="#3a3f52" shape-rendering="auto"/>
      <circle cx="70" cy="23" r="3" fill="#F2C14E" shape-rendering="auto"/>
      <g id="tassel"><path d="M70 23 L104 30 L104 46" fill="none" stroke="#F2C14E" stroke-width="3" shape-rendering="auto"/><rect x="100" y="45" width="8" height="12" rx="2" fill="#F2C14E"/></g>
    </g>
    <g class="spark" fill="#F2C14E" shape-rendering="auto"><path d="M14 30 l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><path d="M128 44 l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>
    <g class="sweat" shape-rendering="auto"><path d="M114 36 q6 9 0 12 q-6-3 0-12z" fill="#7cc4f5"/></g>
  </svg>
</div></div>`;
  (document.body || document.documentElement).append(host);
  const $ = id => root.getElementById(id);
  const buddy = $('buddy'), say = $('say'), panel = $('panel');
  $('peek').onclick = () => { state.hidden = false; save(); place(); mood('happy', 'I’m back! 🎓'); };

  // ---- finding the prompt box ----
  const SELECTORS = ['[data-testid="chat-input"]', 'div.ProseMirror[contenteditable="true"]', 'div[contenteditable="true"]', 'textarea'];
  function composer() {
    for (const sel of SELECTORS) {
      const all = [...document.querySelectorAll(sel)].filter(el => !host.contains(el) && el.getClientRects().length && el.offsetWidth > 120);
      if (all.length) return all.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0];
    }
    return null;
  }
  const boxOf = el => el.closest('fieldset') || el.closest('form') || el.parentElement || el;
  const textOf = el => (el ? ('value' in el ? el.value : el.innerText) : '').trim();
  const inComposer = node => { const c = composer(); return !!(c && node && (c === node || c.contains(node))); };

  // ---- placement: perched on the top-right edge of the prompt box ----
  let pos = { x: innerWidth - 124, y: innerHeight - 150 };
  function place() {
    root.getElementById('wrap').className = state.hidden ? 'hidden' : '';
    const c = composer();
    if (c) {
      const r = boxOf(c).getBoundingClientRect();
      pos = { x: Math.min(innerWidth - 112, r.right - 118), y: Math.max(8, r.top - 82) };
    } else {
      pos = { x: innerWidth - 124, y: innerHeight - 150 };
    }
    buddy.style.left = pos.x + 'px'; buddy.style.top = pos.y + 'px';
    say.style.right = (innerWidth - pos.x + 6) + 'px'; say.style.top = (pos.y + 10) + 'px';
    panel.style.right = Math.max(8, innerWidth - pos.x - 104) + 'px'; panel.style.bottom = (innerHeight - pos.y + 8) + 'px';
  }
  let raf = 0;
  const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; place(); }); };
  addEventListener('resize', schedule);
  addEventListener('scroll', schedule, true);
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  place();

  // ---- reacting ----
  const LINES = {
    happy: ['Ooh, a <b>why</b> question! That’s how it sticks.', 'Yes! Digging into the idea, not just the answer.', 'Love this. Adding it to your list!'],
    uneasy: ['Uh… that looks like the whole homework. What part is tripping you up?', 'Pasting the assignment? Try asking what confuses you first.', 'I’m sweating a little. Want a hint instead of the answer?'],
  };
  let sayT;
  function mood(m, html, small) {
    buddy.className = 'buddy'; void buddy.offsetWidth; buddy.className = 'buddy ' + m;
    if (!html) { say.classList.remove('on'); return; }
    say.innerHTML = html;
    if (small) { const s = document.createElement('small'); s.textContent = small; say.append(s); }
    say.classList.add('on');
    clearTimeout(sayT); sayT = setTimeout(() => say.classList.remove('on'), 7000);
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // live peek while typing
  let peekT, lastPeek = 'calm';
  document.addEventListener('input', e => {
    if (!inComposer(e.target)) return;
    clearTimeout(peekT);
    peekT = setTimeout(() => {
      const t = textOf(composer());
      const k = t ? classify(t).kind : 'neutral';
      const m = k === 'learning' ? 'happy' : k === 'outsourcing' ? 'uneasy' : 'calm';
      if (m === lastPeek) return;
      lastPeek = m;
      mood(m, m === 'happy' ? 'Ooh, I like where this is going 👀' : m === 'uneasy' ? 'Hmm… is that the whole assignment?' : '');
    }, 350);
  }, true);

  // when a prompt is sent: Enter in the box or a click on a send button
  let pending = '';
  function snapshot() { pending = textOf(composer()); setTimeout(checkSent, 450); }
  function checkSent() {
    const now = textOf(composer());
    if (!pending || now === pending) return;
    const entry = classify(pending); pending = ''; lastPeek = 'calm';
    state.log.push(entry); save(); renderPanel();
    if (entry.kind === 'learning') mood('happy', pick(LINES.happy), entry.topic ? 'Added: ' + entry.topic : '');
    else if (entry.kind === 'outsourcing') mood('uneasy', pick(LINES.uneasy), 'Why: ' + entry.reasons.slice(0, 2).join(', '));
    else mood('calm', '');
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && inComposer(e.target)) snapshot();
  }, true);
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('button');
    if (b && !host.contains(b) && /send/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.textContent || ''))) snapshot();
  }, true);

  // ---- the weekly panel ----
  function week() {
    const recent = state.log.filter(e => e.at > Date.now() - 7 * DAY);
    const seen = new Set(), topics = [];
    for (const e of [...recent].reverse()) {
      const k = (e.topic || '').toLowerCase();
      if (e.kind === 'learning' && k && !seen.has(k)) { seen.add(k); topics.push(e); }
    }
    const n = k => recent.filter(e => e.kind === k).length;
    return { learning: n('learning'), outsourcing: n('outsourcing'), topics };
  }
  function renderPanel() {
    const w = week(), t = w.learning + w.outsourcing;
    panel.innerHTML = `<h3>🎓 Things I actually learned this week</h3>
      <div class="bar"><i class="g" style="width:${t ? w.learning / t * 100 : 0}%"></i><i class="b" style="width:${t ? w.outsourcing / t * 100 : 0}%"></i></div>
      <div class="muted">${w.learning} learning · ${w.outsourcing} outsourcing · last 7 days</div>
      <ul id="list"></ul>
      <button id="copy">Copy list</button><button id="reset">Reset</button><button id="hide" title="Shrinks Clawd to a 🎓 button in the corner">Hide Clawd</button>`;
    const ul = root.getElementById('list');
    if (!w.topics.length) { const li = document.createElement('li'); li.textContent = 'Nothing yet. Ask “explain why …”!'; ul.append(li); }
    for (const e of w.topics) { const li = document.createElement('li'); li.textContent = e.topic; ul.append(li); }
    root.getElementById('copy').onclick = async () => {
      const txt = 'Things I actually learned this week:\n' + w.topics.map(e => '• ' + e.topic).join('\n');
      try { await navigator.clipboard.writeText(txt); root.getElementById('copy').textContent = 'Copied!'; } catch {}
    };
    root.getElementById('reset').onclick = e => {
      if (e.target.dataset.sure) { state.log = []; save(); renderPanel(); } else { e.target.dataset.sure = '1'; e.target.textContent = 'Really erase?'; }
    };
    root.getElementById('hide').onclick = () => { state.hidden = true; save(); panel.classList.remove('on'); place(); };
  }
  const toggle = () => panel.classList.toggle('on');
  buddy.addEventListener('click', toggle);
  buddy.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  // Alt+Shift+C brings a hidden Clawd back.
  document.addEventListener('keydown', e => {
    if (e.altKey && e.shiftKey && e.code === 'KeyC') { state.hidden = !state.hidden; save(); place(); }
  });

  renderPanel();
  setTimeout(() => mood('calm', 'Hi! I’m Clawd. Ask me <b>why</b> and watch me light up. 🎓'), 800);
})();
