(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.VKMS = root.VKMS || {};
    root.VKMS.colorUtils = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function hexToRgb(hex) {
    if (typeof hex !== 'string') return { r: 29, g: 185, b: 84 };
    const clean = hex.trim().replace(/^#/, '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 29, g: 185, b: 84 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }

  function rgbToHex(r, g, b) {
    const toH = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
    return `#${toH(r)}${toH(g)}${toH(b)}`.toUpperCase();
  }

  function rgbToHsl(r, g, b) {
    const rn = clamp(r, 0, 255) / 255;
    const gn = clamp(g, 0, 255) / 255;
    const bn = clamp(b, 0, 255) / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rn:
          h = (gn - bn) / d + (gn < bn ? 6 : 0);
          break;
        case gn:
          h = (bn - rn) / d + 2;
          break;
        case bn:
          h = (rn - gn) / d + 4;
          break;
      }
      h /= 6;
    }

    return { h: h * 360, s: s * 100, l: l * 100 };
  }

  function hslToRgb(h, s, l) {
    const hn = (((h % 360) + 360) % 360) / 360;
    const sn = clamp(s, 0, 100) / 100;
    const ln = clamp(l, 0, 100) / 100;

    if (sn === 0) {
      const v = Math.round(ln * 255);
      return { r: v, g: v, b: v };
    }

    const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
    const p = 2 * ln - q;
    const hue2rgb = (t) => {
      let x = t;
      if (x < 0) x += 1;
      if (x > 1) x -= 1;
      if (x < 1 / 6) return p + (q - p) * 6 * x;
      if (x < 1 / 2) return q;
      if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
      return p;
    };

    return {
      r: Math.round(hue2rgb(hn + 1 / 3) * 255),
      g: Math.round(hue2rgb(hn) * 255),
      b: Math.round(hue2rgb(hn - 1 / 3) * 255),
    };
  }

  function shiftLightness(hex, deltaPercent) {
    const { r, g, b } = hexToRgb(hex);
    const hsl = rgbToHsl(r, g, b);
    const out = hslToRgb(hsl.h, hsl.s, clamp(hsl.l + deltaPercent, 0, 100));
    return rgbToHex(out.r, out.g, out.b);
  }

  function rgbaString(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
  }

  function contrastTextColor(hex) {
    const { r, g, b } = hexToRgb(hex);
    const lin = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    // Exact WCAG contrast crossover point between #000000 and #FFFFFF is ~0.179.
    return luminance > 0.179 ? '#000000' : '#FFFFFF';
  }

  function ensureReadableAccent(hex, isLight) {
    const { r, g, b } = hexToRgb(hex);
    const hsl = rgbToHsl(r, g, b);
    if (isLight && hsl.l > 58) {
      if (hsl.s < 18) return '#1D1D1F';
      const dark = hslToRgb(hsl.h, Math.max(hsl.s, 55), 42);
      return rgbToHex(dark.r, dark.g, dark.b);
    }
    if (!isLight && hsl.l < 35) {
      if (hsl.s < 18) return '#E5E7EB';
      const bright = hslToRgb(hsl.h, Math.max(hsl.s, 45), 58);
      return rgbToHex(bright.r, bright.g, bright.b);
    }
    return rgbToHex(r, g, b);
  }

  // Produces a Spotify-style dark ambient gradient clamped to tasteful lightness & saturation.
  function buildSpotifyGradient(rgb) {
    const safe = rgb && Number.isFinite(rgb.r) ? rgb : { r: 44, g: 56, b: 74 };
    const hsl = rgbToHsl(safe.r, safe.g, safe.b);
    const topSat = clamp(hsl.s * 0.72, 8, 52);
    const topLight = clamp(hsl.l * 0.55, 19, 31);
    const midSat = clamp(hsl.s * 0.58, 6, 40);
    const midLight = clamp(hsl.l * 0.34, 11, 17);

    const topRgb = hslToRgb(hsl.h, topSat, topLight);
    const midRgb = hslToRgb(hsl.h, midSat, midLight);

    const topHex = rgbToHex(topRgb.r, topRgb.g, topRgb.b);
    const midHex = rgbToHex(midRgb.r, midRgb.g, midRgb.b);
    const lyricsBg = rgbToHex(
      hslToRgb(hsl.h, clamp(hsl.s * 0.65, 10, 48), clamp(hsl.l * 0.48, 22, 34)).r,
      hslToRgb(hsl.h, clamp(hsl.s * 0.65, 10, 48), clamp(hsl.l * 0.48, 22, 34)).g,
      hslToRgb(hsl.h, clamp(hsl.s * 0.65, 10, 48), clamp(hsl.l * 0.48, 22, 34)).b
    );

    return {
      topHex,
      midHex,
      bottomHex: '#121212',
      lyricsBg,
      topRgb,
      midRgb,
      css: `linear-gradient(180deg, ${topHex} 0%, ${midHex} 58%, #121212 100%)`,
      lyricsCss: `linear-gradient(180deg, ${lyricsBg} 0%, ${topHex} 60%, ${midHex} 100%)`,
    };
  }

  function fallbackColorFromString(str) {
    const s = String(str || 'vkms');
    let hash = 2166136261;
    for (let i = 0; i < s.length; i++) {
      hash ^= s.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const hue = (hash >>> 0) % 360;
    return hslToRgb(hue, 28, 34);
  }

  // Pure saturation-weighted dominant color math (mirrors service worker).
  function extractAverageColorFromPixels(pixels) {
    if (!pixels || pixels.length < 4) return null;
    let wSum = 0;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let pSum = 0;
    let prSum = 0;
    let pgSum = 0;
    let pbSum = 0;

    for (let i = 0; i < pixels.length; i += 4) {
      const a = pixels[i + 3];
      if (a < 180) continue;
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];

      prSum += r;
      pgSum += g;
      pbSum += b;
      pSum += 1;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const l = (max + min) / 510;
      const delta = max - min;
      const sat = delta === 0 ? 0 : delta / (255 - Math.abs(max + min - 255));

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

  return {
    hexToRgb,
    rgbToHex,
    rgbToHsl,
    hslToRgb,
    shiftLightness,
    rgbaString,
    contrastTextColor,
    ensureReadableAccent,
    buildSpotifyGradient,
    fallbackColorFromString,
    extractAverageColorFromPixels,
  };
});
