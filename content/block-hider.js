(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.VKMS = root.VKMS || {};
    root.VKMS.blockHider = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';

  const STYLE_ID = 'vkms-block-hider-style';
  const PICKER_HOST_ID = 'vkms-picker-host';
  const FX_HOST_ID = 'vkms-fx-host';
  const IGNORED_HOST_IDS = new Set(['vkms-stage-host', 'vkms-drawer-host', 'vkms-picker-host', FX_HOST_ID]);
  const FORBIDDEN_SELECTORS = new Set(['html', 'body', 'head', ':root', '#page_layout', '#page_wrap', '*']);
  const BLOCK_STOP_IDS = new Set(['page_body', 'page_layout', 'page_wrap', 'wrap3', 'wrap2', 'wrap1', 'content']);

  const LOGICAL_BLOCK_SELECTORS = [
    '.CatalogBlock',
    '.CatalogSection',
    '.page_block',
    '[class*="CatalogBlock"]',
    '[class*="CatalogSection"]',
    '[class*="AudioMix"]',
    '[class*="VkMix"]',
    '[class*="MixBanner"]',
    '[class*="RecommendationsBlock"]',
    '[class*="AudioFriends"]',
    '[class*="PromoBanner"]',
    '#side_bar',
    '#chat_onl_wrap',
    'section',
    'aside',
    'nav',
  ].join(', ');

  const CONTROL_SELECTORS = [
    'button',
    '[role="button"]',
    '[role="tab"]',
    '.audio_page_player_ctrl',
    '.top_audio_player_btn',
    '.audio_section_tab',
    '.ui_tab',
    '.audio_row__action',
    '[class*="IconButton"]',
    '.audio_section_search',
    '.ui_search_new',
    '.ui_search_input_block',
    '[class*="vkuiSearch"]',
    'form[role="search"]',
  ].join(', ');

  const PLAYER_OR_TABS_AREA = '.audio_page_player2, .audio_page_player_wrap, #page_header_cont, .audio_section_tabs';

  function stepOutOfSvg(el) {
    if (!el || el.nodeType !== 1) return el;
    const svg = el.closest?.('svg');
    if (svg && svg.parentElement) return svg.parentElement;
    return el;
  }

  function climbTightWrappers(el) {
    if (!el || el.nodeType !== 1 || typeof el.getBoundingClientRect !== 'function') return el;
    let cur = el;
    for (let i = 0; i < 4; i++) {
      const parent = cur.parentElement;
      if (!parent || isStopContainer(parent) || !isSafeBlockSize(parent)) break;
      if (!parent.children || parent.children.length !== 1) break;
      const cRect = cur.getBoundingClientRect();
      const pRect = parent.getBoundingClientRect();
      if (pRect.width <= cRect.width + 24 && pRect.height <= cRect.height + 24) {
        cur = parent;
      } else {
        break;
      }
    }
    return cur;
  }

  function snapToWholeControl(el) {
    const start = stepOutOfSvg(el);
    if (!start || start.nodeType !== 1 || isStopContainer(start)) return null;
    let ctrl = null;
    try {
      ctrl = start.closest?.(CONTROL_SELECTORS) || null;
    } catch {
      ctrl = null;
    }
    if (!ctrl || isStopContainer(ctrl) || !isSafeBlockSize(ctrl)) return null;
    return climbTightWrappers(ctrl);
  }

  function stripCssModuleHash(className) {
    if (typeof className !== 'string') return { prefix: '', isHashed: false };
    const cls = className.trim();
    if (!cls) return { prefix: '', isHashed: false };

    const ddMatch = cls.match(/^([A-Za-z][A-Za-z0-9_-]{3,}?)--[A-Za-z0-9_-]{4,}$/);
    if (ddMatch) return { prefix: ddMatch[1], isHashed: true };

    const usMatch = cls.match(/^([A-Za-z][A-Za-z0-9-]{3,}?)_([A-Za-z0-9]{5,12})$/);
    if (usMatch && /[0-9]/.test(usMatch[2])) {
      return { prefix: usMatch[1], isHashed: true };
    }

    const duMatch = cls.match(/^([A-Za-z][A-Za-z0-9_]{3,}?)__([A-Za-z0-9]{5,12})$/);
    if (duMatch && /[0-9]/.test(duMatch[2]) && /[a-zA-Z]/.test(duMatch[2])) {
      return { prefix: duMatch[1], isHashed: true };
    }

    return { prefix: cls, isHashed: false };
  }

  function sanitizeSelector(selector) {
    if (typeof selector !== 'string') return '';
    const trimmed = selector.trim();
    if (!trimmed) return '';
    const lower = trimmed.toLowerCase();
    if (FORBIDDEN_SELECTORS.has(lower)) return '';
    if (/[{};]/.test(trimmed)) return '';

    // Tokenize bracketed attribute selectors and quoted strings so dots inside URLs (.com, .php)
    // are NEVER rewritten as CSS classes!
    const tokens = [];
    const masked = trimmed.replace(/\[(?:\\.|"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|[^\]])*\]|"(?:\\.|[^"])*"|'(?:\\.|[^'])*'/g, (m) => {
      const id = tokens.length;
      tokens.push(m);
      return `\u0000${id}\u0000`;
    });

    const rewrittenMasked = masked.replace(/\.([A-Za-z][A-Za-z0-9_-]*)/g, (full, cls) => {
      const { prefix, isHashed } = stripCssModuleHash(cls);
      if (isHashed && prefix.length >= 4) {
        return `[class*="${prefix}"]`;
      }
      return full;
    });

    const rewritten = rewrittenMasked.replace(/\u0000(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] ?? '');

    if (FORBIDDEN_SELECTORS.has(rewritten.toLowerCase())) return '';
    return rewritten;
  }

  function isStableId(id) {
    if (!id || typeof id !== 'string') return false;
    if (id.length < 2 || id.length > 64) return false;
    if (/^\d/.test(id)) return false;
    if (FORBIDDEN_SELECTORS.has(`#${id.toLowerCase()}`)) return false;
    if (/\d{5,}/.test(id)) return false;
    if (/^:r[0-9a-z]+:/i.test(id)) return false;
    return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(id);
  }

  function isStopContainer(el) {
    if (!el || el.nodeType !== 1) return true;
    const tag = el.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body' || tag === 'main') return true;
    if (el.id && BLOCK_STOP_IDS.has(el.id)) return true;
    return false;
  }

  function isSafeBlockSize(el) {
    if (typeof window === 'undefined' || !el.getBoundingClientRect) return true;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    // Avoid accidentally swallowing the entire page
    if (rect.height > Math.max(window.innerHeight * 0.88, 640)) return false;
    if (rect.width > window.innerWidth * 0.96 && rect.height > window.innerHeight * 0.6) return false;
    return true;
  }

  /**
   * Walks up from a hovered child node to snap onto the WHOLE logical section/block
   * (e.g. entire "Новинки" or "Собрано алгоритмами" shelf instead of one tile or heading).
   */
  function findLogicalBlock(el) {
    if (!el || el.nodeType !== 1) return el;
    const clean = stepOutOfSvg(el);
    if (isStopContainer(clean)) return clean;

    try {
      if (clean.closest?.(PLAYER_OR_TABS_AREA)) {
        const ctrl = snapToWholeControl(clean);
        if (ctrl) return ctrl;
      }
    } catch { /* ignore */ }

    let best = null;
    for (let cur = clean, depth = 0; cur && cur.nodeType === 1 && depth < 12; cur = cur.parentElement, depth++) {
      if (isStopContainer(cur)) break;
      if (cur.querySelector && cur.querySelector('#page_body')) break;

      let matches = false;
      try {
        matches = Boolean(cur.matches && cur.matches(LOGICAL_BLOCK_SELECTORS));
      } catch {
        matches = false;
      }

      if (matches && isSafeBlockSize(cur)) {
        best = cur;
        // Prefer full CatalogBlock / CatalogSection / page_block over small inner items
        const cls = String(cur.getAttribute?.('class') || '');
        if (/CatalogBlock|CatalogSection|page_block|MixBanner|AudioMix|VkMix/i.test(cls)) {
          // Check one parent up in case header sits directly next to the shelf
          const parent = cur.parentElement;
          if (
            parent &&
            !isStopContainer(parent) &&
            isSafeBlockSize(parent) &&
            parent.children &&
            parent.children.length <= 3 &&
            parent.querySelector?.('h2, h3, [class*="Header"], [class*="header"]')
          ) {
            best = parent;
          }
          break;
        }
      }
    }

    return climbTightWrappers(best || clean);
  }

  function isUniqueSelector(sel) {
    if (!sel || typeof document === 'undefined') return false;
    try {
      return document.querySelectorAll(sel).length === 1;
    } catch {
      return false;
    }
  }

  function segmentFor(el, forceNth) {
    if (!el || el.nodeType !== 1) return '';
    const tag = el.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body') return '';

    if (isStableId(el.id)) return `#${el.id}`;

    for (const attr of ['data-testid', 'data-block-id', 'data-section']) {
      const val = el.getAttribute?.(attr);
      if (val && val.length <= 60 && !/\d{5,}/.test(val)) {
        return `${tag}[${attr}="${val.replace(/"/g, '\\"')}"]`;
      }
    }

    for (const attr of ['aria-label', 'title', 'data-tooltip']) {
      const val = (el.getAttribute?.(attr) || '').trim();
      if (val && val.length >= 3 && val.length <= 44 && !/\d{4,}/.test(val)) {
        return `${tag}[${attr}="${val.replace(/"/g, '\\"')}"]`;
      }
    }

    let base = tag;
    const classes = [...(el.classList || [])].filter((c) => c && c.length >= 3 && !/^active$|^selected$|^hover$|^focus$/i.test(c));
    for (const cls of classes) {
      const { prefix, isHashed } = stripCssModuleHash(cls);
      if (isHashed && prefix.length >= 4) {
        base = `${tag}[class*="${prefix}"]`;
        break;
      }
      if (/^[A-Za-z][A-Za-z0-9_-]{3,40}$/.test(cls) && !/\d{5,}/.test(cls)) {
        base = `${tag}.${cls}`;
        break;
      }
    }

    if (forceNth && el.parentElement) {
      const sameTag = [...el.parentElement.children].filter((c) => c.tagName === el.tagName);
      if (sameTag.length > 1) {
        base += `:nth-of-type(${sameTag.indexOf(el) + 1})`;
      }
    }
    return base;
  }

  function matchesSelf(el, sel) {
    if (!sel || !el || typeof el.matches !== 'function') return true;
    try {
      return el.matches(sel);
    } catch {
      return false;
    }
  }

  function buildNthChildPath(el) {
    const parts = [];
    let cur = el;
    for (let depth = 0; depth < 8 && cur && cur.nodeType === 1; depth++) {
      const t = cur.tagName.toLowerCase();
      if (t === 'html' || t === 'body') break;
      if (isStableId(cur.id)) {
        parts.unshift(`#${cur.id}`);
        break;
      }
      const p = cur.parentElement;
      if (!p) {
        parts.unshift(t);
        break;
      }
      const idx = [...p.children].indexOf(cur) + 1;
      parts.unshift(`${t}:nth-child(${idx})`);
      cur = p;
    }
    return sanitizeSelector(parts.join(' > '));
  }

  /**
   * Builds a resilient, UNIQUE CSS selector so hiding one section/playlist (e.g. "Новинки")
   * NEVER accidentally hides sibling sections (e.g. "Мои треки") and always matches `el`.
   */
  function buildStableSelector(el) {
    if (!el || el.nodeType !== 1) return '';
    const tag = el.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body') return '';

    // 1. Direct unique stable #id or data-* attribute
    const direct = sanitizeSelector(segmentFor(el, false));
    if (direct && matchesSelf(el, direct) && (typeof document === 'undefined' || isUniqueSelector(direct))) {
      return direct;
    }

    // 2. Unique playlist or section link (strip volatile access hashes)
    if (typeof document !== 'undefined' && el.querySelectorAll) {
      const links = [...el.querySelectorAll('a[href]')].slice(0, 8);
      for (const a of links) {
        const href = a.getAttribute('href') || '';
        const plMatch = href.match(/playlist\/(-?\d+_\d+)/i) || href.match(/audio_playlist(-?\d+_\d+)/i);
        if (plMatch) {
          const cand = sanitizeSelector(`${direct || tag}:has(a[href*="${plMatch[1]}"])`);
          if (cand && matchesSelf(el, cand) && isUniqueSelector(cand)) return cand;
        }
        if (href.length >= 8 && href.length <= 120 && /\/(?:music|audios|audio|podcasts|audiobooks|artist)/i.test(href)) {
          const cleanHref = href.split(/[?#]/)[0].replace(/"/g, '\\"');
          if (cleanHref.length >= 8) {
            const cand = sanitizeSelector(`${direct || tag}:has(a[href*="${cleanHref}"])`);
            if (cand && matchesSelf(el, cand) && isUniqueSelector(cand)) return cand;
          }
        }
      }
    }

    // 3. Parent-anchored structural path with :nth-of-type(k) until unique
    const parts = [];
    let cur = el;
    for (let depth = 0; depth < 6 && cur && cur.nodeType === 1; depth++) {
      const t = cur.tagName.toLowerCase();
      if (t === 'html' || t === 'body') break;
      const seg = segmentFor(cur, depth === 0 || !isStableId(cur.id));
      if (!seg) break;
      parts.unshift(seg);
      const cand = sanitizeSelector(parts.join(' > '));
      if (cand && matchesSelf(el, cand) && (typeof document === 'undefined' || isUniqueSelector(cand))) return cand;
      if (seg.startsWith('#') || seg.includes('data-testid=')) break;
      cur = cur.parentElement;
    }

    // 4. Guaranteed fallback: :nth-child path
    const nthPath = buildNthChildPath(el);
    if (nthPath && matchesSelf(el, nthPath)) return nthPath;
    return sanitizeSelector(parts.join(' > '));
  }

  function buildFriendlyLabel(el, selector) {
    if (!el) return selector.slice(0, 36);
    const heading = el.querySelector?.('h1, h2, h3, [class*="CatalogBlock__title"], [class*="Header"] [class*="title"]');
    if (heading && heading.textContent) {
      const hText = heading.textContent.replace(/\s+/g, ' ').trim();
      if (hText.length >= 2 && hText.length <= 42) return hText;
    }
    const aria = (el.getAttribute?.('aria-label') || '').trim();
    if (aria && aria.length <= 36) return aria;
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text && text.length >= 2) {
      return text.length > 34 ? `${text.slice(0, 34)}…` : text;
    }
    return selector.slice(0, 36);
  }

  // ---- DOM Style Application ----
  function getOrCreateStyle() {
    if (typeof document === 'undefined') return null;
    let el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      const parent = document.head || document.documentElement;
      if (parent) parent.appendChild(el);
    }
    return el;
  }

  let lastBlockApplySig = '';

  function apply(cfg) {
    if (typeof document === 'undefined') return;
    const store = root?.VKMS?.store;
    const presets = root?.VKMS?.defaults?.BLOCK_PRESETS || [];
    const active = store ? store.isActiveHere(cfg) : Boolean(cfg?.enabled);
    const styleEl = getOrCreateStyle();
    if (!styleEl) return;
    const sig = JSON.stringify({
      active,
      zen: Boolean(cfg?.blocks?.zenMode),
      hp: cfg?.blocks?.hiddenPresets || null,
      ch: cfg?.blocks?.customHidden || null,
    });
    if (sig === lastBlockApplySig && (!active || styleEl.textContent !== '')) return;
    lastBlockApplySig = sig;
    if (!active) {
      styleEl.textContent = '';
      try {
        for (const node of document.querySelectorAll('[data-vkms-hidden="1"]')) {
          node.removeAttribute('data-vkms-hidden');
          node.removeAttribute('data-vkms-sel');
        }
      } catch { /* ignore */ }
      return;
    }

    const selectors = new Set();
    const hp = cfg.blocks?.hiddenPresets || {};
    const zen = Boolean(cfg.blocks?.zenMode);

    for (const preset of presets) {
      const shouldHide =
        Boolean(hp[preset.key]) ||
        (zen && ['leftSidebar', 'rightColumn', 'rightChatDock', 'bannersAndAds', 'friendsListening'].includes(preset.key));
      if (!shouldHide) continue;
      for (const s of preset.selectors) selectors.add(s);
    }

    if (Array.isArray(cfg.blocks?.customHidden)) {
      for (const item of cfg.blocks.customHidden) {
        const clean = sanitizeSelector(item?.selector || '');
        if (clean) selectors.add(clean);
      }
    }

    const rules = ['[data-vkms-hidden="1"] { display: none !important; }'];
    const validSelector = (sel) => {
      try {
        document.querySelector(sel);
        return true;
      } catch {
        return false;
      }
    };
    // Emit ONE independent CSS rule per selector so a single unsupported selector NEVER breaks all others!
    for (const sel of selectors) {
      if (validSelector(sel)) {
        rules.push(`${sel} { display: none !important; }`);
      }
    }
    let css = rules.join('\n') + '\n';

    // Sync [data-vkms-hidden] attribute cleanup when user restores blocks
    const activeCustomSet = new Set((cfg.blocks?.customHidden || []).map((x) => x.selector));
    try {
      for (const node of document.querySelectorAll('[data-vkms-hidden="1"]')) {
        const keySel = node.getAttribute('data-vkms-sel') || '';
        if (!keySel || !activeCustomSet.has(keySel)) {
          node.removeAttribute('data-vkms-hidden');
          node.removeAttribute('data-vkms-sel');
        }
      }
    } catch { /* ignore */ }

    if (zen || hp.leftSidebar) {
      css += `
/* Expand main music area smoothly when sidebars are hidden */
#page_layout {
  width: 100% !important;
  max-width: 1280px !important;
  margin-left: auto !important;
  margin-right: auto !important;
  padding-left: 16px !important;
  padding-right: 16px !important;
  box-sizing: border-box !important;
}
#page_body,
.audio_page_layout {
  width: 100% !important;
  max-width: 1240px !important;
  margin-left: auto !important;
  margin-right: auto !important;
  float: none !important;
}
`;
    }
    if (hp.topHeader) {
      css += `#page_layout { padding-top: 12px !important; }\n`;
    }

    styleEl.textContent = css;
  }

  // ---- Particle Disintegration FX Overlay ("Распыление на частицы") ----
  let fxHost = null;
  let fxCanvas = null;
  let fxCtx = null;
  let fxParticles = [];
  let fxRaf = 0;
  let fxLastTs = 0;

  function ensureFxCanvas() {
    if (fxHost && fxCanvas) return;
    fxHost = document.createElement('div');
    fxHost.id = FX_HOST_ID;
    fxHost.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
    const sh = fxHost.attachShadow({ mode: 'open' });
    fxCanvas = document.createElement('canvas');
    fxCanvas.style.cssText = 'width:100vw;height:100vh;display:block;pointer-events:none;';
    sh.appendChild(fxCanvas);
    document.documentElement.appendChild(fxHost);
    fxCtx = fxCanvas.getContext('2d');
  }

  function resizeFxCanvas() {
    if (!fxCanvas || !fxCtx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (fxCanvas.width !== Math.round(w * dpr) || fxCanvas.height !== Math.round(h * dpr)) {
      fxCanvas.width = Math.round(w * dpr);
      fxCanvas.height = Math.round(h * dpr);
    }
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function tickFx(ts) {
    if (!fxCtx || !fxCanvas || !fxParticles.length) {
      fxRaf = 0;
      if (fxHost) {
        fxHost.remove();
        fxHost = null;
        fxCanvas = null;
        fxCtx = null;
      }
      return;
    }
    const dt = Math.min(0.05, Math.max(0.008, (ts - (fxLastTs || ts)) / 1000));
    fxLastTs = ts;

    resizeFxCanvas();
    fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const alive = [];
    for (const p of fxParticles) {
      p.age += dt;
      if (p.age >= p.life) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 40 * dt; // subtle upward float like dissolving dust
      p.vx *= 0.985;
      p.rot += p.vrot * dt;

      const t = p.age / p.life;
      const alpha = Math.pow(1 - t, 1.45);
      const sz = p.size * (1 - t * 0.45);

      fxCtx.save();
      fxCtx.globalAlpha = alpha;
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.fillStyle = p.color;
      if (p.round) {
        fxCtx.beginPath();
        fxCtx.arc(0, 0, sz / 2, 0, Math.PI * 2);
        fxCtx.fill();
      } else {
        fxCtx.fillRect(-sz / 2, -sz / 2, sz, sz);
      }
      fxCtx.restore();
      alive.push(p);
    }
    fxParticles = alive;
    fxRaf = requestAnimationFrame(tickFx);
  }

  function spawnDisintegrationParticles(rect, targetEl) {
    if (typeof document === 'undefined' || !rect) return;
    ensureFxCanvas();
    resizeFxCanvas();

    const accent = root?.VKMS?.themeEngine?.getEffectiveAccent?.() || '#1DB954';
    const palette = [accent, '#FFFFFF', '#A1A1AA', '#64748B'];
    const left = Math.max(0, rect.left);
    const top = Math.max(0, rect.top);
    const w = Math.max(24, Math.min(window.innerWidth - left, rect.width));
    const h = Math.max(24, Math.min(window.innerHeight - top, rect.height));
    const count = Math.min(130, Math.max(65, Math.round((w * h) / 2600)));

    for (let i = 0; i < count; i++) {
      const px = left + Math.random() * w;
      const py = top + Math.random() * h;
      const fromCenter = (px - (left + w / 2)) / Math.max(1, w / 2);
      fxParticles.push({
        x: px,
        y: py,
        vx: fromCenter * (40 + Math.random() * 110) + (Math.random() - 0.5) * 60,
        vy: -30 - Math.random() * 120,
        size: 2.5 + Math.random() * 5.0,
        color: palette[Math.floor(Math.random() * palette.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 6,
        round: Math.random() < 0.45,
        age: 0,
        life: 0.48 + Math.random() * 0.42,
      });
    }

    // Smooth visual dissolve of the DOM block before CSS hides it permanently
    if (targetEl && targetEl.style) {
      targetEl.style.transition = 'opacity 0.32s ease, transform 0.34s cubic-bezier(0.2, 0.8, 0.2, 1), filter 0.32s ease';
      targetEl.style.transformOrigin = 'center center';
      targetEl.style.pointerEvents = 'none';
      requestAnimationFrame(() => {
        targetEl.style.opacity = '0';
        targetEl.style.transform = 'scale(0.95)';
        targetEl.style.filter = 'blur(5px)';
      });
    }

    fxLastTs = performance.now();
    if (!fxRaf) fxRaf = requestAnimationFrame(tickFx);
  }

  // ---- Interactive Element Picker (Smart Whole-Block + Wheel + Particles) ----
  let pickerActive = false;
  let smartBlockMode = true;
  let pickerHost = null;
  let highlightBox = null;
  let labelBadge = null;
  let smartBtn = null;
  let rawHoveredEl = null;
  let selectedEl = null;
  let depthOffset = 0;
  const pendingHides = new Set();

  function isOwnElement(el) {
    if (!el) return true;
    let cur = el;
    while (cur) {
      if (cur.id && IGNORED_HOST_IDS.has(cur.id)) return true;
      cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host) || null;
    }
    return false;
  }

  const CARD_SELECTORS = [
    '.audio_pl_item2',
    '.audio_pl_item',
    '.audio_pl_snippet',
    '[class*="PlaylistCard"]',
    '[class*="PlaylistItem"]',
    '[class*="AudioCard"]',
    '[class*="MatchCard"]',
    '[class*="Carousel__item"]',
    '[class*="CatalogBlock__item"]',
    'article',
  ].join(', ');

  /**
   * Snaps cleanly to an individual playlist/album/track card inside a shelf
   * (so deleting a single playlist in "Собрано алгоритмами" works in 1 click).
   */
  function findCardElement(el) {
    if (!el || el.nodeType !== 1 || isStopContainer(el)) return el;
    const ctrl = snapToWholeControl(el);
    if (ctrl) return ctrl;

    const clean = stepOutOfSvg(el);
    try {
      const card = clean.closest?.(CARD_SELECTORS);
      if (card && !isStopContainer(card) && isSafeBlockSize(card)) return climbTightWrappers(card);
    } catch { /* ignore */ }
    for (let cur = clean, d = 0; cur && cur.nodeType === 1 && d < 6; cur = cur.parentElement, d++) {
      if (isStopContainer(cur)) break;
      const p = cur.parentElement;
      if (!p) break;
      const cls = String(cur.getAttribute?.('class') || '');
      const hasPlLink = Boolean(cur.querySelector?.('a[href*="playlist"]'));
      if (hasPlLink && p.children && p.children.length >= 2 && isSafeBlockSize(cur)) {
        return climbTightWrappers(cur);
      }
      if (/item|card|slide|tile/i.test(cls) && p.children && p.children.length >= 2 && isSafeBlockSize(cur)) {
        return climbTightWrappers(cur);
      }
    }
    return climbTightWrappers(clean);
  }

  function resolveTarget(rawEl) {
    if (!rawEl || isOwnElement(rawEl) || isStopContainer(rawEl)) return null;
    let node = smartBlockMode ? findLogicalBlock(rawEl) : findCardElement(rawEl);
    if (depthOffset > 0) {
      for (let i = 0; i < depthOffset; i++) {
        const p = node.parentElement;
        if (!p || isStopContainer(p)) break;
        node = p;
      }
    } else if (depthOffset < 0) {
      // Narrow down toward rawHoveredEl
      const chain = [];
      let cur = rawEl;
      while (cur && cur !== node && cur.nodeType === 1) {
        chain.push(cur);
        cur = cur.parentElement;
      }
      const stepsDown = Math.min(chain.length, Math.abs(depthOffset));
      if (stepsDown > 0) {
        node = chain[chain.length - stepsDown] || rawEl;
      }
    }
    return node;
  }

  function updateHighlight(rawEl) {
    if (!highlightBox || !labelBadge) return;
    const el = resolveTarget(rawEl);
    if (!el) {
      highlightBox.style.display = 'none';
      labelBadge.style.display = 'none';
      selectedEl = null;
      return;
    }
    selectedEl = el;
    const rect = el.getBoundingClientRect();
    highlightBox.style.display = 'block';
    highlightBox.style.top = `${Math.max(0, rect.top)}px`;
    highlightBox.style.left = `${Math.max(0, rect.left)}px`;
    highlightBox.style.width = `${Math.max(0, rect.width)}px`;
    highlightBox.style.height = `${Math.max(0, rect.height)}px`;

    const sel = buildStableSelector(el);
    const label = buildFriendlyLabel(el, sel);
    const sizeText = `${Math.round(rect.width)}×${Math.round(rect.height)}`;
    labelBadge.style.display = 'block';
    labelBadge.textContent = sel
      ? `${smartBlockMode ? 'Секция' : 'Карточка'}: «${label}» (${sizeText}) · Ctrl+Z — отмена`
      : 'Нельзя скрыть этот контейнер';
    const topPos = rect.top > 36 ? rect.top - 30 : Math.min(window.innerHeight - 34, rect.bottom + 8);
    labelBadge.style.top = `${Math.max(6, topPos)}px`;
    labelBadge.style.left = `${Math.max(8, Math.min(window.innerWidth - 360, rect.left))}px`;
  }

  function onPointerMove(e) {
    if (!pickerActive) return;
    const path = e.composedPath ? e.composedPath() : [e.target];
    if (path.some((n) => n && n.id && IGNORED_HOST_IDS.has(n.id))) {
      highlightBox.style.display = 'none';
      labelBadge.style.display = 'none';
      return;
    }
    if (e.target !== rawHoveredEl) {
      rawHoveredEl = e.target;
      depthOffset = 0;
    }
    updateHighlight(rawHoveredEl);
  }

  function onWheelCapture(e) {
    if (!pickerActive || !rawHoveredEl) return;
    // Allow normal page scrolling while Picker is open! Only resize highlight with Alt/Shift + wheel.
    if (!e.altKey && !e.shiftKey) return;
    const path = e.composedPath ? e.composedPath() : [e.target];
    if (path.some((n) => n && n.id && IGNORED_HOST_IDS.has(n.id))) return;
    e.preventDefault();
    e.stopPropagation();
    depthOffset = Math.max(-6, Math.min(6, depthOffset + (e.deltaY < 0 ? 1 : -1)));
    updateHighlight(rawHoveredEl);
  }

  function onClickCapture(e) {
    if (!pickerActive) return;
    const path = e.composedPath ? e.composedPath() : [e.target];
    if (path.some((n) => n && n.id && IGNORED_HOST_IDS.has(n.id))) return;

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    const target = selectedEl || resolveTarget(e.target);
    if (!target) return;
    if (target.getAttribute?.('data-vkms-hiding') === '1') return;
    const selector = buildStableSelector(target);
    if (!selector) return;

    const label = buildFriendlyLabel(target, selector);
    const rect = target.getBoundingClientRect();

    // Hide highlight momentarily and explode target into particles!
    highlightBox.style.display = 'none';
    labelBadge.style.display = 'none';
    try { target.setAttribute('data-vkms-hiding', '1'); } catch { /* ignore */ }
    spawnDisintegrationParticles(rect, target);

    const entry = { timer: 0, target };
    entry.timer = setTimeout(() => {
      pendingHides.delete(entry);
      try {
        target.removeAttribute('data-vkms-hiding');
        target.style.transition = '';
        target.style.opacity = '';
        target.style.transform = '';
        target.style.filter = '';
        target.style.pointerEvents = '';
        // Guarantee immediate disappearance even if React mutates classes later
        target.setAttribute('data-vkms-hidden', '1');
        target.setAttribute('data-vkms-sel', selector);
      } catch { /* ignore */ }

      const store = root?.VKMS?.store;
      if (store) {
        store.update((draft) => {
          if (!draft.blocks.customHidden.some((x) => x.selector === selector)) {
            draft.blocks.customHidden.push({
              id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              selector,
              label,
              createdAt: Date.now(),
            });
          }
          return draft;
        });
      }
      rawHoveredEl = null;
      selectedEl = null;
      depthOffset = 0;
    }, 330);
    pendingHides.add(entry);
  }

  function undoLastHidden() {
    root?.VKMS?.store?.update((draft) => {
      draft.blocks.customHidden.pop();
      return draft;
    });
  }

  function undoAllHidden() {
    root?.VKMS?.store?.update((draft) => {
      draft.blocks.customHidden = [];
      return draft;
    });
  }

  function onKeyDown(e) {
    if (!pickerActive) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      undoAllHidden();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      undoLastHidden();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      stopPicker();
    } else if (e.key === 'ArrowUp' && rawHoveredEl) {
      e.preventDefault();
      depthOffset = Math.min(6, depthOffset + 1);
      updateHighlight(rawHoveredEl);
    } else if (e.key === 'ArrowDown' && rawHoveredEl) {
      e.preventDefault();
      depthOffset = Math.max(-6, depthOffset - 1);
      updateHighlight(rawHoveredEl);
    }
  }

  function startPicker() {
    if (typeof document === 'undefined' || pickerActive) return;
    pickerActive = true;
    depthOffset = 0;

    pickerHost = document.createElement('div');
    pickerHost.id = PICKER_HOST_ID;
    pickerHost.style.cssText = 'position:fixed;inset:0;z-index:2147483646;pointer-events:none;';
    const shadow = pickerHost.attachShadow({ mode: 'open' });

    const accent = root?.VKMS?.themeEngine?.getEffectiveAccent?.() || '#1DB954';
    const onAccent = root?.VKMS?.colorUtils?.contrastTextColor?.(accent) || '#000';

    const style = document.createElement('style');
    style.textContent = `
      .hud {
        position: fixed; top: 16px; left: 50%; transform: translateX(-50%);
        display: flex; align-items: center; gap: 8px; flex-wrap: nowrap;
        padding: 9px 13px; border-radius: 999px;
        background: rgba(16, 16, 20, 0.94);
        border: 1px solid rgba(255, 255, 255, 0.16);
        color: #fff;
        font: 500 12px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        box-shadow: 0 12px 36px rgba(0, 0, 0, 0.58);
        backdrop-filter: blur(16px); pointer-events: auto;
      }
      .dot { width: 8px; height: 8px; border-radius: 50%; background: ${accent}; box-shadow: 0 0 10px ${accent}; flex-shrink: 0; }
      .btn {
        border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.08);
        color: #fff; border-radius: 999px; padding: 6px 11px;
        font: 600 11px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        cursor: pointer; white-space: nowrap;
      }
      .btn:hover { background: rgba(255,255,255,0.16); }
      .btn.active { border-color: ${accent}; color: ${accent}; background: rgba(255,255,255,0.10); }
      .btn-danger:hover { background: rgba(248, 113, 113, 0.22); border-color: rgba(248, 113, 113, 0.48); color: #fca5a5; }
      .btn-done { background: ${accent}; border-color: ${accent}; color: ${onAccent}; font-weight: 700; }
      .hl {
        position: fixed; display: none; pointer-events: none;
        border: 2px solid ${accent};
        background: rgba(29, 185, 84, 0.12);
        border-radius: 10px; box-sizing: border-box;
        box-shadow: 0 0 0 1px rgba(0,0,0,0.4), inset 0 0 24px rgba(255,255,255,0.06);
        transition: top 0.06s, left 0.06s, width 0.06s, height 0.06s;
      }
      .badge {
        position: fixed; display: none; pointer-events: none; max-width: 420px;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        padding: 5px 9px; border-radius: 7px;
        background: ${accent}; color: ${onAccent};
        font: 700 11px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        box-shadow: 0 6px 18px rgba(0,0,0,0.45);
      }
    `;

    highlightBox = document.createElement('div');
    highlightBox.className = 'hl';
    labelBadge = document.createElement('div');
    labelBadge.className = 'badge';

    const hud = document.createElement('div');
    hud.className = 'hud';
    hud.innerHTML = `<span class="dot"></span><span>Клик — удалить</span>`;

    smartBtn = document.createElement('button');
    smartBtn.className = `btn ${smartBlockMode ? 'active' : ''}`;
    smartBtn.textContent = smartBlockMode ? 'Режим: Секция' : 'Режим: Карточка';
    smartBtn.title = 'Переключить: удалять всю секцию целиком или один плейлист/карточку';
    smartBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      smartBlockMode = !smartBlockMode;
      smartBtn.classList.toggle('active', smartBlockMode);
      smartBtn.textContent = smartBlockMode ? 'Режим: Секция' : 'Режим: Карточка';
      depthOffset = 0;
      if (rawHoveredEl) updateHighlight(rawHoveredEl);
    });

    const undoBtn = document.createElement('button');
    undoBtn.className = 'btn';
    undoBtn.textContent = 'Отменить (Ctrl+Z)';
    undoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      undoLastHidden();
    });

    const undoAllBtn = document.createElement('button');
    undoAllBtn.className = 'btn btn-danger';
    undoAllBtn.textContent = 'Отменить всё (Ctrl+Shift+Z)';
    undoAllBtn.title = 'Вернуть все скрытые пипеткой блоки и кнопки';
    undoAllBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      undoAllHidden();
    });

    const doneBtn = document.createElement('button');
    doneBtn.className = 'btn btn-done';
    doneBtn.textContent = 'Готово (Esc)';
    doneBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      stopPicker();
    });

    hud.append(smartBtn, undoBtn, undoAllBtn, doneBtn);
    shadow.append(style, highlightBox, labelBadge, hud);
    document.documentElement.appendChild(pickerHost);

    document.addEventListener('mousemove', onPointerMove, true);
    document.addEventListener('wheel', onWheelCapture, { capture: true, passive: false });
    document.addEventListener('click', onClickCapture, true);
    document.addEventListener('keydown', onKeyDown, true);
  }

  function stopPicker() {
    if (!pickerActive) return;
    pickerActive = false;
    for (const entry of pendingHides) {
      clearTimeout(entry.timer);
      try {
        entry.target.removeAttribute('data-vkms-hiding');
        entry.target.style.transition = '';
        entry.target.style.opacity = '';
        entry.target.style.transform = '';
        entry.target.style.filter = '';
        entry.target.style.pointerEvents = '';
      } catch { /* ignore */ }
    }
    pendingHides.clear();
    document.removeEventListener('mousemove', onPointerMove, true);
    document.removeEventListener('wheel', onWheelCapture, true);
    document.removeEventListener('click', onClickCapture, true);
    document.removeEventListener('keydown', onKeyDown, true);
    if (pickerHost) {
      pickerHost.remove();
      pickerHost = null;
    }
    highlightBox = null;
    labelBadge = null;
    smartBtn = null;
    rawHoveredEl = null;
    selectedEl = null;
    depthOffset = 0;
  }

  function togglePicker() {
    if (pickerActive) stopPicker();
    else startPicker();
  }

  return {
    stripCssModuleHash,
    sanitizeSelector,
    findLogicalBlock,
    buildStableSelector,
    apply,
    startPicker,
    stopPicker,
    togglePicker,
    isPickerActive: () => pickerActive,
  };
});
