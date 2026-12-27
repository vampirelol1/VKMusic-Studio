(function () {
  'use strict';

  window.VKMS = window.VKMS || {};

  const STYLE_ID = 'vkms-theme-style';
  const ACCENT_VARS_STYLE_ID = 'vkms-accent-vars-style';
  const WALLPAPER_ID = 'vkms-custom-bg';
  let dynamicAccentHex = null;
  let lastConfig = null;
  let lastStaticCss = '';
  let lastAccentVarsCss = '';

  function getOrCreateStyleById(id) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('style');
      el.id = id;
      const parent = document.head || document.documentElement;
      if (parent) parent.appendChild(el);
    }
    return el;
  }

  function getOrCreateStyle() {
    return getOrCreateStyleById(STYLE_ID);
  }

  function resolveSlotColor(explicitHex, fallbackHex, isLight, allowExactSolid) {
    const { ensureReadableAccent, rgbToHsl, hexToRgb, hslToRgb, rgbToHex } = window.VKMS.colorUtils;
    if (!explicitHex) return ensureReadableAccent(fallbackHex, isLight);
    if (allowExactSolid) return explicitHex.toUpperCase();
    const { r, g, b } = hexToRgb(explicitHex);
    const hsl = rgbToHsl(r, g, b);
    if (isLight && hsl.l > 92) {
      if (hsl.s < 18) return '#1D1D1F';
      const dark = hslToRgb(hsl.h, Math.max(hsl.s, 55), 42);
      return rgbToHex(dark.r, dark.g, dark.b);
    }
    if (!isLight && hsl.l < 8) {
      if (hsl.s < 18) return '#E5E7EB';
      const bright = hslToRgb(hsl.h, Math.max(hsl.s, 45), 58);
      return rgbToHex(bright.r, bright.g, bright.b);
    }
    return explicitHex.toUpperCase();
  }

  function getEffectiveAccent(cfg) {
    if (cfg?.accent?.followCoverColor && dynamicAccentHex) return dynamicAccentHex;
    return cfg?.accent?.globalColor || '#1DB954';
  }

  function syncWallpaperEl(active, cfg) {
    const html = document.documentElement;
    const rawUrl = typeof cfg?.appearance?.wallpaperUrl === 'string' ? cfg.appearance.wallpaperUrl.trim() : '';
    const isValidUrl =
      rawUrl &&
      (/^https?:\/\//i.test(rawUrl) || /^data:image\/[a-z0-9.+-]+;base64,/i.test(rawUrl));
    const want = Boolean(active && isValidUrl);

    let el = document.getElementById(WALLPAPER_ID);
    if (want) {
      if (!el) {
        el = document.createElement('div');
        el.id = WALLPAPER_ID;
        el.setAttribute('aria-hidden', 'true');
        el.innerHTML = '<div class="vkms-bg-img"></div><div class="vkms-bg-dim"></div>';
        const parent = document.body || document.documentElement;
        if (parent) parent.prepend(el);
      }
      const imgEl = el.querySelector('.vkms-bg-img');
      const dimEl = el.querySelector('.vkms-bg-dim');
      const blur = Math.max(0, Math.min(40, Number(cfg?.appearance?.wallpaperBlur ?? 8)));
      const dim = Math.max(0, Math.min(90, Number(cfg?.appearance?.wallpaperDim ?? 55)));
      if (imgEl) {
        const safeUrl = rawUrl.replace(/["\\]/g, (ch) => (ch === '"' ? '%22' : '\\\\'));
        imgEl.style.backgroundImage = `url("${safeUrl}")`;
        imgEl.style.filter = `blur(${blur}px)`;
      }
      if (dimEl) {
        dimEl.style.backgroundColor = `rgba(0, 0, 0, ${(dim / 100).toFixed(2)})`;
      }
      html?.setAttribute('data-vkms-wallpaper', '1');
    } else {
      html?.removeAttribute('data-vkms-wallpaper');
      if (el) {
        const imgEl = el.querySelector('.vkms-bg-img');
        if (imgEl) imgEl.style.backgroundImage = '';
      }
    }
  }

  function buildAccentVarsCss(cfg, theme) {
    if (!cfg?.accent || !cfg.accent.enabled) return '';
    const { shiftLightness, rgbaString, contrastTextColor, ensureReadableAccent } = window.VKMS.colorUtils;
    const isLight = theme?.isDark === false;
    const iconBase = isLight ? '#2C2D2E' : 'rgba(255, 255, 255, 0.88)';
    const hoverGhost = isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.10)';
    const g = ensureReadableAccent(getEffectiveAccent(cfg), isLight);
    const hover = shiftLightness(g, isLight ? -8 : 8);
    const active = shiftLightness(g, isLight ? -14 : -8);
    const soft = rgbaString(g, 0.16);
    const softer = rgbaString(g, 0.10);
    const onAccent = contrastTextColor(g);

    const ov = cfg.accent.overrides || {};
    const play = resolveSlotColor(ov.playButton, g, isLight, true);
    const playHover = shiftLightness(play, isLight ? -8 : 8);
    const playText = contrastTextColor(play);
    const like = resolveSlotColor(ov.likeButton, g, isLight, false);
    const progress = resolveSlotColor(ov.progressBar, g, isLight, false);
    const progressSoft = rgbaString(progress, 0.30);
    const activeTrack = resolveSlotColor(ov.activeTrack, g, isLight, false);
    const activeTrackBg = rgbaString(activeTrack, 0.14);
    const primaryBtn = resolveSlotColor(ov.primaryButtons, g, isLight, true);
    const primaryBtnHover = shiftLightness(primaryBtn, isLight ? -8 : 8);
    const primaryBtnActive = shiftLightness(primaryBtn, -8);
    const primaryBtnText = contrastTextColor(primaryBtn);
    const links = resolveSlotColor(ov.linksAndTabs, g, isLight, false);

    return `
/* Fast CSS custom properties for instant 60 FPS accent updates */
html[data-vkms-active="1"],
html[data-vkms-active="1"] body,
html[data-vkms-active="1"] .vkui__root,
html[data-vkms-active="1"] [class*="vkui--"],
html[data-vkms-active="1"] [scheme] {
  --vkms-accent: ${g};
  --vkms-accent-hover: ${hover};
  --vkms-accent-active: ${active};
  --vkms-accent-soft: ${soft};
  --vkms-accent-softer: ${softer};
  --vkms-accent-text: ${onAccent};
  --vkms-icon-base: ${iconBase};
  --vkms-hover-ghost: ${hoverGhost};
  --vkms-play: ${play};
  --vkms-play-hover: ${playHover};
  --vkms-play-text: ${playText};
  --vkms-like: ${like};
  --vkms-progress: ${progress};
  --vkms-progress-soft: ${progressSoft};
  --vkms-active-track: ${activeTrack};
  --vkms-active-track-bg: ${activeTrackBg};
  --vkms-primary-btn: ${primaryBtn};
  --vkms-primary-btn-hover: ${primaryBtnHover};
  --vkms-primary-btn-active: ${primaryBtnActive};
  --vkms-primary-btn-text: ${primaryBtnText};
  --vkms-links: ${links};

  --vkui--color_background_accent: ${primaryBtn} !important;
  --vkui--color_background_accent_themed: ${primaryBtn} !important;
  --vkui--color_background_accent_hover: ${primaryBtnHover} !important;
  --vkui--color_background_accent_active: ${primaryBtnActive} !important;
  --vkui--color_background_accent_tint: ${soft} !important;
  --vkui--color_background_accent_alternative: ${g} !important;
  --vkui--color_icon_accent: ${links} !important;
  --vkui--color_icon_accent_themed: ${links} !important;
  --vkui--color_text_accent: ${links} !important;
  --vkui--color_text_accent_themed: ${links} !important;
  --vkui--color_text_link: ${links} !important;
  --vkui--color_text_link_themed: ${links} !important;
  --vkui--color_stroke_accent: ${g} !important;
  --vkui--color_stroke_accent_themed: ${g} !important;
  --accent: ${g} !important;
  --button_primary_background: ${primaryBtn} !important;
  --button_primary_foreground: ${primaryBtnText} !important;
  --text_link: ${links} !important;
}
html[data-vkms-active="1"] .audio_page_player_track_slider,
html[data-vkms-active="1"] .audio_page_player_volume_slider,
html[data-vkms-active="1"] .audio_page_player2 [role="slider"],
html[data-vkms-active="1"] .audio_page_player2 [class*="Slider"],
html[data-vkms-active="1"] .audio_page_player_wrap [class*="Slider"],
html[data-vkms-active="1"] .audio_layer_wrap [class*="Slider"],
html[data-vkms-active="1"] [class*="AudioProgress"] {
  --vkui--color_background_accent: var(--vkms-progress) !important;
  --vkui--color_background_accent_themed: var(--vkms-progress) !important;
  --vkui--color_icon_accent: var(--vkms-progress) !important;
  --vkui--color_accent_blue: var(--vkms-progress) !important;
  --music_player_progress_bar_fill: var(--vkms-progress) !important;
  --slider_amount_background: var(--vkms-progress) !important;
  --accent: var(--vkms-progress) !important;
  accent-color: var(--vkms-progress) !important;
}
`;
  }

  function buildAccentCss(cfg) {
    if (!cfg?.accent || !cfg.accent.enabled) return '';

    return `
/* Primary Buttons */
html[data-vkms-active="1"] .vkuiButton--mode-primary,
html[data-vkms-active="1"] [class*="vkuiButton--mode-primary"],
html[data-vkms-active="1"] .vkuiButton--appearance-accent,
html[data-vkms-active="1"] [class*="vkuiButton--appearance-accent"],
html[data-vkms-active="1"] .FlatButton--primary,
html[data-vkms-active="1"] button.flat_button:not(.secondary),
html[data-vkms-active="1"] [class*="AudioMix"] button[class*="play" i] {
  background-color: var(--vkms-primary-btn) !important;
  color: var(--vkms-primary-btn-text) !important;
  border-color: var(--vkms-primary-btn) !important;
}
html[data-vkms-active="1"] .vkuiButton--mode-primary *,
html[data-vkms-active="1"] [class*="vkuiButton--mode-primary"] *,
html[data-vkms-active="1"] .vkuiButton--appearance-accent *,
html[data-vkms-active="1"] [class*="vkuiButton--appearance-accent"] * {
  color: var(--vkms-primary-btn-text) !important;
}
html[data-vkms-active="1"] .vkuiButton--mode-primary:hover,
html[data-vkms-active="1"] [class*="vkuiButton--mode-primary"]:hover,
html[data-vkms-active="1"] .vkuiButton--appearance-accent:hover,
html[data-vkms-active="1"] [class*="vkuiButton--appearance-accent"]:hover,
html[data-vkms-active="1"] .FlatButton--primary:hover {
  background-color: var(--vkms-primary-btn-hover) !important;
}

/* STRICT Play / Pause Buttons ONLY (scoped to players & track rows — never match playlist card overlays!) */
html[data-vkms-active="1"] .audio_page_player_play,
html[data-vkms-active="1"] .top_audio_player_play,
html[data-vkms-active="1"] .audio_layer_wrap .audio_page_player_play,
html[data-vkms-active="1"] .audio_row_play_btn,
html[data-vkms-active="1"] .audio_row__play_btn,
html[data-vkms-active="1"] [class*="AudioRow"] button[class*="play" i],
html[data-vkms-active="1"] .audio_page_player2 button[class*="PlayButton"],
html[data-vkms-active="1"] .audio_page_player_wrap button[class*="PlayButton"],
html[data-vkms-active="1"] .top_audio_player button[class*="PlayButton"],
html[data-vkms-active="1"] .audio_row button[class*="play_btn"],
html[data-vkms-active="1"] .audio_page_player2 button[aria-label="Воспроизвести"],
html[data-vkms-active="1"] .audio_page_player2 button[aria-label="Пауза"],
html[data-vkms-active="1"] .audio_page_player2 button[aria-label="Play"],
html[data-vkms-active="1"] .audio_page_player2 button[aria-label="Pause"],
html[data-vkms-active="1"] .audio_page_player_wrap button[aria-label="Воспроизвести"],
html[data-vkms-active="1"] .audio_page_player_wrap button[aria-label="Пауза"],
html[data-vkms-active="1"] .audio_page_player_wrap button[aria-label="Play"],
html[data-vkms-active="1"] .audio_page_player_wrap button[aria-label="Pause"],
html[data-vkms-active="1"] [class*="AudioPagePlayer"] button[aria-label="Воспроизвести"],
html[data-vkms-active="1"] [class*="AudioPagePlayer"] button[aria-label="Пауза"],
html[data-vkms-active="1"] [class*="AudioPagePlayer"] button[aria-label="Play"],
html[data-vkms-active="1"] [class*="AudioPagePlayer"] button[aria-label="Pause"],
html[data-vkms-active="1"] .top_audio_player button[aria-label="Воспроизвести"],
html[data-vkms-active="1"] .top_audio_player button[aria-label="Пауза"],
html[data-vkms-active="1"] .top_audio_player button[aria-label="Play"],
html[data-vkms-active="1"] .top_audio_player button[aria-label="Pause"] {
  background-color: var(--vkms-play) !important;
  color: var(--vkms-play-text) !important;
  border-radius: 50% !important;
}
html[data-vkms-active="1"] .audio_page_player_play svg,
html[data-vkms-active="1"] .top_audio_player_play svg,
html[data-vkms-active="1"] .audio_layer_wrap .audio_page_player_play svg,
html[data-vkms-active="1"] .audio_row_play_btn svg,
html[data-vkms-active="1"] .audio_row__play_btn svg,
html[data-vkms-active="1"] [class*="AudioRow"] button[class*="play" i] svg,
html[data-vkms-active="1"] .audio_page_player2 button[class*="PlayButton"] svg,
html[data-vkms-active="1"] .audio_page_player_wrap button[class*="PlayButton"] svg,
html[data-vkms-active="1"] .top_audio_player button[class*="PlayButton"] svg,
html[data-vkms-active="1"] .audio_row button[class*="play_btn"] svg,
html[data-vkms-active="1"] .audio_page_player2 button[aria-label="Воспроизвести"] svg,
html[data-vkms-active="1"] .audio_page_player2 button[aria-label="Пауза"] svg,
html[data-vkms-active="1"] .audio_page_player2 button[aria-label="Play"] svg,
html[data-vkms-active="1"] .audio_page_player2 button[aria-label="Pause"] svg,
html[data-vkms-active="1"] .audio_page_player_wrap button[aria-label="Воспроизвести"] svg,
html[data-vkms-active="1"] .audio_page_player_wrap button[aria-label="Пауза"] svg,
html[data-vkms-active="1"] .audio_page_player_wrap button[aria-label="Play"] svg,
html[data-vkms-active="1"] .audio_page_player_wrap button[aria-label="Pause"] svg,
html[data-vkms-active="1"] [class*="AudioPagePlayer"] button[aria-label="Воспроизвести"] svg,
html[data-vkms-active="1"] [class*="AudioPagePlayer"] button[aria-label="Пауза"] svg,
html[data-vkms-active="1"] [class*="AudioPagePlayer"] button[aria-label="Play"] svg,
html[data-vkms-active="1"] [class*="AudioPagePlayer"] button[aria-label="Pause"] svg,
html[data-vkms-active="1"] .top_audio_player button[aria-label="Воспроизвести"] svg,
html[data-vkms-active="1"] .top_audio_player button[aria-label="Пауза"] svg,
html[data-vkms-active="1"] .top_audio_player button[aria-label="Play"] svg,
html[data-vkms-active="1"] .top_audio_player button[aria-label="Pause"] svg {
  color: var(--vkms-play-text) !important;
  fill: var(--vkms-play-text) !important;
}
html[data-vkms-active="1"] .audio_page_player_play:hover,
html[data-vkms-active="1"] .top_audio_player_play:hover,
html[data-vkms-active="1"] .audio_page_player2 button[class*="PlayButton"]:hover,
html[data-vkms-active="1"] .top_audio_player button[class*="PlayButton"]:hover {
  background-color: var(--vkms-play-hover) !important;
  transform: scale(1.04);
}

/* Protect non-play player toolbar buttons from turning into solid colored circles */
html[data-vkms-active="1"] .audio_page_player_prev,
html[data-vkms-active="1"] .audio_page_player_next,
html[data-vkms-active="1"] .audio_page_player_shuffle,
html[data-vkms-active="1"] .audio_page_player_repeat,
html[data-vkms-active="1"] .audio_page_player_broadcast,
html[data-vkms-active="1"] .audio_page_player_btns button:not(.audio_page_player_play):not(.audio_page_player_add):not(.audio_page_player_btn_add):not(:has(svg[class*="vkuiIcon--add"])):not(:has(svg[class*="vkuiIcon--done"])),
html[data-vkms-active="1"] .audio_page_player_ctrl:not(.audio_page_player_play):not(.audio_page_player_add):not(.audio_page_player_btn_add):not(:has(svg[class*="vkuiIcon--add"])):not(:has(svg[class*="vkuiIcon--done"])),
html[data-vkms-active="1"] .top_audio_player_prev,
html[data-vkms-active="1"] .top_audio_player_next,
html[data-vkms-active="1"] .audio_page_player2 button:not(.audio_page_player_play):not(.audio_page_player_add):not(.audio_page_player_btn_add):not([aria-label="Воспроизвести"]):not([aria-label="Пауза"]):not([aria-label="Play"]):not([aria-label="Pause"]):not([aria-label*="Добавить в мою музыку"]):not([aria-label*="Удалить из моей музыки"]):not([aria-label*="Нравится"]):not(:has(svg[class*="vkuiIcon--add"])):not(:has(svg[class*="vkuiIcon--done"])) {
  background-color: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
  color: var(--vkms-icon-base) !important;
}
html[data-vkms-active="1"] .audio_page_player_prev svg,
html[data-vkms-active="1"] .audio_page_player_next svg,
html[data-vkms-active="1"] .audio_page_player_shuffle svg,
html[data-vkms-active="1"] .audio_page_player_repeat svg,
html[data-vkms-active="1"] .audio_page_player_broadcast svg,
html[data-vkms-active="1"] .audio_page_player_btns button:not(.audio_page_player_play):not(.audio_page_player_add):not(.audio_page_player_btn_add):not(.audio_page_player_btn_enabled):not([aria-pressed="true"]):not(:has(svg[class*="vkuiIcon--add"])):not(:has(svg[class*="vkuiIcon--done"])) svg,
html[data-vkms-active="1"] .audio_page_player_ctrl:not(.audio_page_player_play):not(.audio_page_player_add):not(.audio_page_player_btn_add):not(.audio_page_player_btn_enabled):not([aria-pressed="true"]):not(:has(svg[class*="vkuiIcon--add"])):not(:has(svg[class*="vkuiIcon--done"])) svg,
html[data-vkms-active="1"] .audio_page_player2 button:not(.audio_page_player_play):not(.audio_page_player_add):not(.audio_page_player_btn_add):not([aria-label="Воспроизвести"]):not([aria-label="Пауза"]):not([aria-label="Play"]):not([aria-label="Pause"]):not([aria-label*="Добавить в мою музыку"]):not([aria-label*="Удалить из моей музыки"]):not([aria-label*="Нравится"]):not(.audio_page_player_btn_enabled):not([aria-pressed="true"]):not(:has(svg[class*="vkuiIcon--add"])):not(:has(svg[class*="vkuiIcon--done"])) svg {
  color: var(--vkms-icon-base) !important;
  fill: currentColor !important;
}
html[data-vkms-active="1"] .audio_page_player_btns button:not(.audio_page_player_play):hover,
html[data-vkms-active="1"] .audio_page_player_ctrl:not(.audio_page_player_play):hover,
html[data-vkms-active="1"] .top_audio_player_prev:hover,
html[data-vkms-active="1"] .top_audio_player_next:hover {
  background-color: var(--vkms-hover-ghost) !important;
}
html[data-vkms-active="1"] .audio_page_player_btn_enabled,
html[data-vkms-active="1"] .audio_page_player_btn_enabled svg,
html[data-vkms-active="1"] .audio_page_player2 button.audio_page_player_btn_enabled svg,
html[data-vkms-active="1"] .audio_page_player2 button[aria-pressed="true"] svg,
html[data-vkms-active="1"] .audio_page_player_shuffle.audio_page_player_btn_enabled svg,
html[data-vkms-active="1"] .audio_page_player_repeat.audio_page_player_btn_enabled svg {
  color: var(--vkms-accent) !important;
  fill: var(--vkms-accent) !important;
}

/* Like / Add Button (icon color only, never solid circle background) */
html[data-vkms-active="1"] .audio_row__action_add,
html[data-vkms-active="1"] .audio_page_player_add,
html[data-vkms-active="1"] .audio_page_player_btn_add,
html[data-vkms-active="1"] .audio_page_player2 .audio_page_player_add,
html[data-vkms-active="1"] .audio_page_player2 [onmouseover*="Добавить"],
html[data-vkms-active="1"] .audio_page_player2 [onmouseover*="Удалить"],
html[data-vkms-active="1"] .audio_page_player2 [aria-label*="Добавить в мою музыку"],
html[data-vkms-active="1"] .audio_page_player2 [aria-label*="Удалить из моей музыки"],
html[data-vkms-active="1"] .audio_page_player2 button:has(svg[class*="vkuiIcon--add"]),
html[data-vkms-active="1"] .audio_page_player2 button:has(svg[class*="vkuiIcon--done"]),
html[data-vkms-active="1"] .audio_page_player_wrap button:has(svg[class*="vkuiIcon--add"]),
html[data-vkms-active="1"] .audio_page_player_wrap button:has(svg[class*="vkuiIcon--done"]),
html[data-vkms-active="1"] .audio_layer_wrap button:has(svg[class*="vkuiIcon--add"]),
html[data-vkms-active="1"] .audio_layer_wrap button:has(svg[class*="vkuiIcon--done"]),
html[data-vkms-active="1"] .audio_row button:has(svg[class*="vkuiIcon--add"]),
html[data-vkms-active="1"] .audio_row button:has(svg[class*="vkuiIcon--done"]),
html[data-vkms-active="1"] [class*="AudioRow"] button:has(svg[class*="vkuiIcon--add"]),
html[data-vkms-active="1"] [class*="AudioRow"] button:has(svg[class*="vkuiIcon--done"]),
html[data-vkms-active="1"] [aria-label*="Добавить в мою музыку"],
html[data-vkms-active="1"] [aria-label*="Удалить из моей музыки"],
html[data-vkms-active="1"] [aria-label*="Нравится"],
html[data-vkms-active="1"] [class*="LikeButton"] {
  background-color: transparent !important;
  color: var(--vkms-like) !important;
}
html[data-vkms-active="1"] .audio_row__action_add svg,
html[data-vkms-active="1"] .audio_page_player_add svg,
html[data-vkms-active="1"] .audio_page_player_btn_add svg,
html[data-vkms-active="1"] .audio_page_player2 .audio_page_player_add svg,
html[data-vkms-active="1"] .audio_page_player2 [onmouseover*="Добавить"] svg,
html[data-vkms-active="1"] .audio_page_player2 [onmouseover*="Удалить"] svg,
html[data-vkms-active="1"] .audio_page_player2 [aria-label*="Добавить в мою музыку"] svg,
html[data-vkms-active="1"] .audio_page_player2 [aria-label*="Удалить из моей музыки"] svg,
html[data-vkms-active="1"] .audio_page_player2 button:has(svg[class*="vkuiIcon--add"]) svg,
html[data-vkms-active="1"] .audio_page_player2 button:has(svg[class*="vkuiIcon--done"]) svg,
html[data-vkms-active="1"] .audio_page_player2 button:has(svg[class*="vkuiIcon--add"]) svg path,
html[data-vkms-active="1"] .audio_page_player2 button:has(svg[class*="vkuiIcon--done"]) svg path,
html[data-vkms-active="1"] .audio_page_player_wrap button:has(svg[class*="vkuiIcon--add"]) svg,
html[data-vkms-active="1"] .audio_page_player_wrap button:has(svg[class*="vkuiIcon--done"]) svg,
html[data-vkms-active="1"] .audio_page_player_wrap button:has(svg[class*="vkuiIcon--add"]) svg path,
html[data-vkms-active="1"] .audio_page_player_wrap button:has(svg[class*="vkuiIcon--done"]) svg path,
html[data-vkms-active="1"] .audio_layer_wrap button:has(svg[class*="vkuiIcon--add"]) svg,
html[data-vkms-active="1"] .audio_layer_wrap button:has(svg[class*="vkuiIcon--done"]) svg,
html[data-vkms-active="1"] .audio_layer_wrap button:has(svg[class*="vkuiIcon--add"]) svg path,
html[data-vkms-active="1"] .audio_layer_wrap button:has(svg[class*="vkuiIcon--done"]) svg path,
html[data-vkms-active="1"] .audio_row button:has(svg[class*="vkuiIcon--add"]) svg,
html[data-vkms-active="1"] .audio_row button:has(svg[class*="vkuiIcon--done"]) svg,
html[data-vkms-active="1"] .audio_row button:has(svg[class*="vkuiIcon--add"]) svg path,
html[data-vkms-active="1"] .audio_row button:has(svg[class*="vkuiIcon--done"]) svg path,
html[data-vkms-active="1"] [class*="AudioRow"] button:has(svg[class*="vkuiIcon--add"]) svg,
html[data-vkms-active="1"] [class*="AudioRow"] button:has(svg[class*="vkuiIcon--done"]) svg,
html[data-vkms-active="1"] [class*="AudioRow"] button:has(svg[class*="vkuiIcon--add"]) svg path,
html[data-vkms-active="1"] [class*="AudioRow"] button:has(svg[class*="vkuiIcon--done"]) svg path,
html[data-vkms-active="1"] [aria-label*="Добавить в мою музыку"] svg,
html[data-vkms-active="1"] [aria-label*="Удалить из моей музыки"] svg,
html[data-vkms-active="1"] [aria-label*="Нравится"] svg {
  color: var(--vkms-like) !important;
  fill: var(--vkms-like) !important;
}

/* Progress & Volume Sliders */
html[data-vkms-active="1"] .slider_amount,
html[data-vkms-active="1"] .slider .slider_amount,
html[data-vkms-active="1"] .audio_page_player2 .slider_amount,
html[data-vkms-active="1"] .audio_page_player_wrap .slider_amount,
html[data-vkms-active="1"] .audio_layer_wrap .slider_amount,
html[data-vkms-active="1"] .audio_page_player_track_slider .slider_amount,
html[data-vkms-active="1"] .audio_page_player_volume_slider .slider_amount,
html[data-vkms-active="1"] [class*="audio_page_player"] [class*="slider_amount"],
html[data-vkms-active="1"] [class*="audio_page_player"] [class*="Slider"] [class*="filled" i],
html[data-vkms-active="1"] [class*="audio_page_player"] [class*="Slider"] [class*="trackFill" i],
html[data-vkms-active="1"] [class*="AudioPagePlayer"] [class*="filled" i],
html[data-vkms-active="1"] [class*="AudioPagePlayer"] [class*="trackFill" i],
html[data-vkms-active="1"] .vkuiSlider__trackFill,
html[data-vkms-active="1"] [class*="Slider__trackFill"],
html[data-vkms-active="1"] [class*="Slider_trackFill"],
html[data-vkms-active="1"] [class*="Progress__fill"],
html[data-vkms-active="1"] [class*="ProgressBar__filled"],
html[data-vkms-active="1"] [class*="AudioProgress"] [class*="filled"],
html[data-vkms-active="1"] [class*="Slider__dragger"],
html[data-vkms-active="1"] [class*="Slider__dragger"]::before,
html[data-vkms-active="1"] [class*="Slider__connected"] {
  background: var(--vkms-progress) !important;
  background-color: var(--vkms-progress) !important;
}
html[data-vkms-active="1"] .slider_handler,
html[data-vkms-active="1"] [class*="Slider__thumb"],
html[data-vkms-active="1"] [class*="AudioProgress"] [class*="thumb"] {
  background-color: var(--vkms-progress) !important;
  box-shadow: 0 0 0 2px var(--vkms-progress-soft) !important;
}

/* Active Playing Track Row */
html[data-vkms-active="1"] .audio_row.audio_row_playing,
html[data-vkms-active="1"] .audio_row.audio_row_current,
html[data-vkms-active="1"] [class*="audio_row"][class*="playing" i],
html[data-vkms-active="1"] [class*="audio_row"][class*="current" i],
html[data-vkms-active="1"] [class*="AudioRow"][class*="playing" i],
html[data-vkms-active="1"] [class*="AudioRow"][class*="current" i],
html[data-vkms-active="1"] [class*="AudioRow"][class*="active" i],
html[data-vkms-active="1"] [data-audio][class*="playing" i],
html[data-vkms-active="1"] [data-audio][class*="current" i] {
  background-color: var(--vkms-active-track-bg) !important;
  box-shadow: inset 3px 0 0 var(--vkms-active-track) !important;
}
html[data-vkms-active="1"] .audio_row.audio_row_playing .audio_row__title,
html[data-vkms-active="1"] .audio_row.audio_row_current .audio_row__title,
html[data-vkms-active="1"] .audio_row.audio_row_playing .audio_row__title_inner,
html[data-vkms-active="1"] .audio_row.audio_row_current .audio_row__title_inner,
html[data-vkms-active="1"] .audio_row.audio_row_playing .audio_row__title_inner_text,
html[data-vkms-active="1"] .audio_row.audio_row_current .audio_row__title_inner_text,
html[data-vkms-active="1"] [class*="AudioRow"][class*="playing" i] [class*="title" i],
html[data-vkms-active="1"] [class*="AudioRow"][class*="current" i] [class*="title" i] {
  color: var(--vkms-active-track) !important;
}
html[data-vkms-active="1"] .audio_row:hover,
html[data-vkms-active="1"] [class*="AudioRow__root"]:hover {
  background-color: var(--vkms-accent-softer) !important;
}

/* Links & Tabs */
html[data-vkms-active="1"] .ui_tabs_bar .ui_tab_sel,
html[data-vkms-active="1"] .ui_tabs_bar .ui_tab_sel *,
html[data-vkms-active="1"] .audio_section_tab__active,
html[data-vkms-active="1"] .audio_section_tab__active *,
html[data-vkms-active="1"] [class*="vkuiTabsItem--selected"],
html[data-vkms-active="1"] [class*="vkuiTabsItem--selected"] *,
html[data-vkms-active="1"] .CatalogBlock__header a,
html[data-vkms-active="1"] .CatalogBlock__header a *,
html[data-vkms-active="1"] .vkuiLink,
html[data-vkms-active="1"] [class*="vkuiLink"] {
  color: var(--vkms-links) !important;
  border-bottom-color: var(--vkms-links) !important;
}
`;
  }

  function buildThemeSurfaceCss(cfg, theme) {
    const radius = Math.max(0, Math.min(24, Number(cfg.appearance?.borderRadius ?? 12)));
    const rowRadius = Math.max(0, Math.min(radius, 14));
    const coverRadius = Math.max(0, Math.min(radius, 20));
    const isLight = theme?.isDark === false;
    const isDark = theme?.isDark === true;
    const fontPreset = (window.VKMS.defaults?.FONT_PRESETS || []).find((f) => f.id === cfg.appearance?.fontFamily);
    const fontCss = fontPreset && fontPreset.id !== 'system' ? fontPreset.css : '';

    let css = `
/* Shared transitions */
html[data-vkms-active="1"] {
  --vkms-radius: ${radius}px;
}
html[data-vkms-active="1"] .audio_row,
html[data-vkms-active="1"] [class*="AudioRow__root"] {
  transition: background-color 0.16s ease, transform 0.12s ease !important;
}
`;

    if (fontCss) {
      css += `
/* Custom Typography */
html[data-vkms-active="1"] .audio_row__title,
html[data-vkms-active="1"] .audio_row__performers,
html[data-vkms-active="1"] .audio_page_player_title_song,
html[data-vkms-active="1"] .audio_page_player_title_performer,
html[data-vkms-active="1"] .CatalogBlock__title,
html[data-vkms-active="1"] .audio_section_tab {
  font-family: ${fontCss} !important;
}
`;
    }

    if (cfg.stage?.clickTopPlayerToOpen) {
      css += `
/* Visual hint that top VK player & cover open fullscreen stage */
.top_audio_player_title_wrap,
.top_audio_player_title,
.audio_page_player_title,
.audio_page_player_title_song,
.audio_page_player_title_performer,
.audio_page_player_cover,
.audio_page_player_cover img,
.audio_page_player__cover,
.audio_page_player__cover img,
.audio_page_player_wrap [class*="cover" i],
.audio_page_player2 [class*="cover" i],
.audio_page_player2 img,
.top_audio_player img,
[class*="AudioPagePlayer"] img,
[data-fck-cover],
[data-vkms-cover-hover="1"] {
  cursor: pointer !important;
  transition: opacity 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}
.audio_page_player_cover:hover,
.audio_page_player__cover:hover,
[data-vkms-cover-hover="1"] {
  cursor: pointer !important;
  transform: scale(1.06) !important;
  box-shadow: 0 0 0 2px var(--vkms-accent, #1DB954) !important;
}
.top_audio_player_title_wrap:hover,
.audio_page_player_title:hover {
  opacity: 0.86;
}
`;
    }

    if (theme && theme.tokens) {
      const tk = theme.tokens;
      const inputBg = isLight ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.08)';
      const iconPrimary = isLight ? '#2C2D2E' : 'rgba(255, 255, 255, 0.88)';
      const iconMuted = isLight ? '#6B7280' : 'rgba(255, 255, 255, 0.62)';
      const shadowColor = isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(0, 0, 0, 0.38)';
      const popupBg = isLight ? 'rgba(255, 255, 255, 0.98)' : 'rgba(24, 24, 28, 0.97)';
      const popupShadow = isLight ? '0 18px 48px rgba(0, 0, 0, 0.18)' : '0 18px 48px rgba(0, 0, 0, 0.55)';
      const scrollThumb = isLight ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 255, 255, 0.16)';
      const scrollThumbHover = isLight ? 'rgba(0, 0, 0, 0.32)' : 'rgba(255, 255, 255, 0.30)';

      css += `
/* Theme: ${theme.name} (${isLight ? 'Light' : 'Dark'}) */
html[data-vkms-active="1"],
html[data-vkms-active="1"] body,
html[data-vkms-active="1"] #page_layout,
html[data-vkms-active="1"] #page_body,
html[data-vkms-active="1"] .scroll_fix {
  background-color: ${tk.bg} !important;
  color: ${tk.textPrimary} !important;
}

/* Force full VKUI & legacy token override even when VK itself is in Light Mode */
html[data-vkms-active="1"],
html[data-vkms-active="1"] body,
html[data-vkms-active="1"] .vkui__root,
html[data-vkms-active="1"] [class*="vkui--"],
html[data-vkms-active="1"] [scheme] {
  --vkui--color_background: ${tk.bg} !important;
  --vkui--color_background_content: ${tk.contentBg} !important;
  --vkui--color_background_secondary: ${tk.surface} !important;
  --vkui--color_background_secondary_alpha: ${inputBg} !important;
  --vkui--color_background_tertiary: ${tk.surfaceHover} !important;
  --vkui--color_background_modal: ${popupBg} !important;
  --vkui--color_background_modal_inverse: ${popupBg} !important;
  --vkui--color_background_popover: ${popupBg} !important;
  --vkui--color_background_contrast: ${tk.surface} !important;
  --vkui--color_background_contrast_themed: ${tk.surface} !important;
  --vkui--color_field_background: ${inputBg} !important;
  --vkui--color_search_field_background: ${inputBg} !important;
  --vkui--color_header_background: ${tk.surface} !important;
  --vkui--color_text_primary: ${tk.textPrimary} !important;
  --vkui--color_text_secondary: ${tk.textSecondary} !important;
  --vkui--color_text_subhead: ${tk.textSecondary} !important;
  --vkui--color_text_tertiary: ${tk.textSecondary} !important;
  --vkui--color_icon_primary: ${iconPrimary} !important;
  --vkui--color_icon_secondary: ${iconMuted} !important;
  --vkui--color_icon_medium: ${iconMuted} !important;
  --vkui--color_icon_tertiary: ${iconMuted} !important;
  --vkui--color_icon_contrast: #FFFFFF !important;
  --vkui--color_icon_contrast_themed: #FFFFFF !important;
  --vkui--color_separator_primary: ${tk.border} !important;
  --vkui--color_separator_secondary: ${tk.border} !important;
  --background_page: ${tk.bg} !important;
  --background_content: ${tk.contentBg} !important;
  --background_light: ${tk.surface} !important;
  --background_tooltip: ${popupBg} !important;
  --modal_card_background: ${popupBg} !important;
  --popover_background: ${popupBg} !important;
  --dropdown_background: ${popupBg} !important;
  --field_background: ${inputBg} !important;
  --header_background: ${tk.surface} !important;
  --header_text: ${tk.textPrimary} !important;
  --text_primary: ${tk.textPrimary} !important;
  --text_secondary: ${tk.textSecondary} !important;
  --text_name: ${tk.textPrimary} !important;
  --icon_primary: ${iconPrimary} !important;
  --icon_secondary: ${iconMuted} !important;
  --icon_medium: ${iconMuted} !important;
  --icon_tertiary: ${iconMuted} !important;
  --button_secondary_background: ${inputBg} !important;
  --button_secondary_foreground: ${tk.textPrimary} !important;
  --button_tertiary_foreground: ${tk.textPrimary} !important;
  --text_muted: ${tk.textSecondary} !important;
  --content_tint_background: ${tk.surface} !important;
  --search_bar_background: ${inputBg} !important;
  --music_player_background: ${tk.surface} !important;
  --vkui--size_border_radius--regular: ${radius}px !important;
  --vkui--size_border_radius_paper--regular: ${radius}px !important;
  --vkui--size_card_border_radius--regular: ${radius}px !important;
  --vkui--size_control_border_radius--regular: ${Math.min(radius, 16)}px !important;
}

/* Containers, catalog cards, player bar, and search */
html[data-vkms-active="1"] .page_block,
html[data-vkms-active="1"] .audio_page_layout,
html[data-vkms-active="1"] .audio_page__main_block,
html[data-vkms-active="1"] .audio_page_right_column .page_block,
html[data-vkms-active="1"] .CatalogSection,
html[data-vkms-active="1"] .CatalogBlock,
html[data-vkms-active="1"] .audio_section_wrap,
html[data-vkms-active="1"] [class*="CatalogSection"],
html[data-vkms-active="1"] [class*="CatalogBlock"],
html[data-vkms-active="1"] [class*="AudioPage__content"],
html[data-vkms-active="1"] [class*="AudioPage__main"] {
  background-color: ${tk.contentBg} !important;
  color: ${tk.textPrimary} !important;
  border-color: ${tk.border} !important;
}
html[data-vkms-active="1"] .page_block,
html[data-vkms-active="1"] .audio_page_layout,
html[data-vkms-active="1"] .audio_page__main_block {
  border: 1px solid ${tk.border} !important;
}

html[data-vkms-active="1"] .audio_page_player2,
html[data-vkms-active="1"] .audio_page_player_wrap,
html[data-vkms-active="1"] .audio_page_player_fixed,
html[data-vkms-active="1"] #page_header_cont,
html[data-vkms-active="1"] #page_header,
html[data-vkms-active="1"] .audio_section_header {
  background-color: ${tk.surface} !important;
  color: ${tk.textPrimary} !important;
  border-color: ${tk.border} !important;
}

/* Search inputs */
html[data-vkms-active="1"] .audio_section_search,
html[data-vkms-active="1"] .ui_search_new,
html[data-vkms-active="1"] .ui_search_input_block,
html[data-vkms-active="1"] #ts_input,
html[data-vkms-active="1"] .ui_search_field {
  background-color: ${inputBg} !important;
  color: ${tk.textPrimary} !important;
  border-color: ${tk.border} !important;
}
html[data-vkms-active="1"] #ts_input::placeholder,
html[data-vkms-active="1"] .ui_search_field::placeholder {
  color: ${tk.textSecondary} !important;
}

/* Readability for track titles, performers, section headers, left menu & topbar */
html[data-vkms-active="1"] .audio_row__title,
html[data-vkms-active="1"] .audio_row__title_inner,
html[data-vkms-active="1"] .audio_page_player_title_song,
html[data-vkms-active="1"] .top_audio_player_title,
html[data-vkms-active="1"] .CatalogBlock__title,
html[data-vkms-active="1"] .CatalogBlock__header,
html[data-vkms-active="1"] .audio_section_tab,
html[data-vkms-active="1"] .TopHomeLink,
html[data-vkms-active="1"] #side_bar a,
html[data-vkms-active="1"] .left_label,
html[data-vkms-active="1"] nav a,
html[data-vkms-active="1"] [class*="LeftMenu"] a,
html[data-vkms-active="1"] [class*="LeftMenu"] span,
html[data-vkms-active="1"] [class*="SideBar"] a {
  color: ${tk.textPrimary} !important;
}

html[data-vkms-active="1"] .audio_row__performers,
html[data-vkms-active="1"] .audio_row__performers a,
html[data-vkms-active="1"] .audio_row__duration,
html[data-vkms-active="1"] .audio_page_player_title_performer,
html[data-vkms-active="1"] .audio_page_player_duration,
html[data-vkms-active="1"] .CatalogBlock__subtitle,
html[data-vkms-active="1"] .left_menu_nav_wrap a {
  color: ${tk.textSecondary} !important;
}

/* Left sidebar & nav icons readable */
html[data-vkms-active="1"] #side_bar svg,
html[data-vkms-active="1"] .left_icon svg,
html[data-vkms-active="1"] #page_header svg,
html[data-vkms-active="1"] .audio_page_player2 svg {
  color: ${iconPrimary};
}
html[data-vkms-active="1"] .ui_tabs_bar,
html[data-vkms-active="1"] .audio_section_tabs {
  background-color: transparent !important;
  border-color: ${tk.border} !important;
}
html[data-vkms-active="1"] .audio_section_tab__active,
html[data-vkms-active="1"] .ui_tab_sel {
  background-color: ${tk.surfaceHover} !important;
}

/* Subtle shadows on cards */
html[data-vkms-active="1"] .page_block,
html[data-vkms-active="1"] .audio_page_player2 {
  box-shadow: 0 8px 28px ${shadowColor} !important;
}

/* Popovers, context menus, tooltips, dropdown audio player & recipient lists */
html[data-vkms-active="1"] .ui_actions_menu,
html[data-vkms-active="1"] .eltt,
html[data-vkms-active="1"] .audio_layer_wrap,
html[data-vkms-active="1"] .audio_layer_tt,
html[data-vkms-active="1"] [role="menu"],
html[data-vkms-active="1"] [class*="Popover"]:not([class*="Popper"]),
html[data-vkms-active="1"] [class*="Dropdown"],
html[data-vkms-active="1"] [class*="ActionSheet"],
html[data-vkms-active="1"] .tt_w > .wrapped,
html[data-vkms-active="1"] .tt_default .tt_text,
html[data-vkms-active="1"] [role="tooltip"],
html[data-vkms-active="1"] [class*="vkuiTooltipBase"],
html[data-vkms-active="1"] .result_list,
html[data-vkms-active="1"] .selector_dropdown,
html[data-vkms-active="1"] .dd_menu_body,
html[data-vkms-active="1"] [role="listbox"],
html[data-vkms-active="1"] .popup_box_container {
  background-color: ${popupBg} !important;
  color: ${tk.textPrimary} !important;
  border-color: ${tk.border} !important;
  box-shadow: ${popupShadow} !important;
  border-radius: ${Math.min(radius, 18)}px !important;
}
html[data-vkms-active="1"] .eltt_body,
html[data-vkms-active="1"] .audio_layer_rows_wrap,
html[data-vkms-active="1"] .audio_layer_rows_cont,
html[data-vkms-active="1"] .audio_layer_menu,
html[data-vkms-active="1"] .audio_layer_bottom,
html[data-vkms-active="1"] .audio_layer_header,
html[data-vkms-active="1"] .result_list ul,
html[data-vkms-active="1"] .box_body {
  background-color: ${popupBg} !important;
  color: ${tk.textPrimary} !important;
  border-color: ${tk.border} !important;
}
html[data-vkms-active="1"] .tt_w,
html[data-vkms-active="1"] [class*="Tooltip__root"],
html[data-vkms-active="1"] .tt_text {
  background-color: transparent !important;
  box-shadow: none !important;
  border: none !important;
  color: ${tk.textPrimary} !important;
}
html[data-vkms-active="1"] [class*="vkuiPopper"] {
  background-color: transparent !important;
  box-shadow: none !important;
  border: none !important;
  color: ${tk.textPrimary} !important;
}
html[data-vkms-active="1"] .ui_actions_menu_item,
html[data-vkms-active="1"] [role="menuitem"],
html[data-vkms-active="1"] [role="option"],
html[data-vkms-active="1"] .result_list ul li,
html[data-vkms-active="1"] .tt_text * {
  color: ${tk.textPrimary} !important;
  background-color: transparent !important;
}
html[data-vkms-active="1"] .ui_actions_menu_item:hover,
html[data-vkms-active="1"] [role="menuitem"]:hover,
html[data-vkms-active="1"] [role="option"]:hover,
html[data-vkms-active="1"] .result_list ul li:hover,
html[data-vkms-active="1"] .result_list ul li.active {
  background-color: ${tk.surfaceHover} !important;
}
html[data-vkms-active="1"] .tt_up::before,
html[data-vkms-active="1"] .tt_up::after,
html[data-vkms-active="1"] .eltt_top::before,
html[data-vkms-active="1"] .eltt_top::after {
  border-top-color: ${popupBg} !important;
}
html[data-vkms-active="1"] .tt_down::before,
html[data-vkms-active="1"] .tt_down::after,
html[data-vkms-active="1"] .eltt_bottom::before,
html[data-vkms-active="1"] .eltt_bottom::after {
  border-bottom-color: ${popupBg} !important;
}
html[data-vkms-active="1"] [class*="vkuiPopperArrow"] {
  color: ${popupBg} !important;
  fill: ${popupBg} !important;
}

/* Scrollbar */
html[data-vkms-active="1"] ::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
html[data-vkms-active="1"] ::-webkit-scrollbar-track {
  background: ${tk.bg};
}
html[data-vkms-active="1"] ::-webkit-scrollbar-thumb {
  background: ${scrollThumb};
  border-radius: 99px;
}
html[data-vkms-active="1"] ::-webkit-scrollbar-thumb:hover {
  background: ${scrollThumbHover};
}
`;

      // Preserve VK Mix hero controls on dark themes (no opaque child backgrounds hiding the play button)
      if (isDark) {
        css += `
/* Darken nested white halves of match/friend/playlist cards without breaking VK Mix hero button */
html[data-vkms-active="1"] .audio_pl_snippet,
html[data-vkms-active="1"] .audio_pl_item2,
html[data-vkms-active="1"] [class*="AudioCard"]:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="MatchCard"] > div:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="TasteMatch"] > div:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="FriendsMatch"] > div:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="Snippet"] > div:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="CatalogBlock"] [class*="tracks"]:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="CatalogBlock"] [class*="TrackList"]:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="CatalogBlock"] [class*="list"]:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="CatalogBlock"] [class*="body"]:not([style*="gradient"]) {
  background-color: ${tk.surface} !important;
  color: ${tk.textPrimary} !important;
  border-color: ${tk.border} !important;
}
html[data-vkms-active="1"] .CatalogBlock__title,
html[data-vkms-active="1"] .CatalogBlock__header,
html[data-vkms-active="1"] .audio_row__title,
html[data-vkms-active="1"] .audio_row__title_inner,
html[data-vkms-active="1"] .audio_pl_snippet__title,
html[data-vkms-active="1"] .audio_pl_item2__title,
html[data-vkms-active="1"] [class*="Snippet"] [class*="title"],
html[data-vkms-active="1"] [class*="Match"] [class*="title"] {
  color: ${tk.textPrimary} !important;
}
html[data-vkms-active="1"] .CatalogBlock__subtitle,
html[data-vkms-active="1"] .audio_row__performers {
  color: ${tk.textSecondary} !important;
}
`;
      }
      if (isLight) {
        css += `
/* Lighten nested dark halves of match/friend/playlist cards when VK itself is in Dark Mode */
html[data-vkms-active="1"] .audio_pl_snippet,
html[data-vkms-active="1"] .audio_pl_item2,
html[data-vkms-active="1"] [class*="AudioCard"]:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="MatchCard"] > div:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="TasteMatch"] > div:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="FriendsMatch"] > div:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="Snippet"] > div:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="CatalogBlock"] [class*="tracks"]:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="CatalogBlock"] [class*="TrackList"]:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="CatalogBlock"] [class*="list"]:not([style*="gradient"]),
html[data-vkms-active="1"] [class*="CatalogBlock"] [class*="body"]:not([style*="gradient"]) {
  background-color: ${tk.surface} !important;
  color: ${tk.textPrimary} !important;
  border-color: ${tk.border} !important;
}
html[data-vkms-active="1"] .CatalogBlock__title,
html[data-vkms-active="1"] .CatalogBlock__header,
html[data-vkms-active="1"] .audio_row__title,
html[data-vkms-active="1"] .audio_row__title_inner,
html[data-vkms-active="1"] .audio_pl_snippet__title,
html[data-vkms-active="1"] .audio_pl_item2__title,
html[data-vkms-active="1"] [class*="Snippet"] [class*="title"],
html[data-vkms-active="1"] [class*="Match"] [class*="title"],
html[data-vkms-active="1"] #page_header_cont a,
html[data-vkms-active="1"] #page_header_cont button,
html[data-vkms-active="1"] .audio_page_player2 .audio_page_player_title_song {
  color: ${tk.textPrimary} !important;
}
html[data-vkms-active="1"] .CatalogBlock__subtitle,
html[data-vkms-active="1"] .audio_row__performers,
html[data-vkms-active="1"] .audio_page_player2 .audio_page_player_title_performer {
  color: ${tk.textSecondary} !important;
}
html[data-vkms-active="1"] .audio_section_tab,
html[data-vkms-active="1"] .audio_section_tab *,
html[data-vkms-active="1"] .audio_section_tab__active,
html[data-vkms-active="1"] .audio_section_tab__active *,
html[data-vkms-active="1"] .audio_section_tab a,
html[data-vkms-active="1"] .ui_tab,
html[data-vkms-active="1"] .ui_tab_sel,
html[data-vkms-active="1"] [class*="vkuiTabsItem"],
html[data-vkms-active="1"] [class*="vkuiTabsItem"] span,
html[data-vkms-active="1"] .audio_friends_list a,
html[data-vkms-active="1"] .audio_friends_list [class*="name" i],
html[data-vkms-active="1"] .CatalogBlock__header a,
html[data-vkms-active="1"] .CatalogBlock__header span,
html[data-vkms-active="1"] [class*="AudioFriends"] a,
html[data-vkms-active="1"] [class*="Friend"] a,
html[data-vkms-active="1"] .audio_page__shuffle_all,
html[data-vkms-active="1"] .audio_page__shuffle_all *,
html[data-vkms-active="1"] .audio_page__shuffle_all_button,
html[data-vkms-active="1"] .audio_page__shuffle_all_button *,
html[data-vkms-active="1"] [class*="ShuffleAll"],
html[data-vkms-active="1"] [class*="ShuffleAll"] * {
  color: ${tk.textPrimary} !important;
}
html[data-vkms-active="1"] .audio_page_player2 button:not(.audio_page_player_play):not([aria-label="Воспроизвести"]):not([aria-label="Пауза"]):not([aria-label="Play"]):not([aria-label="Pause"]):not(.audio_page_player_btn_enabled):not(.audio_page_player_add) svg,
html[data-vkms-active="1"] .audio_page__shuffle_all svg,
html[data-vkms-active="1"] .CatalogBlock__header svg,
html[data-vkms-active="1"] .audio_layer_wrap button:not(.audio_page_player_play):not(.audio_row_play_btn):not(.audio_row__play_btn):not(.audio_page_player_btn_enabled):not(.audio_page_player_add):not(.audio_row__action_add) svg {
  color: ${iconPrimary} !important;
}
`;
      }
    }

    if (theme?.tokens?.glass) {
      const glassBorder = isLight ? 'rgba(0, 0, 0, 0.09)' : 'rgba(255, 255, 255, 0.12)';
      const glassShadow = isLight
        ? 'inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 8px 24px rgba(0, 0, 0, 0.07)'
        : 'inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 8px 24px rgba(0, 0, 0, 0.32)';
      css += `
/* Lightweight Apple Glass rim & shadow (zero-lag: no backdrop-filter on scrolling cards) */
html[data-vkms-active="1"] .page_block,
html[data-vkms-active="1"] .audio_page_layout,
html[data-vkms-active="1"] .audio_page_player2,
html[data-vkms-active="1"] .audio_page_player_wrap,
html[data-vkms-active="1"] #page_header_cont {
  border: 1px solid ${glassBorder} !important;
  box-shadow: ${glassShadow} !important;
}
`;
    }

    const wpSurface = isLight ? 'rgba(255, 255, 255, 0.80)' : 'rgba(14, 14, 18, 0.72)';

    // Custom Wallpaper (URL or uploaded file) — NO backdrop-filter/transform on ancestors of fixed bars!
    css += `
/* Custom Wallpaper Background */
#${WALLPAPER_ID} {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  display: none;
}
#${WALLPAPER_ID} .vkms-bg-img {
  position: absolute;
  inset: -48px;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
#${WALLPAPER_ID} .vkms-bg-dim {
  position: absolute;
  inset: 0;
}
html[data-vkms-active="1"][data-vkms-wallpaper="1"] #${WALLPAPER_ID} {
  display: block;
}
html[data-vkms-active="1"][data-vkms-wallpaper="1"],
html[data-vkms-active="1"][data-vkms-wallpaper="1"] body,
html[data-vkms-active="1"][data-vkms-wallpaper="1"] #page_layout,
html[data-vkms-active="1"][data-vkms-wallpaper="1"] #page_body,
html[data-vkms-active="1"][data-vkms-wallpaper="1"] .scroll_fix {
  background-color: transparent !important;
  background-image: none !important;
}
html[data-vkms-active="1"][data-vkms-wallpaper="1"] #page_layout {
  position: relative;
  z-index: 1;
}
html[data-vkms-active="1"][data-vkms-wallpaper="1"] .page_block,
html[data-vkms-active="1"][data-vkms-wallpaper="1"] .audio_page_layout,
html[data-vkms-active="1"][data-vkms-wallpaper="1"] .audio_page__main_block,
html[data-vkms-active="1"][data-vkms-wallpaper="1"] [class*="CatalogSection"],
html[data-vkms-active="1"][data-vkms-wallpaper="1"] [class*="CatalogBlock"] {
  background-color: ${wpSurface} !important;
  background-image: none !important;
}
`;

    // User-controlled Border Radius MUST come AFTER all per-player themes so the slider always works!
    css += `
/* Border Radius (User Slider — overrides theme defaults cleanly) */
html[data-vkms-active="1"] .page_block,
html[data-vkms-active="1"] .audio_page_layout,
html[data-vkms-active="1"] .audio_page__main_block,
html[data-vkms-active="1"] [class*="CatalogSection"],
html[data-vkms-active="1"] [class*="CatalogBlock"],
html[data-vkms-active="1"] [class*="vkuiGroup"],
html[data-vkms-active="1"] [class*="vkuiCard"],
html[data-vkms-active="1"] .audio_pl_snippet,
html[data-vkms-active="1"] .audio_pl_item2,
html[data-vkms-active="1"] [class*="PlaylistCard"],
html[data-vkms-active="1"] [class*="AudioCard"],
html[data-vkms-active="1"] #side_bar,
html[data-vkms-active="1"] [class*="LeftMenu"] {
  border-radius: ${radius}px !important;
}
html[data-vkms-active="1"] .audio_row,
html[data-vkms-active="1"] [class*="AudioRow__root"] {
  border-radius: ${rowRadius}px !important;
}
html[data-vkms-active="1"] .audio_pl__cover,
html[data-vkms-active="1"] .audio_pl__cover_wrap,
html[data-vkms-active="1"] .audio_pl__img,
html[data-vkms-active="1"] .ui_gallery_item:not([class*="Avatar"]):not([class*="avatar"]),
html[data-vkms-active="1"] .audio_pl_item2 img:not([class*="Avatar"]):not([class*="avatar"]),
html[data-vkms-active="1"] .audio_pl_snippet img:not([class*="Avatar"]):not([class*="avatar"]),
html[data-vkms-active="1"] [class*="AudioCover"],
html[data-vkms-active="1"] [class*="Cover__"],
html[data-vkms-active="1"] [class*="PlaylistCard"] img:not([class*="Avatar"]):not([class*="avatar"]) {
  border-radius: ${radius}px !important;
  overflow: hidden !important;
}
html[data-vkms-active="1"] [class*="Avatar"],
html[data-vkms-active="1"] [class*="Avatar"] img,
html[data-vkms-active="1"] .audio_friends_list img {
  border-radius: 50% !important;
}
html[data-vkms-active="1"] .audio_row__cover,
html[data-vkms-active="1"] .audio_row__cover_back,
html[data-vkms-active="1"] .audio_row__cover img,
html[data-vkms-active="1"] .audio_page_player_cover,
html[data-vkms-active="1"] .audio_page_player_cover img,
html[data-vkms-active="1"] [class*="AudioRow"] img {
  border-radius: ${coverRadius}px !important;
  overflow: hidden !important;
}
html[data-vkms-active="1"] .ui_search_new,
html[data-vkms-active="1"] .audio_section_search,
html[data-vkms-active="1"] #ts_input,
html[data-vkms-active="1"] [class*="vkuiSearch"] {
  border-radius: ${radius}px !important;
}
html[data-vkms-active="1"] .audio_page_player2,
html[data-vkms-active="1"] .audio_page_player_wrap,
html[data-vkms-active="1"] [class*="AudioPagePlayer"] {
  border-radius: ${radius}px !important;
}
`;

    if (cfg.appearance?.customCss && cfg.appearance.customCss.trim()) {
      css += `\n/* User Custom CSS */\n${cfg.appearance.customCss.trim()}\n`;
    }

    return css;
  }

  function resolveThemeSafe(cfg) {
    return window.VKMS.defaults.resolveTheme
      ? window.VKMS.defaults.resolveTheme(cfg)
      : window.VKMS.defaults.THEME_LIBRARY.find((t) => t.id === cfg.themeId);
  }

  function apply(cfg) {
    lastConfig = cfg;
    const store = window.VKMS.store;
    const active = store ? store.isActiveHere(cfg) : Boolean(cfg?.enabled);
    const theme = resolveThemeSafe(cfg);
    const html = document.documentElement;
    if (html) {
      if (active) {
        html.setAttribute('data-vkms-active', '1');
        html.setAttribute('data-vkms-theme', cfg.themeId || 'default');
        html.setAttribute('data-vkms-scheme', theme?.isDark === false ? 'light' : 'dark');
      } else {
        html.removeAttribute('data-vkms-active');
        html.removeAttribute('data-vkms-theme');
        html.removeAttribute('data-vkms-scheme');
      }
    }
    const styleEl = getOrCreateStyleById(STYLE_ID);
    const varsEl = getOrCreateStyleById(ACCENT_VARS_STYLE_ID);
    const nextStaticCss = active ? `${buildThemeSurfaceCss(cfg, theme)}\n${buildAccentCss(cfg)}` : '';
    const nextAccentVarsCss = active ? buildAccentVarsCss(cfg, theme) : '';
    if (nextStaticCss !== lastStaticCss) {
      lastStaticCss = nextStaticCss;
      styleEl.textContent = nextStaticCss;
    }
    if (nextAccentVarsCss !== lastAccentVarsCss) {
      lastAccentVarsCss = nextAccentVarsCss;
      varsEl.textContent = nextAccentVarsCss;
    }
    syncWallpaperEl(active, cfg);
  }

  function previewAccent(cfg) {
    const store = window.VKMS.store;
    const targetCfg = cfg || lastConfig || store?.get();
    if (!targetCfg) return;
    const active = store ? store.isActiveHere(targetCfg) : Boolean(targetCfg?.enabled);
    if (!active) return;
    const theme = resolveThemeSafe(targetCfg);
    if (!lastStaticCss.includes('--vkms-play')) {
      apply(targetCfg);
      return;
    }
    const varsEl = getOrCreateStyleById(ACCENT_VARS_STYLE_ID);
    const nextAccentVarsCss = buildAccentVarsCss(targetCfg, theme);
    if (nextAccentVarsCss !== lastAccentVarsCss) {
      lastAccentVarsCss = nextAccentVarsCss;
      varsEl.textContent = nextAccentVarsCss;
    }
  }

  function setDynamicAccent(hexOrNull) {
    const clean = typeof hexOrNull === 'string' && /^#[0-9a-fA-F]{6}$/.test(hexOrNull) ? hexOrNull.toUpperCase() : null;
    if (clean === dynamicAccentHex) return;
    dynamicAccentHex = clean;
    if (lastConfig) previewAccent(lastConfig);
  }

  window.VKMS.themeEngine = {
    apply,
    previewAccent,
    setDynamicAccent,
    getEffectiveAccent: () => getEffectiveAccent(lastConfig || window.VKMS.store?.get()),
  };
})();
