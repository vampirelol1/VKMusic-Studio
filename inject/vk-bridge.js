(function () {
  'use strict';

  /**
   * VK Music Studio — MAIN-World Player Bridge (inject/vk-bridge.js)
   *
   * Strictly non-destructive: NEVER overwrites window.fetch or XMLHttpRequest,
   * so it coexists cleanly with FckCensor VK v0.6.0 and any other audio extensions.
   */

  if (window.__VKMS_BRIDGE_INSTALLED__) return;
  window.__VKMS_BRIDGE_INSTALLED__ = true;

  const CHANNEL = 'VKMS_BRIDGE_V1';
  const MAX_QUEUE_ITEMS = 40;
  const POLL_FAST_MS = 250;
  const POLL_SLOW_MS = 1000;

  let stageOpen = false;
  let pollTimer = 0;
  let subscribedPlayer = null;
  let lastNonZeroVolume = 0.8;
  let lastStateJson = '';
  let desiredRate = 1.0;
  let desiredPreservesPitch = true;
  let abLoop = { a: null, b: null, trackKey: '' };
  let lastAbSeekAt = 0;
  let localShuffleState = null;
  let localRepeatState = null;
  let localLikedOverride = { key: '', val: null, ts: 0 };
  const addedCopyByKey = new Map();
  let lastPlayedMediaEl = null;

  function getMyUserId() {
    try {
      const uid = Number(
        window.vk?.id ||
        window.__VKMS_USER_ID__ ||
        window.__VKMS_FCK_SAVED__?.getUserId?.() ||
        window.cur?.oid ||
        0
      );
      return Number.isInteger(uid) && uid > 0 ? uid : 0;
    } catch {
      return 0;
    }
  }
  const loadedPlaylists = new Set();
  const domRowByKey = new Map();

  // Strictly passive spy on HTMLMediaElement.prototype.play so we catch detached `new Audio()` elements VK creates!
  try {
    if (typeof HTMLMediaElement !== 'undefined' && HTMLMediaElement.prototype && typeof HTMLMediaElement.prototype.play === 'function') {
      const origPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        try {
          if (this && (this.tagName === 'AUDIO' || this.tagName === 'VIDEO')) {
            lastPlayedMediaEl = this;
          }
        } catch { /* ignore */ }
        return origPlay.apply(this, arguments);
      };
    }
  } catch { /* ignore */ }

  // Real Web Audio API AnalyserNode FFT state
  let visualizerActive = false;
  let audioCtx = null;
  let analyser = null;
  let freqBuf = null;
  const attachedSources = new WeakMap();
  let visRaf = 0;
  let lastVisEmit = 0;

  const PLAYER_CTRL_SCOPES = [
    '.audio_page_player2',
    '.audio_page_player_wrap',
    '.audio_page_player',
    '.audio_layer_wrap',
    '[class*="AudioPagePlayer"]',
    '[class*="AudioPlayer"]',
    '.top_audio_player',
  ];

  function getBtnLabel(btn) {
    if (!btn || typeof btn.getAttribute !== 'function') return '';
    let labelledBy = '';
    const lbId = btn.getAttribute('aria-labelledby');
    if (lbId) {
      try {
        labelledBy = lbId.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ');
      } catch { /* ignore */ }
    }
    const textLabel = String(btn.textContent || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);
    return [
      btn.getAttribute('aria-label') || '',
      btn.getAttribute('title') || '',
      btn.getAttribute('data-tooltip-text') || '',
      btn.getAttribute('data-tooltip') || '',
      btn.getAttribute('data-testid') || '',
      btn.getAttribute('data-action') || '',
      btn.getAttribute('onmouseover') || '',
      labelledBy,
      textLabel,
      btn.getAttribute('class') || '',
    ].join(' ').replace(/\u00a0/g, ' ').trim();
  }

  function getBtnIconClasses(btn) {
    if (!btn || typeof btn.querySelectorAll !== 'function') return '';
    const parts = [];
    try {
      for (const svg of btn.querySelectorAll('svg')) {
        parts.push(String(svg.getAttribute('class') || ''));
        parts.push(String(svg.getAttribute('data-icon') || ''));
      }
      for (const u of btn.querySelectorAll('use')) {
        parts.push(String(u.getAttribute('href') || u.getAttribute('xlink:href') || ''));
      }
    } catch { /* ignore */ }
    return parts.join(' ').trim();
  }

  function getReactAction(el, expectedType) {
    if (!el || typeof el !== 'object') return null;
    try {
      const fk = Object.keys(el).find((k) => k.startsWith('__reactFiber'));
      let f = fk ? el[fk] : null;
      for (let i = 0; i < 22 && f; i++) {
        const act = f.memoizedProps && f.memoizedProps.action;
        if (act && typeof act === 'object' && (!expectedType || act.type === expectedType)) {
          return act;
        }
        f = f.return;
      }
    } catch { /* ignore */ }
    return null;
  }

  const PAUSE_ONLY_SELECTORS = [
    '.audio_page_player2 button[aria-label="Пауза"]',
    '.audio_page_player2 button[aria-label="Pause"]',
    '.audio_page_player_wrap button[aria-label="Пауза"]',
    '.audio_page_player_wrap button[aria-label="Pause"]',
    '.top_audio_player button[aria-label="Пауза"]',
    '.top_audio_player button[aria-label="Pause"]',
    'section button:has(svg.vkuiIcon--pause_circle_28)',
    '[aria-label="Аудиоплеер"] button:has(svg.vkuiIcon--pause_24)',
  ];

  function resolveCoverDataUrl(cover) {
    if (!cover) return '';
    if (/^data:image\//i.test(cover)) return cover;
    try {
      const dmap = window.__VKMS_COVER_DATAURLS__;
      if (dmap instanceof Map) {
        const hit = dmap.get(cover);
        if (hit && /^data:image\//i.test(hit)) return hit;
      }
    } catch { /* ignore */ }
    return '';
  }

  function isVisibleEl(el) {
    if (!el || el.nodeType !== 1 || el.isConnected === false) return false;
    try {
      const rect = el.getBoundingClientRect?.();
      if (!rect || rect.width <= 0 || rect.height <= 0) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      return true;
    } catch {
      return false;
    }
  }

  function getPlayerBarScopes() {
    const out = [];
    for (const sel of PLAYER_CTRL_SCOPES) {
      try {
        for (const el of document.querySelectorAll(sel)) {
          if (el && isVisibleEl(el)) out.push(el);
        }
      } catch { /* ignore */ }
    }
    // VK 2026 VKUI Icon Anchor Strategy (obfuscated CSS-module player bar <section>)
    try {
      const anchors = document.querySelectorAll(
        'svg[class*="vkuiIcon--shuffle_outline_24"], svg[class*="vkuiIcon--repeat_outline_24"], svg[class*="vkuiIcon--repeat_1_outline_24"], svg[class*="vkuiIcon--play_circle_28"], svg[class*="vkuiIcon--pause_circle_28"]'
      );
      for (const svg of anchors) {
        if (!isVisibleEl(svg)) continue;
        const sec = svg.closest('section');
        if (sec && !sec.closest('#page_header, #page_header_cont, header, [class*="TopNavigationWrapper"]')) {
          const sr = sec.getBoundingClientRect?.();
          if (sr && sr.width >= 320 && sr.height >= 40 && sr.height <= 140 && sec.querySelectorAll('button, [role="button"]').length >= 4 && isVisibleEl(sec)) {
            out.push(sec);
            continue;
          }
        }
        let p = svg.parentElement;
        for (let k = 0; k < 10 && p && p !== document.body; k++, p = p.parentElement) {
          if (p.matches?.('#page_header, #page_header_cont, header, [class*="TopNavigationWrapper"]')) break;
          const pr = p.getBoundingClientRect?.();
          if (!pr || pr.width < 320) continue;
          if (pr.height > 140) break;
          if (pr.height >= 40 && p.querySelectorAll('button, [role="button"]').length >= 4 && isVisibleEl(p)) {
            out.push(p);
            break;
          }
        }
      }
    } catch { /* ignore */ }
    // Geometric fallback for modern obfuscated React VK player bars
    try {
      const sliders = document.querySelectorAll('[role="slider"], input[type="range"], .slider_slide');
      for (const s of sliders) {
        if (!isVisibleEl(s)) continue;
        const rect = s.getBoundingClientRect?.();
        if (!rect || rect.top < 0 || rect.top > 320 || rect.width < 40) continue;
        let p = s.parentElement;
        for (let k = 0; k < 6 && p && p !== document.body; k++, p = p.parentElement) {
          if (p.id === 'page_body' || p.matches?.('.audio_page_layout, .audio_section_header')) break;
          const pr = p.getBoundingClientRect?.();
          if (!pr || pr.width < 320) continue;
          if (p.matches?.('.page_block') && pr.height > 120) break;
          if (pr.height > 120) continue;
          const cls = String(p.getAttribute?.('class') || '');
          const looksLikePlayer =
            /player|audio_page_player|top_audio/i.test(cls) ||
            Boolean(p.querySelector('button[aria-label*="Пауз"], button[aria-label*="Воспроиз"], button[aria-label*="Следующ"], button[aria-label*="Предыдущ"], button[aria-label*="Pause"], button[aria-label*="Play"]')) ||
            Boolean(p.querySelector('svg[class*="vkuiIcon--skip_"], svg[class*="vkuiIcon--play_"], svg[class*="vkuiIcon--pause_"]'));
          if (looksLikePlayer && isVisibleEl(p)) {
            out.push(p);
          }
        }
      }
    } catch { /* ignore */ }
    return scopeElsUnique(out);
  }

  function isButtonActive(btn) {
    if (!btn || typeof btn.getAttribute !== 'function') return false;
    if (btn.getAttribute('aria-pressed') === 'true') return true;
    if (btn.getAttribute('data-testactive') === 'true') return true;
    if (btn.getAttribute('data-active') === 'true') return true;
    if (btn.getAttribute('aria-checked') === 'true') return true;
    const cls = String(btn.getAttribute('class') || '');
    return /audio_page_player_btn_enabled|btn_enabled|enabled|active|selected|checked|added/i.test(cls);
  }

  function hasExplicitButtonState(btn) {
    if (!btn || typeof btn.getAttribute !== 'function') return false;
    if (btn.hasAttribute('aria-pressed') || btn.hasAttribute('data-testactive') || btn.hasAttribute('data-active') || btn.hasAttribute('aria-checked')) return true;
    const cls = String(btn.getAttribute('class') || '');
    return /audio_page_player_shuffle|audio_page_player_repeat|audio_page_player_btn_enabled|btn_enabled/i.test(cls);
  }

  function findPlayerControlButton(directSelectors, labelRe, iconRe, excludeRe) {
    const barScopes = getPlayerBarScopes();
    const directScopes = [...barScopes, document];

    for (const scope of directScopes) {
      for (const sel of directSelectors) {
        try {
          const direct = scope.querySelector(sel);
          if (direct) return direct;
        } catch { /* ignore */ }
      }
    }
    for (const scope of barScopes) {
      const btns = scope.querySelectorAll('button, [role="button"], a, div[tabindex="0"], span[role="button"]');
      for (const b of btns) {
        const lbl = getBtnLabel(b);
        const icons = iconRe ? getBtnIconClasses(b) : '';
        if (excludeRe && ((lbl && excludeRe.test(lbl)) || (icons && excludeRe.test(icons)))) continue;
        if (lbl && labelRe.test(lbl)) return b;
        if (iconRe && icons && iconRe.test(icons)) return b;
      }
    }
    return null;
  }

  function findShuffleButton() {
    return findPlayerControlButton(
      [
        '.audio_page_player_shuffle',
        '[class*="player_shuffle" i]',
        '[data-action*="shuffle" i]',
        '[data-testid*="shuffle" i]',
      ],
      /перемеш|shuffle/i,
      /vkuiIcon--shuffle|(?:^|[\s_-])shuffle(?:_outline)?_\d+/i,
      /перемешать\s+вс[её]|shuffle_all/i
    );
  }

  function findRepeatButton() {
    return findPlayerControlButton(
      [
        '.audio_page_player_repeat',
        '[class*="player_repeat" i]',
        '[data-action*="repeat" i]',
        '[data-testid*="repeat" i]',
      ],
      /повтор|repeat/i,
      /vkuiIcon--repeat|(?:^|[\s_-])repeat(?:_1|_outline)?_\d+/i
    );
  }

  function detectShuffleState(ap) {
    try {
      const btn = findShuffleButton();
      if (btn) {
        const active = isButtonActive(btn);
        if (active || hasExplicitButtonState(btn)) return active;
      }
      if (ap) {
        if (typeof ap.isShuffle === 'function') {
          const v = ap.isShuffle();
          if (typeof v === 'boolean') return v;
        }
        if (typeof ap.isShuffled === 'function') {
          const v = ap.isShuffled();
          if (typeof v === 'boolean') return v;
        }
        const pl = typeof ap.getCurrentPlaylist === 'function' ? ap.getCurrentPlaylist() : ap._currentPlaylist;
        if (pl && typeof pl.isShuffled === 'function') {
          const v = pl.isShuffled();
          if (typeof v === 'boolean') return v;
        }
        if (pl && typeof pl._isShuffled === 'boolean') return pl._isShuffled;
        if (typeof ap._isShuffle === 'boolean') return ap._isShuffle;
        if (typeof ap._shuffle === 'boolean') return ap._shuffle;
      }
    } catch {
      // Ignore.
    }
    return localShuffleState === null ? false : Boolean(localShuffleState);
  }

  function detectRepeatState(ap) {
    try {
      const btn = findRepeatButton();
      if (btn) {
        const icons = getBtnIconClasses(btn);
        if (/vkuiIcon--repeat_1/i.test(icons)) return true;
        const active = isButtonActive(btn);
        if (active || hasExplicitButtonState(btn)) return active;
      }
      if (ap) {
        const hasCur = typeof ap.isRepeatCurrentAudio === 'function';
        const hasAll = typeof ap.isRepeatAll === 'function';
        if (hasCur || hasAll) {
          const vCur = hasCur ? Boolean(ap.isRepeatCurrentAudio()) : false;
          const vAll = hasAll ? Boolean(ap.isRepeatAll()) : false;
          return vCur || vAll;
        }
        if (typeof ap._isRepeat === 'boolean') return ap._isRepeat;
      }
    } catch {
      // Ignore.
    }
    return localRepeatState === null ? false : Boolean(localRepeatState);
  }

  function ensureAnalyserForAudio(audioEl) {
    if (!visualizerActive || !audioEl) return false;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        audioCtx = new AC();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;
        freqBuf = new Uint8Array(analyser.frequencyBinCount);
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      if (audioCtx.state !== 'running') return false;
      if (attachedSources.has(audioEl)) return true;

      const src = String(audioEl.currentSrc || audioEl.src || '');
      let sameOriginOrBlob = false;
      if (src.startsWith('blob:')) {
        sameOriginOrBlob = true;
      } else if (src) {
        try {
          sameOriginOrBlob = new URL(src, location.href).origin === location.origin;
        } catch {
          sameOriginOrBlob = false;
        }
      }
      const corsAnon = String(audioEl.crossOrigin || '').toLowerCase() === 'anonymous';

      // Safe Strategy 1: same-origin / blob: MSE HLS / CORS anonymous
      if (sameOriginOrBlob || corsAnon) {
        const srcNode = audioCtx.createMediaElementSource(audioEl);
        srcNode.connect(analyser);
        analyser.connect(audioCtx.destination);
        attachedSources.set(audioEl, { kind: 'element', node: srcNode });
        return true;
      }

      // Safe Strategy 2: non-invasive captureStream() (never silences cross-origin audio!)
      const cap = audioEl.captureStream || audioEl.mozCaptureStream;
      if (typeof cap === 'function') {
        const stream = cap.call(audioEl);
        if (stream && stream.getAudioTracks && stream.getAudioTracks().length > 0) {
          const streamNode = audioCtx.createMediaStreamSource(stream);
          streamNode.connect(analyser);
          // Do NOT connect streamNode to destination (avoids double-audio echo!)
          attachedSources.set(audioEl, { kind: 'stream', node: streamNode });
          return true;
        }
      }
    } catch {
      // Never break playback if Web Audio fails or CORS blocks.
    }
    return false;
  }

  function stopVisualizerLoop() {
    if (visRaf) {
      cancelAnimationFrame(visRaf);
      visRaf = 0;
    }
  }

  function detectPlayingState(ap, audioEl) {
    try {
      if (ap && typeof ap.isPlaying === 'function' && ap.isPlaying()) return true;
    } catch { /* ignore */ }
    try {
      if (audioEl && !audioEl.paused && !audioEl.ended) return true;
    } catch { /* ignore */ }
    try {
      if (document.querySelector(['.audio_page_player_playing', '.top_audio_player_playing', ...PAUSE_ONLY_SELECTORS].join(', '))) {
        return true;
      }
    } catch { /* ignore */ }
    return false;
  }

  function tickVisualizer() {
    if (!visualizerActive || !stageOpen) {
      visRaf = 0;
      return;
    }
    visRaf = requestAnimationFrame(tickVisualizer);

    const now = performance.now();
    if (now - lastVisEmit < 34) return;
    lastVisEmit = now;

    const ap = getPlayer();
    const audioEl = findActiveAudioElement(ap);
    const playing = detectPlayingState(ap, audioEl);

    const bands = new Array(32).fill(0);
    if (playing && audioEl && ensureAnalyserForAudio(audioEl) && analyser && freqBuf) {
      try {
        analyser.getByteFrequencyData(freqBuf);
        let energy = 0;
        for (let i = 0; i < 32; i++) {
          // Slight logarithmic mapping from sub-bass (bin 0) to upper treble (bin ~68)
          const start = Math.floor(Math.pow(i / 32, 1.45) * 64);
          const end = Math.max(start + 1, Math.floor(Math.pow((i + 1) / 32, 1.45) * 64));
          let sum = 0;
          let count = 0;
          for (let b = start; b < end && b < freqBuf.length; b++) {
            sum += freqBuf[b];
            count++;
          }
          const avg = count ? sum / count : 0;
          // Mild treble boost for balanced visual response
          const boosted = Math.min(255, Math.round(avg * (1 + i * 0.015)));
          bands[i] = boosted;
          energy += boosted;
        }
        postToContent('SPECTRUM', { bands, live: energy > 4 });
        return;
      } catch {
        // Fall through to silent frame.
      }
    }
    postToContent('SPECTRUM', { bands, live: false });
  }

  function startVisualizerLoop() {
    if (!visualizerActive || !stageOpen || visRaf) return;
    visRaf = requestAnimationFrame(tickVisualizer);
  }

  const HTML_ENTITIES = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&#039;': "'",
    '&nbsp;': ' ',
  };

  function decodeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&(amp|lt|gt|quot|#39|#039|nbsp);/g, (m) => HTML_ENTITIES[m] || m)
      .replace(/&#(\d+);/g, (_, code) => {
        const n = Number(code);
        return Number.isFinite(n) ? String.fromCharCode(n) : _;
      });
  }

  function cleanUrl(raw) {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (/^data:image\//i.test(trimmed)) return trimmed;
    let u = trimmed.replace(/\\\//g, '/').replace(/&amp;/g, '&');
    if (u.startsWith('//')) u = 'https:' + u;
    return /^(?:https?:\/\/|blob:)/i.test(u) ? u : '';
  }

  function pickLargestCoverFromCsv(csv) {
    if (typeof csv !== 'string' || !csv.trim()) return '';
    const trimmed = csv.trim();
    if (/^data:image\//i.test(trimmed)) return cleanUrl(trimmed);
    const parts = trimmed
      .split(',')
      .map((s) => cleanUrl(s))
      .filter(Boolean);
    if (!parts.length) return '';
    // VK stores small,large in positional slot 14; keep query strings intact (signed!).
    return parts[parts.length - 1];
  }

  function pickCoverFromObject(thumb) {
    if (!thumb || typeof thumb !== 'object') return '';
    const preferred = ['photo_1200', 'photo_600', 'photo_300', 'photo_270', 'photo_135', 'photo_68', 'photo_34'];
    for (const k of preferred) {
      const u = cleanUrl(thumb[k]);
      if (u) return u;
    }
    for (const k of Object.keys(thumb)) {
      if (k.startsWith('photo_')) {
        const u = cleanUrl(thumb[k]);
        if (u) return u;
      }
    }
    return '';
  }

  function extractBgUrl(el) {
    try {
      const bg = el.style?.backgroundImage || getComputedStyle(el).backgroundImage || '';
      const m = bg.match(/url\(["']?([^"')]+)["']?\)/i);
      return m ? cleanUrl(m[1]) : '';
    } catch {
      return '';
    }
  }

  // Fallback cover inspection from VK mini-player DOM (picks up FckCensor [data-fck-cover] too).
  function readMiniPlayerDomCover() {
    const selectors = [
      '.audio_page_player2 [data-fck-cover]',
      '.audio_page_player_wrap [data-fck-cover]',
      '.top_audio_player [data-fck-cover]',
      '.audio_page_player [data-fck-cover]',
      '[class*="AudioPlayer"] [data-fck-cover]',
      '[data-fck-cover]',
      '.top_audio_player img',
      '.audio_page_player_cover img',
      '.audio_page_player img',
      '[class*="top_audio_player"] img',
    ];
    for (const sel of selectors) {
      try {
        const el = document.querySelector(sel);
        if (!el) continue;
        const fckAttr = cleanUrl(el.getAttribute?.('data-fck-cover') || '');
        if (fckAttr) return fckAttr;
        if (el.tagName === 'IMG') {
          const src = cleanUrl(el.currentSrc || el.src);
          if (src) return src;
        } else {
          const bg = extractBgUrl(el);
          if (bg) return bg;
        }
      } catch {
        // Ignore selector errors.
      }
    }
    return '';
  }

  function readMiniPlayerDomMeta() {
    const titleSelectors = [
      '.top_audio_player_title',
      '.audio_page_player_title_song',
      '[class*="AudioPlayer"] [class*="title"]',
    ];
    const artistSelectors = [
      '.audio_page_player_title_performer',
      '[class*="AudioPlayer"] [class*="artist"]',
      '[class*="AudioPlayer"] [class*="subtitle"]',
    ];
    let title = '';
    let artist = '';
    for (const sel of titleSelectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent.trim()) {
        title = el.textContent.trim();
        break;
      }
    }
    for (const sel of artistSelectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent.trim()) {
        artist = el.textContent.trim();
        break;
      }
    }
    if (title && !artist && title.includes('—')) {
      const idx = title.indexOf('—');
      artist = title.slice(0, idx).trim();
      title = title.slice(idx + 1).trim();
    } else if (title && !artist && title.includes('–')) {
      const idx = title.indexOf('–');
      artist = title.slice(0, idx).trim();
      title = title.slice(idx + 1).trim();
    }
    if (!title) return null;
    const cover = readMiniPlayerDomCover();
    return {
      key: `dom:${artist}|${title}`,
      id: 0,
      ownerId: 0,
      title,
      artist,
      subtitle: '',
      duration: 0,
      cover,
      coverDataUrl: resolveCoverDataUrl(cover),
      lyricsId: 0,
      hasAudio: true,
    };
  }

  function normalizeAudio(raw, allowDomCoverFallback) {
    if (!raw) return null;
    if (!Array.isArray(raw) && typeof raw === 'object' && raw.audio) {
      raw = raw.audio;
    }

    if (Array.isArray(raw) && raw.length >= 6) {
      const id = raw[0];
      const ownerId = raw[1];
      const title = decodeHtml(raw[3] || '');
      const artist = decodeHtml(raw[4] || '');
      const duration = Math.max(0, Number(raw[5]) || 0);
      const subtitle = typeof raw[16] === 'string' ? decodeHtml(raw[16]) : '';
      const key = `${ownerId}_${id}`;
      let cover = pickLargestCoverFromCsv(raw[14]);
      const isYandexHost = (u) => /yandex\.(?:net|ru)/i.test(String(u || ''));
      if (allowDomCoverFallback) {
        const fckCur = window.__VKMS_CURRENT_COVER__;
        if (fckCur && fckCur.key === key) {
          const fckUrl = cleanUrl(fckCur.url);
          if (fckUrl && (!cover || isYandexHost(cover) || /^(?:blob:|data:image\/)/i.test(fckUrl))) {
            cover = fckUrl;
          }
        }
      }
      if (!cover) {
        const cached = window.__VKMS_TRACK_META__ instanceof Map ? window.__VKMS_TRACK_META__.get(key) : null;
        if (cached?.cover) cover = cleanUrl(cached.cover);
      }
      if (allowDomCoverFallback && (!cover || isYandexHost(cover))) {
        const domCov = readMiniPlayerDomCover();
        if (domCov && (!cover || /^(?:blob:|data:image\/)/i.test(domCov))) cover = domCov;
      }
      const lyricsId = Number(raw[9]) > 0 ? Number(raw[9]) : 0;
      return {
        key,
        id,
        ownerId,
        title,
        artist,
        subtitle,
        duration,
        cover,
        coverDataUrl: resolveCoverDataUrl(cover),
        lyricsId,
        hasAudio: true,
      };
    }

    if (typeof raw === 'object' && raw.id !== undefined && raw.title !== undefined) {
      const id = raw.id;
      const ownerId = raw.owner_id ?? raw.ownerId ?? 0;
      const title = decodeHtml(String(raw.title || ''));
      const artist = decodeHtml(String(
        raw.artist ||
        raw.performer ||
        (Array.isArray(raw.main_artists) ? raw.main_artists.map((x) => x?.name || '').filter(Boolean).join(', ') : '')
      ));
      const duration = Math.max(0, Number(raw.duration) || 0);
      const subtitle = decodeHtml(String(raw.subtitle || raw.album?.title || ''));
      const key = `${ownerId}_${id}`;
      let cover =
        pickCoverFromObject(raw.thumb) ||
        pickCoverFromObject(raw.album?.thumb) ||
        cleanUrl(raw.cover || '');
      const isYandexHost = (u) => /yandex\.(?:net|ru)/i.test(String(u || ''));
      if (allowDomCoverFallback) {
        const fckCur = window.__VKMS_CURRENT_COVER__;
        if (fckCur && fckCur.key === key) {
          const fckUrl = cleanUrl(fckCur.url);
          if (fckUrl && (!cover || isYandexHost(cover) || /^(?:blob:|data:image\/)/i.test(fckUrl))) {
            cover = fckUrl;
          }
        }
      }
      if (!cover) {
        const cached = window.__VKMS_TRACK_META__ instanceof Map ? window.__VKMS_TRACK_META__.get(key) : null;
        if (cached?.cover) cover = cleanUrl(cached.cover);
      }
      if (allowDomCoverFallback && (!cover || isYandexHost(cover))) {
        const domCov = readMiniPlayerDomCover();
        if (domCov && (!cover || /^(?:blob:|data:image\/)/i.test(domCov))) cover = domCov;
      }
      const lyricsId = Number(raw.lyrics_id || raw.lyricsId) > 0 ? Number(raw.lyrics_id || raw.lyricsId) : 0;
      return {
        key,
        id,
        ownerId,
        title,
        artist,
        subtitle,
        duration,
        cover,
        coverDataUrl: resolveCoverDataUrl(cover),
        lyricsId,
        hasAudio: true,
      };
    }

    return null;
  }

  function getPlayer() {
    try {
      return typeof window.getAudioPlayer === 'function' ? window.getAudioPlayer() : null;
    } catch {
      return null;
    }
  }

  function getRawPlaylistList(ap) {
    if (!ap) return [];
    try {
      const pl = typeof ap.getCurrentPlaylist === 'function' ? ap.getCurrentPlaylist() : ap._currentPlaylist;
      if (pl) {
        if (typeof pl.getAudiosList === 'function') {
          const list = pl.getAudiosList();
          if (Array.isArray(list) && list.length) return list;
        }
        if (Array.isArray(pl._list) && pl._list.length) return pl._list;
      }
    } catch {
      // Ignore internal playlist lookup errors.
    }
    return [];
  }

  function parseDurationText(str) {
    const m = String(str || '').trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return 0;
    if (m[3] !== undefined) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
    return Number(m[1]) * 60 + Number(m[2]);
  }

  function extractKeyFromRaw(raw) {
    if (!raw) return '';
    if (typeof raw === 'string') {
      const s = raw.trim();
      return /^-?\d+_\d+$/.test(s) ? s : '';
    }
    const target = !Array.isArray(raw) && typeof raw === 'object' && raw.audio ? raw.audio : raw;
    if (Array.isArray(target) && target.length >= 2) {
      const id = target[0];
      const ownerId = target[1];
      if (id !== undefined && ownerId !== undefined && id !== '' && ownerId !== '' && !Number.isNaN(Number(id)) && !Number.isNaN(Number(ownerId))) {
        return `${ownerId}_${id}`;
      }
      return '';
    }
    if (typeof target === 'object' && target.id !== undefined) {
      const ownerId = target.owner_id ?? target.ownerId;
      if (ownerId !== undefined && target.id !== '' && ownerId !== '') {
        return `${ownerId}_${target.id}`;
      }
    }
    return '';
  }

  function readDomTracks() {
    const byKey = new Map();
    const list = [];
    domRowByKey.clear();
    try {
      const nodeList = document.querySelectorAll(
        '[data-audio], .audio_row, [class*="AudioRow__root"], [class*="AudioRow_root"], [data-full-id]'
      );
      const uniqueRows = new Set(nodeList);
      for (const row of uniqueRows) {
        let item = null;
        const rawJson = row.getAttribute('data-audio');
        if (rawJson) {
          try {
            const parsed = JSON.parse(rawJson);
            item = normalizeAudio(parsed, false);
          } catch { /* fallback to DOM text */ }
        }
        const fullId = row.getAttribute('data-full-id') || row.closest('[data-full-id]')?.getAttribute('data-full-id') || '';
        const titleEl = row.querySelector(
          '.audio_row__title_inner, .audio_row__title_inner_subtitle, .audio_row__title, [class*="AudioRow__title"], [class*="AudioRow_title"]'
        );
        const artistEl = row.querySelector(
          '.audio_row__performers, .audio_row__performer_link, [class*="AudioRow__performer"], [class*="AudioRow__artist"], [class*="AudioRow_performer"]'
        );
        const durEl = row.querySelector(
          '.audio_row__duration, [class*="AudioRow__duration"], [class*="AudioRow_duration"]'
        );
        const domTitle = (titleEl?.textContent || '').replace(/\s+/g, ' ').trim();
        const domArtist = (artistEl?.textContent || '').replace(/\s+/g, ' ').trim();
        const domDur = parseDurationText(durEl?.textContent || '');
        let domCover = '';
        const img = row.querySelector('.audio_row__cover img, [class*="AudioRow__cover"] img, [class*="Cover"] img, img');
        if (img?.src && /^https?:\/\//i.test(img.src)) {
          domCover = cleanUrl(img.src);
        } else {
          const coverDiv = row.querySelector('.audio_row__cover, .audio_row__cover_back, [class*="AudioRow__cover"]');
          if (coverDiv) {
            const bg = coverDiv.style?.backgroundImage || getComputedStyle(coverDiv).backgroundImage || '';
            const um = bg.match(/url\(["']?(https?:\/\/[^"')]+)["']?\)/i);
            if (um) domCover = cleanUrl(um[1]);
          }
        }
        if (!item && (fullId || domTitle)) {
          const idParts = fullId.split('_');
          item = {
            key: fullId || `dom_${list.length}_${domTitle}`,
            id: idParts[1] || '',
            ownerId: idParts[0] || '',
            title: domTitle,
            artist: domArtist,
            subtitle: '',
            duration: domDur,
            cover: domCover,
            rawIndex: -1,
          };
        } else if (item) {
          if (!item.title && domTitle) item.title = domTitle;
          if (!item.artist && domArtist) item.artist = domArtist;
          if (!item.duration && domDur) item.duration = domDur;
          if (!item.cover && domCover) item.cover = domCover;
        }
        if (item && item.key && !domRowByKey.has(item.key)) {
          domRowByKey.set(item.key, row);
        }
        if (item && (item.title || item.artist)) {
          if (!byKey.has(item.key)) {
            byKey.set(item.key, item);
            list.push(item);
          }
        }
      }
    } catch { /* ignore DOM errors */ }
    return { byKey, list };
  }

  function readQueue(ap, currentKey) {
    const rawList = getRawPlaylistList(ap);
    const pl = ap ? (typeof ap.getCurrentPlaylist === 'function' ? ap.getCurrentPlaylist() : ap._currentPlaylist) : null;
    const vkmsMeta = window.__VKMS_TRACK_META__ instanceof Map ? window.__VKMS_TRACK_META__ : null;
    const dom = readDomTracks();
    const items = [];
    const seen = new Set();
    if (currentKey) seen.add(currentKey);

    if (rawList.length) {
      let curIdx = -1;
      for (let i = 0; i < rawList.length; i++) {
        const k = extractKeyFromRaw(rawList[i]);
        if (currentKey && k && k === currentKey) {
          curIdx = i;
          break;
        }
      }
      const start = curIdx >= 0 ? curIdx + 1 : 0;
      let unloadedStubCount = 0;
      for (let i = start; i < rawList.length && items.length < MAX_QUEUE_ITEMS; i++) {
        const raw = rawList[i];
        const key = extractKeyFromRaw(raw);
        let norm = normalizeAudio(raw, false);
        if ((!norm || (!norm.title && !norm.artist)) && Array.isArray(raw) && window.AudioUtils && typeof window.AudioUtils.audioTupleToAudioObject === 'function') {
          try {
            norm = normalizeAudio(window.AudioUtils.audioTupleToAudioObject(raw), false);
          } catch { /* ignore */ }
        }
        const metaMatch = (key && vkmsMeta) ? vkmsMeta.get(key) : null;
        const domMatch = key ? dom.byKey.get(key) : null;
        const title = norm?.title || metaMatch?.title || domMatch?.title || '';
        const artist = norm?.artist || metaMatch?.artist || domMatch?.artist || '';
        if (!title && !artist) {
          unloadedStubCount++;
          continue;
        }
        const itemKey = norm?.key || key;
        if (!itemKey || seen.has(itemKey)) continue;
        seen.add(itemKey);
        const keyParts = itemKey.split('_');
        items.push({
          key: itemKey,
          id: norm?.id || metaMatch?.id || domMatch?.id || keyParts[1] || '',
          ownerId: norm?.ownerId || metaMatch?.ownerId || domMatch?.ownerId || keyParts[0] || '',
          title,
          artist,
          subtitle: norm?.subtitle || domMatch?.subtitle || '',
          duration: norm?.duration || metaMatch?.duration || domMatch?.duration || 0,
          cover: norm?.cover || metaMatch?.cover || domMatch?.cover || '',
          rawIndex: i,
        });
      }
      if (unloadedStubCount > 0 && pl && typeof pl.loadSilent === 'function') {
        const plId = String(pl.getId?.() || pl._id || `${pl._ownerId}_${pl._playlistId}` || 'cur');
        if (!loadedPlaylists.has(plId)) {
          loadedPlaylists.add(plId);
          try {
            pl.loadSilent(() => {
              try { emitState(true); } catch { /* ignore */ }
            });
          } catch { /* ignore */ }
        }
      }
    }

    // Fallback 1: fill from visible DOM tracks if raw playlist was empty or mostly unloaded stubs
    if (items.length < 5 && dom.list.length) {
      let curDomIdx = -1;
      if (currentKey) {
        curDomIdx = dom.list.findIndex((it) => it.key === currentKey);
      }
      const ordered = curDomIdx >= 0
        ? [...dom.list.slice(curDomIdx + 1), ...dom.list.slice(0, curDomIdx)]
        : dom.list;
      for (const it of ordered) {
        if (items.length >= MAX_QUEUE_ITEMS) break;
        if (!it || seen.has(it.key) || (!it.title && !it.artist)) continue;
        seen.add(it.key);
        items.push({
          key: it.key,
          id: it.id,
          ownerId: it.ownerId,
          title: it.title,
          artist: it.artist,
          subtitle: it.subtitle || '',
          duration: it.duration || 0,
          cover: it.cover || '',
          rawIndex: -1,
        });
      }
    }

    // Fallback 2: fill from FckCensor API track cache if raw playlist and DOM both lack tracks
    if (items.length < 5 && vkmsMeta && vkmsMeta.size > 1) {
      const metaList = Array.from(vkmsMeta.values());
      const curMetaIdx = currentKey ? metaList.findIndex((it) => it.key === currentKey) : -1;
      const ordered = curMetaIdx >= 0
        ? [...metaList.slice(curMetaIdx + 1), ...metaList.slice(0, curMetaIdx)]
        : metaList;
      for (const it of ordered) {
        if (items.length >= MAX_QUEUE_ITEMS) break;
        if (!it || !it.key || seen.has(it.key) || (!it.title && !it.artist)) continue;
        seen.add(it.key);
        items.push({
          key: it.key,
          id: it.id || '',
          ownerId: it.ownerId || '',
          title: it.title,
          artist: it.artist,
          subtitle: '',
          duration: it.duration || 0,
          cover: it.cover || '',
          rawIndex: -1,
        });
      }
    }

    return items;
  }

  function findLikeButton(curKey, barOnly = false) {
    const EXCLUDE_RE = /дизлайк|не нрав|плейлист|меню|подел|текст|перемеш|повтор|пауз|воспроиз|след|пред|громк|звук|скач|похож|трансл|рекоменд|ещё|еще|загруз|создат|очист|добавить\s+(?:аудио|плейлист)|more|ellipsis|thumbs_down|dislike|playlist|menu|share|lyric|shuffle|repeat|pause|(?:^|[\s_-])play(?:$|[\s_-]|_btn|_icon|button)|next|prev|vol|mute|download|vmsdownload|downloadaudiobutton|similar|broadcast|upload|create|clear|add_playlist|audio_upload/i;
    const LIKE_RE = /добав|удал|восстанов|нравит|сохран|мо[юей]\s+музык|из моей музыки|в мою музыку|аудиозапис|add|remove|delete|restore|like|favorite|saved/i;
    const LIKE_ICON_RE = /vkuiIcon--(?:add|done|check|delete|cancel|trash|restore)|(?:^|[\s_-])(?:add|done|check|delete|cancel|restore)(?:_outline)?_\d+/i;

    const barScopes = scopeElsUnique(getPlayerBarScopes());
    const rowScopes = [];
    if (!barOnly) {
      if (curKey) {
        try {
          const escKey = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(curKey) : curKey;
          const row = document.querySelector(`[data-full-id="${escKey}"]`);
          if (row) rowScopes.push(row);
        } catch { /* ignore */ }
      }
      for (const sel of ['.audio_row_playing', '.audio_row_current']) {
        const el = document.querySelector(sel);
        if (el) rowScopes.push(el);
      }
    }

    const canClickInScope = (el, isRowScope) => {
      if (!el || el.nodeType !== 1 || el.isConnected === false) return false;
      if (!isRowScope) return isVisibleEl(el);
      try {
        return getComputedStyle(el).display !== 'none';
      } catch {
        return true;
      }
    };

    // Priority 0: VK 2026 React Fiber action inside visible player bar
    for (const scope of barScopes) {
      const btns = scope.querySelectorAll('button, [role="button"]');
      for (const b of btns) {
        if (!canClickInScope(b, false)) continue;
        const lbl = getBtnLabel(b);
        const icons = getBtnIconClasses(b);
        if ((lbl && EXCLUDE_RE.test(lbl)) || (icons && EXCLUDE_RE.test(icons))) continue;
        if (getReactAction(b, 'MusicAudio_ToggleOwning')) return b;
      }
    }

    const searchScopes = [
      ...barScopes.map((scope) => ({ scope, isRow: false })),
      ...scopeElsUnique(rowScopes).map((scope) => ({ scope, isRow: true })),
    ];

    for (const { scope, isRow } of searchScopes) {
      const directs = scope.querySelectorAll(
        '.audio_page_player_add, .audio_page_player_btn_add, .audio_page_player_add_btn, .audio_page_player_del, .audio_page_player_remove, .audio_row__action_add, .audio_row__action_del, [class*="player_add" i], [class*="player_del" i], [data-action="add"], [data-action="delete"], [data-testid*="add" i], [data-testid*="delete" i]'
      );
      for (const direct of directs) {
        if (!canClickInScope(direct, isRow)) continue;
        const lbl = getBtnLabel(direct);
        const icons = getBtnIconClasses(direct);
        if ((lbl && EXCLUDE_RE.test(lbl)) || (icons && EXCLUDE_RE.test(icons))) continue;
        return direct;
      }
      const btns = scope.querySelectorAll('button, [role="button"], a, div[tabindex="0"], span[role="button"]');
      for (const b of btns) {
        if (!canClickInScope(b, isRow)) continue;
        const lbl = getBtnLabel(b);
        const icons = getBtnIconClasses(b);
        if ((lbl && EXCLUDE_RE.test(lbl)) || (icons && EXCLUDE_RE.test(icons))) continue;
        if ((lbl && LIKE_RE.test(lbl)) || (icons && LIKE_ICON_RE.test(icons))) return b;
      }
    }
    return null;
  }

  function readLikeButtonState(btn) {
    if (!btn) return null;
    try {
      const act = getReactAction(btn, 'MusicAudio_ToggleOwning');
      if (act) {
        if (act.isPending) return null;
        return Boolean(act.isActive && !act.isDeleted);
      }
      const label = getBtnLabel(btn).toLowerCase();
      const icons = getBtnIconClasses(btn);
      if (/восстанов|restore/i.test(label)) return false;
      if (btn.getAttribute('data-testactive') === 'true') return true;
      if (
        label.includes('удалить') ||
        label.includes('убрать') ||
        label.includes('добавлено') ||
        label.includes('в моей музыке') ||
        label.includes('remove') ||
        label.includes('delete')
      ) {
        return true;
      }
      if (label.includes('добавить') || /vkuiIcon--add(?:_outline)?_\d+/i.test(icons)) {
        return false;
      }
      if (
        /vkuiIcon--(?:done|check|delete|cancel|trash)(?:_outline)?_\d+/i.test(icons) ||
        isButtonActive(btn)
      ) {
        return true;
      }
    } catch { /* ignore */ }
    return null;
  }

  function scopeElsUnique(list) {
    return Array.from(new Set(list.filter(Boolean)));
  }

  function detectLikedState(ap, rawCur) {
    try {
      const curKey = extractKeyFromRaw(rawCur);
      const id = Number(Array.isArray(rawCur) ? rawCur[0] : rawCur?.id) || 0;
      const ownerId = Number(Array.isArray(rawCur) ? rawCur[1] : (rawCur?.owner_id ?? rawCur?.ownerId)) || 0;
      const isSynth = ownerId === -1999999999;
      const hashes = Array.isArray(rawCur) ? String(rawCur[13] || '').split('/') : [];
      const addHash = rawCur?.addHash || hashes[0] || '';
      const deleteHash = rawCur?.deleteHash || hashes[3] || '';

      // 1. FckCensor synthetic / saved deleted track
      if (id > 0 && window.__VKMS_FCK_SAVED__?.has?.(id)) {
        return true;
      }
      if (isSynth) {
        return false;
      }

      // 2. Live VK player bar Add/Remove button — authoritative truth when on VK Music
      const barBtn = findLikeButton(curKey, true);
      if (barBtn) {
        const btnState = readLikeButtonState(barBtn);
        if (typeof btnState === 'boolean') {
          if (
            curKey &&
            localLikedOverride.key === curKey &&
            typeof localLikedOverride.val === 'boolean' &&
            Date.now() - (localLikedOverride.ts || 0) < 1200 &&
            btnState !== localLikedOverride.val
          ) {
            return localLikedOverride.val;
          }
          return btnState;
        }
      }

      // 3. Non-Music page fallbacks (when player bar is not mounted)
      if (curKey && localLikedOverride.key === curKey && typeof localLikedOverride.val === 'boolean') {
        return localLikedOverride.val;
      }
      if (ap && typeof ap.isAdded === 'function' && rawCur && Boolean(ap.isAdded(rawCur))) {
        return true;
      }
      const myUid = getMyUserId();
      if (myUid > 0 && ownerId === myUid) {
        return true;
      }
      if (id > 0 && window.__VKMS_MY_AUDIO_IDS__ instanceof Set && window.__VKMS_MY_AUDIO_IDS__.has(id)) {
        return true;
      }
      if (!addHash && deleteHash) {
        return true;
      }
      const rowBtn = findLikeButton(curKey, false);
      if (rowBtn) {
        const rowState = readLikeButtonState(rowBtn);
        if (typeof rowState === 'boolean') return rowState;
      }
    } catch {
      // Ignore.
    }
    return false;
  }

  function inspectMediaInObject(obj, depth) {
    if (!obj || typeof obj !== 'object' || depth > 2) return null;
    try {
      for (const k of Object.keys(obj)) {
        const v = obj[k];
        if (typeof HTMLMediaElement !== 'undefined' && v instanceof HTMLMediaElement) return v;
      }
      if (obj._impl && typeof obj._impl === 'object') {
        const nested = inspectMediaInObject(obj._impl, depth + 1);
        if (nested) return nested;
      }
      if (obj._audio && typeof HTMLMediaElement !== 'undefined' && obj._audio instanceof HTMLMediaElement) {
        return obj._audio;
      }
    } catch { /* ignore */ }
    return null;
  }

  function findActiveAudioElement(ap) {
    try {
      if (lastPlayedMediaEl && (!lastPlayedMediaEl.paused || lastPlayedMediaEl.currentTime > 0 || lastPlayedMediaEl.readyState > 0)) {
        return lastPlayedMediaEl;
      }
    } catch { /* ignore */ }
    const fromAp = inspectMediaInObject(ap, 0);
    if (fromAp) return fromAp;
    try {
      const internal = ap?._impl?._currentAudioEl || ap?._impl?._audio || null;
      if (internal && typeof internal.currentTime === 'number') return internal;
    } catch {
      // Ignore private field errors.
    }
    const audios = document.querySelectorAll('audio, video');
    for (const a of audios) {
      if (!a.paused || a.currentTime > 0) return a;
    }
    return audios[0] || lastPlayedMediaEl || null;
  }

  function applyAudioSpeed(ap) {
    const els = new Set();
    const active = findActiveAudioElement(ap);
    if (active) els.add(active);
    try {
      for (const a of document.querySelectorAll('audio')) els.add(a);
    } catch {
      // Ignore.
    }
    for (const el of els) {
      try {
        if (Math.abs((el.playbackRate || 1) - desiredRate) > 0.005) {
          el.playbackRate = desiredRate;
        }
        if (el.preservesPitch !== desiredPreservesPitch) {
          el.preservesPitch = desiredPreservesPitch;
        }
        if ('mozPreservesPitch' in el && el.mozPreservesPitch !== desiredPreservesPitch) {
          el.mozPreservesPitch = desiredPreservesPitch;
        }
        if ('webkitPreservesPitch' in el && el.webkitPreservesPitch !== desiredPreservesPitch) {
          el.webkitPreservesPitch = desiredPreservesPitch;
        }
      } catch {
        // Ignore media element errors.
      }
    }
  }

  function collectState() {
    const ap = getPlayer();
    if (desiredRate !== 1.0 || !desiredPreservesPitch) {
      applyAudioSpeed(ap);
    }
    let rawCur = null;
    try {
      rawCur = ap?.getCurrentAudio?.() || null;
    } catch {
      rawCur = null;
    }

    const track = normalizeAudio(rawCur, true) || readMiniPlayerDomMeta();
    const audioEl = findActiveAudioElement(ap);

    const isPlaying = detectPlayingState(ap, audioEl);

    let duration = track?.duration || 0;
    if ((!duration || !Number.isFinite(duration)) && audioEl && Number.isFinite(audioEl.duration)) {
      duration = audioEl.duration;
    }

    let progress = 0;
    try {
      const p = Number(ap?.getCurrentProgress?.());
      if (Number.isFinite(p)) progress = Math.max(0, Math.min(1, p));
    } catch {
      progress = 0;
    }
    if (progress === 0 && audioEl && audioEl.currentTime > 0) {
      const elDur = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : duration;
      if (elDur > 0) {
        progress = Math.max(0, Math.min(1, audioEl.currentTime / elDur));
      }
    }
    const currentTime =
      progress > 0 && duration > 0
        ? progress * duration
        : audioEl && audioEl.currentTime > 0
          ? audioEl.currentTime
          : 0;

    let volume = 1;
    try {
      const v = Number(ap?.getVolume?.());
      if (Number.isFinite(v)) {
        volume = Math.max(0, Math.min(1, v));
        if (volume > 0.01) lastNonZeroVolume = volume;
      }
    } catch {
      volume = 1;
    }

    let isMuted = false;
    try {
      isMuted = Boolean(ap?.isMuted?.()) || volume === 0;
    } catch {
      isMuted = volume === 0;
    }

    const isShuffle = detectShuffleState(ap);
    const isRepeat = detectRepeatState(ap);

    const isLiked = detectLikedState(ap, rawCur);
    const queue = stageOpen ? readQueue(ap, track?.key || '') : [];

    // Auto-reset A-B loop and stale liked override when switching tracks
    const curKey = track?.key || '';
    if (curKey && localLikedOverride.key && localLikedOverride.key !== curKey) {
      localLikedOverride = { key: '', val: null, ts: 0 };
    }
    if (abLoop.trackKey && curKey && curKey !== abLoop.trackKey) {
      abLoop = { a: null, b: null, trackKey: '' };
    }
    // Enforce A-B fragment loop seamlessly
    if (
      abLoop.a !== null &&
      abLoop.b !== null &&
      abLoop.b > abLoop.a + 0.4 &&
      isPlaying &&
      duration > 0 &&
      currentTime >= abLoop.b &&
      Date.now() - lastAbSeekAt > 350
    ) {
      lastAbSeekAt = Date.now();
      const targetRatio = Math.max(0, Math.min(1, abLoop.a / duration));
      try {
        if (ap && typeof ap.seek === 'function') ap.seek(targetRatio);
        else if (audioEl) audioEl.currentTime = abLoop.a;
      } catch {
        // Ignore seek failures.
      }
    }

    return {
      hasPlayer: Boolean(ap || track),
      track,
      isPlaying,
      duration,
      progress,
      currentTime,
      volume,
      isMuted,
      isShuffle,
      isRepeat,
      isLiked,
      playbackRate: desiredRate,
      preservesPitch: desiredPreservesPitch,
      abLoop: { a: abLoop.a, b: abLoop.b, trackKey: abLoop.trackKey },
      queue,
      ts: Date.now(),
    };
  }

  function postToContent(type, payload) {
    try {
      window.postMessage(
        {
          channel: CHANNEL,
          direction: 'to-content',
          type,
          payload,
        },
        '*'
      );
    } catch {
      // Ignore postMessage failures.
    }
  }

  function emitState(force) {
    const state = collectState();
    if (!force) {
      // Skip identical non-time-changing emissions when stage is closed
      const sig = JSON.stringify({
        k: state.track?.key,
        c: state.track?.cover,
        p: state.isPlaying,
        s: state.isShuffle,
        r: state.isRepeat,
        l: state.isLiked,
        m: state.isMuted,
        v: Math.round(state.volume * 100),
        rt: state.playbackRate,
        pp: state.preservesPitch,
        ab: state.abLoop,
        t: stageOpen ? Math.round(state.currentTime * 4) : Math.round(state.currentTime),
        q: stageOpen ? state.queue.length : 0,
      });
      if (sig === lastStateJson) return;
      lastStateJson = sig;
    }
    postToContent('STATE', state);
  }

  function subscribePlayerEvents() {
    const ap = getPlayer();
    if (!ap || ap === subscribedPlayer || typeof ap.on !== 'function') return;
    subscribedPlayer = ap;
    const events = ['start', 'play', 'pause', 'stop', 'progress', 'ended', 'volume'];
    for (const evt of events) {
      try {
        ap.on(ap, evt, () => emitState(evt !== 'progress'));
      } catch {
        // VK player event API may vary across builds; polling handles updates too.
      }
    }
  }

  function resetPolling() {
    if (pollTimer) clearInterval(pollTimer);
    const interval = stageOpen ? POLL_FAST_MS : POLL_SLOW_MS;
    pollTimer = setInterval(() => {
      subscribePlayerEvents();
      emitState(false);
    }, interval);
  }

  function clickFirst(selectors) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && typeof el.click === 'function') {
        el.click();
        return true;
      }
    }
    return false;
  }

  function handleCommand(cmd, payload) {
    const ap = getPlayer();
    try {
      switch (cmd) {
        case 'REQUEST_STATE':
          subscribePlayerEvents();
          emitState(true);
          return;

        case 'SET_STAGE_OPEN':
          stageOpen = Boolean(payload?.open);
          resetPolling();
          if (stageOpen && visualizerActive) startVisualizerLoop();
          else if (!stageOpen) stopVisualizerLoop();
          emitState(true);
          return;

        case 'SET_VISUALIZER_ACTIVE':
          visualizerActive = Boolean(payload?.active);
          if (visualizerActive && stageOpen) startVisualizerLoop();
          else stopVisualizerLoop();
          return;

        case 'PLAY_PAUSE': {
          const audioEl = findActiveAudioElement(ap);
          const currentlyPlaying = detectPlayingState(ap, audioEl);
          if (currentlyPlaying) {
            let did = false;
            try {
              if (ap && typeof ap.pause === 'function') { ap.pause(); did = true; }
            } catch { /* ignore */ }
            try {
              if (audioEl && !audioEl.paused) { audioEl.pause(); did = true; }
            } catch { /* ignore */ }
            if (!did) {
              clickFirst([
                'button[aria-label="Пауза"]',
                'button[aria-label="Pause"]',
                '.audio_page_player_play',
                '.top_audio_player_play',
              ]);
            }
          } else {
            let did = false;
            try {
              if (ap && typeof ap.play === 'function') { ap.play(); did = true; }
            } catch { /* ignore */ }
            if (!did && audioEl && typeof audioEl.play === 'function') {
              try { audioEl.play().catch(() => {}); did = true; } catch { /* ignore */ }
            }
            if (!did) {
              clickFirst([
                'button[aria-label="Воспроизвести"]',
                'button[aria-label="Play"]',
                '.audio_page_player_play',
                '.top_audio_player_play',
              ]);
            }
          }
          setTimeout(() => emitState(true), 40);
          setTimeout(() => emitState(true), 180);
          return;
        }

        case 'PAUSE': {
          const enforce = Boolean(payload?.enforce);
          const doPauseOnce = () => {
            const p = getPlayer();
            const a = findActiveAudioElement(p);
            try { if (p && typeof p.pause === 'function') p.pause(); } catch { /* ignore */ }
            try { if (a && !a.paused) a.pause(); } catch { /* ignore */ }
            try { if (lastPlayedMediaEl && !lastPlayedMediaEl.paused) lastPlayedMediaEl.pause(); } catch { /* ignore */ }
            try {
              for (const el of document.querySelectorAll('audio')) {
                if (!el.paused) el.pause();
              }
            } catch { /* ignore */ }
          };
          const verifyAndPause = () => {
            const p = getPlayer();
            const a = findActiveAudioElement(p);
            if (detectPlayingState(p, a)) {
              doPauseOnce();
              // Click ONLY strict player-bar pause-only buttons — NEVER toggle buttons or video players!
              clickFirst(PAUSE_ONLY_SELECTORS);
            }
            emitState(true);
          };
          doPauseOnce();
          setTimeout(verifyAndPause, 120);
          if (enforce) {
            setTimeout(verifyAndPause, 450);
            setTimeout(verifyAndPause, 950);
          }
          return;
        }

        case 'NEXT':
          if (ap && typeof ap.playNext === 'function') ap.playNext();
          else clickFirst(['.audio_page_player_next', '.top_audio_player_next', '[aria-label*="Следующ"]']);
          setTimeout(() => emitState(true), 120);
          return;

        case 'PREV':
          if (ap && typeof ap.playPrev === 'function') ap.playPrev();
          else clickFirst(['.audio_page_player_prev', '.top_audio_player_prev', '[aria-label*="Предыдущ"]']);
          setTimeout(() => emitState(true), 120);
          return;

        case 'SEEK': {
          const ratio = Math.max(0, Math.min(1, Number(payload?.ratio) || 0));
          if (ap && typeof ap.seek === 'function') {
            ap.seek(ratio);
          } else {
            const a = findActiveAudioElement(ap);
            if (a && Number.isFinite(a.duration) && a.duration > 0) {
              a.currentTime = ratio * a.duration;
            }
          }
          setTimeout(() => emitState(true), 40);
          return;
        }

        case 'SET_VOLUME': {
          const volume = Math.max(0, Math.min(1, Number(payload?.volume) || 0));
          if (volume > 0.01) lastNonZeroVolume = volume;
          if (ap && typeof ap.setVolume === 'function') {
            if (volume > 0 && typeof ap.setMute === 'function' && ap.isMuted?.()) {
              ap.setMute(false);
            }
            ap.setVolume(volume);
          } else {
            const a = findActiveAudioElement(ap);
            if (a) a.volume = volume;
          }
          setTimeout(() => emitState(true), 30);
          return;
        }

        case 'TOGGLE_MUTE':
          if (ap && typeof ap.setMute === 'function' && typeof ap.isMuted === 'function') {
            ap.setMute(!ap.isMuted());
          } else if (ap && typeof ap.setVolume === 'function') {
            const curV = Number(ap.getVolume?.() ?? 1);
            ap.setVolume(curV > 0.01 ? 0 : lastNonZeroVolume);
          }
          setTimeout(() => emitState(true), 30);
          return;

        case 'SET_PLAYBACK_RATE': {
          const r = Number(payload?.rate);
          if (Number.isFinite(r)) {
            desiredRate = Math.max(0.5, Math.min(2.0, Number(r.toFixed(2))));
          }
          if (typeof payload?.preservesPitch === 'boolean') {
            desiredPreservesPitch = payload.preservesPitch;
          }
          applyAudioSpeed(ap);
          setTimeout(() => emitState(true), 30);
          return;
        }

        case 'SET_AB_LOOP': {
          const a = payload?.a === null || payload?.a === undefined ? null : Math.max(0, Number(payload.a) || 0);
          const b = payload?.b === null || payload?.b === undefined ? null : Math.max(0, Number(payload.b) || 0);
          const curRaw = ap?.getCurrentAudio?.();
          const curNorm = normalizeAudio(curRaw, false) || readMiniPlayerDomMeta();
          abLoop = {
            a,
            b,
            trackKey: a === null && b === null ? '' : (curNorm?.key || ''),
          };
          emitState(true);
          return;
        }

        case 'TOGGLE_SHUFFLE': {
          const prev = detectShuffleState(ap);
          let triggered = false;
          const btn = findShuffleButton();
          if (btn && typeof btn.click === 'function') {
            try { btn.click(); triggered = true; } catch { /* fallback below */ }
          }
          if (!triggered && ap) {
            try {
              if (typeof ap.toggleShuffle === 'function') { ap.toggleShuffle(); triggered = true; }
              else if (typeof ap.setShuffle === 'function') { ap.setShuffle(!prev); triggered = true; }
              else {
                const pl = typeof ap.getCurrentPlaylist === 'function' ? ap.getCurrentPlaylist() : ap._currentPlaylist;
                if (pl && typeof pl.shuffle === 'function') { pl.shuffle(); triggered = true; }
              }
            } catch { /* ignore */ }
          }
          if (triggered) {
            localShuffleState = !prev;
            const syncShuffle = () => {
              const after = detectShuffleState(ap);
              localShuffleState = after;
              emitState(true);
            };
            setTimeout(syncShuffle, 100);
            setTimeout(syncShuffle, 260);
          }
          emitState(true);
          return;
        }

        case 'TOGGLE_REPEAT': {
          const prev = detectRepeatState(ap);
          let triggered = false;
          const btn = findRepeatButton();
          if (btn && typeof btn.click === 'function') {
            try { btn.click(); triggered = true; } catch { /* fallback below */ }
          }
          if (!triggered && ap) {
            try {
              if (typeof ap.toggleRepeatCurrentAudio === 'function') { ap.toggleRepeatCurrentAudio(); triggered = true; }
              else if (typeof ap.setRepeatCurrentAudio === 'function') { ap.setRepeatCurrentAudio(!prev); triggered = true; }
            } catch { /* ignore */ }
          }
          if (triggered) {
            localRepeatState = !prev;
            const syncRepeat = () => {
              const after = detectRepeatState(ap);
              localRepeatState = after;
              emitState(true);
            };
            setTimeout(syncRepeat, 100);
            setTimeout(syncRepeat, 260);
          }
          emitState(true);
          return;
        }

        case 'TOGGLE_LIKE': {
          const rawCur = ap?.getCurrentAudio?.();
          const curKey = extractKeyFromRaw(rawCur);
          const id = Number(Array.isArray(rawCur) ? rawCur[0] : rawCur?.id) || 0;
          const ownerId = Number(Array.isArray(rawCur) ? rawCur[1] : (rawCur?.owner_id ?? rawCur?.ownerId)) || 0;
          const isSynth = ownerId === -1999999999;
          const likedNow = detectLikedState(ap, rawCur);
          const targetLiked = !likedNow;

          // Tier 0: Direct FckCensor toggle for synthetic/saved deleted tracks
          if (id > 0 && (isSynth || window.__VKMS_FCK_SAVED__?.has?.(id)) && typeof window.__VKMS_FCK_SAVED__?.toggle === 'function') {
            try {
              const res = window.__VKMS_FCK_SAVED__.toggle(id);
              if (res?.ok) {
                localLikedOverride = { key: curKey, val: res.isLiked, ts: Date.now() };
                postToContent('LIKE_RESULT', { ok: true, isLiked: res.isLiked });
                emitState(true);
                return;
              }
            } catch { /* fall through */ }
          }

          const finishOk = (extraTuple) => {
            try {
              if (window.__VKMS_MY_AUDIO_IDS__ instanceof Set) {
                if (targetLiked && id > 0) window.__VKMS_MY_AUDIO_IDS__.add(id);
                if (!targetLiked) {
                  if (id > 0) window.__VKMS_MY_AUDIO_IDS__.delete(id);
                  const copy = addedCopyByKey.get(curKey);
                  if (copy?.id) window.__VKMS_MY_AUDIO_IDS__.delete(Number(copy.id));
                }
              }
              if (targetLiked && Array.isArray(extraTuple) && extraTuple.length >= 2) {
                const newId = Number(extraTuple[0]) || 0;
                const newOwnerId = Number(extraTuple[1]) || 0;
                const newDelHash = String(extraTuple[13] || '').split('/')[3] || '';
                if (newId > 0 && newOwnerId !== 0) {
                  addedCopyByKey.set(curKey, { id: newId, ownerId: newOwnerId, deleteHash: newDelHash });
                  if (window.__VKMS_MY_AUDIO_IDS__ instanceof Set) window.__VKMS_MY_AUDIO_IDS__.add(newId);
                }
              } else if (!targetLiked) {
                addedCopyByKey.delete(curKey);
              }
            } catch { /* ignore */ }
            localLikedOverride = { key: curKey, val: targetLiked, ts: Date.now() };
            postToContent('LIKE_RESULT', { ok: true, isLiked: targetLiked });
            emitState(true);
          };

          const finishFail = () => {
            postToContent('LIKE_RESULT', { ok: false, isLiked: likedNow });
            emitState(true);
          };

          const runApiToggle = () => {
            // Tier 2: VK AudioPlayer API methods
            if (ap) {
              try {
                if (likedNow && typeof ap.deleteCurrentAudio === 'function') {
                  ap.deleteCurrentAudio();
                  setTimeout(() => {
                    const after = detectLikedState(ap, ap?.getCurrentAudio?.());
                    if (after !== likedNow) finishOk();
                    else sendAlAudioRequest();
                  }, 260);
                  return;
                }
                if (!likedNow && typeof ap.addCurrentAudio === 'function') {
                  ap.addCurrentAudio();
                  setTimeout(() => {
                    const after = detectLikedState(ap, ap?.getCurrentAudio?.());
                    if (after !== likedNow) finishOk();
                    else sendAlAudioRequest();
                  }, 260);
                  return;
                }
                if (typeof ap.toggleAddCurrentAudio === 'function') {
                  ap.toggleAddCurrentAudio();
                  setTimeout(() => {
                    const after = detectLikedState(ap, ap?.getCurrentAudio?.());
                    if (after !== likedNow) finishOk();
                    else sendAlAudioRequest();
                  }, 260);
                  return;
                }
              } catch { /* fall through */ }
            }
            sendAlAudioRequest();
          };

          const sendAlAudioRequest = () => {
            // Tier 3: authenticated al_audio.php with strict payload[0] === 0 validation
            if (!rawCur) {
              finishFail();
              return;
            }
            try {
              const obj = typeof window.AudioUtils?.audioTupleToAudioObject === 'function' && Array.isArray(rawCur)
                ? window.AudioUtils.audioTupleToAudioObject(rawCur)
                : null;
              const hashes = Array.isArray(rawCur) ? String(rawCur[13] || '').split('/') : [];
              const addHash = obj?.addHash || rawCur?.addHash || hashes[0] || (isSynth ? 'fck' : '');
              const copy = addedCopyByKey.get(curKey);
              const delId = likedNow && copy?.id ? copy.id : (obj?.id ?? id);
              const delOwner = likedNow && copy?.ownerId ? copy.ownerId : (obj?.owner_id ?? obj?.ownerId ?? ownerId);
              const deleteHash = (likedNow && copy?.deleteHash) || obj?.deleteHash || rawCur?.deleteHash || hashes[3] || (isSynth ? 'fck' : '');
              const reqParams = !likedNow && addHash
                ? { act: 'add', audio_id: String(obj?.id ?? id), audio_owner_id: String(obj?.owner_id ?? obj?.ownerId ?? ownerId), hash: addHash, from: 'audios', group_id: '0' }
                : likedNow && deleteHash
                  ? { act: 'delete_audio', aid: String(delId), oid: String(delOwner), hash: deleteHash, restore: '1' }
                  : null;
              if (!reqParams) {
                finishFail();
                return;
              }
              if (window.ajax && typeof window.ajax.post === 'function') {
                window.ajax.post('al_audio.php', reqParams, {
                  onDone: (res) => {
                    const first = Array.isArray(res) ? res[0] : (Array.isArray(res?.[0]) ? res[0] : null);
                    finishOk(first);
                  },
                  onFail: finishFail,
                });
                return;
              }
              fetch(`/al_audio.php?act=${encodeURIComponent(reqParams.act)}`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                  'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                  'X-Requested-With': 'XMLHttpRequest',
                },
                body: new URLSearchParams({ al: '1', ...reqParams }).toString(),
              })
                .then(async (res) => {
                  if (!res.ok) return finishFail();
                  const text = await res.text();
                  const clean = text.replace(/^\s*<!--/, '').trim();
                  let parsed = null;
                  try { parsed = JSON.parse(clean); } catch { return finishFail(); }
                  if (!Array.isArray(parsed?.payload) || Number(parsed.payload[0]) !== 0) {
                    return finishFail();
                  }
                  const data = parsed.payload[1];
                  const tuple = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : null;
                  return finishOk(tuple);
                })
                .catch(finishFail);
            } catch {
              finishFail();
            }
          };

          // Tier 1: Visible DOM button click with async polling verification & fallback to API
          const btn = findLikeButton(curKey);
          if (btn && typeof btn.click === 'function') {
            try {
              const beforeSig = `${getBtnLabel(btn)}|${getBtnIconClasses(btn)}|${isButtonActive(btn)}|${btn.getAttribute('data-testactive')}`;
              localLikedOverride = { key: '', val: null, ts: 0 };
              btn.click();

              const delays = [250, 400, 550];
              const checkAfter = (attempt) => {
                const liveBtn = btn.isConnected ? btn : findLikeButton(curKey, true);
                const act = liveBtn ? getReactAction(liveBtn, 'MusicAudio_ToggleOwning') : null;
                const afterState = liveBtn ? readLikeButtonState(liveBtn) : null;
                const afterLiked = typeof afterState === 'boolean' ? afterState : detectLikedState(ap, ap?.getCurrentAudio?.());
                const afterSig = liveBtn
                  ? `${getBtnLabel(liveBtn)}|${getBtnIconClasses(liveBtn)}|${isButtonActive(liveBtn)}|${liveBtn.getAttribute('data-testactive')}`
                  : '__detached__';
                const stateFlipped = (typeof afterState === 'boolean' && afterState !== likedNow) || afterLiked !== likedNow;
                if (stateFlipped || (afterSig !== beforeSig && !act?.isPending)) {
                  const finalLiked = stateFlipped ? afterLiked : targetLiked;
                  try {
                    if (window.__VKMS_MY_AUDIO_IDS__ instanceof Set && id > 0) {
                      if (finalLiked) window.__VKMS_MY_AUDIO_IDS__.add(id);
                      else window.__VKMS_MY_AUDIO_IDS__.delete(id);
                    }
                  } catch { /* ignore */ }
                  localLikedOverride = { key: curKey, val: finalLiked, ts: Date.now() };
                  postToContent('LIKE_RESULT', { ok: true, isLiked: finalLiked });
                  emitState(true);
                  return;
                }
                if (attempt < 2) {
                  setTimeout(() => checkAfter(attempt + 1), delays[attempt + 1]);
                } else {
                  runApiToggle();
                }
              };
              setTimeout(() => checkAfter(0), delays[0]);
              return;
            } catch { /* fall through to API */ }
          }
          runApiToggle();
          return;
        }

        case 'PLAY_QUEUE_KEY': {
          const targetKey = String(payload?.key || '');
          if (!targetKey) return;
          if (ap) {
            const pl = typeof ap.getCurrentPlaylist === 'function' ? ap.getCurrentPlaylist() : ap._currentPlaylist;
            const list = getRawPlaylistList(ap);
            const item = list.find((it) => extractKeyFromRaw(it) === targetKey);
            if (item && typeof ap.play === 'function') {
              ap.play(item, pl);
              setTimeout(() => emitState(true), 120);
              return;
            }
          }
          const escKey = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(targetKey) : targetKey;
          const domRow = domRowByKey.get(targetKey) || document.querySelector(`[data-full-id="${escKey}"]`);
          if (domRow) {
            const playBtn = domRow.querySelector('.audio_row_play_btn, .audio_row__play_btn, button');
            if (playBtn && typeof playBtn.click === 'function') playBtn.click();
            else domRow.click();
            setTimeout(() => emitState(true), 150);
          }
          return;
        }

        case 'FETCH_VK_LYRICS': {
          const reqId = payload?.requestId;
          const finish = (text) => postToContent('VK_LYRICS_RESULT', { requestId: reqId, text: String(text || '') });
          // First check if VK already displays lyrics in an open drawer/container
          const openLyricsEl = document.querySelector(
            '.audio_lyrics_text, [class*="Lyrics__text"], [class*="audio_page_player_lyrics"]'
          );
          if (openLyricsEl && openLyricsEl.textContent.trim().length > 20) {
            finish(openLyricsEl.textContent.trim());
            return;
          }
          const rawCur = ap?.getCurrentAudio?.();
          const lyricsId = Array.isArray(rawCur) ? Number(rawCur[9]) : Number(rawCur?.lyrics_id || 0);
          if (lyricsId > 0 && window.ajax && typeof window.ajax.post === 'function') {
            window.ajax.post(
              'al_audio.php',
              { act: 'get_lyrics', lid: lyricsId },
              {
                onDone: (res) => {
                  const text = typeof res === 'string' ? res.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '') : '';
                  finish(decodeHtml(text).trim());
                },
                onFail: () => finish(''),
              }
            );
            return;
          }
          finish('');
          return;
        }
      }
    } catch {
      // Never leak unhandled errors into VK's page runtime.
    }
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg.channel !== CHANNEL || msg.direction !== 'to-main') return;
    handleCommand(msg.type, msg.payload);
  });

  subscribePlayerEvents();
  resetPolling();
  emitState(true);
})();
