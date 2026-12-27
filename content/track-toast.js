(function () {
  'use strict';

  window.VKMS = window.VKMS || {};

  const HOST_ID = 'vkms-track-toast-host';
  const DISPLAY_MS = 4200;

  const ICONS = {
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  };

  let host = null;
  let shadow = null;
  const els = {};
  let sendBridge = () => {};

  let initialized = false;
  let lastTrackKey = '';
  let currentPlaying = false;
  let visible = false;
  let hovering = false;
  let remainingMs = DISPLAY_MS;
  let timerStartedAt = 0;
  let hideTimer = 0;
  const colorCache = new Map();
  let lastColorKey = '';

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildStyles() {
    return `
      :host {
        all: initial;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      }
      * { box-sizing: border-box; }
      .card {
        --accent: #1DB954;
        --accent-text: #000000;
        --card-bg: rgba(18, 18, 22, 0.90);
        --card-border: rgba(255, 255, 255, 0.14);
        position: relative;
        width: 320px;
        display: flex;
        align-items: center;
        gap: 11px;
        padding: 10px 10px 12px;
        border-radius: 14px;
        background: #141418;
        border: 1px solid var(--card-border);
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.56), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
        color: #f4f4f5;
        overflow: hidden;
        pointer-events: auto;
        opacity: 0;
        transform: translateX(28px) scale(0.96);
        transition: opacity 0.24s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.35s ease;
      }
      .bg-blur {
        position: absolute;
        inset: -16px;
        background-size: cover;
        background-position: center;
        filter: blur(26px) saturate(1.5);
        opacity: 0.42;
        transform: scale(1.2);
        pointer-events: none;
        z-index: 0;
        transition: opacity 0.35s ease;
      }
      .card::before {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background: var(--card-bg);
        pointer-events: none;
        z-index: 0;
        transition: background 0.35s ease;
      }
      .card.show {
        opacity: 1;
        transform: translateX(0) scale(1);
      }
      .open-area {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        gap: 11px;
        flex: 1;
        min-width: 0;
        cursor: pointer;
        border: none;
        background: transparent;
        padding: 0;
        text-align: left;
        color: inherit;
      }
      .cover {
        width: 48px;
        height: 48px;
        border-radius: 9px;
        overflow: hidden;
        background: rgba(255, 255, 255, 0.08);
        display: flex;
        align-items: center;
        justify-content: center;
        color: rgba(255, 255, 255, 0.6);
        flex-shrink: 0;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
      }
      .cover img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .cover svg { width: 20px; height: 20px; }
      .meta {
        min-width: 0;
        flex: 1;
      }
      .kicker {
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.09em;
        color: var(--accent);
        text-transform: uppercase;
        margin-bottom: 2px;
      }
      .title {
        font-size: 13px;
        font-weight: 700;
        line-height: 1.25;
        color: #fff;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .artist {
        font-size: 11.5px;
        color: rgba(255, 255, 255, 0.68);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-top: 1px;
      }
      .actions {
        display: flex;
        align-items: center;
        gap: 2px;
        flex-shrink: 0;
        position: relative;
        z-index: 1;
      }
      .icon-btn {
        width: 26px;
        height: 26px;
        border: none;
        border-radius: 50%;
        background: transparent;
        color: rgba(255, 255, 255, 0.82);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        transition: background-color 0.14s, color 0.14s, transform 0.12s;
      }
      .icon-btn:hover {
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
      }
      .icon-btn.play {
        width: 28px;
        height: 28px;
        background: var(--accent);
        color: var(--accent-text);
      }
      .icon-btn.play:hover {
        filter: brightness(1.08);
        transform: scale(1.05);
      }
      .icon-btn svg { width: 14px; height: 14px; }
      .close-btn {
        position: absolute;
        top: 5px;
        right: 5px;
        width: 18px;
        height: 18px;
        border: none;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.08);
        color: rgba(255, 255, 255, 0.62);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        opacity: 0;
        transition: opacity 0.14s, background-color 0.14s, color 0.14s;
        z-index: 2;
      }
      .card:hover .close-btn { opacity: 1; }
      .close-btn:hover { background: rgba(255, 255, 255, 0.2); color: #fff; }
      .close-btn svg { width: 10px; height: 10px; }
      .progress {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 2px;
        background: rgba(255, 255, 255, 0.14);
        z-index: 2;
      }
      .progress-fill {
        height: 100%;
        width: 100%;
        background: var(--accent);
        transform-origin: left center;
        transform: scaleX(1);
      }
    `;
  }

  function ensureDom() {
    if (host) return;
    host = document.createElement('div');
    host.id = HOST_ID;
    host.style.cssText = 'position:fixed;top:64px;right:20px;z-index:2147483635;pointer-events:none;display:none;';
    shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = buildStyles();

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="bg-blur" data-role="bg-blur"></div>
      <button class="close-btn" data-act="close" title="Закрыть">${ICONS.close}</button>
      <button class="open-area" data-act="open" title="Открыть во весь экран">
        <div class="cover" data-role="cover">${ICONS.note}</div>
        <div class="meta">
          <div class="kicker">СЕЙЧАС ИГРАЕТ</div>
          <div class="title" data-role="title">Трек</div>
          <div class="artist" data-role="artist">Исполнитель</div>
        </div>
      </button>
      <div class="actions">
        <button class="icon-btn" data-act="prev" title="Предыдущий">${ICONS.prev}</button>
        <button class="icon-btn play" data-act="play" title="Пауза / Воспроизвести">${ICONS.pause}</button>
        <button class="icon-btn" data-act="next" title="Следующий">${ICONS.next}</button>
      </div>
      <div class="progress"><div class="progress-fill" data-role="progress"></div></div>
    `;

    shadow.append(style, card);
    (document.body || document.documentElement).appendChild(host);

    els.card = card;
    els.bgBlur = card.querySelector('[data-role="bg-blur"]');
    els.cover = card.querySelector('[data-role="cover"]');
    els.title = card.querySelector('[data-role="title"]');
    els.artist = card.querySelector('[data-role="artist"]');
    els.playBtn = card.querySelector('[data-act="play"]');
    els.progress = card.querySelector('[data-role="progress"]');

    els.cover.addEventListener(
      'error',
      (e) => {
        const img = e.target;
        if (!img || img.tagName !== 'IMG') return;
        const origSrc = img.getAttribute('src') || '';
        if (/^https:\/\//i.test(origSrc) && !img.dataset.vkmsProxied) {
          img.dataset.vkmsProxied = '1';
          chrome.runtime
            .sendMessage({ type: 'VKMS_FETCH_IMAGE_DATAURL', url: origSrc })
            .then((res) => {
              if (res?.ok && res.dataUrl) {
                img.src = res.dataUrl;
                if (els.bgBlur) {
                  els.bgBlur.style.backgroundImage = `url("${res.dataUrl.replace(/"/g, '%22')}")`;
                  els.bgBlur.style.opacity = '0.42';
                }
                extractColorFromLocalCover(res.dataUrl).then((rgb) => {
                  if (rgb) paintFromRgb(rgb);
                });
              } else {
                els.cover.innerHTML = ICONS.note;
              }
            })
            .catch(() => {
              els.cover.innerHTML = ICONS.note;
            });
          return;
        }
        els.cover.innerHTML = ICONS.note;
      },
      true
    );

    card.addEventListener('pointerenter', () => {
      if (!visible || hovering) return;
      hovering = true;
      const elapsed = Date.now() - timerStartedAt;
      remainingMs = Math.max(400, remainingMs - elapsed);
      clearTimeout(hideTimer);
      if (els.progress) {
        const ratio = Math.max(0, Math.min(1, remainingMs / DISPLAY_MS));
        els.progress.style.transition = 'none';
        els.progress.style.transform = `scaleX(${ratio.toFixed(3)})`;
      }
    });

    card.addEventListener('pointerleave', () => {
      if (!visible || !hovering) return;
      hovering = false;
      startCountdown(remainingMs);
    });

    card.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.getAttribute('data-act');
      if (act === 'close') {
        hide();
      } else if (act === 'open') {
        hide();
        window.VKMS.spotifyStage?.open('cover');
      } else if (act === 'prev') {
        sendBridge('PREV');
      } else if (act === 'play') {
        sendBridge('PLAY_PAUSE');
      } else if (act === 'next') {
        sendBridge('NEXT');
      }
    });
  }

  function applyAccent() {
    if (!els.card) return;
    const cfg = window.VKMS.store?.get();
    const accent = cfg?.accent?.enabled
      ? (window.VKMS.themeEngine?.getEffectiveAccent?.() || cfg.accent.globalColor || '#1DB954')
      : '#1DB954';
    const text = window.VKMS.colorUtils?.contrastTextColor?.(accent) || '#000000';
    els.card.style.setProperty('--accent', accent);
    els.card.style.setProperty('--accent-text', text);
  }

  function startCountdown(ms) {
    clearTimeout(hideTimer);
    remainingMs = Math.max(0, ms);
    timerStartedAt = Date.now();
    if (els.progress) {
      const ratio = Math.max(0, Math.min(1, remainingMs / DISPLAY_MS));
      els.progress.style.transition = 'none';
      els.progress.style.transform = `scaleX(${ratio.toFixed(3)})`;
      void els.progress.offsetWidth;
      els.progress.style.transition = `transform ${remainingMs}ms linear`;
      els.progress.style.transform = 'scaleX(0)';
    }
    hideTimer = setTimeout(hide, remainingMs);
  }

  function paintFromRgb(rgb) {
    if (!els.card || !rgb) return;
    const cu = window.VKMS.colorUtils;
    const topRgb = cu?.buildSpotifyGradient ? cu.buildSpotifyGradient(rgb).topRgb : rgb;
    const r = Math.round(topRgb.r);
    const g = Math.round(topRgb.g);
    const b = Math.round(topRgb.b);
    els.card.style.setProperty(
      '--card-bg',
      `linear-gradient(135deg, rgba(${r}, ${g}, ${b}, 0.84), rgba(${Math.round(r * 0.45)}, ${Math.round(g * 0.45)}, ${Math.round(b * 0.45)}, 0.94))`
    );
    els.card.style.setProperty(
      '--card-border',
      `rgba(${Math.min(255, r + 70)}, ${Math.min(255, g + 70)}, ${Math.min(255, b + 70)}, 0.38)`
    );
  }

  function extractColorFromLocalCover(src) {
    return new Promise((resolve) => {
      if (!src || !window.VKMS.colorUtils?.extractAverageColorFromPixels) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const size = 24;
          const c = document.createElement('canvas');
          c.width = size;
          c.height = size;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          if (!ctx) { resolve(null); return; }
          ctx.drawImage(img, 0, 0, size, size);
          const pixels = ctx.getImageData(0, 0, size, size).data;
          resolve(window.VKMS.colorUtils.extractAverageColorFromPixels(pixels) || null);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function applyCoverColor(track) {
    if (!els.card) return;
    const cover = track?.coverDataUrl || track?.cover || '';
    const key = cover || `${track?.artist || ''}:${track?.title || ''}`;
    lastColorKey = key;

    if (els.bgBlur) {
      els.bgBlur.style.backgroundImage = cover ? `url("${cover.replace(/"/g, '%22')}")` : '';
      els.bgBlur.style.opacity = cover ? '0.42' : '0';
    }

    if (cover && colorCache.has(cover)) {
      paintFromRgb(colorCache.get(cover));
      return;
    }

    const fb = window.VKMS.colorUtils?.fallbackColorFromString?.(`${track?.artist || ''}:${track?.title || ''}`);
    if (fb) paintFromRgb(fb);

    if (cover && /^(?:blob:|data:image\/)/i.test(cover)) {
      const rgb = await extractColorFromLocalCover(cover);
      if (rgb && key === lastColorKey) {
        colorCache.set(cover, rgb);
        paintFromRgb(rgb);
      }
    } else if (cover && /^https:\/\//i.test(cover)) {
      try {
        const res = await chrome.runtime.sendMessage({ type: 'VKMS_EXTRACT_COLOR', url: cover });
        if (res && res.ok && res.rgb && key === lastColorKey) {
          colorCache.set(cover, res.rgb);
          paintFromRgb(res.rgb);
        }
      } catch {
        // Keep fallback tint
      }
    }
  }

  function show(track, isPlaying) {
    ensureDom();
    applyAccent();
    applyCoverColor(track);
    els.title.textContent = track.title || 'Без названия';
    els.artist.textContent = track.artist || 'Неизвестный исполнитель';
    const coverSrc = track.coverDataUrl || track.cover || '';
    els.cover.innerHTML = coverSrc
      ? `<img src="${esc(coverSrc)}" alt="">`
      : ICONS.note;
    if (els.playBtn) {
      els.playBtn.innerHTML = isPlaying ? ICONS.pause : ICONS.play;
    }

    visible = true;
    hovering = false;
    host.style.display = 'block';
    requestAnimationFrame(() => {
      if (visible) els.card.classList.add('show');
    });
    startCountdown(DISPLAY_MS);
  }

  function hide() {
    clearTimeout(hideTimer);
    if (!host || !visible) return;
    visible = false;
    hovering = false;
    els.card?.classList.remove('show');
    setTimeout(() => {
      if (!visible && host) host.style.display = 'none';
    }, 260);
  }

  function onState(state) {
    if (!state || typeof state !== 'object') return;
    const track = state.track;
    const key = track?.key || '';
    const isPlaying = Boolean(state.isPlaying);
    currentPlaying = isPlaying;

    if (visible && els.playBtn) {
      els.playBtn.innerHTML = isPlaying ? ICONS.pause : ICONS.play;
    }

    if (!initialized) {
      initialized = true;
      lastTrackKey = key;
      return;
    }

    if (!key || key === lastTrackKey) return;
    lastTrackKey = key;

    if (!isPlaying) return;
    const cfg = window.VKMS.store?.get();
    if (!cfg?.enabled || cfg.stage?.trackToast === false) return;
    if (window.VKMS.spotifyStage?.isOpen?.()) return;

    show(track, isPlaying);
  }

  function applyConfig(cfg) {
    if (cfg && (!cfg.enabled || cfg.stage?.trackToast === false)) {
      hide();
      return;
    }
    if (visible) applyAccent();
  }

  window.VKMS.trackToast = {
    onState,
    applyConfig,
    hide,
    setBridgeSender(fn) {
      sendBridge = typeof fn === 'function' ? fn : () => {};
    },
  };
})();
