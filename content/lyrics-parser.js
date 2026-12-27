(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.VKMS = root.VKMS || {};
    root.VKMS.lyricsParser = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const TIME_TAG_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const META_TAG_RE = /^\[[a-zA-Z]{2,8}:.*\]$/;

  /**
   * Parse LRC text into chronologically sorted `{ time: number, text: string }[]`.
   * Supports multi-timestamp lines (`[00:12.00][01:04.50]Chorus`).
   */
  function parseLrc(lrcText) {
    if (typeof lrcText !== 'string' || !lrcText.trim()) return [];
    const out = [];
    const rows = lrcText.replace(/\r\n?/g, '\n').split('\n');

    for (const rawRow of rows) {
      const row = rawRow.trim();
      if (!row) continue;

      const times = [];
      let match;
      TIME_TAG_RE.lastIndex = 0;
      while ((match = TIME_TAG_RE.exec(row)) !== null) {
        const mins = Number(match[1]) || 0;
        const secs = Number(match[2]) || 0;
        let frac = 0;
        if (match[3] !== undefined) {
          const digits = match[3];
          frac = Number(digits) / Math.pow(10, digits.length);
        }
        times.push(mins * 60 + secs + frac);
      }

      if (!times.length) {
        if (META_TAG_RE.test(row)) continue;
        continue;
      }

      const text = row.replace(TIME_TAG_RE, '').trim();
      if (!text) continue;

      for (const t of times) {
        out.push({ time: Number(t.toFixed(3)), text });
      }
    }

    out.sort((a, b) => a.time - b.time);
    return out;
  }

  /**
   * Binary search for the active lyric line index at `currentTimeSec`.
   * Returns `-1` if `currentTimeSec` is before the first timestamp or list is empty.
   */
  function findActiveLineIndex(lines, currentTimeSec) {
    if (!Array.isArray(lines) || !lines.length) return -1;
    const t = Number(currentTimeSec);
    if (!Number.isFinite(t) || t < lines[0].time) return -1;

    let lo = 0;
    let hi = lines.length - 1;
    let ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid].time <= t) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  function normalizePlainLyrics(text) {
    if (typeof text !== 'string' || !text.trim()) return [];
    return text
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter((line, idx, arr) => {
        // Collapse consecutive blank lines to a single visual break
        if (line === '' && (idx === 0 || idx === arr.length - 1 || arr[idx - 1] === '')) return false;
        return true;
      });
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.floor(Number(seconds) || 0));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  return {
    parseLrc,
    findActiveLineIndex,
    normalizePlainLyrics,
    formatTime,
  };
});
