(function () {
  'use strict';

  window.VKMS = window.VKMS || {};

  const HOST_ID = 'vkms-stage-host';
  const RECENT_KEY = 'vkms_recent_v1';
  const MAX_RECENT = 25;

  const ICONS = {
    note: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.2"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5a1 1 0 0 1 2 0v14a1 1 0 1 1-2 0V5zm12.5.4a1 1 0 0 1 1.5.86v11.48a1 1 0 0 1-1.5.86l-9.2-5.74a1 1 0 0 1 0-1.72l9.2-5.74z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 5a1 1 0 0 0-2 0v14a1 1 0 1 0 2 0V5zM5.5 5.4A1 1 0 0 0 4 6.26v11.48a1 1 0 0 0 1.5.86l9.2-5.74a1 1 0 0 0 0-1.72L5.5 5.4z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>',
    repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>',
    queue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="14" y2="12"/><line x1="4" y1="18" x2="12" y2="18"/><polygon points="16 12 21 15 16 18" fill="currentColor" stroke="none"/></svg>',
    volHigh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    volMute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    fullscreen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    exitFullscreen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
    blur: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18" fill="currentColor" fill-opacity="0.28"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    disc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/></svg>',
    pip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="11" width="8" height="7" rx="1" fill="currentColor" fill-opacity="0.35"/></svg>',
    wave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="10" x2="4" y2="14"/><line x1="8" y1="6" x2="8" y2="18"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="16" y1="7" x2="16" y2="17"/><line x1="20" y1="10" x2="20" y2="14"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  };

  const PLAYER_SKIN_IDS = ['spotify', 'yandex', 'youtube', 'apple', 'soundcloud', 'tidal'];
  const SKIN_LABELS = {
    spotify: 'Spotify',
    yandex: 'Яндекс',
    youtube: 'YT Music',
    apple: 'Apple',
    soundcloud: 'SoundCloud',
    tidal: 'Tidal',
  };
  const CENTER_COVER_SKINS = new Set(['spotify', 'yandex', 'tidal']);
  const STYLE_LABELS = { classic: 'Классика', vinyl: 'Винил', cinema: 'Кино' };
  const STYLE_ORDER = ['classic', 'vinyl', 'cinema'];
  const SLEEP_MODES = [0, 15, 30, 45, 60, -1];
  const WAVE_BAR_COUNT = 72;
  const SPECTRUM_BAR_COUNT = 32;

  // Live FFT spectrum visualizer state
  let liveBands = new Array(SPECTRUM_BAR_COUNT).fill(0);
  let displayBands = new Array(SPECTRUM_BAR_COUNT).fill(0);
  let peakCaps = new Array(SPECTRUM_BAR_COUNT).fill(0);
  let liveSpectrumActive = false;
  let lastLiveSpectrumAt = 0;
  let visCanvasRaf = 0;

  function esc(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function generateWaveformBars(seedStr, count) {
    const s = String(seedStr || 'vkms');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const bars = [];
    for (let i = 0; i < count; i++) {
      h = Math.imul(h ^ (h >>> 15), 2246822507);
      const rand = ((h >>> 0) % 1000) / 1000;
      const t = i / Math.max(1, count - 1);
      const env = 0.38 + 0.44 * Math.sin(t * Math.PI) + 0.22 * Math.sin(t * Math.PI * 3.1);
      bars.push(Number(Math.max(0.18, Math.min(1.0, env * (0.55 + rand * 0.65))).toFixed(3)));
    }
    return bars;
  }

  let host = null;
  let shadow = null;
  let isOpen = false;
  let helpOpen = false;
  let viewMode = 'cover'; // 'cover' | 'lyrics' | 'queue'
  let splitTab = 'queue'; // youtube: 'queue' | 'lyrics' | 'info'
  let appleTab = 'lyrics'; // apple: 'lyrics' | 'queue'
  let topPlayerTriggerInstalled = false;
  let pipWindow = null;

  let playerState = {
    hasPlayer: false,
    track: null,
    isPlaying: false,
    duration: 0,
    progress: 0,
    currentTime: 0,
    volume: 1,
    isMuted: false,
    isShuffle: false,
    isRepeat: false,
    isLiked: false,
    playbackRate: 1.0,
    preservesPitch: true,
    abLoop: { a: null, b: null, trackKey: '' },
    queue: [],
  };

  // Recently played MRU history (sessionStorage)
  let recentTracks = [];
  try {
    const saved = JSON.parse(sessionStorage.getItem(RECENT_KEY) || '[]');
    if (Array.isArray(saved)) recentTracks = saved.slice(0, MAX_RECENT);
  } catch { recentTracks = []; }

  function recordRecentTrack(track) {
    if (!track || !track.key || !track.title) return;
    recentTracks = [
      { key: track.key, id: track.id, ownerId: track.ownerId, title: track.title, artist: track.artist, duration: track.duration || 0, cover: track.cover || '' },
      ...recentTracks.filter((x) => x.key !== track.key),
    ].slice(0, MAX_RECENT);
    try { sessionStorage.setItem(RECENT_KEY, JSON.stringify(recentTracks)); } catch { /* ignore */ }
  }

  let sendBridgeCommand = () => {};
  let onOpenSettings = () => {};
  let onVkLyricsFallback = () => Promise.resolve('');

  // Adaptive color
  let lastCoverForColor = '';
  let lastRgbForDynamic = null;
  let currentGradient = null;
  const colorCache = new Map();
  const rgbCache = new Map();
  const proxiedCoverCache = new Map();

  function resolveCoverSrc(url) {
    if (!url) return '';
    return proxiedCoverCache.get(url) || url;
  }

  function cacheProxiedCover(origUrl, dataUrl) {
    if (!origUrl || !dataUrl) return;
    if (proxiedCoverCache.size >= 120) {
      proxiedCoverCache.delete(proxiedCoverCache.keys().next().value);
    }
    proxiedCoverCache.set(origUrl, dataUrl);
  }

  let queueSearchQuery = '';

  // Memoization signatures (prevent DOM thrashing every 250ms)
  let lastInfoSig = '';
  let lastQueueSig = '';
  let lastSplitSig = '';
  let lastPlayState = null;
  let lastLikedIcon = null;
  let lastMutedIcon = null;
  let lastVisBridgeActive = null;

  function stripFckMark(str) {
    return String(str || '').replace(/\s*\u21C4\s*/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Waveform
  let lastWaveKey = '';
  let waveBars = generateWaveformBars('vkms', WAVE_BAR_COUNT);

  // Lyrics
  let lastTrackKeyForLyrics = '';
  let lyricsState = { status: 'idle', synced: [], plain: [], source: '', activeIdx: -1 };
  let userScrolledAt = 0;

  // Idle chrome auto-hide
  let idleTimer = 0;

  // Controls
  let isSeeking = false;
  let isWaveDragging = false;
  let isVolDragging = false;

  // Sleep timer
  let sleepMode = 0;
  let sleepEndsAt = 0;
  let sleepTrackKey = '';
  let sleepInterval = 0;
  let toastTimer = 0;

  const els = {};

  function getActiveThemeObj() {
    const cfg = window.VKMS.store?.get();
    const list = window.VKMS.defaults?.THEME_LIBRARY || [];
    return list.find((t) => t.id === cfg?.themeId) || list[0];
  }

  // Independent fullscreen player skin — never tied to site color theme!
  function getStageSkin() {
    const cfg = window.VKMS.store?.get();
    const explicit = cfg?.stage?.skin;
    if (explicit && PLAYER_SKIN_IDS.includes(explicit)) return explicit;
    return 'spotify';
  }

  function getAccent() {
    const engine = window.VKMS.themeEngine;
    if (engine && typeof engine.getEffectiveAccent === 'function') return engine.getEffectiveAccent() || '#1DB954';
    return window.VKMS.store?.get()?.accent?.globalColor || '#1DB954';
  }

  function getContrastText(hex) {
    return window.VKMS.colorUtils?.contrastTextColor?.(hex) || '#000000';
  }

  function vividHexFromRgb(rgb) {
    const { rgbToHsl, hslToRgb, rgbToHex } = window.VKMS.colorUtils;
    if (!rgb || !Number.isFinite(rgb.r)) return null;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const out = hslToRgb(hsl.h, Math.max(48, Math.min(82, hsl.s * 1.15)), Math.max(50, Math.min(64, hsl.l < 42 ? 56 : hsl.l)));
    return rgbToHex(out.r, out.g, out.b);
  }

  function pushDynamicAccent(rgb) {
    if (!window.VKMS.store?.get()?.accent?.followCoverColor) {
      window.VKMS.themeEngine?.setDynamicAccent(null);
      return;
    }
    const hex = vividHexFromRgb(rgb);
    if (hex) window.VKMS.themeEngine?.setDynamicAccent(hex);
  }

  function showStageToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
  }

  function resetIdleTimer() {
    if (!els.stage) return;
    els.stage.classList.remove('chrome-idle');
    clearTimeout(idleTimer);
    const cfg = window.VKMS.store?.get();
    if (isOpen && cfg?.stage?.autoHideChrome) {
      idleTimer = setTimeout(() => {
        if (isOpen && !helpOpen) {
          els.stage?.classList.add('chrome-idle');
        }
      }, 2500);
    }
  }

  function getSleepLabel() {
    if (sleepMode === 0) return 'Сон';
    if (sleepMode === -1) return 'До конца';
    const remSec = Math.max(0, Math.ceil((sleepEndsAt - Date.now()) / 1000));
    return `${Math.floor(remSec / 60)}:${String(remSec % 60).padStart(2, '0')}`;
  }

  function stopSleepTimer(silent) {
    sleepMode = 0; sleepEndsAt = 0; sleepTrackKey = '';
    if (sleepInterval) { clearInterval(sleepInterval); sleepInterval = 0; }
    updateSleepUi();
    if (!silent) showStageToast('Таймер сна выключен');
  }

  function triggerSleepPause(toastText) {
    stopSleepTimer(true);
    sendBridgeCommand('PAUSE', { enforce: true });
    setTimeout(() => sendBridgeCommand('PAUSE', { enforce: true }), 500);
    if (isOpen && toastText) showStageToast(toastText);
  }

  function setSleepMode(mode) {
    if (sleepInterval) { clearInterval(sleepInterval); sleepInterval = 0; }
    sleepMode = mode;
    if (mode === 0) { sleepEndsAt = 0; sleepTrackKey = ''; showStageToast('Таймер сна выключен'); }
    else if (mode === -1) { sleepEndsAt = 0; sleepTrackKey = playerState.track?.key || ''; showStageToast('Пауза в конце текущего трека'); }
    else {
      sleepEndsAt = Date.now() + mode * 60 * 1000; sleepTrackKey = '';
      sleepInterval = setInterval(() => {
        if (sleepMode > 0 && Date.now() >= sleepEndsAt) {
          triggerSleepPause('Таймер сна: пауза');
          return;
        }
        updateSleepUi();
      }, 1000);
      showStageToast(`Таймер сна: ${mode} мин.`);
    }
    updateSleepUi();
  }

  function cycleSleepTimer() {
    setSleepMode(SLEEP_MODES[(SLEEP_MODES.indexOf(sleepMode) + 1) % SLEEP_MODES.length]);
  }

  function updateSleepUi() {
    if (!els.sleepBtn) return;
    els.sleepBtn.classList.toggle('active', sleepMode !== 0);
    const lbl = els.sleepBtn.querySelector('.pill-lbl');
    if (lbl) lbl.textContent = getSleepLabel();
  }

  function cycleAbLoop() {
    const dur = playerState.duration || 0;
    if (!playerState.track || dur <= 0) { showStageToast('Сначала включите трек'); return; }
    const ab = playerState.abLoop || { a: null, b: null };
    const t = Number(playerState.currentTime) || 0;
    const { formatTime } = window.VKMS.lyricsParser;
    if (ab.a === null) {
      sendBridgeCommand('SET_AB_LOOP', { a: t, b: null });
      showStageToast(`Точка A: ${formatTime(t)} — нажмите ещё раз для B`);
    } else if (ab.b === null) {
      if (t <= ab.a + 0.5) {
        sendBridgeCommand('SET_AB_LOOP', { a: null, b: null }); showStageToast('A-B повтор сброшен');
      } else {
        sendBridgeCommand('SET_AB_LOOP', { a: ab.a, b: t }); showStageToast(`Повтор: ${formatTime(ab.a)} — ${formatTime(t)}`);
      }
    } else {
      sendBridgeCommand('SET_AB_LOOP', { a: null, b: null }); showStageToast('A-B повтор выключен');
    }
  }

  async function downloadCurrentCover() {
    const track = playerState.track;
    const rawCover = track?.coverDataUrl || resolveCoverSrc(track?.cover || '');
    if (!rawCover) { showStageToast('У трека нет обложки'); return; }
    const safeBase = `${track.artist || 'track'} - ${track.title || 'cover'}`.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80);
    const extFromMime = (mime) => (String(mime || '').includes('png') ? 'png' : String(mime || '').includes('webp') ? 'webp' : 'jpg');
    if (/^data:image\//i.test(rawCover)) {
      const mime = rawCover.slice(5).split(/[;,]/)[0];
      const a = document.createElement('a');
      a.href = rawCover;
      a.download = `${safeBase}.${extFromMime(mime)}`;
      a.click();
      showStageToast('Обложка сохранена');
      return;
    }
    if (/^blob:/i.test(rawCover)) {
      showStageToast('Скачиваю обложку…');
      try {
        const blob = await fetch(rawCover).then((r) => r.blob());
        const objUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objUrl;
        a.download = `${safeBase}.${extFromMime(blob.type)}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
        showStageToast('Обложка сохранена');
        return;
      } catch {
        showStageToast('Не удалось скачать обложку');
        return;
      }
    }
    showStageToast('Скачиваю обложку…');
    if (/^https:\/\//i.test(rawCover)) {
      try {
        const res = await chrome.runtime.sendMessage({ type: 'VKMS_FETCH_IMAGE_DATAURL', url: rawCover });
        if (res && res.ok && res.dataUrl) {
          const a = document.createElement('a'); a.href = res.dataUrl; a.download = `${safeBase}.${res.ext || 'jpg'}`; a.click();
          showStageToast('Обложка сохранена'); return;
        }
      } catch { /* fallback */ }
    }
    window.open(rawCover, '_blank', 'noopener');
  }

  async function openMiniPlayerPiP() {
    if (!('documentPictureInPicture' in window)) {
      const msg = 'Мини-плеер PiP доступен в Chrome / Edge / Яндексе 116+';
      if (isOpen) showStageToast(msg); else alert(msg);
      return;
    }
    if (pipWindow && !pipWindow.closed) { pipWindow.focus(); return; }
    try {
      pipWindow = await window.documentPictureInPicture.requestWindow({ width: 356, height: 152 });
      const doc = pipWindow.document;
      doc.head.innerHTML = `<style>
        *{box-sizing:border-box;margin:0;padding:0;}
        body{background:#0e0e12;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;height:100vh;display:flex;flex-direction:column;justify-content:space-between;padding:12px 14px;overflow:hidden;user-select:none;}
        .top{display:flex;align-items:center;gap:12px;min-width:0;}
        .cov{width:64px;height:64px;border-radius:10px;background:#1f1f26;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.28);}
        .cov img{width:100%;height:100%;object-fit:cover;}
        .cov svg{width:26px;height:26px;}
        .meta{min-width:0;flex:1;}
        .t{font-size:15px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
        .a{font-size:12px;color:rgba(255,255,255,.65);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px;}
        .ctrl{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:4px;}
        button{border:none;background:transparent;color:rgba(255,255,255,.85);cursor:pointer;width:32px;height:32px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;}
        button:hover{background:rgba(255,255,255,.12);color:#fff;}
        button svg{width:17px;height:17px;}
        .play{background:var(--accent,#1DB954);color:var(--accent-text,#000);width:36px;height:36px;}
        .bar{height:4px;border-radius:99px;background:rgba(255,255,255,.2);overflow:hidden;cursor:pointer;}
        .fill{height:100%;width:0%;background:var(--accent,#1DB954);}
      </style>`;
      doc.body.innerHTML = `
        <div class="top">
          <div class="cov" id="cov">${ICONS.note}</div>
          <div class="meta">
            <div class="t" id="title">Ничего не играет</div>
            <div class="a" id="artist">VK Music Studio</div>
            <div class="ctrl">
              <button id="prev" title="Назад">${ICONS.prev}</button>
              <button id="play" class="play" title="Пауза / Плей">${ICONS.play}</button>
              <button id="next" title="Вперёд">${ICONS.next}</button>
            </div>
          </div>
        </div>
        <div class="bar" id="bar"><div class="fill" id="fill"></div></div>
      `;
      doc.getElementById('prev').onclick = () => sendBridgeCommand('PREV');
      doc.getElementById('play').onclick = () => sendBridgeCommand('PLAY_PAUSE');
      doc.getElementById('next').onclick = () => sendBridgeCommand('NEXT');
      doc.getElementById('bar').onclick = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width > 0) sendBridgeCommand('SEEK', { ratio: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) });
      };
      pipWindow.addEventListener('pagehide', () => { pipWindow = null; });
      updateMiniPlayerPiP();
    } catch { if (isOpen) showStageToast('Не удалось открыть PiP мини-плеер'); }
  }

  function updateMiniPlayerPiP() {
    if (!pipWindow || pipWindow.closed) return;
    const doc = pipWindow.document;
    const accent = getAccent();
    doc.documentElement.style.setProperty('--accent', accent);
    doc.documentElement.style.setProperty('--accent-text', getContrastText(accent));
    const track = playerState.track;
    const titleEl = doc.getElementById('title');
    const artistEl = doc.getElementById('artist');
    const covEl = doc.getElementById('cov');
    const playEl = doc.getElementById('play');
    const fillEl = doc.getElementById('fill');
    if (titleEl) titleEl.textContent = track ? track.title : 'Ничего не играет';
    if (artistEl) artistEl.textContent = track ? track.artist : 'VK Music Studio';
    if (playEl) {
      const pKey = String(Boolean(playerState.isPlaying));
      if (playEl.dataset.playing !== pKey) {
        playEl.dataset.playing = pKey;
        playEl.innerHTML = playerState.isPlaying ? ICONS.pause : ICONS.play;
      }
    }
    if (fillEl) fillEl.style.width = `${(Math.max(0, Math.min(1, playerState.progress)) * 100).toFixed(2)}%`;
    const coverSrc = track?.coverDataUrl || resolveCoverSrc(track?.cover || '');
    if (covEl && covEl.dataset.c !== (coverSrc || '__none__')) {
      covEl.dataset.c = coverSrc || '__none__';
      covEl.innerHTML = coverSrc ? `<img src="${esc(coverSrc)}" alt="">` : ICONS.note;
    }
  }

  function buildStyles() {
    return `
      :host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #fff; -webkit-font-smoothing: antialiased; }
      * { box-sizing: border-box; }

      .stage {
        position: fixed; inset: 0; display: flex; flex-direction: column;
        background: #121212; color: #fff; overflow: hidden;
        font-family: var(--stage-font, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
        --accent: #1DB954; --accent-text: #000; --lyrics-size: 32px; --rate: 1;
        opacity: 0; transform: translateY(18px);
        transition: opacity 0.24s ease, transform 0.26s cubic-bezier(0.2, 0.8, 0.2, 1);
      }
      .stage.open { opacity: 1; transform: translateY(0); }

      .backdrop { position: absolute; inset: 0; bottom: 88px; background: linear-gradient(180deg, #2d3748 0%, #171d27 58%, #121212 100%); transition: background 0.7s ease; z-index: 0; overflow: hidden; }
      .stage[data-skin="youtube"] .backdrop { background: #030303 !important; }
      .stage[data-skin="tidal"] .backdrop { background: #000000 !important; }
      .stage[data-skin="soundcloud"] .backdrop { background: linear-gradient(180deg, #1b1512 0%, #111113 70%, #0d0d0f 100%) !important; }
      .backdrop-blur { position: absolute; inset: -60px; background-size: cover; background-position: center; filter: blur(74px) saturate(145%) brightness(0.42); opacity: 0; transition: opacity 0.55s ease, background-image 0.55s ease; pointer-events: none; }
      .backdrop-blur.visible { opacity: 0.92; }
      .stage[data-skin="apple"] .backdrop-blur { opacity: 0.95 !important; filter: blur(90px) saturate(180%) brightness(0.50); animation: vkms-mesh 18s ease-in-out infinite alternate; }
      @keyframes vkms-mesh { 0% { transform: scale(1.08) translate(-2%, -2%); } 100% { transform: scale(1.22) translate(2%, 2%); } }
      .backdrop-vignette { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0.10) 0%, rgba(0,0,0,0.22) 60%, rgba(14,14,16,0.90) 100%); pointer-events: none; }

      /* Topbar (ZERO duplicate buttons with bottom bar!) */
      .topbar {
        position: relative; z-index: 3; height: 56px; padding: 0 20px;
        display: flex; align-items: center; justify-content: space-between; flex-shrink: 0;
        background: linear-gradient(180deg, rgba(0,0,0,0.46) 0%, rgba(0,0,0,0) 100%); gap: 12px;
        transition: opacity 0.35s ease, transform 0.35s ease;
      }
      .stage.chrome-idle .topbar { opacity: 0; transform: translateY(-100%); }
      .stage.chrome-idle .player-bar { opacity: 0.22; }
      .player-bar { transition: opacity 0.35s ease; }
      .topbar:hover, .player-bar:hover { opacity: 1 !important; transform: none !important; }
      .topbar-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .topbar-title { font-size: 14px; font-weight: 700; color: rgba(255,255,255,0.92); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 38vw; }
      .skin-chip { font-size: 10px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; padding: 3px 8px; border-radius: 99px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14); color: var(--accent); display: none; }
      .stage[data-skin="tidal"] .skin-chip { display: inline-flex; }
      .topbar-actions { display: flex; align-items: center; gap: 5px; }
      .top-pill { height: 30px; padding: 0 11px; border: 1px solid rgba(255,255,255,0.14); border-radius: 999px; background: rgba(255,255,255,0.06); color: rgba(255,255,255,0.85); font: 600 11px/1 inherit; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; white-space: nowrap; }
      .top-pill svg { width: 13px; height: 13px; }
      .top-pill:hover { background: rgba(255,255,255,0.15); color: #fff; }
      .top-pill.active { border-color: var(--accent); color: var(--accent); background: rgba(0,0,0,0.34); }

      .icon-btn { width: 34px; height: 34px; border: none; border-radius: 50%; background: transparent; color: rgba(255,255,255,0.72); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; position: relative; transition: color 0.15s, background-color 0.15s, transform 0.1s; padding: 0; }
      .icon-btn svg { width: 18px; height: 18px; }
      .icon-btn:hover { color: #fff; background: rgba(255,255,255,0.10); }
      .icon-btn:active { transform: scale(0.94); }
      .icon-btn.active {
        color: var(--accent);
        background: rgba(255, 255, 255, 0.12);
        box-shadow: inset 0 0 0 1px var(--accent);
      }
      .icon-btn.active::after { content: ""; position: absolute; bottom: 3px; left: 50%; transform: translateX(-50%); width: 4px; height: 4px; border-radius: 50%; background: var(--accent); }

      /* Main */
      .main { position: relative; z-index: 1; flex: 1; overflow-y: auto; overflow-x: hidden; padding: 8px 28px 40px; margin-bottom: 88px; scroll-behavior: smooth; }
      .main::-webkit-scrollbar { width: 10px; }
      .main::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.18); border-radius: 99px; border: 3px solid transparent; background-clip: padding-box; }

      /* Centered cover (Spotify / Yandex / Tidal) */
      .cover-view { min-height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px; }
      .art-stage { position: relative; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
      .art-wrap { position: relative; z-index: 2; width: clamp(240px, 46vh, 440px); height: clamp(240px, 46vh, 440px); border-radius: 12px; overflow: hidden; background: linear-gradient(145deg, #282828, #181818); box-shadow: 0 26px 70px rgba(0,0,0,0.58), 0 6px 20px rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center; transition: transform 0.38s cubic-bezier(0.2, 0.8, 0.2, 1); }
      .art-wrap.paused { transform: scale(0.965); }
      .art-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .art-placeholder { width: 34%; height: 34%; color: rgba(255,255,255,0.22); }

      .yandex-aura { display: none; position: absolute; inset: -34px; border-radius: 50%; z-index: 0; pointer-events: none; background: radial-gradient(circle, rgba(255,204,0,0.34) 0%, rgba(255,140,0,0.16) 42%, transparent 72%); filter: blur(22px); animation: vkms-wave-pulse 2.8s ease-in-out infinite; }
      .stage[data-skin="yandex"] .yandex-aura { display: block; }
      .stage[data-skin="yandex"] .yandex-aura.paused { animation-play-state: paused; opacity: 0.35; }
      .stage[data-skin="yandex"] .art-wrap { border-radius: 20px; border: 1px solid rgba(255,204,0,0.22); }
      @keyframes vkms-wave-pulse { 0%, 100% { transform: scale(0.94); opacity: 0.65; } 50% { transform: scale(1.12); opacity: 1; } }

      .stage[data-skin="tidal"] .art-wrap { border-radius: 4px; border: 1px solid rgba(255,255,255,0.16); box-shadow: 0 24px 80px rgba(0,255,255,0.08); }

      .vinyl-disc { display: none; position: absolute; z-index: 1; width: clamp(228px, 44vh, 420px); height: clamp(228px, 44vh, 420px); border-radius: 50%; background: radial-gradient(circle at center, rgba(255,255,255,0.16) 0%, transparent 18%), repeating-radial-gradient(circle at center, #0e0e10 0px, #0e0e10 2px, #1c1c20 3px, #0b0b0d 4px); box-shadow: 0 22px 60px rgba(0,0,0,0.68); transform: translateX(34%); align-items: center; justify-content: center; animation: vkms-spin 12s linear infinite; }
      .vinyl-label { width: 34%; height: 34%; border-radius: 50%; background: var(--accent); background-size: cover; background-position: center; border: 3px solid #121214; display: flex; align-items: center; justify-content: center; }
      .vinyl-hole { width: 16%; height: 16%; border-radius: 50%; background: #0d0d10; border: 2px solid rgba(255,255,255,0.2); }
      @keyframes vkms-spin { from { transform: translateX(34%) rotate(0deg); } to { transform: translateX(34%) rotate(360deg); } }
      .cover-view.style-vinyl .art-stage { padding-right: clamp(72px, 14vh, 140px); }
      .cover-view.style-vinyl .vinyl-disc { display: flex; }
      .cover-view.style-vinyl .vinyl-disc.paused { animation-play-state: paused; }
      .cover-view.style-vinyl .art-wrap { transform: none; border-radius: 8px; }

      .cinema-caption { display: none; text-align: center; max-width: 720px; }
      .cinema-title { font-size: clamp(24px, 3.6vw, 38px); font-weight: 900; letter-spacing: -0.03em; color: #fff; }
      .cinema-artist { font-size: clamp(15px, 1.8vw, 20px); font-weight: 600; color: rgba(255,255,255,0.74); margin-top: 6px; }
      .cover-view.style-cinema .art-wrap { width: clamp(290px, 55vh, 520px); height: clamp(290px, 55vh, 520px); border-radius: 16px; }
      .cover-view.style-cinema .cinema-caption { display: block; }
      .cover-view.style-cinema .cards-row { display: none; }

      /* SoundCloud Hero Waveform */
      .sc-hero { display: none; width: 100%; max-width: 980px; padding: 28px; border-radius: 14px; background: linear-gradient(135deg, rgba(34,26,22,0.92), rgba(18,18,22,0.92)); border: 1px solid rgba(255,85,0,0.22); box-shadow: 0 24px 60px rgba(0,0,0,0.5); grid-template-columns: 1fr 240px; gap: 28px; align-items: center; }
      .stage[data-skin="soundcloud"] .cover-view .art-stage, .stage[data-skin="soundcloud"] .cover-view .cinema-caption { display: none; }
      .stage[data-skin="soundcloud"] .sc-hero { display: grid; }
      .sc-left { display: flex; flex-direction: column; gap: 22px; min-width: 0; }
      .sc-head { display: flex; align-items: flex-start; gap: 16px; }
      .sc-play { width: 58px; height: 58px; border: none; border-radius: 50%; flex-shrink: 0; background: #FF5500; color: #fff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 8px 24px rgba(255,85,0,0.4); }
      .sc-play svg { width: 24px; height: 24px; }
      .sc-badges { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; min-width: 0; }
      .sc-artist { background: rgba(0,0,0,0.85); color: rgba(255,255,255,0.82); padding: 4px 10px; font-size: 14px; font-weight: 600; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .sc-title { background: rgba(0,0,0,0.85); color: #fff; padding: 6px 12px; font-size: 24px; font-weight: 800; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .sc-cover { width: 240px; height: 240px; border-radius: 6px; overflow: hidden; background: #1e1e22; display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,0.22); }
      .sc-cover img { width: 100%; height: 100%; object-fit: cover; }
      .sc-wave-wrap { position: relative; height: 112px; cursor: pointer; display: flex; flex-direction: column; justify-content: center; touch-action: none; }
      .sc-wave-top { display: flex; align-items: flex-end; gap: 2px; height: 76px; }
      .sc-wave-bot { display: flex; align-items: flex-start; gap: 2px; height: 26px; opacity: 0.32; }
      .sc-bar { flex: 1; background: rgba(255,255,255,0.34); border-radius: 1px; }
      .sc-bar.played { background: #FF5500; }
      .sc-times { display: flex; justify-content: space-between; font-size: 11px; color: rgba(255,255,255,0.65); font-variant-numeric: tabular-nums; margin-top: 6px; }
      @media (max-width: 780px) { .sc-hero { grid-template-columns: 1fr; } .sc-cover { width: 180px; height: 180px; margin: 0 auto; } }

      /* Split Screen (YouTube Music / Apple Music) */
      .split-view { display: none; height: 100%; max-width: 1240px; margin: 0 auto; grid-template-columns: minmax(280px, 1fr) minmax(340px, 1.15fr); gap: 42px; align-items: center; padding: 8px 8px 16px; }
      .stage[data-skin="youtube"] .split-view, .stage[data-skin="apple"] .split-view { display: grid; }
      .stage[data-skin="youtube"] .cover-view, .stage[data-skin="apple"] .cover-view { display: none; }
      @media (max-width: 860px) { .split-view { grid-template-columns: 1fr; height: auto; gap: 24px; } }
      .split-left { display: flex; flex-direction: column; align-items: center; gap: 18px; }
      .split-art { width: clamp(240px, 50vh, 460px); height: clamp(240px, 50vh, 460px); border-radius: 12px; overflow: hidden; background: #1a1a1d; box-shadow: 0 28px 72px rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,0.2); transition: transform 0.35s ease; }
      .stage[data-skin="apple"] .split-art { border-radius: 18px; }
      .stage[data-skin="youtube"] .split-art { border-radius: 6px; }
      .split-art.paused { transform: scale(0.95); }
      .split-art img { width: 100%; height: 100%; object-fit: cover; }
      .split-meta { text-align: center; max-width: 440px; }
      .split-title { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; }
      .split-artist { font-size: 14px; color: rgba(255,255,255,0.72); margin-top: 4px; }
      .split-right { height: min(68vh, 620px); display: flex; flex-direction: column; min-width: 0; border-radius: 14px; overflow: hidden; }
      .stage[data-skin="youtube"] .split-right { background: rgba(16,16,18,0.86); border: 1px solid rgba(255,255,255,0.08); }
      .split-tabs { display: grid; grid-template-columns: repeat(3, 1fr); border-bottom: 1px solid rgba(255,255,255,0.10); flex-shrink: 0; }
      .stage[data-skin="apple"] .split-tabs { grid-template-columns: repeat(2, 1fr); border-bottom-color: rgba(255,255,255,0.14); }
      .split-tab { border: none; background: transparent; color: rgba(255,255,255,0.58); font: 700 12px/1 inherit; letter-spacing: 0.05em; text-transform: uppercase; padding: 15px 8px; cursor: pointer; border-bottom: 2px solid transparent; }
      .split-tab:hover { color: #fff; }
      .split-tab.active { color: #fff; border-bottom-color: var(--accent); }
      .split-pane { flex: 1; overflow-y: auto; overflow-x: hidden !important; padding: 14px 26px 14px 16px; scroll-behavior: smooth; }
      .split-pane::-webkit-scrollbar { width: 5px; height: 0 !important; }
      .split-pane::-webkit-scrollbar-corner { background: transparent !important; }
      .split-pane::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 99px; }
      .stage[data-skin="apple"] .split-pane .lyrics-line { font-size: clamp(22px, 2.5vw, 32px); color: rgba(255,255,255,0.44); filter: blur(1.1px); }
      .stage[data-skin="apple"] .split-pane .lyrics-line.active { color: #fff; filter: blur(0); transform: scale(1.03); }
      .stage[data-skin="apple"] .split-pane .lyrics-line:hover { filter: blur(0); color: rgba(255,255,255,0.92); }
      .stage[data-skin="youtube"] .split-pane .lyrics-line { font-size: 20px; margin: 8px 0; }

      /* Cards */
      .cards-row { width: 100%; max-width: 920px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 4px; }
      @media (max-width: 760px) { .cards-row { grid-template-columns: 1fr; } .top-pill .pill-lbl { display: none; } .cover-view.style-vinyl .art-stage { padding-right: 0; } .cover-view.style-vinyl .vinyl-disc { display: none; } }
      .card { background: rgba(24, 24, 26, 0.82); border: 1px solid rgba(255,255,255,0.07); border-radius: 12px; padding: 18px 20px; backdrop-filter: blur(18px); min-height: 148px; }
      .card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
      .card-title { font-size: 18px; font-weight: 800; letter-spacing: -0.02em; color: #fff; }
      .card-link { border: none; background: transparent; color: rgba(255,255,255,0.72); font-size: 13px; font-weight: 700; cursor: pointer; padding: 4px 8px; border-radius: 6px; }
      .card-link:hover { color: #fff; background: rgba(255,255,255,0.08); }
      .info-grid { display: flex; flex-direction: column; gap: 8px; }
      .info-track-name { font-size: 16px; font-weight: 700; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .info-artist { font-size: 14px; color: rgba(255,255,255,0.76); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .info-meta { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 6px; align-items: center; }
      .pill { font-size: 12px; color: rgba(255,255,255,0.8); background: rgba(255,255,255,0.08); padding: 4px 10px; border-radius: 999px; display: inline-flex; align-items: center; }
      .mini-action { border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.06); color: rgba(255,255,255,0.9); border-radius: 999px; padding: 4px 10px; font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 5px; }
      .mini-action svg { width: 13px; height: 13px; }
      .mini-action:hover { background: rgba(255,255,255,0.15); color: #fff; }

      .mini-queue { display: flex; flex-direction: column; gap: 4px; }
      .q-row { display: flex; align-items: center; gap: 11px; padding: 6px 8px; border-radius: 8px; cursor: pointer; border: none; background: transparent; color: inherit; text-align: left; width: 100%; }
      .q-row:hover { background: rgba(255,255,255,0.09); }
      .q-row.current { background: rgba(255,255,255,0.10); }
      .q-row.current .q-title { color: var(--accent); }
      .q-thumb { width: 40px; height: 40px; border-radius: 6px; overflow: hidden; background: rgba(255,255,255,0.08); display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: rgba(255,255,255,0.35); }
      .q-thumb img { width: 100%; height: 100%; object-fit: cover; }
      .q-thumb svg { width: 18px; height: 18px; }
      .q-text { min-width: 0; flex: 1; }
      .q-title { font-size: 14px; font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .q-artist { font-size: 12px; color: rgba(255,255,255,0.62); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
      .q-dur { font-size: 12px; color: rgba(255,255,255,0.5); font-variant-numeric: tabular-nums; flex-shrink: 0; }
      .q-empty { font-size: 13px; color: rgba(255,255,255,0.55); padding: 10px 0; }

      /* Lyrics View */
      .lyrics-view { max-width: 920px; margin: 0 auto; padding: 18px 24px 80px 16px; overflow-x: hidden; }
      .lyrics-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; gap: 12px; }
      .lyrics-head-right { display: flex; align-items: center; gap: 8px; }
      .lyrics-source { font-size: 12px; font-weight: 600; color: rgba(255,255,255,0.65); background: rgba(0,0,0,0.28); padding: 5px 11px; border-radius: 999px; }
      .lyrics-body { overflow-x: hidden; }
      .lyrics-line { font-size: var(--lyrics-size, 32px); font-weight: 800; line-height: 1.38; letter-spacing: -0.02em; margin: 10px 0; padding: 4px 12px 4px 8px; border-radius: 8px; color: rgba(255,255,255,0.68); transform-origin: left center; transition: color 0.22s ease, opacity 0.22s ease, transform 0.22s ease, filter 0.22s ease; word-break: break-word; overflow-wrap: anywhere; }
      .lyrics-line.synced { cursor: pointer; }
      .lyrics-line.synced:hover { color: #fff; background: rgba(255,255,255,0.06); }
      .lyrics-line.past { color: rgba(255,255,255,0.38); }
      .lyrics-line.active { color: #fff; transform: scale(1.022); }
      .lyrics-line.blank { height: 18px; margin: 0; padding: 0; }
      .lyrics-state { min-height: 34vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; color: rgba(255,255,255,0.78); }
      .lyrics-state h3 { margin: 0; font-size: 22px; font-weight: 800; color: #fff; }
      .shimmer { width: 100%; max-width: 680px; display: flex; flex-direction: column; gap: 16px; padding-top: 18px; }
      .shimmer-line { height: 24px; border-radius: 8px; background: linear-gradient(90deg, rgba(255,255,255,0.08) 25%, rgba(255,255,255,0.18) 50%, rgba(255,255,255,0.08) 75%); background-size: 200% 100%; animation: vkms-shimmer 1.3s infinite linear; }
      @keyframes vkms-shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
      .action-pill { border: 1px solid rgba(255,255,255,0.26); background: rgba(255,255,255,0.10); color: #fff; font-size: 13px; font-weight: 700; padding: 9px 18px; border-radius: 999px; cursor: pointer; }

      /* Queue + History View */
      .queue-view { max-width: 820px; margin: 0 auto; padding: 12px 0 40px; }
      .queue-heading { font-size: 26px; font-weight: 800; margin: 0 0 14px; }
      .q-search { width: 100%; padding: 10px 14px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.07); color: #fff; font: 500 13px/1.2 inherit; margin-bottom: 10px; outline: none; }
      .q-search::placeholder { color: rgba(255,255,255,0.48); }
      .q-search:focus { border-color: var(--accent); background: rgba(255,255,255,0.10); }
      .queue-sub { font-size: 12px; font-weight: 700; color: rgba(255,255,255,0.6); text-transform: uppercase; letter-spacing: 0.05em; margin: 20px 0 8px; }

      /* Compact Centered Music-Reactive Canvas Visualizer */
      .visualizer { position: fixed; left: 50%; transform: translateX(-50%); bottom: 90px; width: min(460px, 82vw); height: 38px; display: none; pointer-events: none; z-index: 4; }
      .visualizer.visible { display: block; }
      .vis-canvas { width: 100%; height: 100%; display: block; }

      /* Bottom Player Bar */
      .player-bar { position: fixed; left: 0; right: 0; bottom: 0; height: 88px; background: #000000; border-top: 1px solid rgba(255,255,255,0.06); padding: 0 18px; display: grid; grid-template-columns: minmax(200px, 1fr) minmax(300px, 1.8fr) minmax(220px, 1fr); align-items: center; gap: 16px; z-index: 5; }
      .stage[data-skin="youtube"] .player-bar { background: #141414; border-top-color: transparent; }
      .yt-top-progress { display: none; position: fixed; left: 0; right: 0; bottom: 88px; height: 3px; background: rgba(255,255,255,0.18); z-index: 6; cursor: pointer; }
      .yt-top-fill { height: 100%; width: 0%; background: #FF0033; }
      .stage[data-skin="youtube"] .yt-top-progress { display: block; }
      @media (max-width: 780px) { .player-bar { grid-template-columns: 1fr 1.2fr; } .bar-right { display: none !important; } }

      .bar-left { display: flex; align-items: center; gap: 13px; min-width: 0; }
      .mini-art { width: 56px; height: 56px; border-radius: 6px; overflow: hidden; background: #1a1a1a; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,0.28); cursor: pointer; }
      .mini-art img { width: 100%; height: 100%; object-fit: cover; }
      .mini-art svg { width: 22px; height: 22px; }
      .bar-meta { min-width: 0; }
      .bar-title { font-size: 14px; font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .bar-artist { font-size: 12px; color: rgba(255,255,255,0.66); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 3px; }
      .like-btn { width: 30px; height: 30px; border: none; background: transparent; color: rgba(255,255,255,0.65); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; border-radius: 50%; flex-shrink: 0; padding: 0; }
      .like-btn svg { width: 19px; height: 19px; }
      .like-btn:hover { color: #fff; }
      .like-btn.liked { color: var(--accent); }

      .bar-center { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%; }
      .controls { display: flex; align-items: center; justify-content: center; gap: 8px; }
      .play-btn { width: 38px; height: 38px; border: none; border-radius: 50%; background: #ffffff; color: #000000; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; }
      .stage[data-skin="yandex"] .play-btn { background: #FFCC00; color: #000; }
      .stage[data-skin="soundcloud"] .play-btn { background: #FF5500; color: #fff; }
      .play-btn:hover { transform: scale(1.07); }
      .play-btn svg { width: 17px; height: 17px; }
      .ab-btn { height: 26px; padding: 0 7px; border: 1px solid rgba(255,255,255,0.16); border-radius: 6px; background: transparent; color: rgba(255,255,255,0.68); font: 700 10px/1 inherit; cursor: pointer; }
      .ab-btn.active { border-color: var(--accent); color: var(--accent); background: rgba(0,0,0,0.35); }

      .progress-row { width: 100%; max-width: 600px; display: flex; align-items: center; gap: 10px; }
      .time-lbl { font-size: 11px; color: rgba(255,255,255,0.62); font-variant-numeric: tabular-nums; min-width: 34px; text-align: center; }
      .slider-hit { flex: 1; height: 16px; display: flex; align-items: center; cursor: pointer; touch-action: none; }
      .slider-track { position: relative; width: 100%; height: 4px; border-radius: 99px; background: rgba(255,255,255,0.28); }
      .ab-range { position: absolute; top: 0; bottom: 0; border-radius: 99px; background: var(--accent); opacity: 0.45; pointer-events: none; display: none; }
      .slider-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0%; border-radius: 99px; background: #ffffff; }
      .slider-thumb { position: absolute; top: 50%; left: 0%; width: 12px; height: 12px; border-radius: 50%; background: #fff; transform: translate(-50%, -50%) scale(0); transition: transform 0.12s ease; }
      .slider-hit:hover .slider-fill, .slider-hit.dragging .slider-fill { background: var(--accent); }
      .slider-hit:hover .slider-thumb, .slider-hit.dragging .slider-thumb { transform: translate(-50%, -50%) scale(1); }

      .bar-right { display: flex; align-items: center; justify-content: flex-end; gap: 4px; }
      .vol-wrap { width: 92px; display: flex; align-items: center; }

      .stage-toast { position: fixed; top: 64px; left: 50%; transform: translateX(-50%) translateY(-8px); background: rgba(18, 18, 22, 0.94); border: 1px solid rgba(255,255,255,0.16); color: #fff; padding: 8px 16px; border-radius: 999px; font-size: 12px; font-weight: 600; box-shadow: 0 10px 30px rgba(0,0,0,0.5); opacity: 0; pointer-events: none; transition: opacity 0.2s, transform 0.2s; z-index: 12; }
      .stage-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

      /* Keyboard Shortcuts Cheat-sheet (?) */
      .help-modal { position: fixed; inset: 0; z-index: 20; background: rgba(0,0,0,0.68); backdrop-filter: blur(8px); display: none; align-items: center; justify-content: center; padding: 20px; }
      .help-modal.open { display: flex; }
      .help-card { width: min(440px, 100%); background: #16161b; border: 1px solid rgba(255,255,255,0.14); border-radius: 16px; padding: 20px 22px; box-shadow: 0 24px 60px rgba(0,0,0,0.6); }
      .help-card h3 { margin: 0 0 14px; font-size: 17px; font-weight: 800; display: flex; justify-content: space-between; align-items: center; }
      .help-grid { display: grid; grid-template-columns: auto 1fr; gap: 8px 14px; font-size: 13px; align-items: center; }
      .kbd { font: 700 11px/1 ui-monospace, Consolas, monospace; background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.18); border-radius: 6px; padding: 5px 8px; text-align: center; color: #fff; }

      .hidden { display: none !important; }
    `;
  }

  function stopVisCanvas() {
    if (visCanvasRaf) {
      cancelAnimationFrame(visCanvasRaf);
      visCanvasRaf = 0;
    }
  }

  function renderVisualizerFrame() {
    const cfg = window.VKMS.store?.get();
    const show = Boolean(isOpen && cfg?.stage?.visualizer && els.visCanvas);
    if (!show) {
      visCanvasRaf = 0;
      return;
    }
    visCanvasRaf = requestAnimationFrame(renderVisualizerFrame);

    const canvas = els.visCanvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || Math.min(460, window.innerWidth * 0.82);
    const h = canvas.clientHeight || 38;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const accent = getAccent();
    const rgb = window.VKMS.colorUtils?.hexToRgb?.(accent) || { r: 29, g: 185, b: 84 };
    const n = SPECTRUM_BAR_COUNT;
    const gap = Math.max(4, Math.min(8, (w * 0.45) / n));
    const barW = Math.max(3, Math.min(6, (w - gap * (n - 1)) / n));
    const totalW = n * barW + (n - 1) * gap;
    const startX = (w - totalW) / 2;

    const hasRealFft = performance.now() - lastLiveSpectrumAt < 1200 && liveSpectrumActive;
    const seedNum = (playerState.track?.id || 17) % 97;
    const tSec = (playerState.currentTime || performance.now() / 1000) * (playerState.playbackRate || 1);

    for (let i = 0; i < n; i++) {
      let target = 0;
      if (playerState.isPlaying) {
        if (hasRealFft) {
          target = (liveBands[i] || 0) / 255;
        } else {
          // Playback-synced multi-harmonic fallback when cross-origin CORS blocks Web Audio FFT
          const norm = i / Math.max(1, n - 1);
          const bassPulse = Math.pow(Math.abs(Math.sin(tSec * 3.15 + seedNum * 0.1)), 2.2) * (1 - norm * 0.85);
          const midWave = (0.5 + 0.5 * Math.sin(tSec * 5.2 + i * 0.48 + seedNum)) * Math.sin(norm * Math.PI);
          const treble = (0.5 + 0.5 * Math.sin(tSec * 9.8 + i * 1.15)) * (0.2 + norm * 0.45);
          target = Math.max(0.08, Math.min(0.95, bassPulse * 0.52 + midWave * 0.36 + treble * 0.18));
        }
      }
      // Fast attack, smooth decay
      if (target > displayBands[i]) displayBands[i] += (target - displayBands[i]) * 0.48;
      else displayBands[i] += (target - displayBands[i]) * 0.14;

      const val = Math.max(0, Math.min(1, displayBands[i]));
      if (val > peakCaps[i]) peakCaps[i] = val;
      else peakCaps[i] = Math.max(0, peakCaps[i] - 0.012);

      const x = startX + i * (barW + gap);
      const barH = Math.max(val > 0.01 ? 2 : 0, val * (h - 6));
      if (barH > 0) {
        const y = h - barH;
        const grad = ctx.createLinearGradient(0, y, 0, h);
        grad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.92)`);
        grad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.12)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        const r = Math.min(barW / 2, 4, barH / 2);
        ctx.moveTo(x, h);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.lineTo(x + barW - r, y);
        ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
        ctx.lineTo(x + barW, h);
        ctx.closePath();
        ctx.fill();
      }

      // Gravity peak-hold cap
      if (peakCaps[i] > 0.05) {
        const capY = h - peakCaps[i] * (h - 6) - 2;
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.85, peakCaps[i] + 0.15)})`;
        ctx.fillRect(x, Math.max(0, capY), barW, 2);
      }
    }
  }

  function syncVisualizerState() {
    const cfg = window.VKMS.store?.get();
    const active = Boolean(isOpen && cfg?.stage?.visualizer);
    if (active !== lastVisBridgeActive) {
      lastVisBridgeActive = active;
      sendBridgeCommand('SET_VISUALIZER_ACTIVE', { active });
    }
    if (active) {
      if (!visCanvasRaf) visCanvasRaf = requestAnimationFrame(renderVisualizerFrame);
    } else {
      stopVisCanvas();
      liveSpectrumActive = false;
      liveBands.fill(0);
      displayBands.fill(0);
      peakCaps.fill(0);
      if (els.visCanvas) {
        const ctx = els.visCanvas.getContext('2d');
        ctx?.clearRect(0, 0, els.visCanvas.width, els.visCanvas.height);
      }
    }
  }

  function updateSpectrum(payload) {
    if (!payload || !Array.isArray(payload.bands)) return;
    liveSpectrumActive = Boolean(payload.live);
    if (liveSpectrumActive) lastLiveSpectrumAt = performance.now();
    for (let i = 0; i < SPECTRUM_BAR_COUNT; i++) {
      liveBands[i] = Number(payload.bands[i]) || 0;
    }
  }

  function handleLikeResult(payload) {
    if (!payload) return;
    if (!payload.ok) {
      showStageToast('Откройте вкладку «Музыка» для добавления трека');
    } else {
      showStageToast(payload.isLiked ? 'Добавлено в Мою музыку' : 'Удалено из Моей музыки');
    }
  }

  function ensureDom() {
    if (host) return;
    host = document.createElement('div');
    host.id = HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483640;display:none;';
    shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = buildStyles();

    const stage = document.createElement('div');
    stage.className = 'stage';
    stage.setAttribute('data-skin', getStageSkin());
    stage.innerHTML = `
      <div class="backdrop">
        <div class="backdrop-blur"></div>
        <div class="backdrop-vignette"></div>
      </div>

      <header class="topbar">
        <div class="topbar-left">
          <div class="topbar-title">VK Music Studio</div>
          <span class="skin-chip">MAX · HI-FI</span>
        </div>
        <div class="topbar-actions">
          <button class="top-pill" data-act="cycle-skin" title="Сменить стиль плеера">${ICONS.palette}<span class="pill-lbl">Spotify</span></button>
          <button class="top-pill" data-act="cycle-style" title="Вид обложки (Классика / Винил / Кино)">${ICONS.disc}<span class="pill-lbl">Классика</span></button>
          <button class="top-pill" data-act="cycle-sleep" title="Таймер сна">${ICONS.moon}<span class="pill-lbl">Сон</span></button>
          <button class="icon-btn" data-act="toggle-vis" title="Визуализатор (V)">${ICONS.wave}</button>
          <button class="icon-btn" data-act="toggle-autohide" title="Авто-скрытие панели в покое">${ICONS.eyeOff}</button>
          <button class="icon-btn" data-act="open-pip" title="Мини-плеер поверх окон (PiP)">${ICONS.pip}</button>
          <button class="icon-btn" data-act="open-settings" title="Настройки">${ICONS.sliders}</button>
          <button class="icon-btn" data-act="close" title="Закрыть (Esc)">${ICONS.close}</button>
        </div>
      </header>

      <div class="stage-toast"></div>

      <main class="main">
        <section class="cover-view style-classic">
          <div class="art-stage">
            <div class="yandex-aura"></div>
            <div class="art-wrap"><div class="art-placeholder">${ICONS.note}</div></div>
            <div class="vinyl-disc"><div class="vinyl-label"><div class="vinyl-hole"></div></div></div>
          </div>

          <div class="cinema-caption">
            <div class="cinema-title"></div>
            <div class="cinema-artist"></div>
          </div>

          <div class="sc-hero">
            <div class="sc-left">
              <div class="sc-head">
                <button class="sc-play" data-act="play">${ICONS.play}</button>
                <div class="sc-badges">
                  <div class="sc-artist" data-role="sc-artist">Исполнитель</div>
                  <div class="sc-title" data-role="sc-title">Название трека</div>
                </div>
              </div>
              <div>
                <div class="sc-wave-wrap" data-role="sc-wave">
                  <div class="sc-wave-top" data-role="sc-wave-top"></div>
                  <div class="sc-wave-bot" data-role="sc-wave-bot"></div>
                </div>
                <div class="sc-times"><span data-role="sc-cur">0:00</span><span data-role="sc-dur">0:00</span></div>
              </div>
            </div>
            <div class="sc-cover" data-role="sc-cover">${ICONS.note}</div>
          </div>

          <div class="cards-row">
            <div class="card card-info">
              <div class="card-head">
                <div class="card-title">Сведения</div>
                <button class="card-link" data-act="view-lyrics">Текст песни</button>
              </div>
              <div class="info-grid" data-role="info-grid"></div>
            </div>
            <div class="card card-queue">
              <div class="card-head">
                <div class="card-title">Далее в очереди</div>
                <button class="card-link" data-act="view-queue">Показать очередь</button>
              </div>
              <div class="mini-queue" data-role="mini-queue"></div>
            </div>
          </div>
        </section>

        <section class="split-view">
          <div class="split-left">
            <div class="split-art" data-role="split-art">${ICONS.note}</div>
            <div class="split-meta">
              <div class="split-title" data-role="split-title">Ничего не играет</div>
              <div class="split-artist" data-role="split-artist">ВК Музыка</div>
            </div>
          </div>
          <div class="split-right">
            <div class="split-tabs" data-role="split-tabs"></div>
            <div class="split-pane" data-role="split-pane"></div>
          </div>
        </section>

        <section class="lyrics-view hidden">
          <div class="lyrics-head">
            <button class="card-link" data-act="view-cover">← К обложке</button>
            <div class="lyrics-head-right">
              <button class="mini-action" data-act="copy-lyrics">${ICONS.copy}<span>Копировать текст</span></button>
            </div>
          </div>
          <div class="lyrics-body" data-role="lyrics-body"></div>
        </section>

        <section class="queue-view hidden">
          <div class="lyrics-head">
            <button class="card-link" data-act="view-cover">← К обложке</button>
            <span class="lyrics-source" data-role="queue-count"></span>
          </div>
          <h2 class="queue-heading">Очередь и история</h2>
          <input class="q-search" type="search" data-role="queue-search" placeholder="Поиск в очереди…" autocomplete="off" />
          <div class="queue-sub">Сейчас играет</div>
          <div data-role="queue-current"></div>
          <div class="queue-sub">Далее в очереди</div>
          <div data-role="queue-list"></div>
          <div class="queue-sub">Недавно играли</div>
          <div data-role="queue-recent"></div>
        </section>
      </main>

      <div class="visualizer" data-role="visualizer"><canvas class="vis-canvas" data-role="vis-canvas"></canvas></div>
      <div class="yt-top-progress" data-role="yt-progress"><div class="yt-top-fill" data-role="yt-fill"></div></div>

      <footer class="player-bar">
        <div class="bar-left">
          <div class="mini-art" data-act="view-cover">${ICONS.note}</div>
          <div class="bar-meta">
            <div class="bar-title">Ничего не играет</div>
            <div class="bar-artist">Включите трек в ВК Музыке</div>
          </div>
          <button class="like-btn" data-act="like" title="Добавить / удалить">${ICONS.plus}</button>
        </div>

        <div class="bar-center">
          <div class="controls">
            <button class="icon-btn" data-act="shuffle" title="Перемешать (S)">${ICONS.shuffle}</button>
            <button class="icon-btn" data-act="prev" title="Предыдущий трек">${ICONS.prev}</button>
            <button class="play-btn" data-act="play" title="Пауза / Воспроизвести (Space)">${ICONS.play}</button>
            <button class="icon-btn" data-act="next" title="Следующий трек">${ICONS.next}</button>
            <button class="icon-btn" data-act="repeat" title="Повтор трека (R)">${ICONS.repeat}</button>
            <button class="ab-btn" data-act="cycle-ab" title="Повтор фрагмента A→B (A)">A-B</button>
          </div>
          <div class="progress-row">
            <span class="time-lbl" data-role="time-cur">0:00</span>
            <div class="slider-hit" data-role="seek-slider">
              <div class="slider-track">
                <div class="ab-range" data-role="ab-range"></div>
                <div class="slider-fill" data-role="seek-fill"></div>
                <div class="slider-thumb" data-role="seek-thumb"></div>
              </div>
            </div>
            <span class="time-lbl" data-role="time-dur">0:00</span>
          </div>
        </div>

        <div class="bar-right">
          <button class="icon-btn" data-act="view-lyrics" title="Текст песни (L)">${ICONS.mic}</button>
          <button class="icon-btn" data-act="view-queue" title="Очередь и история (Q)">${ICONS.queue}</button>
          <button class="icon-btn" data-act="toggle-blur" title="Размытая обложка на фоне (B)">${ICONS.blur}</button>
          <button class="icon-btn" data-act="mute" title="Без звука (M)">${ICONS.volHigh}</button>
          <div class="vol-wrap">
            <div class="slider-hit" data-role="vol-slider">
              <div class="slider-track">
                <div class="slider-fill" data-role="vol-fill"></div>
                <div class="slider-thumb" data-role="vol-thumb"></div>
              </div>
            </div>
          </div>
          <button class="icon-btn" data-act="fullscreen" title="Полный экран браузера (F)">${ICONS.fullscreen}</button>
        </div>
      </footer>

      <div class="help-modal" data-role="help-modal">
        <div class="help-card">
          <h3><span>Горячие клавиши</span><button class="icon-btn" data-act="close-help">${ICONS.close}</button></h3>
          <div class="help-grid">
            <span class="kbd">Space</span><span>Пауза / Воспроизведение</span>
            <span class="kbd">← / →</span><span>Перемотка ±5 сек</span>
            <span class="kbd">↑ / ↓</span><span>Громкость ±5%</span>
            <span class="kbd">M</span><span>Выключить / включить звук</span>
            <span class="kbd">L</span><span>Текст песни</span>
            <span class="kbd">Q</span><span>Очередь и история</span>
            <span class="kbd">S / R</span><span>Перемешать / Повтор</span>
            <span class="kbd">A</span><span>Точка A→B повтора фрагмента</span>
            <span class="kbd">B</span><span>Размытие фона</span>
            <span class="kbd">V</span><span>Аудио-визуализатор</span>
            <span class="kbd">F</span><span>Полный экран браузера</span>
            <span class="kbd">?</span><span>Показать эту шпаргалку</span>
            <span class="kbd">Esc</span><span>Закрыть плеер</span>
          </div>
        </div>
      </div>
    `;

    shadow.append(style, stage);
    document.documentElement.appendChild(host);

    els.stage = stage;
    els.backdrop = stage.querySelector('.backdrop');
    els.backdropBlur = stage.querySelector('.backdrop-blur');
    els.topbarTitle = stage.querySelector('.topbar-title');
    els.skinBtn = stage.querySelector('[data-act="cycle-skin"]');
    els.styleBtn = stage.querySelector('[data-act="cycle-style"]');
    els.sleepBtn = stage.querySelector('[data-act="cycle-sleep"]');
    els.visBtn = stage.querySelector('[data-act="toggle-vis"]');
    els.autohideBtn = stage.querySelector('[data-act="toggle-autohide"]');
    els.abBtn = stage.querySelector('[data-act="cycle-ab"]');
    els.abRange = stage.querySelector('[data-role="ab-range"]');
    els.toast = stage.querySelector('.stage-toast');
    els.helpModal = stage.querySelector('[data-role="help-modal"]');
    els.main = stage.querySelector('.main');
    els.coverView = stage.querySelector('.cover-view');
    els.artWrap = stage.querySelector('.art-wrap');
    els.yandexAura = stage.querySelector('.yandex-aura');
    els.vinylDisc = stage.querySelector('.vinyl-disc');
    els.vinylLabel = stage.querySelector('.vinyl-label');
    els.cinemaTitle = stage.querySelector('.cinema-title');
    els.cinemaArtist = stage.querySelector('.cinema-artist');
    els.scArtist = stage.querySelector('[data-role="sc-artist"]');
    els.scTitle = stage.querySelector('[data-role="sc-title"]');
    els.scCover = stage.querySelector('[data-role="sc-cover"]');
    els.scPlay = stage.querySelector('.sc-play');
    els.scWave = stage.querySelector('[data-role="sc-wave"]');
    els.scWaveTop = stage.querySelector('[data-role="sc-wave-top"]');
    els.scWaveBot = stage.querySelector('[data-role="sc-wave-bot"]');
    els.scCur = stage.querySelector('[data-role="sc-cur"]');
    els.scDur = stage.querySelector('[data-role="sc-dur"]');
    els.splitArt = stage.querySelector('[data-role="split-art"]');
    els.splitTitle = stage.querySelector('[data-role="split-title"]');
    els.splitArtist = stage.querySelector('[data-role="split-artist"]');
    els.splitTabs = stage.querySelector('[data-role="split-tabs"]');
    els.splitPane = stage.querySelector('[data-role="split-pane"]');
    els.infoGrid = stage.querySelector('[data-role="info-grid"]');
    els.miniQueue = stage.querySelector('[data-role="mini-queue"]');
    els.lyricsView = stage.querySelector('.lyrics-view');
    els.lyricsBody = stage.querySelector('[data-role="lyrics-body"]');
    els.queueView = stage.querySelector('.queue-view');
    els.queueCount = stage.querySelector('[data-role="queue-count"]');
    els.queueCurrent = stage.querySelector('[data-role="queue-current"]');
    els.queueList = stage.querySelector('[data-role="queue-list"]');
    els.queueRecent = stage.querySelector('[data-role="queue-recent"]');
    els.queueSearch = stage.querySelector('[data-role="queue-search"]');
    els.visualizer = stage.querySelector('[data-role="visualizer"]');
    els.visCanvas = stage.querySelector('[data-role="vis-canvas"]');
    els.ytProgress = stage.querySelector('[data-role="yt-progress"]');
    els.ytFill = stage.querySelector('[data-role="yt-fill"]');
    els.miniArt = stage.querySelector('.mini-art');
    els.barTitle = stage.querySelector('.bar-title');
    els.barArtist = stage.querySelector('.bar-artist');
    els.likeBtn = stage.querySelector('[data-act="like"]');
    els.shuffleBtn = stage.querySelector('[data-act="shuffle"]');
    els.repeatBtn = stage.querySelector('[data-act="repeat"]');
    els.playBtn = stage.querySelector('.player-bar .play-btn');
    els.timeCur = stage.querySelector('[data-role="time-cur"]');
    els.timeDur = stage.querySelector('[data-role="time-dur"]');
    els.seekSlider = stage.querySelector('[data-role="seek-slider"]');
    els.seekFill = stage.querySelector('[data-role="seek-fill"]');
    els.seekThumb = stage.querySelector('[data-role="seek-thumb"]');
    els.muteBtn = stage.querySelector('[data-act="mute"]');
    els.volSlider = stage.querySelector('[data-role="vol-slider"]');
    els.volFill = stage.querySelector('[data-role="vol-fill"]');
    els.volThumb = stage.querySelector('[data-role="vol-thumb"]');
    els.fsBtn = stage.querySelector('.player-bar [data-act="fullscreen"]');
    els.blurBtn = stage.querySelector('[data-act="toggle-blur"]');
    els.lyricsBtn = stage.querySelector('.player-bar [data-act="view-lyrics"]');
    els.queueBtn = stage.querySelector('.player-bar [data-act="view-queue"]');

    renderWaveformBars();
    bindEvents();
  }

  function renderWaveformBars() {
    if (!els.scWaveTop || !els.scWaveBot) return;
    els.scWaveTop.innerHTML = waveBars.map((v, i) => `<div class="sc-bar" data-wi="${i}" style="height:${Math.round(v * 100)}%"></div>`).join('');
    els.scWaveBot.innerHTML = waveBars.map((v, i) => `<div class="sc-bar" data-wi="${i}" style="height:${Math.round(v * 100)}%"></div>`).join('');
  }

  function updateWaveformProgress(ratio) {
    if (!els.scWaveTop || !els.scWaveBot) return;
    const activeCount = Math.round(Math.max(0, Math.min(1, ratio)) * waveBars.length);
    for (const el of els.scWaveTop.children) el.classList.toggle('played', Number(el.dataset.wi) < activeCount);
    for (const el of els.scWaveBot.children) el.classList.toggle('played', Number(el.dataset.wi) < activeCount);
  }

  function bindEvents() {
    els.stage.addEventListener('pointermove', resetIdleTimer, { passive: true });
    els.stage.addEventListener('pointerdown', resetIdleTimer, { passive: true });
    els.stage.addEventListener('error', (e) => {
      const img = e.target;
      if (!img || img.tagName !== 'IMG') return;
      const origSrc = img.getAttribute('src') || '';
      const fallbackQueueThumb = () => {
        if (img.classList.contains('q-cover')) {
          const ph = document.createElement('div');
          ph.className = 'q-cover';
          ph.textContent = '♪';
          img.replaceWith(ph);
        } else if (img.closest('.q-thumb')) {
          img.closest('.q-thumb').innerHTML = ICONS.note;
        }
      };
      if (/^https:\/\//i.test(origSrc) && !img.dataset.vkmsProxied) {
        img.dataset.vkmsProxied = '1';
        chrome.runtime.sendMessage({ type: 'VKMS_FETCH_IMAGE_DATAURL', url: origSrc }).then((res) => {
          if (res?.ok && res.dataUrl) {
            cacheProxiedCover(origSrc, res.dataUrl);
            img.src = res.dataUrl;
            if (img.closest('.art-wrap')) {
              const safeCssUrl = res.dataUrl.replace(/"/g, '%22');
              if (els.vinylLabel) els.vinylLabel.style.backgroundImage = `url("${safeCssUrl}")`;
              if (els.backdropBlur?.classList.contains('visible')) {
                els.backdropBlur.style.backgroundImage = `url("${safeCssUrl}")`;
              }
            }
          } else {
            fallbackQueueThumb();
          }
        }).catch(fallbackQueueThumb);
        return;
      }
      fallbackQueueThumb();
    }, true);
    els.queueSearch?.addEventListener('input', (e) => {
      queueSearchQuery = String(e.target.value || '').trim().toLowerCase();
      lastQueueSig = '';
      renderQueues();
    });

    els.stage.addEventListener('click', (e) => {
      if (e.target === els.helpModal) { helpOpen = false; els.helpModal.classList.remove('open'); return; }

      const splitTabBtn = e.target.closest('[data-split-tab]');
      if (splitTabBtn) {
        const val = splitTabBtn.getAttribute('data-split-tab');
        if (getStageSkin() === 'apple') appleTab = val; else splitTab = val;
        lastSplitSig = '';
        renderSplitPane();
        if (val === 'lyrics') fetchLyricsForCurrent(false);
        return;
      }

      const qRow = e.target.closest('[data-queue-key]');
      if (qRow) {
        const key = qRow.getAttribute('data-queue-key');
        if (key) sendBridgeCommand('PLAY_QUEUE_KEY', { key });
        return;
      }

      const lyricLine = e.target.closest('[data-lyric-time]');
      if (lyricLine) {
        const t = Number(lyricLine.getAttribute('data-lyric-time'));
        if (Number.isFinite(t) && playerState.duration > 0) sendBridgeCommand('SEEK', { ratio: Math.max(0, Math.min(1, t / playerState.duration)) });
        return;
      }

      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.getAttribute('data-act');
      switch (act) {
        case 'close': close(); break;
        case 'close-help': helpOpen = false; els.helpModal.classList.remove('open'); break;
        case 'play': sendBridgeCommand('PLAY_PAUSE'); break;
        case 'prev': sendBridgeCommand('PREV'); break;
        case 'next': sendBridgeCommand('NEXT'); break;
        case 'shuffle':
          sendBridgeCommand('TOGGLE_SHUFFLE');
          showStageToast(!playerState.isShuffle ? 'Перемешивание включено' : 'Перемешивание выключено');
          break;
        case 'repeat':
          sendBridgeCommand('TOGGLE_REPEAT');
          showStageToast(!playerState.isRepeat ? 'Повтор трека включён' : 'Повтор выключен');
          break;
        case 'like': sendBridgeCommand('TOGGLE_LIKE'); break;
        case 'mute': sendBridgeCommand('TOGGLE_MUTE'); break;
        case 'fullscreen': toggleFullscreen(); break;
        case 'open-settings':
          if (document.fullscreenElement === host) {
            document.exitFullscreen?.().catch(() => {});
          }
          onOpenSettings();
          break;
        case 'open-pip': openMiniPlayerPiP(); break;
        case 'cycle-ab': cycleAbLoop(); break;
        case 'download-cover': downloadCurrentCover(); break;
        case 'cycle-skin': {
          const curSkin = getStageSkin();
          const nextSkin = PLAYER_SKIN_IDS[(PLAYER_SKIN_IDS.indexOf(curSkin) + 1) % PLAYER_SKIN_IDS.length];
          window.VKMS.store?.update((d) => {
            d.stage.skin = nextSkin;
            return d;
          });
          showStageToast(`Плеер: ${SKIN_LABELS[nextSkin]}`);
          break;
        }
        case 'cycle-style': {
          const cur = window.VKMS.store?.get()?.stage?.coverStyle || 'classic';
          const next = STYLE_ORDER[(STYLE_ORDER.indexOf(cur) + 1) % STYLE_ORDER.length];
          window.VKMS.store?.update((d) => { d.stage.coverStyle = next; return d; });
          showStageToast(`Обложка: ${STYLE_LABELS[next]}`);
          break;
        }
        case 'copy-lyrics': {
          const lines = lyricsState.synced.length
            ? lyricsState.synced.map((l) => l.text)
            : lyricsState.plain;
          if (!lines.length) { showStageToast('Нет текста для копирования'); break; }
          navigator.clipboard?.writeText(lines.join('\n')).then(
            () => showStageToast('Текст песни скопирован'),
            () => showStageToast('Не удалось скопировать')
          );
          break;
        }
        case 'cycle-sleep': cycleSleepTimer(); break;
        case 'toggle-vis': {
          const next = !window.VKMS.store?.get()?.stage?.visualizer;
          window.VKMS.store?.update((d) => { d.stage.visualizer = next; return d; });
          showStageToast(next ? 'Визуализатор включён' : 'Визуализатор выключен');
          break;
        }
        case 'toggle-autohide':
          window.VKMS.store?.update((d) => { d.stage.autoHideChrome = !d.stage.autoHideChrome; return d; });
          showStageToast(window.VKMS.store?.get()?.stage?.autoHideChrome ? 'Авто-скрытие панели вкл' : 'Авто-скрытие выкл');
          resetIdleTimer();
          break;
        case 'toggle-blur':
          window.VKMS.store?.update((d) => { d.stage.blurBackdrop = !d.stage.blurBackdrop; return d; });
          break;
        case 'view-cover': setViewMode('cover'); break;
        case 'view-lyrics': {
          const skin = getStageSkin();
          if (skin === 'youtube') { splitTab = 'lyrics'; lastSplitSig = ''; renderSplitPane(); fetchLyricsForCurrent(false); }
          else if (skin === 'apple') { appleTab = 'lyrics'; lastSplitSig = ''; renderSplitPane(); fetchLyricsForCurrent(false); }
          else setViewMode(viewMode === 'lyrics' ? 'cover' : 'lyrics');
          updateNavActiveDots();
          break;
        }
        case 'view-queue': {
          const skin = getStageSkin();
          if (skin === 'youtube') { splitTab = 'queue'; lastSplitSig = ''; renderSplitPane(); }
          else if (skin === 'apple') { appleTab = 'queue'; lastSplitSig = ''; renderSplitPane(); }
          else setViewMode(viewMode === 'queue' ? 'cover' : 'queue');
          updateNavActiveDots();
          break;
        }
        case 'retry-lyrics': fetchLyricsForCurrent(true); break;
        case 'copy-track':
          if (playerState.track) {
            navigator.clipboard?.writeText(`${playerState.track.artist} — ${stripFckMark(playerState.track.title)}`).catch(() => {});
            showStageToast('Название скопировано');
          }
          break;
      }
    });

    const getRatio = (el, clientX) => {
      const rect = el.getBoundingClientRect();
      return rect.width ? Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) : 0;
    };

    const resetSeekDrag = () => {
      if (!isSeeking) return;
      isSeeking = false;
      els.seekSlider.classList.remove('dragging');
    };
    const resetWaveDrag = () => { isWaveDragging = false; };
    const resetVolDrag = () => {
      if (!isVolDragging) return;
      isVolDragging = false;
      els.volSlider.classList.remove('dragging');
    };

    els.seekSlider.addEventListener('pointerdown', (e) => { isSeeking = true; els.seekSlider.classList.add('dragging'); els.seekSlider.setPointerCapture?.(e.pointerId); renderProgressOnly(getRatio(els.seekSlider, e.clientX)); });
    els.seekSlider.addEventListener('pointermove', (e) => { if (isSeeking) renderProgressOnly(getRatio(els.seekSlider, e.clientX)); });
    els.seekSlider.addEventListener('pointerup', (e) => { if (!isSeeking) return; resetSeekDrag(); sendBridgeCommand('SEEK', { ratio: getRatio(els.seekSlider, e.clientX) }); });
    els.seekSlider.addEventListener('pointercancel', resetSeekDrag);
    els.seekSlider.addEventListener('lostpointercapture', resetSeekDrag);
    els.ytProgress.addEventListener('click', (e) => sendBridgeCommand('SEEK', { ratio: getRatio(els.ytProgress, e.clientX) }));
    els.scWave.addEventListener('pointerdown', (e) => { isWaveDragging = true; els.scWave.setPointerCapture?.(e.pointerId); renderProgressOnly(getRatio(els.scWave, e.clientX)); });
    els.scWave.addEventListener('pointermove', (e) => { if (isWaveDragging) renderProgressOnly(getRatio(els.scWave, e.clientX)); });
    els.scWave.addEventListener('pointerup', (e) => { if (!isWaveDragging) return; resetWaveDrag(); sendBridgeCommand('SEEK', { ratio: getRatio(els.scWave, e.clientX) }); });
    els.scWave.addEventListener('pointercancel', resetWaveDrag);
    els.scWave.addEventListener('lostpointercapture', resetWaveDrag);
    els.volSlider.addEventListener('pointerdown', (e) => { isVolDragging = true; els.volSlider.classList.add('dragging'); els.volSlider.setPointerCapture?.(e.pointerId); sendBridgeCommand('SET_VOLUME', { volume: getRatio(els.volSlider, e.clientX) }); });
    els.volSlider.addEventListener('pointermove', (e) => { if (isVolDragging) sendBridgeCommand('SET_VOLUME', { volume: getRatio(els.volSlider, e.clientX) }); });
    els.volSlider.addEventListener('pointerup', resetVolDrag);
    els.volSlider.addEventListener('pointercancel', resetVolDrag);
    els.volSlider.addEventListener('lostpointercapture', resetVolDrag);

    els.main.addEventListener('wheel', () => { userScrolledAt = Date.now(); }, { passive: true });
    document.addEventListener('fullscreenchange', updateFullscreenIcon);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('pagehide', () => {
      document.documentElement.style.overflow = '';
    });
  }

  function onKeyDown(e) {
    if (!isOpen) return;
    const actualTarget = (typeof e.composedPath === 'function' && e.composedPath()[0]) || e.target;
    const tag = (actualTarget && actualTarget.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || actualTarget?.isContentEditable) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    resetIdleTimer();

    const k = e.key.toLowerCase();
    if (e.key === 'Escape') {
      if (window.VKMS.settingsDrawer?.isOpen?.()) return;
      if (helpOpen) { e.preventDefault(); helpOpen = false; els.helpModal.classList.remove('open'); return; }
      if (document.fullscreenElement) return;
      e.preventDefault(); close();
    } else if (e.key === '?') {
      e.preventDefault(); helpOpen = !helpOpen; els.helpModal.classList.toggle('open', helpOpen);
    } else if (e.code === 'Space') {
      e.preventDefault(); sendBridgeCommand('PLAY_PAUSE');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault(); if (playerState.duration > 0) sendBridgeCommand('SEEK', { ratio: Math.min(1, (playerState.currentTime + 5) / playerState.duration) });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault(); if (playerState.duration > 0) sendBridgeCommand('SEEK', { ratio: Math.max(0, (playerState.currentTime - 5) / playerState.duration) });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault(); sendBridgeCommand('SET_VOLUME', { volume: Math.min(1, (playerState.volume || 0) + 0.05) });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault(); sendBridgeCommand('SET_VOLUME', { volume: Math.max(0, (playerState.volume || 0) - 0.05) });
    } else if (k === 'm' || k === 'ь') {
      e.preventDefault(); sendBridgeCommand('TOGGLE_MUTE');
    } else if (k === 's' || k === 'ы') {
      e.preventDefault(); sendBridgeCommand('TOGGLE_SHUFFLE');
    } else if (k === 'r' || k === 'к') {
      e.preventDefault(); sendBridgeCommand('TOGGLE_REPEAT');
    } else if (k === 'a' || k === 'ф') {
      e.preventDefault(); cycleAbLoop();
    } else if (k === 'b' || k === 'и') {
      e.preventDefault(); window.VKMS.store?.update((d) => { d.stage.blurBackdrop = !d.stage.blurBackdrop; return d; });
    } else if (k === 'v' || k === 'м') {
      e.preventDefault(); window.VKMS.store?.update((d) => { d.stage.visualizer = !d.stage.visualizer; return d; });
    } else if (k === 'l' || k === 'д') {
      e.preventDefault();
      const skin = getStageSkin();
      if (skin === 'youtube') { splitTab = 'lyrics'; lastSplitSig = ''; renderSplitPane(); fetchLyricsForCurrent(false); }
      else if (skin === 'apple') { appleTab = 'lyrics'; lastSplitSig = ''; renderSplitPane(); fetchLyricsForCurrent(false); }
      else setViewMode(viewMode === 'lyrics' ? 'cover' : 'lyrics');
      updateNavActiveDots();
    } else if (k === 'q' || k === 'й') {
      e.preventDefault();
      const skin = getStageSkin();
      if (skin === 'youtube') { splitTab = 'queue'; lastSplitSig = ''; renderSplitPane(); }
      else if (skin === 'apple') { appleTab = 'queue'; lastSplitSig = ''; renderSplitPane(); }
      else setViewMode(viewMode === 'queue' ? 'cover' : 'queue');
      updateNavActiveDots();
    } else if (k === 'f' || k === 'а') {
      e.preventDefault(); toggleFullscreen();
    }
  }

  function toggleFullscreen() {
    try { if (document.fullscreenElement) document.exitFullscreen?.(); else host.requestFullscreen?.(); } catch { /* ignore */ }
  }

  function updateFullscreenIcon() {
    if (els.fsBtn) els.fsBtn.innerHTML = document.fullscreenElement ? ICONS.exitFullscreen : ICONS.fullscreen;
  }

  function updateNavActiveDots() {
    const skin = getStageSkin();
    if (els.lyricsBtn) els.lyricsBtn.classList.toggle('active', (skin === 'youtube' && splitTab === 'lyrics') || (skin === 'apple' && appleTab === 'lyrics') || (skin !== 'youtube' && skin !== 'apple' && viewMode === 'lyrics'));
    if (els.queueBtn) els.queueBtn.classList.toggle('active', (skin === 'youtube' && splitTab === 'queue') || (skin === 'apple' && appleTab === 'queue') || (skin !== 'youtube' && skin !== 'apple' && viewMode === 'queue'));
  }

  function applyBackdrop() {
    if (!els.backdrop) return;
    const cfg = window.VKMS.store?.get();
    const adaptive = cfg ? cfg.stage.adaptiveBackground : true;
    const blur = cfg ? cfg.stage.blurBackdrop : false;
    const cover = resolveCoverSrc(playerState.track?.coverDataUrl || playerState.track?.cover || '');
    const skin = getStageSkin();

    if (adaptive && currentGradient && !['youtube', 'tidal', 'soundcloud'].includes(skin)) {
      els.backdrop.style.background = viewMode === 'lyrics' ? currentGradient.lyricsCss : currentGradient.css;
    } else {
      els.backdrop.style.background = '';
    }
    if ((blur || skin === 'apple') && cover) {
      els.backdropBlur.style.backgroundImage = `url("${cover.replace(/"/g, '%22')}")`;
      els.backdropBlur.classList.add('visible');
    } else {
      els.backdropBlur.classList.remove('visible');
    }
    els.blurBtn?.classList.toggle('active', Boolean(blur));
  }

  async function updateAdaptiveColor(trackOverride) {
    const track = trackOverride || playerState.track;
    const key = track?.cover || track?.title || '';
    if (!key) return;
    if (key === lastCoverForColor) { if (lastRgbForDynamic) pushDynamicAccent(lastRgbForDynamic); return; }
    lastCoverForColor = key;

    const { buildSpotifyGradient, fallbackColorFromString } = window.VKMS.colorUtils;
    if (colorCache.has(key)) {
      currentGradient = colorCache.get(key); lastRgbForDynamic = rgbCache.get(key) || null;
      applyBackdrop(); if (lastRgbForDynamic) pushDynamicAccent(lastRgbForDynamic); return;
    }
    const fbRgb = fallbackColorFromString(`${track?.artist || ''}:${track?.title || ''}`);
    currentGradient = buildSpotifyGradient(fbRgb); lastRgbForDynamic = fbRgb; applyBackdrop();

    if (track?.cover && /^https:\/\//i.test(track.cover)) {
      try {
        const res = await chrome.runtime.sendMessage({ type: 'VKMS_EXTRACT_COLOR', url: track.cover });
        if (res && res.ok && res.rgb && key === lastCoverForColor) {
          const grad = buildSpotifyGradient(res.rgb);
          colorCache.set(key, grad); rgbCache.set(key, res.rgb);
          currentGradient = grad; lastRgbForDynamic = res.rgb;
          applyBackdrop(); pushDynamicAccent(res.rgb);
        }
      } catch { /* keep fallback */ }
    } else if (track?.cover && /^(?:blob:|data:image\/)/i.test(track.cover)) {
      try {
        const img = new Image();
        img.onload = () => {
          try {
            if (key !== lastCoverForColor) return;
            const size = 24;
            const c = document.createElement('canvas');
            c.width = size; c.height = size;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            if (!ctx) return;
            ctx.drawImage(img, 0, 0, size, size);
            const pixels = ctx.getImageData(0, 0, size, size).data;
            const rgb = window.VKMS.colorUtils.extractAverageColorFromPixels(pixels);
            if (!rgb) return;
            const grad = buildSpotifyGradient(rgb);
            colorCache.set(key, grad); rgbCache.set(key, rgb);
            currentGradient = grad; lastRgbForDynamic = rgb;
            applyBackdrop(); pushDynamicAccent(rgb);
          } catch { /* keep fallback */ }
        };
        img.src = track.cover;
      } catch { /* keep fallback */ }
    }
  }

  function syncDynamicAccentIfEnabled(track) {
    if (!window.VKMS.store?.get()?.accent?.followCoverColor) { window.VKMS.themeEngine?.setDynamicAccent(null); return; }
    if (track) updateAdaptiveColor(track);
  }

  async function fetchLyricsForCurrent(force) {
    const track = playerState.track;
    if (!track || (!track.title && !track.artist)) {
      lyricsState = { status: 'empty', synced: [], plain: [], source: '', activeIdx: -1 };
      renderLyricsTargets(); return;
    }
    const key = `${track.key}|${track.title}|${track.artist}`;
    if (!force && key === lastTrackKeyForLyrics && (lyricsState.status === 'ready' || lyricsState.status === 'loading')) return;
    lastTrackKeyForLyrics = key;
    lyricsState = { status: 'loading', synced: [], plain: [], source: '', activeIdx: -1 };
    renderLyricsTargets();

    const { parseLrc, normalizePlainLyrics } = window.VKMS.lyricsParser;
    try {
      const res = await chrome.runtime.sendMessage({ type: 'VKMS_FETCH_LYRICS', title: track.title, artist: track.artist, duration: track.duration || playerState.duration || 0, force: Boolean(force) });
      if (key !== lastTrackKeyForLyrics) return;
      if (res && res.ok) {
        const synced = res.syncedLyrics ? parseLrc(res.syncedLyrics) : [];
        const plain = res.plainLyrics ? normalizePlainLyrics(res.plainLyrics) : [];
        if (synced.length || plain.length) {
          lyricsState = { status: 'ready', synced, plain, source: '', activeIdx: -1 };
          renderLyricsTargets(); return;
        }
      }
    } catch { /* fallback */ }

    try {
      const vkText = await onVkLyricsFallback();
      if (key !== lastTrackKeyForLyrics) return;
      const plain = normalizePlainLyrics(vkText);
      if (plain.length) { lyricsState = { status: 'ready', synced: [], plain, source: '', activeIdx: -1 }; renderLyricsTargets(); return; }
    } catch { /* ignore */ }

    if (key === lastTrackKeyForLyrics) { lyricsState = { status: 'empty', synced: [], plain: [], source: '', activeIdx: -1 }; renderLyricsTargets(); }
  }

  function buildInfoHtml() {
    const { formatTime } = window.VKMS.lyricsParser;
    const track = playerState.track;
    if (!track) return `<div class="q-empty">Запустите любой трек в ВК Музыке, чтобы увидеть сведения.</div>`;
    const dur = track.duration || playerState.duration || 0;
    const q = encodeURIComponent(`${track.artist || ''} ${stripFckMark(track.title)}`.trim());
    return `
      <div class="info-track-name">${esc(track.title)}</div>
      <div class="info-artist">${esc(track.artist)}</div>
      <div class="info-meta">
        ${track.subtitle ? `<span class="pill">${esc(track.subtitle)}</span>` : ''}
        ${dur > 0 ? `<span class="pill">${formatTime(dur)}</span>` : ''}
        ${track.cover ? `<button class="mini-action" data-act="download-cover">${ICONS.download}<span>Обложка</span></button>` : ''}
        <button class="mini-action" data-act="copy-track">${ICONS.copy}<span>Копировать</span></button>
        <a class="mini-action" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">YouTube</a>
        <a class="mini-action" href="https://genius.com/search?q=${q}" target="_blank" rel="noopener">Genius</a>
      </div>
    `;
  }

  function renderInfoCard() {
    if (!els.infoGrid) return;
    const t = playerState.track;
    const sig = `${t?.key}|${t?.title}|${t?.artist}|${t?.cover}|${t?.duration || playerState.duration || 0}`;
    if (sig === lastInfoSig) return;
    lastInfoSig = sig;
    els.infoGrid.innerHTML = buildInfoHtml();
  }

  function renderQueueRowHtml(item, isCurrent) {
    const { formatTime } = window.VKMS.lyricsParser;
    const coverSrc = resolveCoverSrc(item.cover);
    const thumb = coverSrc ? `<img src="${esc(coverSrc)}" alt="" loading="lazy">` : ICONS.note;
    return `
      <button class="q-row ${isCurrent ? 'current' : ''}" data-queue-key="${esc(item.key)}">
        <div class="q-thumb">${thumb}</div>
        <div class="q-text"><div class="q-title">${esc(item.title)}</div><div class="q-artist">${esc(item.artist)}</div></div>
        <div class="q-dur">${item.duration ? formatTime(item.duration) : ''}</div>
      </button>
    `;
  }

  function buildLyricsHtml() {
    if (lyricsState.status === 'loading') {
      return `<div class="shimmer"><div class="shimmer-line" style="width:76%"></div><div class="shimmer-line" style="width:58%"></div><div class="shimmer-line" style="width:84%"></div><div class="shimmer-line" style="width:62%"></div></div>`;
    }
    if (lyricsState.status === 'empty') {
      return `<div class="lyrics-state"><h3>Текст не найден</h3><div>Попробуйте повторить поиск.</div><button class="action-pill" data-act="retry-lyrics">Повторить поиск</button></div>`;
    }
    if (lyricsState.status === 'ready') {
      if (lyricsState.synced.length) return lyricsState.synced.map((l, i) => `<div class="lyrics-line synced" data-idx="${i}" data-lyric-time="${l.time}">${esc(l.text)}</div>`).join('');
      if (lyricsState.plain.length) return lyricsState.plain.map((l) => (l === '' ? `<div class="lyrics-line blank"></div>` : `<div class="lyrics-line">${esc(l)}</div>`)).join('');
    }
    return '';
  }

  function renderLyricsTargets() {
    const html = buildLyricsHtml();
    if (els.lyricsBody) els.lyricsBody.innerHTML = html;
    const skin = getStageSkin();
    if ((skin === 'youtube' && splitTab === 'lyrics') || (skin === 'apple' && appleTab === 'lyrics')) {
      lastSplitSig = '';
      renderSplitPane();
    }
    lyricsState.activeIdx = -1;
    syncActiveLyricLine(true);
  }

  function syncActiveLyricLine(forceScroll) {
    if (lyricsState.status !== 'ready' || !lyricsState.synced.length) return;

    const skin = getStageSkin();
    const inSplit = (skin === 'youtube' && splitTab === 'lyrics') || (skin === 'apple' && appleTab === 'lyrics');
    const inFull = viewMode === 'lyrics';
    if (!inSplit && !inFull) return;

    const container = inSplit ? els.splitPane : els.lyricsBody;
    if (!container) return;

    const { findActiveLineIndex } = window.VKMS.lyricsParser;
    const idx = findActiveLineIndex(lyricsState.synced, playerState.currentTime + 0.15);
    if (idx === lyricsState.activeIdx && !forceScroll) return;
    lyricsState.activeIdx = idx;

    for (const n of container.querySelectorAll('.lyrics-line.synced')) {
      const i = Number(n.getAttribute('data-idx'));
      n.classList.toggle('active', i === idx);
      n.classList.toggle('past', idx >= 0 && i < idx);
    }
    if (idx >= 0 && (forceScroll || Date.now() - userScrolledAt > 4000)) {
      container.querySelector(`.lyrics-line[data-idx="${idx}"]`)?.scrollIntoView({ behavior: forceScroll ? 'auto' : 'smooth', block: 'center' });
    }
  }

  function renderSplitPane() {
    const skin = getStageSkin();
    if (skin !== 'youtube' && skin !== 'apple') return;
    const tab = skin === 'apple' ? appleTab : splitTab;
    const qKeys = (playerState.queue || []).map((x) => x.key).join(',');
    const sig = `${skin}|${tab}|${playerState.track?.key}|${lyricsState.status}|${lyricsState.synced.length}|${lyricsState.plain.length}|${qKeys}`;
    if (sig === lastSplitSig) return;
    lastSplitSig = sig;

    if (skin === 'youtube') {
      els.splitTabs.innerHTML = `
        <button class="split-tab ${tab === 'queue' ? 'active' : ''}" data-split-tab="queue">Далее</button>
        <button class="split-tab ${tab === 'lyrics' ? 'active' : ''}" data-split-tab="lyrics">Текст</button>
        <button class="split-tab ${tab === 'info' ? 'active' : ''}" data-split-tab="info">Сведения</button>
      `;
    } else {
      els.splitTabs.innerHTML = `
        <button class="split-tab ${tab === 'lyrics' ? 'active' : ''}" data-split-tab="lyrics">Текст песни</button>
        <button class="split-tab ${tab === 'queue' ? 'active' : ''}" data-split-tab="queue">Очередь</button>
      `;
    }

    if (tab === 'queue') {
      const q = playerState.queue || [];
      els.splitPane.innerHTML = (playerState.track ? renderQueueRowHtml(playerState.track, true) : '') + (q.length ? q.map((item) => renderQueueRowHtml(item, false)).join('') : `<div class="q-empty">Очередь пуста.</div>`);
    } else if (tab === 'lyrics') {
      els.splitPane.innerHTML = buildLyricsHtml();
      if (lyricsState.status === 'idle') fetchLyricsForCurrent(false);
      lyricsState.activeIdx = -1;
      syncActiveLyricLine(true);
    } else {
      els.splitPane.innerHTML = `<div style="padding:8px 4px;">${buildInfoHtml()}</div>`;
    }
  }

  function renderQueues() {
    const queue = Array.isArray(playerState.queue) ? playerState.queue : [];
    const sig = `${playerState.track?.key}|${queueSearchQuery}|${queue.map((x) => x.key).join(',')}|${recentTracks.map((x) => x.key).join(',')}`;
    if (sig === lastQueueSig) return;
    lastQueueSig = sig;

    if (els.miniQueue) {
      const nextFour = queue.slice(0, 4);
      els.miniQueue.innerHTML = nextFour.length ? nextFour.map((item) => renderQueueRowHtml(item, false)).join('') : `<div class="q-empty">Очередь пуста или трек играет вне плейлиста.</div>`;
    }
    const filteredQueue = queueSearchQuery
      ? queue.filter((item) => `${item.title} ${item.artist}`.toLowerCase().includes(queueSearchQuery))
      : queue;
    if (els.queueCount) els.queueCount.textContent = filteredQueue.length ? `${filteredQueue.length} в очереди` : 'Пусто';
    if (els.queueCurrent) els.queueCurrent.innerHTML = playerState.track ? renderQueueRowHtml(playerState.track, true) : `<div class="q-empty">Ничего не воспроизводится</div>`;
    if (els.queueList) els.queueList.innerHTML = filteredQueue.length ? filteredQueue.map((item) => renderQueueRowHtml(item, false)).join('') : `<div class="q-empty">${queueSearchQuery ? 'Ничего не найдено по запросу.' : 'В текущем плейлисте больше нет треков.'}</div>`;
    if (els.queueRecent) {
      const prev = recentTracks.filter((x) => x.key !== playerState.track?.key).slice(0, 15);
      els.queueRecent.innerHTML = prev.length ? prev.map((item) => renderQueueRowHtml(item, false)).join('') : `<div class="q-empty">История пока пуста — переключите пару треков.</div>`;
    }
  }

  function renderProgressOnly(ratio) {
    const { formatTime } = window.VKMS.lyricsParser;
    const r = Math.max(0, Math.min(1, Number(ratio) || 0));
    const pct = `${(r * 100).toFixed(2)}%`;
    els.seekFill.style.width = pct;
    els.seekThumb.style.left = pct;
    if (els.ytFill) els.ytFill.style.width = pct;
    const dur = playerState.duration || 0;
    const curStr = formatTime(r * dur);
    const durStr = formatTime(dur);
    els.timeCur.textContent = curStr;
    els.timeDur.textContent = durStr;
    if (els.scCur) els.scCur.textContent = curStr;
    if (els.scDur) els.scDur.textContent = durStr;
    updateWaveformProgress(r);
  }

  function renderAbUi() {
    const ab = playerState.abLoop || { a: null, b: null };
    const dur = playerState.duration || 0;
    if (els.abBtn) {
      els.abBtn.classList.toggle('active', ab.a !== null);
      els.abBtn.textContent = ab.a === null ? 'A-B' : ab.b === null ? 'A…' : 'A↔B';
    }
    if (els.abRange) {
      if (ab.a !== null && ab.b !== null && dur > 0 && ab.b > ab.a) {
        els.abRange.style.display = 'block';
        els.abRange.style.left = `${(ab.a / dur) * 100}%`;
        els.abRange.style.width = `${((ab.b - ab.a) / dur) * 100}%`;
      } else {
        els.abRange.style.display = 'none';
      }
    }
  }

  function renderAll() {
    updateMiniPlayerPiP();
    if (!host || !isOpen) return;

    const cfg = window.VKMS.store?.get();
    const skin = getStageSkin();
    const accent = getAccent();
    const fontPreset = (window.VKMS.defaults?.FONT_PRESETS || []).find((f) => f.id === cfg?.appearance?.fontFamily);

    els.stage.setAttribute('data-skin', skin);
    els.stage.style.setProperty('--accent', accent);
    els.stage.style.setProperty('--accent-text', getContrastText(accent));
    els.stage.style.setProperty('--lyrics-size', `${cfg?.stage?.lyricsFontSize || 32}px`);
    els.stage.style.setProperty('--rate', String(playerState.playbackRate || 1));
    els.stage.style.setProperty('--stage-font', fontPreset?.css || '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif');

    const skinLbl = els.skinBtn?.querySelector('.pill-lbl');
    if (skinLbl) skinLbl.textContent = SKIN_LABELS[skin] || 'Spotify';

    const supportsCoverStyle = CENTER_COVER_SKINS.has(skin);
    els.styleBtn?.classList.toggle('hidden', !supportsCoverStyle);

    const coverStyle = STYLE_ORDER.includes(cfg?.stage?.coverStyle) ? cfg.stage.coverStyle : 'classic';
    els.coverView.classList.remove('style-classic', 'style-vinyl', 'style-cinema');
    els.coverView.classList.add(`style-${supportsCoverStyle ? coverStyle : 'classic'}`);
    const styleLbl = els.styleBtn?.querySelector('.pill-lbl');
    if (styleLbl) styleLbl.textContent = STYLE_LABELS[coverStyle];

    const track = playerState.track;
    const title = track ? track.title : 'Ничего не играет';
    const artist = track ? track.artist : 'Включите трек в ВК Музыке';

    els.topbarTitle.textContent = title;
    els.barTitle.textContent = title;
    els.barArtist.textContent = artist;
    els.cinemaTitle.textContent = title;
    els.cinemaArtist.textContent = artist;
    if (els.scTitle) els.scTitle.textContent = title;
    if (els.scArtist) els.scArtist.textContent = artist;
    if (els.splitTitle) els.splitTitle.textContent = title;
    if (els.splitArtist) els.splitArtist.textContent = artist;

    const waveKey = track?.key || track?.title || 'vkms';
    if (waveKey !== lastWaveKey) {
      lastWaveKey = waveKey;
      waveBars = generateWaveformBars(waveKey, WAVE_BAR_COUNT);
      renderWaveformBars();
    }

    const resolvedCover = resolveCoverSrc(track?.cover || '');
    const coverKey = resolvedCover || '__none__';
    if (els.artWrap.dataset.renderedCover !== coverKey) {
      els.artWrap.dataset.renderedCover = coverKey;
      els.artWrap.innerHTML = resolvedCover ? `<img src="${esc(resolvedCover)}" alt="">` : `<div class="art-placeholder">${ICONS.note}</div>`;
      els.miniArt.innerHTML = resolvedCover ? `<img src="${esc(resolvedCover)}" alt="">` : ICONS.note;
      if (els.scCover) els.scCover.innerHTML = resolvedCover ? `<img src="${esc(resolvedCover)}" alt="">` : ICONS.note;
      if (els.splitArt) els.splitArt.innerHTML = resolvedCover ? `<img src="${esc(resolvedCover)}" alt="">` : ICONS.note;
      if (els.vinylLabel) els.vinylLabel.style.backgroundImage = resolvedCover ? `url("${resolvedCover.replace(/"/g, '%22')}")` : 'none';
    }

    const paused = !playerState.isPlaying;
    els.artWrap.classList.toggle('paused', paused);
    els.vinylDisc?.classList.toggle('paused', paused);
    els.yandexAura?.classList.toggle('paused', paused);
    els.splitArt?.classList.toggle('paused', paused);

    const playingNow = Boolean(playerState.isPlaying);
    if (playingNow !== lastPlayState) {
      lastPlayState = playingNow;
      const playIcon = playingNow ? ICONS.pause : ICONS.play;
      els.playBtn.innerHTML = playIcon;
      if (els.scPlay) els.scPlay.innerHTML = playIcon;
    }

    els.shuffleBtn.classList.toggle('active', Boolean(playerState.isShuffle));
    els.repeatBtn.classList.toggle('active', Boolean(playerState.isRepeat));
    const likedNow = Boolean(playerState.isLiked);
    els.likeBtn.classList.toggle('liked', likedNow);
    if (likedNow !== lastLikedIcon) {
      lastLikedIcon = likedNow;
      els.likeBtn.innerHTML = likedNow ? ICONS.check : ICONS.plus;
    }

    const showVis = Boolean(cfg?.stage?.visualizer);
    els.visBtn?.classList.toggle('active', showVis);
    els.autohideBtn?.classList.toggle('active', Boolean(cfg?.stage?.autoHideChrome));
    els.visualizer?.classList.toggle('visible', showVis);
    syncVisualizerState();

    if (!isSeeking && !isWaveDragging) renderProgressOnly(playerState.progress);
    renderAbUi();

    const vol = playerState.isMuted ? 0 : playerState.volume;
    const volPct = `${(Math.max(0, Math.min(1, vol)) * 100).toFixed(1)}%`;
    els.volFill.style.width = volPct;
    els.volThumb.style.left = volPct;
    const mutedNow = vol <= 0.01;
    if (mutedNow !== lastMutedIcon) {
      lastMutedIcon = mutedNow;
      els.muteBtn.innerHTML = mutedNow ? ICONS.volMute : ICONS.volHigh;
    }

    updateSleepUi();
    updateNavActiveDots();
    renderInfoCard();
    renderQueues();
    renderSplitPane();
    applyBackdrop();
    updateAdaptiveColor();

    if (viewMode === 'lyrics' || (skin === 'apple' && appleTab === 'lyrics') || (skin === 'youtube' && splitTab === 'lyrics')) {
      const key = track ? `${track.key}|${track.title}|${track.artist}` : '';
      if (key !== lastTrackKeyForLyrics) fetchLyricsForCurrent(false);
      else syncActiveLyricLine(false);
    }
  }

  function setViewMode(mode) {
    viewMode = mode;
    if (!host) return;
    const skin = getStageSkin();
    const isSplit = skin === 'youtube' || skin === 'apple';
    els.coverView.classList.toggle('hidden', isSplit || mode !== 'cover');
    els.lyricsView.classList.toggle('hidden', isSplit || mode !== 'lyrics');
    els.queueView.classList.toggle('hidden', isSplit || mode !== 'queue');
    updateNavActiveDots();
    els.main.scrollTop = 0;
    applyBackdrop();
    if (mode === 'lyrics' || (skin === 'apple' && appleTab === 'lyrics')) {
      fetchLyricsForCurrent(false);
      syncActiveLyricLine(true);
    }
  }

  function open(mode) {
    ensureDom();
    isOpen = true;
    host.style.display = 'block';
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(() => els.stage.classList.add('open'));
    sendBridgeCommand('SET_STAGE_OPEN', { open: true });
    const skin = getStageSkin();
    if (mode === 'lyrics') {
      if (skin === 'youtube') splitTab = 'lyrics';
      if (skin === 'apple') appleTab = 'lyrics';
    }
    lastInfoSig = ''; lastQueueSig = ''; lastSplitSig = '';
    setViewMode(mode || 'cover');
    renderAll();
    syncVisualizerState();
    resetIdleTimer();
  }

  function close() {
    if (!isOpen || !host) return;
    isOpen = false;
    helpOpen = false;
    syncVisualizerState();
    els.helpModal?.classList.remove('open');
    els.stage.classList.remove('open', 'chrome-idle');
    clearTimeout(idleTimer);
    document.documentElement.style.overflow = '';
    if (document.fullscreenElement === host) document.exitFullscreen?.().catch(() => {});
    sendBridgeCommand('SET_STAGE_OPEN', { open: false });
    setTimeout(() => { if (!isOpen && host) host.style.display = 'none'; }, 240);
  }

  function toggle(mode) {
    if (isOpen && (!mode || mode === viewMode)) close(); else open(mode || 'cover');
  }

  function updateState(next) {
    if (!next || typeof next !== 'object') return;
    const prevKey = playerState.track?.key;
    const prevTime = Number(playerState.currentTime) || 0;
    const prevDur = Number(playerState.duration) || 0;
    playerState = { ...playerState, ...next };
    const newKey = playerState.track?.key;
    const curTime = Number(playerState.currentTime) || 0;
    const curDur = Number(playerState.duration) || 0;

    if (sleepMode > 0 && sleepEndsAt > 0 && Date.now() >= sleepEndsAt) {
      triggerSleepPause('Таймер сна: пауза');
    } else if (sleepMode === -1) {
      if (!sleepTrackKey && newKey) {
        sleepTrackKey = newKey;
      } else {
        const trackChanged = Boolean(newKey && sleepTrackKey && newKey !== sleepTrackKey);
        const looped = prevDur > 10 && prevTime >= prevDur - 3 && curTime < 2 && playerState.isPlaying;
        const almostEnded = curDur > 10 && curTime >= curDur - 0.8 && playerState.isPlaying;
        if (trackChanged || looped || almostEnded) {
          triggerSleepPause('Таймер сна: конец трека');
        }
      }
    }

    if (newKey && prevKey !== newKey) {
      recordRecentTrack(playerState.track);
      lastTrackKeyForLyrics = '';
      syncDynamicAccentIfEnabled(playerState.track);
    }
    if (isOpen) renderAll(); else updateMiniPlayerPiP();
  }

  function applyConfig() {
    const cfg = window.VKMS.store?.get();
    if (!cfg?.accent?.followCoverColor) window.VKMS.themeEngine?.setDynamicAccent(null);
    else if (lastRgbForDynamic) pushDynamicAccent(lastRgbForDynamic);
    else if (playerState.track) updateAdaptiveColor(playerState.track);

    if (isOpen) {
      lastSplitSig = '';
      setViewMode(viewMode);
      renderAll();
      renderLyricsTargets();
      resetIdleTimer();
    } else {
      updateMiniPlayerPiP();
    }
  }

  // ---- Universal Capture-Phase Cover Click, Hover Highlight & Double-Click Trigger ----
  const NON_PLAYER_EXCLUDES =
    '#top_profile_link, .top_profile_link, .top_profile_img, #top_notify_btn, .TopHomeLink, [class*="TopNavBtn"], [class*="ProfileBtn"], [class*="ProfileLink"], [class*="TopProfile"], [class*="Avatar"], [class*="UserAvatar"], [class*="Notify"]';

  function findPlayerCoverElement(target) {
    if (!target || typeof target.closest !== 'function') return null;
    if (target.closest(NON_PLAYER_EXCLUDES)) return null;

    const explicitCover = target.closest('.audio_page_player_cover, .audio_page_player__cover');
    if (explicitCover) return explicitCover;

    const PLAYER_BAR_SCOPE =
      '.audio_page_player2, .audio_page_player_wrap, .audio_page_player, .top_audio_player, [class*="AudioPagePlayer"], [class*="TopAudioPlayer"]';
    const fckCover = target.closest('[data-fck-cover]');
    if (fckCover && fckCover.closest(PLAYER_BAR_SCOPE)) return fckCover;

    // Universal geometric detector for modern React VK (obfuscated class names)
    let coverEl = null;
    for (let el = target, i = 0; el && el !== document.body && i < 4; el = el.parentElement, i++) {
      const rect = el.getBoundingClientRect?.();
      if (!rect || rect.width < 24 || rect.height < 24 || rect.width > 82 || rect.height > 82) continue;
      if (Math.abs(rect.width - rect.height) > 12) continue;
      if (rect.top < 0 || rect.top > 280) continue;
      const cs = getComputedStyle(el);
      const br = String(cs.borderRadius || '');
      if (br === '50%') continue;
      const isImg = el.tagName === 'IMG' || Boolean(el.querySelector?.('img'));
      const bg = String(el.style?.backgroundImage || cs.backgroundImage || '');
      if (isImg || bg.includes('url(')) {
        coverEl = el;
        break;
      }
    }
    if (!coverEl) return null;

    // Confirm this square cover sits inside an actual VK audio player container (never the page header / avatar!)
    for (let anc = coverEl.parentElement, k = 0; anc && anc !== document.body && k < 10; anc = anc.parentElement, k++) {
      const tag = anc.tagName;
      if (tag === 'HEADER' || tag === 'NAV' || anc.id === 'page_header_cont' || anc.id === 'page_header') break;
      const cls = String(anc.getAttribute?.('class') || '');
      if (/player|top_audio/i.test(cls)) return coverEl;
      if (anc.querySelector?.('input[type="range"], [role="slider"], .slider_slide')) return coverEl;
      if (anc.querySelector?.('[aria-label*="Пауз"], [aria-label*="Воспроиз"], [aria-label*="Следующ"], [aria-label*="Pause"], [aria-label*="Play"]')) return coverEl;
      if (anc.querySelector?.('svg[class*="vkuiIcon--shuffle_outline_24"], svg[class*="vkuiIcon--skip_back_24"], svg[class*="vkuiIcon--play_circle_28"], svg[class*="vkuiIcon--pause_circle_28"]')) return coverEl;
    }
    return null;
  }

  function isPlayerCoverClick(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (target.closest(NON_PLAYER_EXCLUDES)) return false;

    const EXPLICIT_TITLE =
      '.top_audio_player_title_wrap, .top_audio_player_title, .audio_page_player_title, .audio_page_player_title_song, .audio_page_player_title_performer';
    if (target.closest(EXPLICIT_TITLE)) return true;

    return Boolean(findPlayerCoverElement(target));
  }

  function installTopPlayerClickTrigger() {
    if (topPlayerTriggerInstalled) return;
    topPlayerTriggerInstalled = true;

    const PLAYER_CONTAINERS =
      '.top_audio_player, [class*="top_audio_player"], [class*="TopAudioPlayer"], [data-testid*="top-audio"], .audio_page_player2, .audio_page_player_wrap, [class*="AudioPagePlayer"]';
    const INTERACTIVE_CONTROLS =
      'button, [role="button"], a, input, [role="slider"], .slider, .audio_page_player_ctrl, .audio_page_player_btns, .top_audio_player_btn, .audio_page_player_track_slider, .audio_page_player_volume_slider';
    const OWN_HOSTS = '#vkms-stage-host, #vkms-drawer-host, #vkms-picker-host';

    let hoveredCoverEl = null;
    const clearHoveredCover = () => {
      if (hoveredCoverEl) {
        hoveredCoverEl.removeAttribute('data-vkms-cover-hover');
        hoveredCoverEl = null;
      }
    };

    document.addEventListener(
      'mouseover',
      (e) => {
        const cfg = window.VKMS.store?.get();
        if (!cfg?.stage?.clickTopPlayerToOpen || window.VKMS.blockHider?.isPickerActive?.()) {
          clearHoveredCover();
          return;
        }
        const target = e.target;
        if (!target || typeof target.closest !== 'function' || target.closest(OWN_HOSTS)) {
          clearHoveredCover();
          return;
        }
        const next = findPlayerCoverElement(target);
        if (next === hoveredCoverEl) return;
        clearHoveredCover();
        if (next) {
          next.setAttribute('data-vkms-cover-hover', '1');
          hoveredCoverEl = next;
        }
      },
      { passive: true }
    );
    document.documentElement?.addEventListener?.('mouseleave', clearHoveredCover, { passive: true });

    // Capture phase so React / VK handlers cannot swallow clicks on cover art
    document.addEventListener(
      'click',
      (e) => {
        const cfg = window.VKMS.store?.get();
        if (!cfg?.stage?.clickTopPlayerToOpen) return;
        if (window.VKMS.blockHider?.isPickerActive?.()) return;

        const target = e.target;
        if (!target || typeof target.closest !== 'function' || target.closest(OWN_HOSTS)) return;

        if (isPlayerCoverClick(target)) {
          // Ensure we didn't hit a play/prev/next icon sitting next to cover
          const btn = target.closest('button, [role="button"]');
          if (btn) {
            const lbl = `${btn.getAttribute('aria-label') || ''} ${btn.getAttribute('title') || ''}`;
            if (/пауз|воспроиз|след|пред|перемеш|повтор|нравит|добав|удал|громк|звук|pause|play|next|prev|shuffle|repeat|like|mute|vol/i.test(lbl)) {
              return;
            }
          }
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation?.();
          toggle('cover');
          return;
        }

        const playerBar = target.closest(PLAYER_CONTAINERS);
        if (!playerBar) return;
        if (target.closest(INTERACTIVE_CONTROLS)) return;

        e.preventDefault();
        e.stopPropagation();
        toggle('cover');
      },
      true
    );

    // Double-click on the currently playing track row also opens fullscreen
    document.addEventListener('dblclick', (e) => {
      const cfg = window.VKMS.store?.get();
      if (!cfg?.stage?.clickTopPlayerToOpen) return;
      if (window.VKMS.blockHider?.isPickerActive?.()) return;
      const target = e.target;
      if (!target || typeof target.closest !== 'function' || target.closest(OWN_HOSTS)) return;
      if (target.closest('.audio_row_playing, .audio_row_current, [class*="AudioRow"][class*="playing"]')) {
        e.preventDefault();
        open('cover');
      }
    });
  }

  window.VKMS.spotifyStage = {
    open,
    close,
    toggle,
    isOpen: () => isOpen,
    updateState,
    updateSpectrum,
    handleLikeResult,
    applyConfig,
    openMiniPlayerPiP,
    installTopPlayerClickTrigger,
    syncDynamicAccentIfEnabled,
    isPlayerCoverClick,
    cycleSleepTimer,
    setSleepMode,
    getSleepMode: () => sleepMode,
    getSleepLabel,
    generateWaveformBars,
    setBridgeSender(fn) { sendBridgeCommand = fn; },
    setOpenSettingsHandler(fn) { onOpenSettings = fn; },
    setVkLyricsFallback(fn) { onVkLyricsFallback = fn; },
  };
})();
