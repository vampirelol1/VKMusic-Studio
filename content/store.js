(function () {
  'use strict';

  window.VKMS = window.VKMS || {};
  const { STORAGE_KEY, DEFAULT_CONFIG, mergeConfig, clone } = window.VKMS.defaults;

  const MUSIC_ROUTE_RE = /^\/(?:audios(?:-?\d+)?|music|artist|playlist|podcasts|audiobooks|audio)(?:[/?#]|$)/i;

  function isMusicRoute(url) {
    try {
      const u = new URL(url || location.href, location.origin);
      const path = u.pathname + u.search;
      if (MUSIC_ROUTE_RE.test(u.pathname)) return true;
      if (/[?&]z=audio_playlist/i.test(path)) return true;
      if (u.pathname === '/al_audio.php') return true;
      return false;
    } catch {
      return false;
    }
  }

  let current = mergeConfig(DEFAULT_CONFIG);
  let loaded = false;
  const listeners = new Set();
  const routeListeners = new Set();
  let lastHref = location.href;

  function notify() {
    const snapshot = clone(current);
    for (const fn of listeners) {
      try {
        fn(snapshot);
      } catch (err) {
        console.warn('[VKMS store] listener error', err);
      }
    }
  }

  function persist(next) {
    try {
      chrome.storage.local.set({ [STORAGE_KEY]: next });
    } catch {
      // Extension context may be invalidated during reload.
    }
  }

  function load() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get(STORAGE_KEY, (res) => {
          current = mergeConfig(res && res[STORAGE_KEY]);
          loaded = true;
          notify();
          resolve(clone(current));
        });
      } catch {
        current = mergeConfig(DEFAULT_CONFIG);
        loaded = true;
        resolve(clone(current));
      }
    });
  }

  function update(patchOrFn) {
    const draft = clone(current);
    let next;
    if (typeof patchOrFn === 'function') {
      const result = patchOrFn(draft);
      next = mergeConfig(result && typeof result === 'object' ? result : draft);
    } else if (patchOrFn && typeof patchOrFn === 'object') {
      next = mergeConfig({
        ...draft,
        ...patchOrFn,
        accent: patchOrFn.accent
          ? {
              ...draft.accent,
              ...patchOrFn.accent,
              overrides: {
                ...draft.accent.overrides,
                ...(patchOrFn.accent.overrides || {}),
              },
            }
          : draft.accent,
        appearance: patchOrFn.appearance
          ? { ...draft.appearance, ...patchOrFn.appearance }
          : draft.appearance,
        blocks: patchOrFn.blocks
          ? {
              ...draft.blocks,
              ...patchOrFn.blocks,
              hiddenPresets: {
                ...draft.blocks.hiddenPresets,
                ...(patchOrFn.blocks.hiddenPresets || {}),
              },
              customHidden: Array.isArray(patchOrFn.blocks.customHidden)
                ? patchOrFn.blocks.customHidden
                : draft.blocks.customHidden,
            }
          : draft.blocks,
        stage: patchOrFn.stage ? { ...draft.stage, ...patchOrFn.stage } : draft.stage,
        modules: patchOrFn.modules
          ? {
              ...draft.modules,
              ...patchOrFn.modules,
              fckCensorSlot: {
                ...draft.modules.fckCensorSlot,
                ...(patchOrFn.modules.fckCensorSlot || {}),
              },
            }
          : draft.modules,
      });
    } else {
      return clone(current);
    }
    current = next;
    persist(current);
    notify();
    return clone(current);
  }

  function reset() {
    current = mergeConfig(DEFAULT_CONFIG);
    persist(current);
    notify();
    return clone(current);
  }

  function exportJson() {
    return JSON.stringify(
      {
        app: 'VK Music Studio',
        version: '1.0.1',
        exportedAt: new Date().toISOString(),
        config: clone(current),
      },
      null,
      2
    );
  }

  function importJson(jsonString) {
    const parsed = JSON.parse(String(jsonString || ''));
    const raw = parsed && typeof parsed === 'object' && parsed.config ? parsed.config : parsed;
    if (!raw || typeof raw !== 'object') throw new Error('Неверный формат JSON настроек');
    current = mergeConfig(raw);
    persist(current);
    notify();
    return clone(current);
  }

  function isActiveHere(cfg) {
    const c = cfg || current;
    if (!c.enabled) return false;
    return c.scope === 'all' || isMusicRoute(location.href);
  }

  // Listen to storage changes across popup & tabs (skip self-write echo!)
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[STORAGE_KEY]) return;
      const next = mergeConfig(changes[STORAGE_KEY].newValue);
      if (JSON.stringify(next) === JSON.stringify(current)) return;
      current = next;
      notify();
    });
  } catch {
    // Ignore when extension context unavailable.
  }

  // SPA navigation watcher (lightweight URL check; does not mutate VK's history methods destructively)
  function checkRoute() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    for (const fn of routeListeners) {
      try {
        fn(lastHref, isMusicRoute(lastHref));
      } catch {
        // Ignore.
      }
    }
  }
  window.addEventListener('popstate', checkRoute);
  window.addEventListener('hashchange', checkRoute);
  setInterval(checkRoute, 500);

  window.VKMS.store = {
    load,
    get: () => clone(current),
    isLoaded: () => loaded,
    isMusicRoute,
    isActiveHere,
    update,
    reset,
    exportJson,
    importJson,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    onRouteChange(fn) {
      routeListeners.add(fn);
      return () => routeListeners.delete(fn);
    },
  };
})();
