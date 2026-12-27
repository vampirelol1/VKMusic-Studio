(function () {
  'use strict';

  window.VKMS = window.VKMS || {};

  const HOST_ID = 'vkms-drawer-host';

  const ICONS = {
    expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    picker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/><path d="M13 13l6 6"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="6.34" y1="17.66" x2="4.93" y2="19.07"/><line x1="19.07" y1="4.93" x2="17.66" y2="6.34"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  };

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let host = null;
  let shadow = null;
  let drawerOpen = false;
  let activeTab = 'themes'; // 'themes' | 'accents' | 'blocks' | 'stage' | 'modules'
  let isPlaying = false;
  let toastTimer = 0;
  let isDraggingControl = false;
  let pendingPersistTimer = 0;
  let pendingPersistDraft = null;
  let previewRaf = 0;
  let previewCfg = null;

  function cancelPendingPersist() {
    if (pendingPersistTimer) {
      clearTimeout(pendingPersistTimer);
      pendingPersistTimer = 0;
    }
    pendingPersistDraft = null;
    previewCfg = null;
  }

  function flushPendingPersist() {
    if (pendingPersistTimer) {
      clearTimeout(pendingPersistTimer);
      pendingPersistTimer = 0;
    }
    if (pendingPersistDraft) {
      const draftToSave = pendingPersistDraft;
      pendingPersistDraft = null;
      previewCfg = null;
      window.VKMS.store.update(draftToSave);
    }
  }

  function getOrClonePersistDraft() {
    if (!pendingPersistDraft) {
      pendingPersistDraft = window.VKMS.store.get();
    }
    return pendingPersistDraft;
  }

  function scheduleLiveAccentPreview(nextDraft) {
    pendingPersistDraft = nextDraft;
    previewCfg = nextDraft;
    if (!previewRaf) {
      previewRaf = requestAnimationFrame(() => {
        previewRaf = 0;
        if (!previewCfg) return;
        const accent = previewCfg.accent?.globalColor || '#1DB954';
        const accentText = window.VKMS.colorUtils?.contrastTextColor?.(accent) || '#000000';
        els.root?.style?.setProperty('--accent', accent);
        els.root?.style?.setProperty('--accent-text', accentText);
        window.VKMS.themeEngine?.previewAccent?.(previewCfg);
      });
    }
    if (pendingPersistTimer) clearTimeout(pendingPersistTimer);
    pendingPersistTimer = setTimeout(flushPendingPersist, 180);
  }

  function scheduleLiveRangePersist(mutator) {
    const draft = getOrClonePersistDraft();
    mutator(draft);
    if (pendingPersistTimer) clearTimeout(pendingPersistTimer);
    pendingPersistTimer = setTimeout(flushPendingPersist, 160);
  }

  const fckState = {
    enabled: true,
    markReplaced: true,
    yandexToken: '',
    yandexError: '',
    remoteCount: 0,
    namesCount: 0,
    refreshing: false,
  };

  function syncFckStateFromStorage(data) {
    if (!data) return;
    if (data.settings && typeof data.settings === 'object') {
      fckState.enabled = data.settings.enabled !== false;
      fckState.markReplaced = data.settings.markReplaced !== false;
      fckState.yandexToken = typeof data.settings.yandexToken === 'string' ? data.settings.yandexToken : '';
    }
    if (data.remote_meta && typeof data.remote_meta === 'object' && typeof data.remote_meta.count === 'number') {
      fckState.remoteCount = data.remote_meta.count;
    } else if (Array.isArray(data.remote_entries) && data.remote_entries.length) {
      fckState.remoteCount = data.remote_entries.length;
    }
    if (data.yandex_meta && typeof data.yandex_meta === 'object') {
      if (typeof data.yandex_meta.matchable === 'number') {
        fckState.namesCount = data.yandex_meta.matchable;
      }
      fckState.yandexError = typeof data.yandex_meta.error === 'string' ? data.yandex_meta.error : '';
    }
    if (Array.isArray(data.remote_names) && data.remote_names.length > fckState.namesCount) {
      fckState.namesCount = data.remote_names.length;
    }
  }

  function loadFckState() {
    try {
      chrome.storage.local.get(['settings', 'remote_meta', 'yandex_meta', 'remote_entries', 'remote_names'], (res) => {
        syncFckStateFromStorage(res);
        if (drawerOpen && activeTab === 'modules') render();
      });
    } catch { /* ignore */ }
  }

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      const patch = {};
      let touched = false;
      for (const k of ['settings', 'remote_meta', 'yandex_meta', 'remote_entries', 'remote_names']) {
        if (changes[k]) { patch[k] = changes[k].newValue; touched = true; }
      }
      if (touched) {
        syncFckStateFromStorage(patch);
        if (drawerOpen && activeTab === 'modules') render();
      }
    });
  } catch { /* ignore */ }

  const els = {};

  function buildStyles() {
    return `
      :host {
        all: initial;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        color: #f4f4f5;
      }
      * { box-sizing: border-box; }
      .root { --accent: #1DB954; --accent-text: #000000; }

      /* Backdrop & Slide-over Drawer */
      .backdrop {
        position: fixed;
        inset: 0;
        background: rgba(0,0,0,0.45);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.2s ease;
      }
      .backdrop.open {
        opacity: 1;
        pointer-events: auto;
      }
      .drawer {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        width: min(410px, 95vw);
        background: #141417;
        border-left: 1px solid rgba(255,255,255,0.10);
        box-shadow: -20px 0 60px rgba(0,0,0,0.65);
        display: flex;
        flex-direction: column;
        transform: translateX(102%);
        transition: transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
        pointer-events: auto;
      }
      .drawer.open { transform: translateX(0); }

      .head {
        padding: 16px 18px 12px;
        border-bottom: 1px solid rgba(255,255,255,0.08);
        display: flex;
        flex-direction: column;
        gap: 12px;
        flex-shrink: 0;
      }
      .head-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .brand-dot {
        width: 12px;
        height: 12px;
        border-radius: 4px;
        background: linear-gradient(135deg, #1DB954, #6366F1);
      }
      .brand-name {
        font-size: 16px;
        font-weight: 800;
        letter-spacing: -0.02em;
      }
      .brand-ver {
        font-size: 11px;
        color: rgba(255,255,255,0.5);
        background: rgba(255,255,255,0.07);
        padding: 2px 7px;
        border-radius: 99px;
      }
      .close-btn {
        width: 32px;
        height: 32px;
        border: none;
        border-radius: 50%;
        background: rgba(255,255,255,0.06);
        color: rgba(255,255,255,0.8);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
      }
      .close-btn svg { width: 16px; height: 16px; }
      .close-btn:hover { background: rgba(255,255,255,0.14); color: #fff; }

      .master-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.06);
        border-radius: 10px;
        padding: 8px 10px;
      }
      .seg {
        display: inline-flex;
        background: rgba(0,0,0,0.35);
        padding: 3px;
        border-radius: 8px;
        gap: 2px;
      }
      .seg button {
        border: none;
        background: transparent;
        color: rgba(255,255,255,0.68);
        font: 600 11px/1 inherit;
        padding: 6px 10px;
        border-radius: 6px;
        cursor: pointer;
      }
      .seg button.active {
        background: rgba(255,255,255,0.14);
        color: #fff;
      }

      /* Tabs */
      .tabs {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 4px;
        padding: 8px 12px;
        border-bottom: 1px solid rgba(255,255,255,0.07);
        flex-shrink: 0;
      }
      .tab {
        border: none;
        background: transparent;
        color: rgba(255,255,255,0.58);
        font: 600 11px/1.2 inherit;
        padding: 8px 4px;
        border-radius: 8px;
        cursor: pointer;
        transition: background-color 0.14s, color 0.14s;
      }
      .tab:hover { color: #fff; background: rgba(255,255,255,0.05); }
      .tab.active {
        color: #fff;
        background: rgba(255,255,255,0.11);
      }

      .body {
        flex: 1;
        overflow-y: auto;
        padding: 14px 16px 26px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .body::-webkit-scrollbar { width: 8px; }
      .body::-webkit-scrollbar-thumb {
        background: rgba(255,255,255,0.16);
        border-radius: 99px;
      }

      .section-title {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: rgba(255,255,255,0.52);
        margin: 4px 0 2px;
      }

      /* Switch toggle */
      .switch {
        position: relative;
        width: 38px;
        height: 22px;
        border-radius: 99px;
        background: rgba(255,255,255,0.18);
        border: none;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 0.16s;
        padding: 0;
      }
      .switch::after {
        content: "";
        position: absolute;
        top: 3px;
        left: 3px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #fff;
        transition: transform 0.16s cubic-bezier(0.2, 0.8, 0.2, 1);
      }
      .switch.on { background: var(--accent); }
      .switch.on::after { transform: translateX(16px); background: var(--accent-text); }

      /* Cards & Rows */
      .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 12px;
        border-radius: 10px;
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.06);
      }
      .row-text { min-width: 0; flex: 1; }
      .row-title { font-size: 13px; font-weight: 600; color: #f4f4f5; }
      .row-desc { font-size: 11px; color: rgba(255,255,255,0.54); margin-top: 2px; line-height: 1.35; }

      .btn {
        border: 1px solid rgba(255,255,255,0.14);
        background: rgba(255,255,255,0.07);
        color: #fff;
        border-radius: 10px;
        padding: 10px 14px;
        font: 600 13px/1.2 inherit;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        transition: background-color 0.14s, filter 0.14s;
        width: 100%;
      }
      .btn svg { width: 16px; height: 16px; }
      .btn:hover { background: rgba(255,255,255,0.13); }
      .btn.primary {
        background: var(--accent);
        border-color: transparent;
        color: var(--accent-text);
        font-weight: 700;
      }
      .btn.primary:hover { filter: brightness(1.08); }
      .btn.danger {
        color: #fca5a5;
        border-color: rgba(248,113,113,0.3);
        background: rgba(248,113,113,0.08);
      }
      .btn.small {
        width: auto;
        padding: 5px 9px;
        font-size: 11px;
        border-radius: 7px;
      }
      .btn-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }

      /* Theme cards */
      .theme-grid {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .theme-card {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 12px;
        border-radius: 12px;
        background: rgba(255,255,255,0.04);
        border: 1.5px solid rgba(255,255,255,0.07);
        cursor: pointer;
        text-align: left;
        color: inherit;
        width: 100%;
        transition: border-color 0.15s, background-color 0.15s;
      }
      .theme-card:hover { background: rgba(255,255,255,0.08); }
      .theme-card.active {
        border-color: var(--accent);
        background: rgba(255,255,255,0.08);
      }
      .theme-preview {
        width: 58px;
        height: 40px;
        border-radius: 7px;
        padding: 6px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        border: 1px solid rgba(255,255,255,0.14);
        flex-shrink: 0;
      }
      .tp-bar { height: 6px; border-radius: 3px; width: 70%; }
      .tp-row { display: flex; gap: 4px; align-items: center; }
      .tp-dot { width: 10px; height: 10px; border-radius: 50%; }
      .tp-line { height: 5px; border-radius: 3px; flex: 1; }
      .theme-info { min-width: 0; flex: 1; }
      .theme-name { font-size: 13px; font-weight: 700; color: #fff; }
      .theme-sub { font-size: 11px; color: rgba(255,255,255,0.56); margin-top: 2px; }
      .theme-badge {
        font-size: 10px;
        font-weight: 700;
        padding: 3px 7px;
        border-radius: 99px;
        background: var(--accent);
        color: var(--accent-text);
      }
      .theme-card-actions {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 6px;
        flex-shrink: 0;
      }
      .mode-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        border-radius: 99px;
        border: 1px solid rgba(255,255,255,0.16);
        background: rgba(255,255,255,0.08);
        color: #f4f4f5;
        font-size: 10px;
        font-weight: 700;
        line-height: 1;
        cursor: pointer;
        transition: background-color 0.15s, border-color 0.15s, color 0.15s;
      }
      .mode-pill:hover {
        background: rgba(255,255,255,0.16);
        border-color: rgba(255,255,255,0.28);
      }
      .mode-pill.light {
        background: rgba(255,255,255,0.92);
        border-color: rgba(255,255,255,0.96);
        color: #1d1d1f;
      }
      .mode-pill.light:hover {
        background: #ffffff;
      }
      .mode-pill svg {
        width: 11px;
        height: 11px;
      }

      /* Color Swatches & Pickers */
      .swatches {
        display: grid;
        grid-template-columns: repeat(8, 1fr);
        gap: 6px;
      }
      .swatch {
        aspect-ratio: 1;
        border-radius: 50%;
        border: 2px solid transparent;
        cursor: pointer;
        padding: 0;
        transition: transform 0.12s;
      }
      .swatch:hover { transform: scale(1.1); }
      .swatch.active {
        border-color: #fff;
        box-shadow: 0 0 0 2px rgba(0,0,0,0.6), 0 0 10px rgba(255,255,255,0.4);
      }
      .color-input {
        width: 34px;
        height: 28px;
        border: 1px solid rgba(255,255,255,0.18);
        border-radius: 6px;
        background: transparent;
        padding: 1px;
        cursor: pointer;
        flex-shrink: 0;
      }
      .ov-controls {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }

      /* Sliders & inputs */
      .slider-row {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px 12px;
        border-radius: 10px;
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.06);
      }
      .slider-head {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        font-weight: 600;
      }
      .slider-head span:last-child { color: rgba(255,255,255,0.6); font-variant-numeric: tabular-nums; }
      input[type="range"] {
        width: 100%;
        accent-color: var(--accent);
        cursor: pointer;
      }
      textarea.code-box {
        width: 100%;
        min-height: 92px;
        border-radius: 9px;
        border: 1px solid rgba(255,255,255,0.12);
        background: #0c0c0f;
        color: #e4e4e7;
        font: 12px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace;
        padding: 9px 10px;
        resize: vertical;
      }
      input.text-input {
        width: 100%;
        min-width: 0;
        flex: 1;
        height: 34px;
        border-radius: 8px;
        border: 1px solid rgba(255,255,255,0.14);
        background: #0c0c0f;
        color: #e4e4e7;
        font: 12px/1.2 inherit;
        padding: 0 10px;
      }
      input.text-input:focus {
        outline: none;
        border-color: var(--accent);
      }

      /* Custom hidden items list */
      .hidden-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px;
        border-radius: 8px;
        background: rgba(255,255,255,0.03);
        border: 1px solid rgba(255,255,255,0.06);
      }
      .hi-info { min-width: 0; flex: 1; }
      .hi-label { font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .hi-sel {
        font: 10px/1.2 ui-monospace, SFMono-Regular, Consolas, monospace;
        color: rgba(255,255,255,0.45);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-top: 2px;
      }

      /* Module slot card */
      .slot-card {
        padding: 13px;
        border-radius: 12px;
        background: linear-gradient(145deg, rgba(99,102,241,0.10), rgba(29,185,84,0.07));
        border: 1px solid rgba(255,255,255,0.12);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .slot-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .slot-badge {
        font-size: 10px;
        font-weight: 700;
        padding: 3px 8px;
        border-radius: 99px;
        background: rgba(99,102,241,0.22);
        color: #c7d2fe;
        border: 1px solid rgba(99,102,241,0.4);
      }
      .toast {
        position: fixed;
        bottom: 22px;
        right: 22px;
        background: #222228;
        color: #fff;
        border: 1px solid rgba(255,255,255,0.15);
        border-radius: 10px;
        padding: 9px 14px;
        font-size: 12px;
        font-weight: 600;
        box-shadow: 0 10px 30px rgba(0,0,0,0.5);
        opacity: 0;
        pointer-events: none;
        transform: translateY(8px);
        transition: opacity 0.18s, transform 0.18s;
      }
      .toast.show { opacity: 1; transform: translateY(0); }
    `;
  }

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
  }

  function ensureDom() {
    if (host) return;
    host = document.createElement('div');
    host.id = HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483645;pointer-events:none;';
    shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = buildStyles();

    const root = document.createElement('div');
    root.className = 'root';
    root.innerHTML = `
      <div class="backdrop"></div>

      <aside class="drawer">
        <div class="head">
          <div class="head-top">
            <div class="brand">
              <span class="brand-dot"></span>
              <span class="brand-name">VK Music Studio</span>
              <span class="brand-ver">v1.0.0</span>
            </div>
            <button class="close-btn" data-action="close-drawer" title="Закрыть">${ICONS.close}</button>
          </div>
          <div class="master-row">
            <div style="display:flex;align-items:center;gap:8px;">
              <button class="switch" data-toggle="enabled" title="Включить/выключить дизайн"></button>
              <span style="font-size:12px;font-weight:700;">Дизайн ВК</span>
            </div>
            <div class="seg">
              <button data-scope="music">Только Музыка</button>
              <button data-scope="all">Весь ВК</button>
            </div>
          </div>
        </div>

        <nav class="tabs">
          <button class="tab" data-tab="themes">Темы</button>
          <button class="tab" data-tab="accents">Акценты</button>
          <button class="tab" data-tab="blocks">Блоки</button>
          <button class="tab" data-tab="stage">Плеер</button>
          <button class="tab" data-tab="modules">Модули</button>
        </nav>

        <div class="body"></div>
      </aside>

      <div class="toast"></div>
    `;

    shadow.append(style, root);
    (document.body || document.documentElement).appendChild(host);

    els.root = root;
    els.backdrop = root.querySelector('.backdrop');
    els.drawer = root.querySelector('.drawer');
    els.body = root.querySelector('.body');
    els.masterSwitch = root.querySelector('[data-toggle="enabled"]');
    els.scopeBtns = root.querySelectorAll('[data-scope]');
    els.tabs = root.querySelectorAll('.tab');
    els.toast = root.querySelector('.toast');

    bindEvents();
  }

  function renderThemeCardHtml(t, cfg) {
    const active = cfg.themeId === t.id;
    const isAppleGlass = t.id === 'apple-glass';
    const isLightApple = isAppleGlass && cfg.appearance?.appleGlassMode === 'light';
    const preview = isLightApple && t.lightPreview ? t.lightPreview : t.preview;
    const subtitle = isLightApple && t.lightSubtitle ? t.lightSubtitle : t.subtitle;
    return `
      <div class="theme-card ${active ? 'active' : ''}" data-theme-id="${t.id}" role="button" tabindex="0">
        <div class="theme-preview" style="background:${preview.bg};">
          <div class="tp-bar" style="background:${preview.text};opacity:0.85;"></div>
          <div class="tp-row">
            <div class="tp-dot" style="background:${preview.accent};"></div>
            <div class="tp-line" style="background:${preview.card};"></div>
          </div>
        </div>
        <div class="theme-info">
          <div class="theme-name">${esc(t.name)}</div>
          <div class="theme-sub">${esc(subtitle)}</div>
        </div>
        <div class="theme-card-actions">
          ${active ? `<span class="theme-badge">Активна</span>` : t.tag ? `<span class="brand-ver">${esc(t.tag)}</span>` : ''}
          ${isAppleGlass ? `<button type="button" class="mode-pill ${isLightApple ? 'light' : ''}" data-action="toggle-apple-mode" title="Переключить тёмную и светлую тему Apple Glass">${isLightApple ? ICONS.sun : ICONS.moon}<span>${isLightApple ? 'Светлая' : 'Тёмная'}</span></button>` : ''}
        </div>
      </div>
    `;
  }

  function renderThemesTab(cfg) {
    const { THEME_LIBRARY } = window.VKMS.defaults;
    return `
      <div class="section-title">Цветовые темы сайта</div>
      <div class="theme-grid">
        ${THEME_LIBRARY.map((t) => renderThemeCardHtml(t, cfg)).join('')}
      </div>
      <div class="row-desc" style="padding:4px 2px;">
        Вид полноэкранного плеера (Spotify, Яндекс, YT Music, Apple, SoundCloud, Tidal) переключается кнопкой внутри полноэкранки.
      </div>
    `;
  }

  function renderAccentsTab(cfg) {
    const { ACCENT_SWATCHES, OVERRIDE_SLOTS } = window.VKMS.defaults;
    const g = cfg.accent.globalColor;
    const ov = cfg.accent.overrides;
    return `
      <div class="row">
        <div class="row-text">
          <div class="row-title">Глобальный акцент кнопок</div>
          <div class="row-desc">Меняет все акценты в ВК Музыке одним цветом</div>
        </div>
        <button class="switch ${cfg.accent.enabled ? 'on' : ''}" data-toggle="accent.enabled"></button>
      </div>

      <div class="row">
        <div class="row-text">
          <div class="row-title">Акцент из обложки трека</div>
          <div class="row-desc">Динамически подстраивает цвет кнопок под играющий трек</div>
        </div>
        <button class="switch ${cfg.accent.followCoverColor ? 'on' : ''}" data-toggle="accent.followCoverColor"></button>
      </div>

      <div class="row">
        <div class="row-text">
          <div class="row-title">Основной цвет</div>
          <div class="row-desc">${esc(g)}</div>
        </div>
        <input class="color-input" type="color" data-color="global" value="${esc(g)}">
      </div>

      <div class="swatches">
        ${ACCENT_SWATCHES.map(
          (s) =>
            `<button class="swatch ${g.toUpperCase() === s.color.toUpperCase() ? 'active' : ''}" style="background:${s.color};" data-swatch="${s.color}" title="${esc(s.name)}"></button>`
        ).join('')}
      </div>

      <div class="section-title">Точечные акценты (по одной кнопке)</div>
      ${OVERRIDE_SLOTS.map((slot) => {
        const val = ov[slot.key];
        const displayColor = val || g;
        return `
          <div class="row">
            <div class="row-text">
              <div class="row-title">${esc(slot.label)}</div>
              <div class="row-desc">${val ? `Свой цвет: ${esc(val)}` : 'Как основной'}</div>
            </div>
            <div class="ov-controls">
              <input class="color-input" type="color" data-override-color="${slot.key}" value="${esc(displayColor)}">
              ${val ? `<button class="btn small" data-override-reset="${slot.key}">Сброс</button>` : ''}
            </div>
          </div>
        `;
      }).join('')}

      <div class="section-title">Свои обои / фон</div>
      <div class="row" style="gap:8px;">
        <input class="text-input" type="url" data-role="wp-url" placeholder="https://... ссылка на картинку" value="${esc(cfg.appearance.wallpaperUrl && !String(cfg.appearance.wallpaperUrl).startsWith('data:') ? cfg.appearance.wallpaperUrl : '')}" />
        <button class="btn small primary" data-action="apply-wp-url">Применить</button>
      </div>
      <div class="btn-row">
        <button class="btn small" style="width:100%;" data-action="pick-wp-file">Загрузить файл</button>
        <button class="btn small danger" style="width:100%;${cfg.appearance.wallpaperUrl ? '' : 'opacity:0.45;pointer-events:none;'}" data-action="clear-wp">Убрать фон</button>
      </div>
      <input type="file" accept="image/*" data-role="wp-file" style="display:none;" />
      <div class="slider-row">
        <div class="slider-head"><span>Размытие фона</span><span class="slider-val" data-unit=" px">${cfg.appearance.wallpaperBlur ?? 8} px</span></div>
        <input type="range" min="0" max="40" step="1" data-range="appearance.wallpaperBlur" value="${cfg.appearance.wallpaperBlur ?? 8}">
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>Затемнение фона</span><span class="slider-val" data-unit=" %">${cfg.appearance.wallpaperDim ?? 55} %</span></div>
        <input type="range" min="0" max="90" step="1" data-range="appearance.wallpaperDim" value="${cfg.appearance.wallpaperDim ?? 55}">
      </div>

      <div class="section-title">Форма и стиль</div>
      <div class="slider-row">
        <div class="slider-head"><span>Скругление углов (карточки, обложки, блоки)</span><span class="slider-val" data-unit=" px">${cfg.appearance.borderRadius} px</span></div>
        <input type="range" min="0" max="24" step="1" data-range="appearance.borderRadius" value="${cfg.appearance.borderRadius}">
      </div>
      <div class="row">
        <div class="row-title">Шрифт</div>
        <div class="seg">
          ${(window.VKMS.defaults.FONT_PRESETS || [])
            .map(
              (f) =>
                `<button data-font="${f.id}" class="${cfg.appearance.fontFamily === f.id ? 'active' : ''}">${esc(f.label)}</button>`
            )
            .join('')}
        </div>
      </div>
      <div class="section-title">Свой CSS (для тонкой правки)</div>
      <textarea class="code-box" data-input="appearance.customCss" placeholder="/* Например: .audio_row { opacity: 0.95; } */">${esc(cfg.appearance.customCss)}</textarea>
      <button class="btn small" data-action="save-custom-css">Применить CSS</button>
    `;
  }

  function renderBlocksTab(cfg) {
    const { BLOCK_PRESETS } = window.VKMS.defaults;
    const custom = cfg.blocks.customHidden || [];
    return `
      <div class="row" style="border-color: rgba(29,185,84,0.35); background: rgba(29,185,84,0.08);">
        <div class="row-text">
          <div class="row-title">Дзен-режим (Только музыка)</div>
          <div class="row-desc">Сразу прячет боковые колонки, баннеры и друзей</div>
        </div>
        <button class="switch ${cfg.blocks.zenMode ? 'on' : ''}" data-toggle="blocks.zenMode"></button>
      </div>

      <div class="section-title">Готовые блоки для скрытия</div>
      ${BLOCK_PRESETS.map(
        (p) => `
          <div class="row">
            <div class="row-text">
              <div class="row-title">${esc(p.label)}</div>
              <div class="row-desc">${esc(p.desc)}</div>
            </div>
            <button class="switch ${cfg.blocks.hiddenPresets[p.key] ? 'on' : ''}" data-preset="${p.key}"></button>
          </div>
        `
      ).join('')}

      <div class="section-title">Скрытые пипеткой (${custom.length})</div>
      ${
        custom.length
          ? custom
              .map(
                (item) => `
                  <div class="hidden-item">
                    <div class="hi-info">
                      <div class="hi-label">${esc(item.label)}</div>
                      <div class="hi-sel">${esc(item.selector)}</div>
                    </div>
                    <button class="btn small" data-unhide-id="${esc(item.id)}">Вернуть</button>
                  </div>
                `
              )
              .join('')
          : `<div class="row-desc" style="padding:4px 2px;">Пока нет вручную скрытых элементов. Запустите «Пипетка» в окне расширения или нажмите <b>Alt+Shift+X</b>, чтобы спрятать любой блок на ВК.</div>`
      }
      <button class="btn danger" data-action="restore-all-blocks">${ICONS.trash}<span>Показать все скрытые блоки</span></button>
    `;
  }

  function renderStageTab(cfg) {
    return `
      <div class="section-title">Управление и интерфейс</div>
      <div class="row">
        <div class="row-text">
          <div class="row-title">Всплывающая карточка трека</div>
          <div class="row-desc">Компактное уведомление в углу при смене трека (как в Spotify / Apple)</div>
        </div>
        <button class="switch ${cfg.stage.trackToast !== false ? 'on' : ''}" data-toggle="stage.trackToast"></button>
      </div>
      <div class="row">
        <div class="row-text">
          <div class="row-title">Клик по плееру сверху → обложка</div>
          <div class="row-desc">Открывает полноэкранный режим нажатием на трек</div>
        </div>
        <button class="switch ${cfg.stage.clickTopPlayerToOpen ? 'on' : ''}" data-toggle="stage.clickTopPlayerToOpen"></button>
      </div>
      <div class="row">
        <div class="row-text">
          <div class="row-title">Адаптивный цвет фона</div>
          <div class="row-desc">Подстраивает градиент под цвет обложки</div>
        </div>
        <button class="switch ${cfg.stage.adaptiveBackground ? 'on' : ''}" data-toggle="stage.adaptiveBackground"></button>
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>Размер текста песни</span><span class="slider-val" data-unit=" px">${cfg.stage.lyricsFontSize} px</span></div>
        <input type="range" min="20" max="48" step="1" data-range="stage.lyricsFontSize" value="${cfg.stage.lyricsFontSize}">
      </div>
      <div class="row-desc" style="padding:4px 2px;">
        Стиль обложки (Классика/Винил/Кино), таймер сна, визуализатор и A-B повтор находятся прямо внутри полноэкранного плеера.<br>
        Клавиши: <b>Alt+Shift+S</b> — плеер, <b>Alt+Shift+D</b> — студия, <b>Alt+Shift+X</b> — пипетка.
      </div>
    `;
  }

  function renderModulesTab() {
    return `
      <div class="slot-card" style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.09);">
        <div class="slot-head">
          <div style="font-size:14px;font-weight:800;">FckCensor VK</div>
          <span class="slot-badge" style="background:rgba(255,255,255,0.08);color:#fff;border-color:rgba(255,255,255,0.16);">Встроен · v0.5.6</span>
        </div>
        <div class="row-desc">
          Треков в списке: <b>${fckState.remoteCount}</b> · Названий: <b>${fckState.namesCount}</b>
        </div>
        <div class="row">
          <div class="row-text">
            <div class="row-title">FckCensor включён</div>
            <div class="row-desc">Подмена аудио, обложек и названий треков</div>
          </div>
          <button class="switch ${fckState.enabled ? 'on' : ''}" data-fck-toggle="enabled"></button>
        </div>
        <div class="row">
          <div class="row-text">
            <div class="row-title">Метка ⇄ у подменённых треков</div>
            <div class="row-desc">Значок после названия, если звук заменён</div>
          </div>
          <button class="switch ${fckState.markReplaced ? 'on' : ''}" data-fck-toggle="markReplaced"></button>
        </div>
        <button class="btn primary" data-action="fck-open-editor">Открыть редактор подмен (Alt+Shift+F)</button>
        <button class="btn" data-action="fck-refresh" ${fckState.refreshing ? 'disabled' : ''}>${fckState.refreshing ? 'Обновление…' : 'Обновить список и названия'}</button>

        ${fckState.yandexError ? `
        <div class="section-title" style="margin-top:4px;">OAuth-токен Яндекс Музыки</div>
        <div class="row-desc" style="color:#fca5a5;">Ошибка загрузки названий: ${esc(fckState.yandexError)}</div>
        <div class="row" style="gap:8px;">
          <input class="text-input" type="password" data-role="fck-token" autocomplete="off" spellcheck="false" placeholder="Необязательно — если названия не грузятся" value="${esc(fckState.yandexToken)}" />
          <button class="btn small" data-action="fck-save-token">Сохранить</button>
        </div>
        ` : ''}
        <button class="btn small" style="width:100%;" data-action="fck-download-report">Скачать отчёт диагностики (.txt)</button>
      </div>

      <div class="section-title">Импорт и экспорт настроек (JSON)</div>
      <div class="btn-row">
        <button class="btn" data-action="export-file">Скачать JSON</button>
        <button class="btn" data-action="export-copy">Копировать JSON</button>
      </div>
      <textarea class="code-box" data-role="import-box" placeholder="Вставьте сюда JSON настроек для импорта…"></textarea>
      <button class="btn primary" data-action="import-json">Импортировать настройки</button>

      <div class="section-title">Сброс</div>
      <button class="btn danger" data-action="reset-all">${ICONS.trash}<span>Сбросить все настройки по умолчанию</span></button>
    `;
  }

  function render() {
    if (!host) return;
    const cfg = window.VKMS.store.get();
    const engine = window.VKMS.themeEngine;
    const accent = cfg.accent?.enabled
      ? (engine?.getEffectiveAccent?.() || cfg.accent.globalColor)
      : '#1DB954';
    const accentText = window.VKMS.colorUtils?.contrastTextColor?.(accent) || '#000000';
    els.root.style.setProperty('--accent', accent);
    els.root.style.setProperty('--accent-text', accentText);

    els.masterSwitch.classList.toggle('on', cfg.enabled);
    for (const btn of els.scopeBtns) {
      btn.classList.toggle('active', btn.getAttribute('data-scope') === cfg.scope);
    }
    for (const tab of els.tabs) {
      tab.classList.toggle('active', tab.getAttribute('data-tab') === activeTab);
    }

    // Do NOT rebuild innerHTML while user is dragging a slider/color-picker or typing
    const activeEl = shadow?.activeElement;
    if (
      isDraggingControl ||
      activeEl?.matches?.('input[type="range"], input[type="color"], input[type="url"], input[type="password"], textarea')
    ) {
      return;
    }

    let html = '';
    if (activeTab === 'themes') html = renderThemesTab(cfg);
    else if (activeTab === 'accents') html = renderAccentsTab(cfg);
    else if (activeTab === 'blocks') html = renderBlocksTab(cfg);
    else if (activeTab === 'stage') html = renderStageTab(cfg);
    else if (activeTab === 'modules') html = renderModulesTab();
    els.body.innerHTML = html;
  }

  function bindEvents() {
    const store = window.VKMS.store;

    els.root.addEventListener('click', (e) => {
      if (e.target === els.backdrop) {
        closeDrawer();
        return;
      }

      const tabBtn = e.target.closest('[data-tab]');
      if (tabBtn) {
        activeTab = tabBtn.getAttribute('data-tab');
        render();
        return;
      }

      const scopeBtn = e.target.closest('[data-scope]');
      if (scopeBtn) {
        store.update({ scope: scopeBtn.getAttribute('data-scope') });
        return;
      }

      const modeBtn = e.target.closest('[data-action="toggle-apple-mode"]');
      if (modeBtn) {
        const cur = store.get();
        const nextMode = cur.appearance?.appleGlassMode === 'light' ? 'dark' : 'light';
        const appleTheme = window.VKMS.defaults.THEME_LIBRARY.find((t) => t.id === 'apple-glass');
        store.update((draft) => {
          draft.appearance.appleGlassMode = nextMode;
          if (draft.themeId !== 'apple-glass') {
            draft.themeId = 'apple-glass';
            if (appleTheme?.tokens?.defaultAccent) draft.accent.globalColor = appleTheme.tokens.defaultAccent;
            if (typeof appleTheme?.tokens?.defaultRadius === 'number') draft.appearance.borderRadius = appleTheme.tokens.defaultRadius;
          }
          return draft;
        });
        showToast(nextMode === 'light' ? 'Apple Glass: Светлая' : 'Apple Glass: Тёмная');
        return;
      }

      const themeCard = e.target.closest('[data-theme-id]');
      if (themeCard) {
        cancelPendingPersist();
        const id = themeCard.getAttribute('data-theme-id');
        const found = window.VKMS.defaults.THEME_LIBRARY.find((t) => t.id === id);
        store.update((draft) => {
          draft.themeId = id;
          if (found?.tokens?.defaultAccent) {
            draft.accent.globalColor = found.tokens.defaultAccent;
          }
          if (typeof found?.tokens?.defaultRadius === 'number') {
            draft.appearance.borderRadius = found.tokens.defaultRadius;
          }
          return draft;
        });
        showToast(`Тема: ${found?.name || id}`);
        return;
      }

      const fontBtn = e.target.closest('[data-font]');
      if (fontBtn) {
        store.update({ appearance: { fontFamily: fontBtn.getAttribute('data-font') } });
        return;
      }

      const swatchBtn = e.target.closest('[data-swatch]');
      if (swatchBtn) {
        cancelPendingPersist();
        const color = swatchBtn.getAttribute('data-swatch');
        store.update({ accent: { enabled: true, followCoverColor: false, globalColor: color } });
        return;
      }

      const ovReset = e.target.closest('[data-override-reset]');
      if (ovReset) {
        cancelPendingPersist();
        const key = ovReset.getAttribute('data-override-reset');
        store.update({ accent: { overrides: { [key]: null } } });
        return;
      }

      const toggleBtn = e.target.closest('[data-toggle]');
      if (toggleBtn) {
        const path = toggleBtn.getAttribute('data-toggle');
        store.update((draft) => {
          const parts = path.split('.');
          let obj = draft;
          for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
          const last = parts[parts.length - 1];
          obj[last] = !obj[last];
          return draft;
        });
        return;
      }

      const presetBtn = e.target.closest('[data-preset]');
      if (presetBtn) {
        const key = presetBtn.getAttribute('data-preset');
        store.update((draft) => {
          draft.blocks.hiddenPresets[key] = !draft.blocks.hiddenPresets[key];
          return draft;
        });
        return;
      }

      const unhideBtn = e.target.closest('[data-unhide-id]');
      if (unhideBtn) {
        const id = unhideBtn.getAttribute('data-unhide-id');
        store.update((draft) => {
          draft.blocks.customHidden = draft.blocks.customHidden.filter((x) => x.id !== id);
          return draft;
        });
        return;
      }

      const fckToggle = e.target.closest('[data-fck-toggle]');
      if (fckToggle) {
        const key = fckToggle.getAttribute('data-fck-toggle');
        try {
          chrome.storage.local.get('settings', (res) => {
            const cur = (res && res.settings && typeof res.settings === 'object') ? { ...res.settings } : {};
            const nextVal = key === 'enabled' ? !(cur.enabled !== false) : !(cur.markReplaced !== false);
            cur[key] = nextVal;
            fckState[key] = nextVal;
            chrome.storage.local.set({ settings: cur });
            render();
          });
        } catch { /* ignore */ }
        return;
      }

      const actionBtn = e.target.closest('[data-action]');
      if (!actionBtn) return;
      const act = actionBtn.getAttribute('data-action');
      switch (act) {
        case 'close-drawer':
          closeDrawer();
          break;
        case 'fck-open-editor':
          closeDrawer();
          chrome.runtime.sendMessage({ type: 'VKMS_FCK_OPEN_EDITOR' }).catch(() => {});
          break;
        case 'fck-refresh':
          if (fckState.refreshing) break;
          fckState.refreshing = true;
          render();
          chrome.runtime.sendMessage({ type: 'fck:refresh', force: true }, (res) => {
            const refreshErr = chrome.runtime.lastError;
            chrome.runtime.sendMessage({ type: 'fck:resolve-names' }, () => {
              void chrome.runtime.lastError;
              fckState.refreshing = false;
              loadFckState();
              if (!refreshErr && res?.ok) showToast(`Список и названия обновлены (${res.count || 0})`);
              else showToast('Ошибка обновления списка');
              render();
            });
          });
          break;
        case 'fck-save-token': {
          const input = els.body.querySelector('[data-role="fck-token"]');
          const token = String(input?.value || '').trim();
          chrome.storage.local.get('settings', (res) => {
            const cur = (res && res.settings && typeof res.settings === 'object') ? { ...res.settings } : {};
            cur.yandexToken = token;
            fckState.yandexToken = token;
            chrome.storage.local.set({ settings: cur }, () => {
              showToast(token ? 'Токен сохранён' : 'Токен очищен');
            });
          });
          break;
        }
        case 'fck-download-report':
          chrome.runtime.sendMessage({ type: 'VKMS_FCK_REPORT' }, (res) => {
            const err = chrome.runtime.lastError;
            const text = JSON.stringify(err ? { ok: false, error: err.message } : (res || { ok: false, error: 'no-response' }), null, 2);
            const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'fckcensor-report.txt';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showToast('Отчёт сохранён');
          });
          break;
        case 'restore-all-blocks':
          store.update((draft) => {
            draft.blocks.zenMode = false;
            for (const k of Object.keys(draft.blocks.hiddenPresets)) {
              draft.blocks.hiddenPresets[k] = false;
            }
            draft.blocks.customHidden = [];
            return draft;
          });
          showToast('Все блоки снова показаны');
          break;
        case 'apply-wp-url': {
          const input = els.body.querySelector('[data-role="wp-url"]');
          const url = String(input?.value || '').trim();
          if (url && !/^https?:\/\//i.test(url)) {
            showToast('Нужна ссылка http:// или https://');
            break;
          }
          store.update({ appearance: { wallpaperUrl: url } });
          showToast(url ? 'Обои применены' : 'Фон убран');
          break;
        }
        case 'pick-wp-file': {
          els.body.querySelector('[data-role="wp-file"]')?.click();
          break;
        }
        case 'clear-wp':
          store.update({ appearance: { wallpaperUrl: '' } });
          showToast('Фон убран');
          break;
        case 'save-custom-css': {
          const box = els.body.querySelector('[data-input="appearance.customCss"]');
          if (box) {
            store.update({ appearance: { customCss: box.value } });
            showToast('CSS применён');
          }
          break;
        }
        case 'export-file': {
          const blob = new Blob([store.exportJson()], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'vk-music-studio-config.json';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showToast('Файл JSON сохранён');
          break;
        }
        case 'export-copy':
          navigator.clipboard?.writeText(store.exportJson()).then(
            () => showToast('JSON скопирован'),
            () => showToast('Не удалось скопировать')
          );
          break;
        case 'import-json': {
          const box = els.body.querySelector('[data-role="import-box"]');
          if (!box || !box.value.trim()) {
            showToast('Вставьте JSON в поле выше');
            break;
          }
          try {
            store.importJson(box.value);
            box.value = '';
            showToast('Настройки импортированы!');
          } catch {
            showToast('Ошибка: некорректный JSON');
          }
          break;
        }
        case 'reset-all':
          cancelPendingPersist();
          store.reset();
          showToast('Настройки сброшены');
          break;
      }
    });

    // Track active slider drags so render() never destroys the <input type="range"> mid-drag
    els.root.addEventListener('pointerdown', (e) => {
      if (e.target?.matches?.('input[type="range"]')) {
        isDraggingControl = true;
      }
    });
    const endDrag = () => {
      if (isDraggingControl && shadow?.activeElement?.matches?.('input[type="range"]')) {
        shadow.activeElement.blur();
      }
      isDraggingControl = false;
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    els.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target?.closest?.('.theme-card[role="button"]');
      if (card && e.target === card) {
        e.preventDefault();
        card.click();
      }
    });

    document.addEventListener(
      'keydown',
      (e) => {
        if (!drawerOpen || e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        closeDrawer();
      },
      true
    );

    // Live color & slider inputs (60 FPS rAF preview + debounced storage persist!)
    els.root.addEventListener('input', (e) => {
      const target = e.target;
      if (target.matches('[data-color="global"]')) {
        const hex = String(target.value || '').toUpperCase();
        const desc = target.closest('.row')?.querySelector('.row-desc');
        if (desc) desc.textContent = hex;
        const draft = getOrClonePersistDraft();
        draft.accent.enabled = true;
        draft.accent.followCoverColor = false;
        draft.accent.globalColor = hex;
        scheduleLiveAccentPreview(draft);
      } else if (target.matches('[data-override-color]')) {
        const key = target.getAttribute('data-override-color');
        const hex = String(target.value || '').toUpperCase();
        const row = target.closest('.row');
        const desc = row?.querySelector('.row-desc');
        if (desc) desc.textContent = `Свой цвет: ${hex}`;
        const ovControls = row?.querySelector('.ov-controls');
        if (ovControls && !ovControls.querySelector(`[data-override-reset="${key}"]`)) {
          const btn = document.createElement('button');
          btn.className = 'btn small';
          btn.setAttribute('data-override-reset', key);
          btn.textContent = 'Сброс';
          ovControls.appendChild(btn);
        }
        const draft = getOrClonePersistDraft();
        draft.accent.enabled = true;
        draft.accent.overrides[key] = hex;
        scheduleLiveAccentPreview(draft);
      } else if (target.matches('[data-range]')) {
        const path = target.getAttribute('data-range');
        const val = Number(target.value);
        const valEl = target.closest('.slider-row')?.querySelector('.slider-val');
        if (valEl) {
          valEl.textContent = `${val}${valEl.getAttribute('data-unit') || ''}`;
        }
        scheduleLiveRangePersist((draft) => {
          const parts = path.split('.');
          let obj = draft;
          for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
          obj[parts[parts.length - 1]] = val;
          return draft;
        });
      }
    });

    // Local wallpaper file upload + release drag flag on range/color change
    els.root.addEventListener('change', (e) => {
      const target = e.target;
      if (target.matches('input[type="range"], input[type="color"]')) {
        flushPendingPersist();
        isDraggingControl = false;
        target.blur();
        if (target.matches('input[type="color"]')) {
          render();
        }
        return;
      }
      if (!target.matches('[data-role="wp-file"]')) return;
      const file = target.files && target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          const maxW = 1920;
          const maxH = 1080;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (!w || !h) { showToast('Не удалось прочитать картинку'); return; }
          const scale = Math.min(1, maxW / w, maxH / h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          store.update({ appearance: { wallpaperUrl: dataUrl } });
          showToast('Обои установлены');
        };
        img.onerror = () => showToast('Неверный формат изображения');
        img.src = rawDataUrl;
      };
      reader.onerror = () => showToast('Ошибка чтения файла');
      reader.readAsDataURL(file);
    });
  }

  function mount() {
    ensureDom();
    loadFckState();
    render();
  }

  function openDrawer(tab) {
    ensureDom();
    if (tab) activeTab = tab;
    drawerOpen = true;
    els.drawer.classList.add('open');
    els.backdrop.classList.add('open');
    loadFckState();
    render();
  }

  function closeDrawer() {
    if (!host) return;
    drawerOpen = false;
    els.drawer.classList.remove('open');
    els.backdrop.classList.remove('open');
  }

  function toggleDrawer(tab) {
    if (drawerOpen) closeDrawer();
    else openDrawer(tab);
  }

  function updatePlaying(playing) {
    isPlaying = Boolean(playing);
  }

  window.VKMS.settingsDrawer = {
    mount,
    open: openDrawer,
    close: closeDrawer,
    toggle: toggleDrawer,
    isOpen: () => drawerOpen,
    render,
    updatePlaying,
  };
})();
