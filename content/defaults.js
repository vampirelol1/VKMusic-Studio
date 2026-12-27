(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.VKMS = root.VKMS || {};
    root.VKMS.defaults = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const STORAGE_KEY = 'vkms_config_v1';

  const DEFAULT_CONFIG = Object.freeze({
    enabled: true,
    scope: 'music', // 'music' | 'all'
    themeId: 'apple-glass',
    accent: {
      enabled: true,
      globalColor: '#FA2D48',
      followCoverColor: false,
      overrides: {
        playButton: null,
        likeButton: null,
        progressBar: null,
        activeTrack: null,
        primaryButtons: null,
        linksAndTabs: null,
      },
    },
    audio: {
      playbackRate: 1.0, // 0.5 .. 2.0
      preservesPitch: true,
    },
    appearance: {
      borderRadius: 24,
      density: 'normal', // 'compact' | 'normal' | 'comfortable'
      fontFamily: 'system', // 'system' | 'modern' | 'mono' | 'serif'
      appleGlassMode: 'dark', // 'dark' | 'light'
      glassEffect: false,
      wallpaperUrl: '',
      wallpaperBlur: 8,
      wallpaperDim: 55,
      customCss: '',
    },
    blocks: {
      zenMode: false,
      hiddenPresets: {
        leftSidebar: false,
        rightColumn: false,
        bannersAndAds: true,
        recommendations: false,
        podcastsAndBooks: false,
        topHeader: false,
        friendsListening: false,
        rightChatDock: false,
      },
      customHidden: [], // Array<{ id, selector, label, createdAt }>
    },
    stage: {
      skin: 'spotify', // 'spotify' | 'yandex' | 'youtube' | 'apple' | 'soundcloud' | 'tidal'
      showFloatingLauncher: true,
      clickTopPlayerToOpen: true,
      coverStyle: 'classic', // 'classic' | 'vinyl' | 'cinema'
      dockPosition: 'bottom-right', // 'bottom-right' | 'bottom-left' | 'bottom-center'
      adaptiveBackground: true,
      blurBackdrop: false,
      showInfoCards: true,
      syncedLyrics: true,
      lyricsFontSize: 32,
      visualizer: false,
      autoHideChrome: false,
      trackToast: true,
    },
    modules: {
      fckCensorSlot: {
        enabled: true,
        versionHint: '0.5.6',
        integrated: true,
      },
    },
  });

  const THEME_LIBRARY = [
    // ---- Site Color Themes (6) ----
    {
      id: 'apple-glass',
      category: 'color',
      stageSkin: 'spotify',
      name: 'Apple Glass',
      shortName: 'Apple Glass',
      tag: 'Матовое стекло',
      subtitle: 'Полупрозрачные тёмные панели с блюром и малиновым акцентом',
      lightSubtitle: 'Полупрозрачные светлые панели с блюром и малиновым акцентом',
      isDark: true,
      preview: { bg: '#1C1C1E', card: '#2C2C2E', accent: '#FA2D48', text: '#F5F5F7' },
      lightPreview: { bg: '#ECEEF3', card: '#FFFFFF', accent: '#FA2D48', text: '#1D1D1F' },
      tokens: {
        bg: '#0E0E11',
        contentBg: 'rgba(26, 26, 30, 0.84)',
        surface: 'rgba(40, 40, 46, 0.78)',
        surfaceHover: 'rgba(56, 56, 62, 0.88)',
        border: 'rgba(255,255,255,0.12)',
        textPrimary: '#F5F5F7',
        textSecondary: '#AEAEB2',
        defaultAccent: '#FA2D48',
        glass: true,
        defaultRadius: 24,
        bottomBar: false,
      },
      lightTokens: {
        bg: '#ECEEF3',
        contentBg: 'rgba(255, 255, 255, 0.78)',
        surface: 'rgba(255, 255, 255, 0.88)',
        surfaceHover: 'rgba(236, 238, 243, 0.94)',
        border: 'rgba(0, 0, 0, 0.08)',
        textPrimary: '#1D1D1F',
        textSecondary: '#6E6E73',
        defaultAccent: '#FA2D48',
        glass: true,
        defaultRadius: 24,
        bottomBar: false,
      },
    },
    {
      id: 'amoled',
      category: 'color',
      stageSkin: 'spotify',
      name: 'AMOLED Pure Black',
      shortName: 'AMOLED',
      tag: 'OLED чёрный',
      subtitle: 'Абсолютный чёрный фон и фиолетовый акцент',
      isDark: true,
      preview: { bg: '#000000', card: '#0B0B0B', accent: '#8B5CF6', text: '#FFFFFF' },
      tokens: {
        bg: '#000000',
        contentBg: '#050506',
        surface: '#0C0C0E',
        surfaceHover: '#17171A',
        border: 'rgba(255,255,255,0.10)',
        textPrimary: '#FFFFFF',
        textSecondary: '#9CA3AF',
        defaultAccent: '#8B5CF6',
        defaultRadius: 12,
        bottomBar: false,
      },
    },
    {
      id: 'midnight',
      category: 'color',
      stageSkin: 'spotify',
      name: 'Midnight Ocean',
      shortName: 'Midnight',
      tag: 'Тёмно-синий',
      subtitle: 'Глубокий синий ночной градиент и голубой акцент',
      isDark: true,
      preview: { bg: '#0B1020', card: '#18223A', accent: '#38BDF8', text: '#F1F5F9' },
      tokens: {
        bg: '#0B1020',
        contentBg: '#11182B',
        surface: '#18223A',
        surfaceHover: '#22304F',
        border: 'rgba(148,163,184,0.16)',
        textPrimary: '#F1F5F9',
        textSecondary: '#94A3B8',
        defaultAccent: '#38BDF8',
        defaultRadius: 12,
        bottomBar: false,
      },
    },
    {
      id: 'compact',
      category: 'color',
      stageSkin: 'spotify',
      name: 'Компактный VK',
      shortName: 'Компакт',
      tag: 'Плотный список',
      subtitle: 'Тёмный минимализм с плотными строками треков',
      isDark: true,
      preview: { bg: '#19191A', card: '#232325', accent: '#06B6D4', text: '#E5E7EB' },
      tokens: {
        bg: '#111113',
        contentBg: '#19191A',
        surface: '#232325',
        surfaceHover: '#2D2D30',
        border: 'rgba(255,255,255,0.08)',
        textPrimary: '#E5E7EB',
        textSecondary: '#9CA3AF',
        defaultAccent: '#06B6D4',
        compact: true,
        defaultRadius: 8,
        bottomBar: false,
      },
    },
    {
      id: 'light',
      category: 'color',
      stageSkin: 'spotify',
      name: 'Светлый Glass',
      shortName: 'Светлая',
      tag: 'Светлая тема',
      subtitle: 'Чистый светлый интерфейс с синим акцентом',
      isDark: false,
      preview: { bg: '#F2F3F7', card: '#FFFFFF', accent: '#2563EB', text: '#1C1E21' },
      tokens: {
        bg: '#F2F3F7',
        contentBg: '#FFFFFF',
        surface: '#F7F8FA',
        surfaceHover: '#EBEEF5',
        border: 'rgba(0,0,0,0.08)',
        textPrimary: '#1C1E21',
        textSecondary: '#6B7280',
        defaultAccent: '#2563EB',
        glass: true,
        defaultRadius: 12,
        bottomBar: false,
      },
    },
    {
      id: 'default',
      category: 'color',
      stageSkin: 'spotify',
      name: 'Стандартный ВК',
      shortName: 'ВК',
      tag: 'Только акценты',
      subtitle: 'Родной интерфейс с вашими цветами кнопок',
      isDark: null,
      preview: { bg: '#141414', card: '#222222', accent: '#4986CC', text: '#E1E3E6' },
      tokens: null,
    },
  ];

  const FONT_PRESETS = [
    { id: 'system', label: 'Системный', css: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
    { id: 'modern', label: 'Модерн', css: '"Segoe UI Variable", "Inter", "Segoe UI", sans-serif' },
    { id: 'mono', label: 'Моно', css: '"JetBrains Mono", "Cascadia Code", Consolas, monospace' },
    { id: 'serif', label: 'Serif', css: 'Georgia, "Times New Roman", serif' },
  ];

  const STAGE_SKINS = ['spotify', 'yandex', 'youtube', 'apple', 'soundcloud', 'tidal'];
  const LEGACY_PLAYER_IDS = new Set(STAGE_SKINS);

  const SPEED_PRESETS = [
    { id: 'normal', label: '1.0× Обычный', short: '1.0×', rate: 1.0, preservesPitch: true },
    { id: 'slowed', label: 'Slowed 0.85×', short: 'Slowed', rate: 0.85, preservesPitch: false },
    { id: 'ultraslow', label: 'Ultra Slow 0.75×', short: '0.75×', rate: 0.75, preservesPitch: false },
    { id: 'nightcore', label: 'Nightcore 1.25×', short: 'Nightcore', rate: 1.25, preservesPitch: false },
    { id: 'fast', label: '1.5× Быстрее', short: '1.5×', rate: 1.5, preservesPitch: true },
  ];

  const ACCENT_SWATCHES = [
    { name: 'Spotify Зелёный', color: '#1DB954' },
    { name: 'Яндекс Жёлтый', color: '#FFCC00' },
    { name: 'YouTube Красный', color: '#FF0033' },
    { name: 'Apple Малиновый', color: '#FA2D48' },
    { name: 'SoundCloud Оранжевый', color: '#FF5500' },
    { name: 'Tidal Неон', color: '#00FFFF' },
    { name: 'Неон Фиолетовый', color: '#8B5CF6' },
    { name: 'Чистый Белый', color: '#FFFFFF' },
  ];

  const OVERRIDE_SLOTS = [
    { key: 'playButton', label: 'Кнопка Play / Pause', hint: 'Только сама круглая кнопка Play' },
    { key: 'likeButton', label: 'Лайк / Добавить', hint: 'Цвет иконки сердечка и плюса' },
    { key: 'progressBar', label: 'Полоса прогресса', hint: 'Ползунок трека и громкости' },
    { key: 'activeTrack', label: 'Активный трек', hint: 'Подсветка играющей строки' },
    { key: 'primaryButtons', label: 'Основные кнопки', hint: 'Кнопки «Слушать», «Перемешать»' },
    { key: 'linksAndTabs', label: 'Вкладки и ссылки', hint: 'Активные табы и акценты текста' },
  ];

  const BLOCK_PRESETS = [
    {
      key: 'leftSidebar',
      label: 'Левое меню ВК',
      desc: 'Скрывает боковую навигацию ВКонтакте',
      selectors: [
        '#side_bar',
        '#side_bar_inner',
        '#side_bar_ol',
        '#side_bar_nav',
        '#side_bar_wrap',
        '.side_bar_nav',
        '[class*="SideBar"]',
        '[class*="LeftMenu"]',
        '[class*="LeftNavigation"]',
        '[data-testid="left-menu"]',
        '[data-testid="sidebar"]',
        'nav:has(a[href="/feed"])',
        'aside:has(a[href="/feed"])',
        'div:has(> ol > li#l_pr)',
        '#page_layout > div:has(> nav a[href="/feed"])',
      ],
    },
    {
      key: 'rightColumn',
      label: 'Правая колонка',
      desc: 'Плейлисты, фильтры и виджеты справа',
      selectors: [
        '.audio_page__right_column',
        '.audio_page_right_column',
        '[class*="AudioPage__rightColumn"]',
        '[class*="audio_page_player_right"]',
        '#narrow_column',
      ],
    },
    {
      key: 'rightChatDock',
      label: 'Панель быстрых чатов справа',
      desc: 'Узкая панель онлайн-друзей и чатов справа снизу',
      selectors: [
        '#chat_onl_wrap',
        '.chat_onl_wrap',
        '[class*="ChatOnl"]',
        '[class*="OnlineFriends"]',
        '[class*="FastChat"]',
        '#fc_ctabs_cont',
        '.fc_tab_wrap',
        '[data-testid*="online_friends"]',
        '[class*="MessengerMiniBar"]',
      ],
    },
    {
      key: 'bannersAndAds',
      label: 'Баннеры и реклама',
      desc: 'Промо VK Музыки, подписки и рекламные блоки',
      selectors: [
        '.ads_left',
        '#ads_left',
        '.audio_promo_banner',
        '[class*="PromoBanner"]',
        '[class*="AdsBlock"]',
        '[class*="Banner__root"]',
        '.audio_page__promo',
        '[data-testid*="banner"]',
        '[data-testid*="promo"]',
        '.audio_pl_snippet__promo',
      ],
    },
    {
      key: 'recommendations',
      label: 'Рекомендации / VK Микс',
      desc: 'Баннер «Слушать VK Микс» и карточки подборок',
      selectors: [
        '.audio_page__recommendations',
        '.CatalogBlock__recoms',
        '[class*="RecommendationsBlock"]',
        '[class*="AudioRecommendations"]',
        '[class*="AudioMix"]',
        '[class*="VkMix"]',
        '[class*="MixCard"]',
        '[class*="MixBanner"]',
        '.audio_mix_banner',
        '.CatalogBlock:has([class*="Mix" i])',
        '.CatalogBlock:has([aria-label*="VK Микс"])',
        '[aria-label*="Рекомендации"]',
      ],
    },
    {
      key: 'podcastsAndBooks',
      label: 'Подкасты и аудиокниги',
      desc: 'Разделы подкастов, книг и шоу',
      selectors: [
        '[href*="/podcasts"]',
        '[href*="/audiobooks"]',
        '[data-section="podcasts"]',
        '[data-section="audiobooks"]',
        '[class*="PodcastCard"]',
        '[class*="AudiobookCard"]',
      ],
    },
    {
      key: 'topHeader',
      label: 'Верхняя шапка ВК',
      desc: 'Главная панель поиска и уведомлений сверху',
      selectors: ['#page_header_cont', '#page_header_wrap', '[data-testid="header"]'],
    },
    {
      key: 'friendsListening',
      label: 'Друзья слушают',
      desc: 'Блок аудиозаписей друзей и трансляций',
      selectors: [
        '.audio_friends_list_wrap',
        '.audio_friends_list',
        '[class*="FriendsListening"]',
        '[class*="AudioFriends"]',
        '.audio_page__friends',
      ],
    },
  ];

  const HEX_RE = /^#[0-9a-fA-F]{6}$/;
  const COVER_STYLES = ['classic', 'vinyl', 'cinema'];
  const DOCK_POSITIONS = ['bottom-right', 'bottom-left', 'bottom-center'];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function clampNumber(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function validHexOrNull(val) {
    return typeof val === 'string' && HEX_RE.test(val.trim()) ? val.trim().toUpperCase() : null;
  }

  function validThemeId(id) {
    return THEME_LIBRARY.some((t) => t.id === id) ? id : DEFAULT_CONFIG.themeId;
  }

  function mergeConfig(partial) {
    const base = clone(DEFAULT_CONFIG);
    if (!partial || typeof partial !== 'object') return base;

    if (typeof partial.enabled === 'boolean') base.enabled = partial.enabled;
    if (partial.scope === 'music' || partial.scope === 'all') base.scope = partial.scope;
    if (typeof partial.themeId === 'string') {
      if (LEGACY_PLAYER_IDS.has(partial.themeId)) {
        if (!partial.stage?.skin || partial.stage.skin === 'auto') {
          base.stage.skin = partial.themeId;
        }
        base.themeId = partial.themeId === 'apple' ? 'apple-glass' : 'amoled';
      } else {
        base.themeId = validThemeId(partial.themeId);
      }
    }

    if (partial.accent && typeof partial.accent === 'object') {
      if (typeof partial.accent.enabled === 'boolean') base.accent.enabled = partial.accent.enabled;
      if (typeof partial.accent.followCoverColor === 'boolean') {
        base.accent.followCoverColor = partial.accent.followCoverColor;
      }
      const g = validHexOrNull(partial.accent.globalColor);
      if (g) base.accent.globalColor = g;
      if (partial.accent.overrides && typeof partial.accent.overrides === 'object') {
        for (const slot of OVERRIDE_SLOTS) {
          if (slot.key in partial.accent.overrides) {
            base.accent.overrides[slot.key] = validHexOrNull(partial.accent.overrides[slot.key]);
          }
        }
      }
    }

    if (partial.audio && typeof partial.audio === 'object') {
      base.audio.playbackRate = Number(
        clampNumber(partial.audio.playbackRate, 0.5, 2.0, base.audio.playbackRate).toFixed(2)
      );
      if (typeof partial.audio.preservesPitch === 'boolean') {
        base.audio.preservesPitch = partial.audio.preservesPitch;
      }
    }

    if (partial.appearance && typeof partial.appearance === 'object') {
      base.appearance.borderRadius = Math.round(
        clampNumber(partial.appearance.borderRadius, 0, 24, base.appearance.borderRadius)
      );
      if (['compact', 'normal', 'comfortable'].includes(partial.appearance.density)) {
        base.appearance.density = partial.appearance.density;
      }
      if (FONT_PRESETS.some((f) => f.id === partial.appearance.fontFamily)) {
        base.appearance.fontFamily = partial.appearance.fontFamily;
      }
      if (typeof partial.appearance.glassEffect === 'boolean') {
        base.appearance.glassEffect = partial.appearance.glassEffect;
      }
      if (partial.appearance.appleGlassMode === 'light' || partial.appearance.appleGlassMode === 'dark') {
        base.appearance.appleGlassMode = partial.appearance.appleGlassMode;
      }
      if (typeof partial.appearance.wallpaperUrl === 'string') {
        const u = partial.appearance.wallpaperUrl.trim();
        if (
          u === '' ||
          (/^https?:\/\//i.test(u) && u.length <= 2000) ||
          (/^data:image\/[a-z0-9.+-]+;base64,/i.test(u) && u.length <= 4500000)
        ) {
          base.appearance.wallpaperUrl = u;
        }
      }
      if ('wallpaperBlur' in partial.appearance) {
        base.appearance.wallpaperBlur = Math.round(
          clampNumber(partial.appearance.wallpaperBlur, 0, 40, base.appearance.wallpaperBlur)
        );
      }
      if ('wallpaperDim' in partial.appearance) {
        base.appearance.wallpaperDim = Math.round(
          clampNumber(partial.appearance.wallpaperDim, 0, 90, base.appearance.wallpaperDim)
        );
      }
      if (typeof partial.appearance.customCss === 'string') {
        base.appearance.customCss = partial.appearance.customCss.slice(0, 12000);
      }
    }

    if (partial.blocks && typeof partial.blocks === 'object') {
      if (typeof partial.blocks.zenMode === 'boolean') base.blocks.zenMode = partial.blocks.zenMode;
      if (partial.blocks.hiddenPresets && typeof partial.blocks.hiddenPresets === 'object') {
        for (const preset of BLOCK_PRESETS) {
          if (typeof partial.blocks.hiddenPresets[preset.key] === 'boolean') {
            base.blocks.hiddenPresets[preset.key] = partial.blocks.hiddenPresets[preset.key];
          }
        }
      }
      if (Array.isArray(partial.blocks.customHidden)) {
        base.blocks.customHidden = partial.blocks.customHidden
          .filter((item) => item && typeof item.selector === 'string' && item.selector.trim())
          .slice(0, 100)
          .map((item) => ({
            id: typeof item.id === 'string' ? item.id : `h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            selector: item.selector.trim().slice(0, 400),
            label: typeof item.label === 'string' ? item.label.trim().slice(0, 80) : item.selector.trim().slice(0, 40),
            createdAt: Number(item.createdAt) || Date.now(),
          }));
      }
    }

    if (partial.stage && typeof partial.stage === 'object') {
      for (const k of [
        'showFloatingLauncher',
        'clickTopPlayerToOpen',
        'adaptiveBackground',
        'blurBackdrop',
        'showInfoCards',
        'syncedLyrics',
        'visualizer',
        'autoHideChrome',
        'trackToast',
      ]) {
        if (typeof partial.stage[k] === 'boolean') base.stage[k] = partial.stage[k];
      }
      if (STAGE_SKINS.includes(partial.stage.skin)) {
        base.stage.skin = partial.stage.skin;
      } else if (partial.stage.skin === 'auto') {
        base.stage.skin = 'spotify';
      }
      if (COVER_STYLES.includes(partial.stage.coverStyle)) {
        base.stage.coverStyle = partial.stage.coverStyle;
      }
      if (DOCK_POSITIONS.includes(partial.stage.dockPosition)) {
        base.stage.dockPosition = partial.stage.dockPosition;
      }
      base.stage.lyricsFontSize = Math.round(
        clampNumber(partial.stage.lyricsFontSize, 20, 48, base.stage.lyricsFontSize)
      );
    }

    if (partial.modules && typeof partial.modules === 'object') {
      if (partial.modules.fckCensorSlot && typeof partial.modules.fckCensorSlot === 'object') {
        if (typeof partial.modules.fckCensorSlot.enabled === 'boolean') {
          base.modules.fckCensorSlot.enabled = partial.modules.fckCensorSlot.enabled;
        }
        base.modules.fckCensorSlot.versionHint = '0.5.6';
      }
    }

    return base;
  }

  function resolveTheme(cfg) {
    const theme = THEME_LIBRARY.find((t) => t.id === cfg?.themeId);
    if (theme && theme.id === 'apple-glass' && cfg?.appearance?.appleGlassMode === 'light') {
      return {
        ...theme,
        isDark: false,
        subtitle: theme.lightSubtitle || theme.subtitle,
        preview: theme.lightPreview || theme.preview,
        tokens: theme.lightTokens || theme.tokens,
      };
    }
    return theme;
  }

  return {
    STORAGE_KEY,
    DEFAULT_CONFIG,
    THEME_LIBRARY,
    FONT_PRESETS,
    STAGE_SKINS,
    SPEED_PRESETS,
    ACCENT_SWATCHES,
    OVERRIDE_SLOTS,
    BLOCK_PRESETS,
    COVER_STYLES,
    DOCK_POSITIONS,
    resolveTheme,
    mergeConfig,
    clone,
  };
});
