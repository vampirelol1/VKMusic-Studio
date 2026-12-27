'use strict';

importScripts('../modules/fckcensor/background.js');

/**
 * VK Music Studio — Background Service Worker (MV3)
 * Handles:
 *  - Keyboard command forwarding to the active tab
 *  - CORS-free dominant cover color extraction (OffscreenCanvas)
 *  - Synced & plain lyrics fetching from LRCLIB with Cache API
 */

const COLOR_CACHE_LIMIT = 120;
const LYRICS_CACHE_NAME = 'vkms-lyrics-v1';
const LYRICS_MEMORY_LIMIT = 160;
const FETCH_TIMEOUT_COLOR_MS = 5000;
const FETCH_TIMEOUT_LYRICS_MS = 4500;
const MAX_LYRICS_BYTES = 256 * 1024;
const MISS_TTL_MS = 5 * 60 * 1000;

const colorCache = new Map();
const lyricsCache = new Map();
const lyricsMisses = new Map();

function lruSet(map, key, value, limit) {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  if (map.size > limit) {
    const oldest = map.keys().next().value;
    map.delete(oldest);
  }
}

function isValidHttpsUrl(raw) {
  try {
    const u = new URL(String(raw || ''));
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch {
    return false;
  }
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Saturation-weighted dominant color extraction skipping extreme black/white pixels.
function computeDominantRgb(data) {
  let wSum = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;

  let pSum = 0;
  let prSum = 0;
  let pgSum = 0;
  let pbSum = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 180) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    prSum += r;
    pgSum += g;
    pbSum += b;
    pSum += 1;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 510; // 0..1
    const delta = max - min;
    const sat = delta === 0 ? 0 : delta / (255 - Math.abs(max + min - 255));

    // Skip near-black and near-white extremes when weighted
    if (l < 0.08 || l > 0.92) continue;
    const weight = 0.25 + sat * sat * 3.0;
    rSum += r * weight;
    gSum += g * weight;
    bSum += b * weight;
    wSum += weight;
  }

  if (wSum > 0.1) {
    return {
      r: Math.round(rSum / wSum),
      g: Math.round(gSum / wSum),
      b: Math.round(bSum / wSum),
    };
  }
  if (pSum > 0) {
    return {
      r: Math.round(prSum / pSum),
      g: Math.round(pgSum / pSum),
      b: Math.round(pbSum / pSum),
    };
  }
  return null;
}

async function handleExtractColor(url) {
  try {
    if (!isValidHttpsUrl(url)) return { ok: false, error: 'invalid_url' };
    if (colorCache.has(url)) {
      return { ok: true, rgb: colorCache.get(url), cached: true };
    }
    const res = await fetchWithTimeout(
      url,
      { credentials: 'omit', cache: 'force-cache', redirect: 'follow' },
      FETCH_TIMEOUT_COLOR_MS
    );
    if (!res.ok) return { ok: false, error: `http_${res.status}` };
    const contentType = res.headers.get('content-type') || '';
    if (contentType && !contentType.startsWith('image/')) {
      return { ok: false, error: 'not_image' };
    }
    const blob = await res.blob();
    if (!blob || blob.size === 0 || blob.size > 15 * 1024 * 1024) {
      return { ok: false, error: 'bad_blob' };
    }
    if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') {
      return { ok: false, error: 'no_offscreen_canvas' };
    }
    const bitmap = await createImageBitmap(blob);
    try {
      const size = 24;
      const canvas = new OffscreenCanvas(size, size);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return { ok: false, error: 'no_ctx' };
      ctx.drawImage(bitmap, 0, 0, size, size);
      const imgData = ctx.getImageData(0, 0, size, size);
      const rgb = computeDominantRgb(imgData.data);
      if (!rgb) return { ok: false, error: 'no_pixels' };
      lruSet(colorCache, url, rgb, COLOR_CACHE_LIMIT);
      return { ok: true, rgb };
    } finally {
      if (typeof bitmap.close === 'function') bitmap.close();
    }
  } catch (err) {
    return { ok: false, error: String(err?.message || 'extract_failed') };
  }
}

function cleanTrackNoise(str) {
  return String(str || '')
    .replace(/\s*\u21C4\s*/g, ' ')
    .replace(/\((?:prod\.?|feat\.?|ft\.?|official\s+(?:audio|video|lyric\s+video)|lyrics?|explicit|clean|remaster(?:ed)?(?:\s+\d{4})?|slowed(?:\s*\+\s*reverb)?|speed\s+up|nightcore)[^)]*\)/gi, '')
    .replace(/\[(?:prod\.?|feat\.?|ft\.?|official\s+(?:audio|video|lyric\s+video)|lyrics?|explicit|clean|remaster(?:ed)?(?:\s+\d{4})?)[^\]]*\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normKeyText(str) {
  return cleanTrackNoise(str)
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function primaryArtist(artist) {
  return cleanTrackNoise(artist)
    .split(/,|&|\bx\b|\bfeat\.?\b|\bft\.?\b|\band\b/i)[0]
    .trim();
}

async function fetchJsonSafe(url) {
  const res = await fetchWithTimeout(
    url,
    {
      credentials: 'omit',
      redirect: 'follow',
      headers: {
        Accept: 'application/json',
      },
    },
    FETCH_TIMEOUT_LYRICS_MS
  );
  if (!res.ok) return { ok: false, status: res.status, data: null };
  const cl = Number(res.headers.get('content-length') || 0);
  if (cl > MAX_LYRICS_BYTES) return { ok: false, status: 413, data: null };
  const text = await res.text();
  if (text.length > MAX_LYRICS_BYTES) return { ok: false, status: 413, data: null };
  return { ok: true, status: res.status, data: JSON.parse(text) };
}

function scoreCandidate(cand, normTitle, normArtist, durationSec) {
  const ct = normKeyText(cand.trackName || cand.name || '');
  const ca = normKeyText(cand.artistName || '');
  let score = 0;

  if (ct && ct === normTitle) score += 60;
  else if (ct && normTitle && (ct.includes(normTitle) || normTitle.includes(ct))) score += 32;
  else return -1;

  if (ca && ca === normArtist) score += 45;
  else if (ca && normArtist && (ca.includes(normArtist) || normArtist.includes(ca))) score += 28;
  else score -= 10;

  const cd = Number(cand.duration) || 0;
  if (durationSec > 0 && cd > 0) {
    const diff = Math.abs(cd - durationSec);
    if (diff <= 3) score += 35;
    else if (diff <= 6) score += 22;
    else if (diff <= 12) score += 8;
    else if (diff > 30) score -= 25;
  }

  if (cand.syncedLyrics && String(cand.syncedLyrics).trim()) score += 30;
  else if (cand.plainLyrics && String(cand.plainLyrics).trim()) score += 10;
  else return -1;

  return score;
}

async function handleFetchLyrics(payload) {
  const rawTitle = String(payload?.title || '').trim();
  const rawArtist = String(payload?.artist || '').trim();
  const duration = Math.round(Number(payload?.duration) || 0);
  const force = Boolean(payload?.force);

  const title = cleanTrackNoise(rawTitle) || rawTitle;
  const artist = primaryArtist(rawArtist) || cleanTrackNoise(rawArtist) || rawArtist;
  if (!title || !artist) {
    return { ok: false, syncedLyrics: '', plainLyrics: '', source: '' };
  }

  const cacheKey = `${normKeyText(artist)}|${normKeyText(title)}`;
  if (!force) {
    if (lyricsCache.has(cacheKey)) {
      return { ...lyricsCache.get(cacheKey), cached: true };
    }
    const missAt = lyricsMisses.get(cacheKey);
    if (missAt && Date.now() - missAt < MISS_TTL_MS) {
      return { ok: false, syncedLyrics: '', plainLyrics: '', source: '', cachedMiss: true };
    }
    try {
      const cache = await caches.open(LYRICS_CACHE_NAME);
      const hit = await cache.match(`https://vkms.local/lyrics/${encodeURIComponent(cacheKey)}`);
      if (hit) {
        const parsed = await hit.json();
        if (parsed && parsed.ok) {
          lruSet(lyricsCache, cacheKey, parsed, LYRICS_MEMORY_LIMIT);
          return { ...parsed, cached: true };
        }
      }
    } catch {
      // Cache API unavailable; continue to network.
    }
  }

  let best = null;

  // Step A: Direct LRCLIB exact get
  try {
    const params = new URLSearchParams({
      artist_name: artist,
      track_name: title,
    });
    if (duration > 0) params.set('duration', String(duration));
    const exact = await fetchJsonSafe(`https://lrclib.net/api/get?${params.toString()}`);
    if (exact.ok && exact.data && !exact.data.instrumental) {
      const synced = String(exact.data.syncedLyrics || '').trim();
      const plain = String(exact.data.plainLyrics || '').trim();
      if (synced || plain) {
        best = { ok: true, syncedLyrics: synced, plainLyrics: plain, source: 'lrclib' };
      }
    }
  } catch {
    // Fall through to search.
  }

  // Step B: Search fallback if exact miss or missing synced lyrics
  if (!best || !best.syncedLyrics) {
    try {
      const q = `${artist} ${title}`.trim();
      const search = await fetchJsonSafe(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`);
      if (search.ok && Array.isArray(search.data) && search.data.length) {
        const nt = normKeyText(title);
        const na = normKeyText(artist);
        let bestScore = -1;
        let bestEntry = null;
        for (const item of search.data) {
          if (!item || item.instrumental) continue;
          const sc = scoreCandidate(item, nt, na, duration);
          if (sc > bestScore) {
            bestScore = sc;
            bestEntry = item;
          }
        }
        if (bestEntry && bestScore >= 40) {
          const synced = String(bestEntry.syncedLyrics || '').trim();
          const plain = String(bestEntry.plainLyrics || '').trim();
          if (!best || (synced && !best.syncedLyrics)) {
            best = { ok: true, syncedLyrics: synced, plainLyrics: plain, source: 'lrclib' };
          }
        }
      }
    } catch {
      // Keep exact result if any.
    }
  }

  if (best && best.ok) {
    lruSet(lyricsCache, cacheKey, best, LYRICS_MEMORY_LIMIT);
    lyricsMisses.delete(cacheKey);
    try {
      const cache = await caches.open(LYRICS_CACHE_NAME);
      await cache.put(
        `https://vkms.local/lyrics/${encodeURIComponent(cacheKey)}`,
        new Response(JSON.stringify(best), { headers: { 'content-type': 'application/json' } })
      );
    } catch {
      // Ignore cache write errors.
    }
    return best;
  }

  lruSet(lyricsMisses, cacheKey, Date.now(), LYRICS_MEMORY_LIMIT);
  return { ok: false, syncedLyrics: '', plainLyrics: '', source: '' };
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function handleFetchImageDataUrl(url) {
  try {
    if (!isValidHttpsUrl(url)) return { ok: false, error: 'invalid_url' };
    const res = await fetchWithTimeout(
      url,
      { credentials: 'omit', cache: 'force-cache', redirect: 'follow' },
      8000
    );
    if (!res.ok) return { ok: false, error: `http_${res.status}` };
    const contentType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/')) return { ok: false, error: 'not_image' };
    const buf = await res.arrayBuffer();
    if (!buf || buf.byteLength === 0 || buf.byteLength > 15 * 1024 * 1024) {
      return { ok: false, error: 'bad_size' };
    }
    const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
    return {
      ok: true,
      dataUrl: `data:${contentType};base64,${arrayBufferToBase64(buf)}`,
      ext,
    };
  } catch (err) {
    return { ok: false, error: String(err?.message || 'download_failed') };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  if (message.type === 'VKMS_EXTRACT_COLOR') {
    handleExtractColor(message.url).then(sendResponse);
    return true;
  }

  if (message.type === 'VKMS_FETCH_LYRICS') {
    handleFetchLyrics(message).then(sendResponse);
    return true;
  }

  if (message.type === 'VKMS_FETCH_IMAGE_DATAURL') {
    handleFetchImageDataUrl(message.url).then(sendResponse);
    return true;
  }

  if (message.type === 'VKMS_FCK_OPEN_EDITOR') {
    if (sender?.tab?.id !== undefined) {
      chrome.tabs.sendMessage(sender.tab.id, { type: 'fck:open-editor' }).catch(() => {});
    }
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'VKMS_FCK_REPORT') {
    if (sender?.tab?.id !== undefined) {
      chrome.tabs.sendMessage(sender.tab.id, { type: 'fck:report' }).then(sendResponse).catch(() => sendResponse({ ok: false }));
      return true;
    }
    sendResponse({ ok: false });
    return false;
  }

  return false;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'open-editor') return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab || !tab.id) return;
    await chrome.tabs.sendMessage(tab.id, { type: 'VKMS_COMMAND', command });
  } catch {
    // Active tab may not be a VK page or content script not ready yet.
  }
});
