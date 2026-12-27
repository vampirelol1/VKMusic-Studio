(function () {
  'use strict';

  /**
   * VK Music Studio — Content Script Bootstrap
   * Connects store, themeEngine, blockHider, spotifyStage, settingsDrawer,
   * and the MAIN-world vk-bridge via postMessage.
   */

  if (window.__VKMS_BOOTSTRAPPED__) return;
  window.__VKMS_BOOTSTRAPPED__ = true;

  const CHANNEL = 'VKMS_BRIDGE_V1';
  const { store, themeEngine, blockHider, spotifyStage, settingsDrawer, trackToast } = window.VKMS;

  const pendingVkLyrics = new Map();
  let vkLyricsSeq = 1;
  let lastPlayerState = null;
  let lastPickerToggleAt = 0;

  function togglePickerSafe() {
    const now = Date.now();
    if (now - lastPickerToggleAt < 300) return;
    lastPickerToggleAt = now;
    blockHider.togglePicker();
  }

  const ALLOWED_PLAYER_CMDS = new Set([
    'PLAY_PAUSE',
    'PREV',
    'NEXT',
    'TOGGLE_LIKE',
    'TOGGLE_SHUFFLE',
    'TOGGLE_REPEAT',
    'TOGGLE_MUTE',
    'SEEK',
    'SET_VOLUME',
  ]);

  function sendBridge(type, payload) {
    try {
      window.postMessage(
        {
          channel: CHANNEL,
          direction: 'to-main',
          type,
          payload: payload || {},
        },
        '*'
      );
    } catch {
      // Ignore postMessage failures.
    }
  }

  function requestVkLyricsFallback() {
    return new Promise((resolve) => {
      const requestId = vkLyricsSeq++;
      const timer = setTimeout(() => {
        pendingVkLyrics.delete(requestId);
        resolve('');
      }, 3500);
      pendingVkLyrics.set(requestId, (text) => {
        clearTimeout(timer);
        pendingVkLyrics.delete(requestId);
        resolve(text || '');
      });
      sendBridge('FETCH_VK_LYRICS', { requestId });
    });
  }

  function applyAll(cfg) {
    themeEngine.apply(cfg);
    blockHider.apply(cfg);
    spotifyStage.applyConfig(cfg);
    trackToast?.applyConfig?.(cfg);
    if (document.body) {
      settingsDrawer.render();
    }
  }

  // Wire bridge sender & UI callbacks
  spotifyStage.setBridgeSender(sendBridge);
  spotifyStage.setOpenSettingsHandler(() => settingsDrawer.open('stage'));
  spotifyStage.setVkLyricsFallback(requestVkLyricsFallback);
  spotifyStage.installTopPlayerClickTrigger();
  trackToast?.setBridgeSender?.(sendBridge);

  // Listen to MAIN-world bridge messages
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg.channel !== CHANNEL || msg.direction !== 'to-content') return;

    if (msg.type === 'STATE') {
      lastPlayerState = msg.payload || null;
      spotifyStage.updateState(msg.payload);
      spotifyStage.syncDynamicAccentIfEnabled(msg.payload?.track);
      settingsDrawer.updatePlaying(Boolean(msg.payload?.isPlaying));
      trackToast?.onState?.(msg.payload);
    } else if (msg.type === 'SPECTRUM') {
      spotifyStage.updateSpectrum?.(msg.payload);
    } else if (msg.type === 'LIKE_RESULT') {
      spotifyStage.handleLikeResult?.(msg.payload);
    } else if (msg.type === 'VK_LYRICS_RESULT') {
      const cb = pendingVkLyrics.get(msg.payload?.requestId);
      if (cb) cb(msg.payload?.text || '');
    }
  });

  // Listen to popup & background service worker commands
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;

    if (msg.type === 'VKMS_COMMAND') {
      if (msg.command === 'toggle-spotify-stage') {
        spotifyStage.toggle('cover');
      } else if (msg.command === 'toggle-studio-drawer') {
        settingsDrawer.toggle();
      } else if (msg.command === 'toggle-element-picker') {
        togglePickerSafe();
      }
      sendResponse({ ok: true });
      return false;
    }

    if (msg.type === 'VKMS_OPEN_STAGE') {
      spotifyStage.open(msg.mode || 'cover');
      sendResponse({ ok: true });
      return false;
    }

    if (msg.type === 'VKMS_OPEN_PIP') {
      spotifyStage.openMiniPlayerPiP?.();
      sendResponse({ ok: true });
      return false;
    }

    if (msg.type === 'VKMS_OPEN_DRAWER') {
      settingsDrawer.open(msg.tab || 'themes');
      sendResponse({ ok: true });
      return false;
    }

    if (msg.type === 'VKMS_START_PICKER') {
      blockHider.startPicker();
      sendResponse({ ok: true });
      return false;
    }

    if (msg.type === 'VKMS_GET_PLAYER_STATE') {
      const mode = spotifyStage.getSleepMode?.() ?? 0;
      sendResponse({
        ok: true,
        state: lastPlayerState,
        sleepMode: mode,
        sleepLabel: mode === 0 ? 'Выкл' : (spotifyStage.getSleepLabel?.() || 'Выкл'),
      });
      return false;
    }

    if (msg.type === 'VKMS_PLAYER_CMD') {
      if (ALLOWED_PLAYER_CMDS.has(msg.cmd)) {
        sendBridge(msg.cmd, msg.payload || {});
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false });
      }
      return false;
    }

    if (msg.type === 'VKMS_SET_SLEEP') {
      spotifyStage.setSleepMode?.(Number(msg.mode) || 0);
      const mode = spotifyStage.getSleepMode?.() ?? 0;
      sendResponse({
        ok: true,
        sleepMode: mode,
        sleepLabel: mode === 0 ? 'Выкл' : (spotifyStage.getSleepLabel?.() || 'Выкл'),
      });
      return false;
    }

    if (msg.type === 'VKMS_GET_STATUS') {
      sendResponse({
        ok: true,
        isMusicRoute: store.isMusicRoute(location.href),
        stageOpen: spotifyStage.isOpen(),
        pickerActive: blockHider.isPickerActive(),
      });
      return false;
    }

    return false;
  });

  // Fallback shortcut listener for Alt+Shift+X (works even if Chrome cached the old shortcut or on RU layout)
  window.addEventListener(
    'keydown',
    (e) => {
      if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || e.code !== 'KeyX') return;
      const t = (typeof e.composedPath === 'function' && e.composedPath()[0]) || e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      e.preventDefault();
      togglePickerSafe();
    },
    true
  );

  // Apply styles ASAP at document_start to minimize FOUC
  store.subscribe(applyAll);
  store.onRouteChange(() => applyAll(store.get()));

  store.load().then((cfg) => {
    applyAll(cfg);
    if (document.body) {
      settingsDrawer.mount();
      sendBridge('REQUEST_STATE');
    } else {
      document.addEventListener(
        'DOMContentLoaded',
        () => {
          settingsDrawer.mount();
          applyAll(store.get());
          sendBridge('REQUEST_STATE');
        },
        { once: true }
      );
    }
  });
})();
