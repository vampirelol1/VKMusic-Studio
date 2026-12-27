(function () {
  'use strict';

  const { STORAGE_KEY, DEFAULT_CONFIG, mergeConfig } = window.VKMS.defaults;

  const ICONS = {
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    volHigh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    volMute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
  };

  let cfg = mergeConfig(DEFAULT_CONFIG);
  let activeTab = null;
  let targetTab = null;
  let playerState = null;
  let sleepMode = 0;
  let sleepLabel = 'Выкл';
  let isSeeking = false;
  let isVolDragging = false;
  let lastCoverKey = '';
  let lastRenderedCover = '__init__';
  let lastPlayIcon = null;
  let lastLikeIcon = null;
  let lastMuteIcon = null;
  const colorCache = new Map();

  function stripFckMark(str) {
    return String(str || '').replace(/\s*\u21C4\s*/g, ' ').replace(/\s+/g, ' ').trim();
  }

  const masterToggle = document.getElementById('masterToggle');
  const notVkBanner = document.getElementById('notVkBanner');
  const npCard = document.getElementById('npCard');
  const npBlur = document.getElementById('npBlur');
  const npCover = document.getElementById('npCover');
  const npTitle = document.getElementById('npTitle');
  const npArtist = document.getElementById('npArtist');
  const jumpVkBtn = document.getElementById('jumpVkBtn');
  const npCur = document.getElementById('npCur');
  const npDur = document.getElementById('npDur');
  const npSeek = document.getElementById('npSeek');
  const npVol = document.getElementById('npVol');
  const btnShuffle = document.getElementById('btnShuffle');
  const btnPrev = document.getElementById('btnPrev');
  const btnPlay = document.getElementById('btnPlay');
  const btnNext = document.getElementById('btnNext');
  const btnRepeat = document.getElementById('btnRepeat');
  const btnLike = document.getElementById('btnLike');
  const btnMute = document.getElementById('btnMute');
  const copyTrackBtn = document.getElementById('copyTrackBtn');
  const ytSearchBtn = document.getElementById('ytSearchBtn');
  const geniusSearchBtn = document.getElementById('geniusSearchBtn');
  const sleepStatus = document.getElementById('sleepStatus');
  const sleepPills = document.getElementById('sleepPills');

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  }

  function isVkUrl(url) {
    try {
      const h = new URL(url || '').hostname.toLowerCase();
      return h === 'vk.com' || h.endsWith('.vk.com') || h === 'vk.ru' || h.endsWith('.vk.ru');
    } catch {
      return false;
    }
  }

  function save(next) {
    cfg = mergeConfig(next);
    chrome.storage.local.set({ [STORAGE_KEY]: cfg });
    renderConfig();
  }

  function renderConfig() {
    const accent = cfg.accent?.enabled ? cfg.accent.globalColor : '#1DB954';
    const accentText = window.VKMS.colorUtils?.contrastTextColor?.(accent) || '#000000';
    document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.style.setProperty('--accent-text', accentText);
    masterToggle.classList.toggle('on', Boolean(cfg.enabled));
  }

  function paintFromRgb(rgb) {
    if (!npCard || !rgb) return;
    const cu = window.VKMS.colorUtils;
    const topRgb = cu?.buildSpotifyGradient ? cu.buildSpotifyGradient(rgb).topRgb : rgb;
    const r = Math.round(topRgb.r);
    const g = Math.round(topRgb.g);
    const b = Math.round(topRgb.b);
    npCard.style.setProperty(
      '--card-bg',
      `linear-gradient(135deg, rgba(${r}, ${g}, ${b}, 0.84), rgba(${Math.round(r * 0.45)}, ${Math.round(g * 0.45)}, ${Math.round(b * 0.45)}, 0.94))`
    );
    npCard.style.setProperty(
      '--card-border',
      `rgba(${Math.min(255, r + 70)}, ${Math.min(255, g + 70)}, ${Math.min(255, b + 70)}, 0.36)`
    );
  }

  function resolvePopupCover(track) {
    if (!track) return '';
    if (track.coverDataUrl && /^data:image\//i.test(track.coverDataUrl)) return track.coverDataUrl;
    if (track.cover && !/^blob:/i.test(track.cover)) return track.cover;
    return '';
  }

  function extractColorFromDataUrl(dataUrl) {
    return new Promise((resolve) => {
      if (!dataUrl || !window.VKMS.colorUtils?.extractAverageColorFromPixels) {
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
      img.src = dataUrl;
    });
  }

  async function applyCoverColor(track) {
    const cover = resolvePopupCover(track);
    const key = cover || `${track?.artist || ''}:${track?.title || ''}`;
    if (key === lastCoverKey) return;
    lastCoverKey = key;

    if (npBlur) {
      npBlur.style.backgroundImage = cover ? `url("${cover.replace(/"/g, '%22')}")` : '';
      npBlur.style.opacity = cover ? '0.42' : '0';
    }
    if (!track) return;

    if (cover && colorCache.has(cover)) {
      paintFromRgb(colorCache.get(cover));
      return;
    }

    const fb = window.VKMS.colorUtils?.fallbackColorFromString?.(`${track.artist || ''}:${track.title || ''}`);
    if (fb) paintFromRgb(fb);

    if (cover && /^data:image\//i.test(cover)) {
      const rgb = await extractColorFromDataUrl(cover);
      if (rgb && key === lastCoverKey) {
        colorCache.set(cover, rgb);
        paintFromRgb(rgb);
      }
    } else if (cover && /^https:\/\//i.test(cover)) {
      try {
        const res = await chrome.runtime.sendMessage({ type: 'VKMS_EXTRACT_COLOR', url: cover });
        if (res && res.ok && res.rgb && key === lastCoverKey) {
          colorCache.set(cover, res.rgb);
          paintFromRgb(res.rgb);
        }
      } catch {
        // Keep fallback tint
      }
    }
  }

  function renderPlayer() {
    const track = playerState?.track || null;
    const isPlaying = Boolean(playerState?.isPlaying);
    const hasVk = Boolean(targetTab?.id);

    notVkBanner.classList.toggle('hidden', hasVk);
    jumpVkBtn.classList.toggle('hidden', !hasVk || targetTab?.id === activeTab?.id);

    npTitle.textContent = track?.title || 'Ничего не играет';
    npArtist.textContent = track?.artist || (hasVk ? 'Включите трек в ВК Музыке' : 'Откройте ВК Музыку');

    const coverSrc = resolvePopupCover(track);
    const coverKey = coverSrc || '__none__';
    if (coverKey !== lastRenderedCover) {
      lastRenderedCover = coverKey;
      npCover.innerHTML = coverSrc
        ? `<img src="${coverSrc.replace(/"/g, '&quot;')}" alt="">`
        : ICONS.note;
    }
    applyCoverColor(track);

    if (isPlaying !== lastPlayIcon) {
      lastPlayIcon = isPlaying;
      btnPlay.innerHTML = isPlaying ? ICONS.pause : ICONS.play;
    }
    btnShuffle.classList.toggle('active', Boolean(playerState?.isShuffle));
    btnRepeat.classList.toggle('active', Boolean(playerState?.isRepeat));
    const likedNow = Boolean(playerState?.isLiked);
    btnLike.classList.toggle('active', likedNow);
    if (likedNow !== lastLikeIcon) {
      lastLikeIcon = likedNow;
      btnLike.innerHTML = likedNow ? ICONS.check : ICONS.plus;
    }

    const dur = Number(playerState?.duration) || 0;
    const cur = Number(playerState?.currentTime) || 0;
    const prog = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : (Number(playerState?.progress) || 0);
    if (!isSeeking) {
      npSeek.value = String(Math.round(prog * 1000));
      npCur.textContent = formatTime(cur);
    }
    npDur.textContent = formatTime(dur);

    const vol = playerState?.isMuted ? 0 : (playerState?.volume ?? 0.8);
    if (!isVolDragging) {
      npVol.value = String(Math.round(Math.max(0, Math.min(1, vol)) * 100));
    }
    const mutedNow = vol <= 0.01;
    if (mutedNow !== lastMuteIcon) {
      lastMuteIcon = mutedNow;
      btnMute.innerHTML = mutedNow ? ICONS.volMute : ICONS.volHigh;
    }

    const hasTrack = Boolean(track?.title);
    copyTrackBtn.disabled = !hasTrack;
    ytSearchBtn.disabled = !hasTrack;
    geniusSearchBtn.disabled = !hasTrack;

    sleepStatus.textContent = sleepLabel || 'Выкл';
    for (const pill of sleepPills.querySelectorAll('[data-sleep]')) {
      pill.classList.toggle('active', Number(pill.getAttribute('data-sleep')) === sleepMode);
    }
  }

  function sendTabMessage(tabId, msg) {
    return new Promise((resolve) => {
      try {
        chrome.tabs.sendMessage(tabId, msg, (res) => {
          if (chrome.runtime.lastError) resolve(null);
          else resolve(res || null);
        });
      } catch {
        resolve(null);
      }
    });
  }

  async function focusVkTab() {
    if (!targetTab?.id) {
      chrome.tabs.create({ url: 'https://vk.com/music' });
      window.close();
      return;
    }
    try {
      await chrome.tabs.update(targetTab.id, { active: true });
      if (targetTab.windowId != null) {
        await chrome.windows.update(targetTab.windowId, { focused: true });
      }
    } catch {
      // Ignore
    }
  }

  async function sendPlayerCmd(cmd, payload) {
    if (!targetTab?.id) return;
    await sendTabMessage(targetTab.id, { type: 'VKMS_PLAYER_CMD', cmd, payload: payload || {} });
    setTimeout(refreshState, 180);
    setTimeout(refreshState, 450);
    setTimeout(refreshState, 900);
  }

  async function openToolOnVk(msg) {
    if (!targetTab?.id) {
      chrome.tabs.create({ url: 'https://vk.com/music' });
      window.close();
      return;
    }
    if (targetTab.id !== activeTab?.id) {
      await focusVkTab();
    }
    await sendTabMessage(targetTab.id, msg);
    window.close();
  }

  async function discoverAndPoll() {
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTab = active || null;

    let vkTabs = [];
    try {
      vkTabs = await chrome.tabs.query({
        url: ['https://vk.com/*', 'https://*.vk.com/*', 'https://vk.ru/*', 'https://*.vk.ru/*'],
      });
    } catch {
      if (activeTab && isVkUrl(activeTab.url)) vkTabs = [activeTab];
    }

    const candidates = await Promise.all(
      vkTabs.map(async (tab) => {
        const res = await sendTabMessage(tab.id, { type: 'VKMS_GET_PLAYER_STATE' });
        return { tab, res };
      })
    );

    const best =
      candidates.find((c) => c.res?.state?.isPlaying) ||
      candidates.find((c) => c.tab.id === activeTab?.id && c.res?.ok) ||
      candidates.find((c) => c.res?.state?.track?.title) ||
      candidates.find((c) => c.res?.ok) ||
      (activeTab && isVkUrl(activeTab.url) ? { tab: activeTab, res: null } : null);

    targetTab = best?.tab || null;
    if (best?.res?.ok) {
      playerState = best.res.state || null;
      sleepMode = Number(best.res.sleepMode) || 0;
      sleepLabel = best.res.sleepLabel || 'Выкл';
    }
    renderPlayer();
  }

  async function refreshState() {
    if (!targetTab?.id) {
      await discoverAndPoll();
      return;
    }
    const res = await sendTabMessage(targetTab.id, { type: 'VKMS_GET_PLAYER_STATE' });
    if (res?.ok) {
      playerState = res.state || null;
      sleepMode = Number(res.sleepMode) || 0;
      sleepLabel = res.sleepLabel || 'Выкл';
      renderPlayer();
    } else {
      await discoverAndPoll();
    }
  }

  // Event bindings
  document.getElementById('openVkBtn').addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://vk.com/music' });
    window.close();
  });
  document.getElementById('npOpenBtn').addEventListener('click', () => {
    focusVkTab().then(() => window.close());
  });
  jumpVkBtn.addEventListener('click', () => {
    focusVkTab().then(() => window.close());
  });

  masterToggle.addEventListener('click', () => save({ ...cfg, enabled: !cfg.enabled }));

  btnShuffle.addEventListener('click', () => sendPlayerCmd('TOGGLE_SHUFFLE'));
  btnPrev.addEventListener('click', () => sendPlayerCmd('PREV'));
  btnPlay.addEventListener('click', () => sendPlayerCmd('PLAY_PAUSE'));
  btnNext.addEventListener('click', () => sendPlayerCmd('NEXT'));
  btnRepeat.addEventListener('click', () => sendPlayerCmd('TOGGLE_REPEAT'));
  btnLike.addEventListener('click', () => sendPlayerCmd('TOGGLE_LIKE'));
  btnMute.addEventListener('click', () => sendPlayerCmd('TOGGLE_MUTE'));

  npCover.addEventListener(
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
              if (npBlur) {
                npBlur.style.backgroundImage = `url("${res.dataUrl.replace(/"/g, '%22')}")`;
                npBlur.style.opacity = '0.42';
              }
              extractColorFromDataUrl(res.dataUrl).then((rgb) => {
                if (rgb) paintFromRgb(rgb);
              });
            } else {
              npCover.innerHTML = ICONS.note;
            }
          })
          .catch(() => {
            npCover.innerHTML = ICONS.note;
          });
        return;
      }
      npCover.innerHTML = ICONS.note;
    },
    true
  );

  const commitSeekIfDragging = () => {
    if (!isSeeking) return;
    isSeeking = false;
    sendPlayerCmd('SEEK', { ratio: Math.max(0, Math.min(1, Number(npSeek.value) / 1000)) });
  };
  const endVolDrag = () => {
    isVolDragging = false;
  };

  npSeek.addEventListener('pointerdown', () => { isSeeking = true; });
  npSeek.addEventListener('input', () => {
    const dur = Number(playerState?.duration) || 0;
    npCur.textContent = formatTime((Number(npSeek.value) / 1000) * dur);
  });
  npSeek.addEventListener('change', commitSeekIfDragging);

  npVol.addEventListener('pointerdown', () => { isVolDragging = true; });
  npVol.addEventListener('input', () => {
    sendPlayerCmd('SET_VOLUME', { volume: Math.max(0, Math.min(1, Number(npVol.value) / 100)) });
  });
  npVol.addEventListener('change', endVolDrag);

  window.addEventListener('pointerup', () => {
    commitSeekIfDragging();
    endVolDrag();
  });
  window.addEventListener('pointercancel', () => {
    isSeeking = false;
    isVolDragging = false;
  });
  window.addEventListener('blur', () => {
    isSeeking = false;
    isVolDragging = false;
  });

  document.getElementById('openDrawerBtn').addEventListener('click', () =>
    openToolOnVk({ type: 'VKMS_OPEN_DRAWER', tab: 'themes' })
  );
  document.getElementById('startPickerBtn').addEventListener('click', () =>
    openToolOnVk({ type: 'VKMS_START_PICKER' })
  );
  document.getElementById('openPipBtn').addEventListener('click', () =>
    openToolOnVk({ type: 'VKMS_OPEN_PIP' })
  );

  copyTrackBtn.addEventListener('click', () => {
    const t = playerState?.track;
    if (!t?.title) return;
    navigator.clipboard?.writeText(`${t.artist || ''} — ${stripFckMark(t.title)}`.trim()).then(() => {
      copyTrackBtn.textContent = 'Скопировано!';
      setTimeout(() => { copyTrackBtn.textContent = 'Копировать'; }, 1200);
    });
  });

  ytSearchBtn.addEventListener('click', () => {
    const t = playerState?.track;
    if (!t?.title) return;
    const q = encodeURIComponent(`${t.artist || ''} ${stripFckMark(t.title)}`.trim());
    chrome.tabs.create({ url: `https://www.youtube.com/results?search_query=${q}` });
    window.close();
  });

  geniusSearchBtn.addEventListener('click', () => {
    const t = playerState?.track;
    if (!t?.title) return;
    const q = encodeURIComponent(`${t.artist || ''} ${stripFckMark(t.title)}`.trim());
    chrome.tabs.create({ url: `https://genius.com/search?q=${q}` });
    window.close();
  });

  sleepPills.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-sleep]');
    if (!btn) return;
    if (!targetTab?.id) await discoverAndPoll();
    if (!targetTab?.id) return;
    const mode = Number(btn.getAttribute('data-sleep'));
    const res = await sendTabMessage(targetTab.id, { type: 'VKMS_SET_SLEEP', mode });
    if (res?.ok) {
      sleepMode = Number(res.sleepMode) || 0;
      sleepLabel = res.sleepLabel || 'Выкл';
      renderPlayer();
    }
  });

  chrome.storage.local.get(STORAGE_KEY, (res) => {
    cfg = mergeConfig(res && res[STORAGE_KEY]);
    renderConfig();
  });

  discoverAndPoll();
  setInterval(refreshState, 700);
})();
