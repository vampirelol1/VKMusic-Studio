import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const defaults = require(path.join(rootDir, 'content', 'defaults.js'));
const colorUtils = require(path.join(rootDir, 'content', 'color-utils.js'));
const lyricsParser = require(path.join(rootDir, 'content', 'lyrics-parser.js'));
const blockHider = require(path.join(rootDir, 'content', 'block-hider.js'));

test('manifest.json is valid MV3 v1.0.1 with integrated FckCensor v0.6.0, both vk.ru and vk.com, and all files exist', () => {
  const manifestPath = path.join(rootDir, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, '1.0.1');
  assert.equal(manifest.commands['toggle-element-picker'].suggested_key.default, 'Alt+Shift+X');
  for (const perm of ['storage', 'alarms', 'unlimitedStorage', 'declarativeNetRequestWithHostAccess']) {
    assert.ok(manifest.permissions.includes(perm), `Missing permission: ${perm}`);
  }
  assert.ok(manifest.host_permissions.includes('https://api.music.yandex.net/*'), 'Yandex Music API host permission required for inline name resolution');
  assert.ok(manifest.optional_host_permissions?.includes('https://*/*'));
  assert.ok(manifest.commands['open-editor'], 'open-editor command must exist');
  assert.ok(fs.existsSync(path.join(rootDir, manifest.background.service_worker)));
  assert.ok(fs.existsSync(path.join(rootDir, manifest.action.default_popup)));
  assert.ok(fs.existsSync(path.join(rootDir, 'modules', 'fckcensor', 'background.js')));
  assert.ok(fs.existsSync(path.join(rootDir, 'modules', 'fckcensor', 'content.js')));
  assert.ok(fs.existsSync(path.join(rootDir, 'modules', 'fckcensor', 'inject.js')));
  const fckContentSrc = fs.readFileSync(path.join(rootDir, 'modules', 'fckcensor', 'content.js'), 'utf8');
  assert.ok(fckContentSrc.includes('#141417') && fckContentSrc.includes('window.VKMS?.themeEngine'), 'FckCensor editor must match VKMS dark design and sync accent');
  const fckInjectCs = manifest.content_scripts.find((c) => c.js.includes('modules/fckcensor/inject.js'));
  assert.ok(fckInjectCs && fckInjectCs.world === 'MAIN' && fckInjectCs.run_at === 'document_start');
  const swSrc = fs.readFileSync(path.join(rootDir, 'background', 'service-worker.js'), 'utf8');
  assert.ok(swSrc.includes("importScripts('../modules/fckcensor/background.js')"));
  const fckBgSrc = fs.readFileSync(path.join(rootDir, 'modules', 'fckcensor', 'background.js'), 'utf8');
  assert.ok(!fckBgSrc.includes('chrome.action.setIcon'), 'FckCensor must not overwrite VKMS toolbar icon');
  assert.ok(!fckBgSrc.includes('chrome.alarms.get(UPDATE_ALARM)'), 'FckCensor standalone updater must be disabled');

  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  for (const iconPath of Object.values(manifest.icons)) {
    const full = path.join(rootDir, iconPath);
    assert.ok(fs.existsSync(full), `Missing icon: ${iconPath}`);
    const head = fs.readFileSync(full).subarray(0, 4);
    assert.deepEqual(head, pngMagic, `Invalid PNG magic for ${iconPath}`);
  }

  for (const cs of manifest.content_scripts) {
    assert.ok(cs.matches.some((m) => m.includes('vk.ru')), 'content_script must match vk.ru');
    assert.ok(cs.matches.some((m) => m.includes('vk.com')), 'content_script must match vk.com');
    for (const jsFile of cs.js) {
      assert.ok(fs.existsSync(path.join(rootDir, jsFile)), `Missing JS file: ${jsFile}`);
    }
  }
});

test('color-utils hex/rgb round-trip, contrastTextColor, Spotify gradient clamp, pixel average', () => {
  for (const hex of ['#1DB954', '#FA2D48', '#4986CC', '#000000', '#FFFFFF']) {
    const rgb = colorUtils.hexToRgb(hex);
    assert.equal(colorUtils.rgbToHex(rgb.r, rgb.g, rgb.b), hex);
  }
  assert.equal(colorUtils.contrastTextColor('#FFFFFF'), '#000000');
  assert.equal(colorUtils.contrastTextColor('#000000'), '#FFFFFF');
  assert.equal(colorUtils.contrastTextColor('#1DB954'), '#000000');
  assert.equal(colorUtils.ensureReadableAccent('#FFFFFF', true), '#1D1D1F');
  assert.equal(colorUtils.ensureReadableAccent('#FFFFFF', false), '#FFFFFF');
  assert.notEqual(colorUtils.ensureReadableAccent('#FA2D48', true), '#FFFFFF');

  const gradWhite = colorUtils.buildSpotifyGradient({ r: 255, g: 255, b: 255 });
  const whiteTopHsl = colorUtils.rgbToHsl(gradWhite.topRgb.r, gradWhite.topRgb.g, gradWhite.topRgb.b);
  assert.ok(whiteTopHsl.l >= 18 && whiteTopHsl.l <= 34);
  assert.equal(gradWhite.bottomHex, '#121212');

  const pixels = new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255, 30, 120, 240, 255, 30, 120, 240, 255]);
  const avg = colorUtils.extractAverageColorFromPixels(pixels);
  assert.ok(avg.b > avg.r && avg.b > 180);
});

test('lyrics-parser parses single & multi-timestamp LRC, skips metadata, sorts, and finds active line', () => {
  const lrc = ['[ti:Test]', '[ar:Artist]', '[00:20.00]Second', '[00:10.50][00:40.00]Chorus', '[00:05.00]Intro'].join('\n');
  const parsed = lyricsParser.parseLrc(lrc);
  assert.equal(parsed.length, 4);
  assert.deepEqual(parsed[0], { time: 5, text: 'Intro' });
  assert.deepEqual(parsed[1], { time: 10.5, text: 'Chorus' });
  assert.deepEqual(parsed[2], { time: 20, text: 'Second' });
  assert.deepEqual(parsed[3], { time: 40, text: 'Chorus' });
  assert.equal(lyricsParser.findActiveLineIndex(parsed, 2), -1);
  assert.equal(lyricsParser.findActiveLineIndex(parsed, 15), 1);
  assert.equal(lyricsParser.formatTime(137), '2:17');
});

test('defaults has 6 site color themes incl. apple-glass, migrates legacy player themeId, and validates fields', () => {
  assert.equal(defaults.THEME_LIBRARY.length, 6);
  assert.deepEqual(
    defaults.THEME_LIBRARY.map((t) => t.id),
    ['apple-glass', 'amoled', 'midnight', 'compact', 'light', 'default']
  );
  assert.equal(defaults.FONT_PRESETS.length, 4);

  const migrated = defaults.mergeConfig({ themeId: 'yandex' });
  assert.equal(migrated.themeId, 'amoled');
  assert.equal(migrated.stage.skin, 'yandex');

  const merged = defaults.mergeConfig({
    themeId: 'amoled',
    appearance: {
      fontFamily: 'mono',
      borderRadius: 999,
      wallpaperUrl: 'https://example.com/bg.jpg',
      wallpaperBlur: 99,
      wallpaperDim: 99,
    },
    audio: { playbackRate: 9.0, preservesPitch: false },
    stage: { skin: 'youtube', autoHideChrome: true, lyricsFontSize: 5, trackToast: false },
  });
  assert.equal(merged.themeId, 'amoled');
  assert.equal(merged.appearance.fontFamily, 'mono');
  assert.equal(merged.appearance.borderRadius, 24);
  assert.equal(merged.appearance.wallpaperUrl, 'https://example.com/bg.jpg');
  assert.equal(merged.appearance.wallpaperBlur, 40);
  assert.equal(merged.appearance.wallpaperDim, 90);
  assert.equal(merged.stage.trackToast, false);
  assert.equal(merged.audio.playbackRate, 2.0);
  assert.equal(merged.stage.skin, 'youtube');
  assert.equal(merged.stage.autoHideChrome, true);
  assert.equal(merged.stage.lyricsFontSize, 20);

  const bad = defaults.mergeConfig({ appearance: { fontFamily: 'comic-sans-99', appleGlassMode: 'neon' }, stage: { skin: 'winamp-mars' } });
  assert.equal(bad.appearance.fontFamily, 'system');
  assert.equal(bad.appearance.appleGlassMode, 'dark');
  assert.equal(bad.stage.skin, 'spotify');

  const appleLightCfg = defaults.mergeConfig({ themeId: 'apple-glass', appearance: { appleGlassMode: 'light' } });
  const appleLightTheme = defaults.resolveTheme(appleLightCfg);
  assert.equal(appleLightTheme.isDark, false);
  assert.equal(appleLightTheme.tokens.bg, '#ECEEF3');
  const appleDarkCfg = defaults.mergeConfig({ themeId: 'apple-glass', appearance: { appleGlassMode: 'dark' } });
  assert.equal(defaults.resolveTheme(appleDarkCfg).isDark, true);
  assert.equal(defaults.DEFAULT_CONFIG.appearance.borderRadius, 24);
  assert.equal(defaults.DEFAULT_CONFIG.appearance.glassEffect, false);
  assert.equal(defaults.THEME_LIBRARY[0].tokens.defaultRadius, 24);
  assert.equal(defaults.THEME_LIBRARY[0].lightTokens.defaultRadius, 24);
});

test('regression checks: zero duplicate topbar buttons, capture cover-click, split memoization, history, shortcuts', () => {
  const themeSrc = fs.readFileSync(path.join(rootDir, 'content', 'theme-engine.js'), 'utf8');
  assert.ok(!themeSrc.includes('[class*="AudioPlay"] button'));
  assert.ok(themeSrc.includes('[class*="vkui--"]'));
  for (const sel of ['[role="menu"]', '[role="tooltip"]', '[role="listbox"]', '.tt_w', '.ui_actions_menu', '.result_list']) {
    assert.ok(themeSrc.includes(sel), `theme-engine must style ${sel}`);
  }
  assert.ok(themeSrc.includes('vkms-custom-bg'), 'theme-engine must include custom wallpaper element');
  assert.ok(themeSrc.includes('data-vkms-wallpaper'), 'theme-engine must toggle data-vkms-wallpaper');
  assert.ok(themeSrc.includes('resolveTheme') && themeSrc.includes('if (isLight)'), 'theme-engine must resolve and style light Apple Glass');
  assert.ok(themeSrc.includes('ensureReadableAccent') && themeSrc.includes('.audio_layer_wrap') && themeSrc.includes('popupBg'), 'theme-engine must prevent white-on-white accents and keep dropdown audio player opaque');
  assert.ok(!themeSrc.includes('background-attachment: fixed') && !themeSrc.includes('backdrop-filter: blur(24px)'), 'theme-engine must avoid laggy fixed gradient / heavy blur on scrolling cards');
  assert.ok(themeSrc.includes('--vkui--color_icon_contrast: #FFFFFF !important;'), 'contrast icons over photo/gradient cards must stay white');
  assert.ok(!themeSrc.includes('html[data-vkms-active="1"] button[aria-label="Пауза"]'), 'Play/Pause accent rule must be scoped to player/row so card overlays never turn black');
  assert.ok(themeSrc.includes('border-radius: ${Math.min(radius, 18)}px !important;'), 'tooltips and popovers must be rounded');
  assert.ok(themeSrc.includes('html[data-vkms-active="1"] [class*="vkuiPopper"] {\n  background-color: transparent !important;'), 'vkuiPopper wrapper must stay transparent to avoid square background artifacts');
  assert.ok(!themeSrc.includes('width: min(1440px'), 'must not break VK #page_layout width');
  assert.ok(themeSrc.includes('--vkui--size_border_radius--regular'), 'must override VKUI border radius token');
  assert.ok(themeSrc.includes('.audio_pl__cover'), 'must round VK album/release covers');
  assert.ok(themeSrc.includes('[data-vkms-cover-hover="1"]') && themeSrc.includes('.audio_page_player__cover:hover'), 'must highlight all player covers on hover');
  const radiusBlockIdx = themeSrc.indexOf('Border Radius (User Slider');
  assert.ok(radiusBlockIdx > 0, 'Border Radius block must exist');

  const drawerSrc = fs.readFileSync(path.join(rootDir, 'content', 'settings-drawer.js'), 'utf8');
  assert.ok(drawerSrc.includes('data-tab="themes">Темы</button>'), 'First drawer tab must be renamed to Темы');
  assert.ok(!drawerSrc.includes('Дизайны популярных плееров'), 'Popular player skins list must be removed from settings drawer');
  assert.ok(!drawerSrc.includes('data-action="start-picker"'), 'Picker button must be removed from settings drawer');
  assert.ok(!drawerSrc.includes('data-action="open-stage"'), 'Fullscreen button must be removed from settings drawer');
  assert.ok(!drawerSrc.includes('data-action="open-pip"'), 'PiP button must be removed from settings drawer');
  assert.ok(!drawerSrc.includes('data-cover-style'));
  assert.ok(!drawerSrc.includes('cycle-sleep'));
  assert.ok(!drawerSrc.includes('stage.syncedLyrics'), 'syncedLyrics toggle must be removed from settings drawer');
  assert.ok(!drawerSrc.includes('data-density'), 'Плотность треков must be removed');
  assert.ok(!drawerSrc.includes('data-speed-preset'), 'Speed presets must be removed');
  assert.ok(!drawerSrc.includes('СКОРОСТЬ И ЭФФЕКТЫ ЗВУКА'), 'Speed section must be removed');
  assert.ok(!drawerSrc.includes('appearance.coverWallpaper'), 'Live cover wallpaper toggle must be removed');
  assert.ok(drawerSrc.includes('wallpaperBlur') && drawerSrc.includes('wallpaperDim'), 'Wallpaper sliders must exist');
  assert.ok(drawerSrc.includes('pick-wp-file'), 'Wallpaper file upload must exist');
  assert.ok(drawerSrc.includes('stage.trackToast'), 'Track toast toggle must exist');
  assert.ok(drawerSrc.includes('isDraggingControl'), 'Settings drawer must prevent innerHTML rebuild while dragging sliders');
  assert.ok(drawerSrc.includes('slider-val'), 'Settings drawer must live-update slider readout');
  assert.ok(!drawerSrc.includes('data-dock'), 'Floating dock must be completely removed');
  assert.ok(!drawerSrc.includes('data-dock-pos'), 'Dock position setting must be removed');
  assert.ok(!drawerSrc.includes('stage.showFloatingLauncher'), 'Floating launcher toggle must be removed');
  assert.ok(drawerSrc.includes('data-font='));
  assert.ok(drawerSrc.includes('data-fck-toggle="enabled"'), 'Modules tab must include live FckCensor toggle');
  assert.ok(drawerSrc.includes('data-action="fck-open-editor"'), 'Modules tab must include FckCensor editor button');
  assert.ok(drawerSrc.includes('fck-save-token'), 'Modules tab must include inline Yandex token control');
  assert.ok(drawerSrc.includes('fckState.yandexError ?'), 'OAuth token input must stay hidden unless Yandex API reports an error');
  assert.ok(!drawerSrc.includes('Свои: <b>'), 'Misleading Свои counter must be removed');
  assert.ok(drawerSrc.includes('fck-download-report'), 'Modules tab must include inline diagnostic report download');
  assert.ok(drawerSrc.includes('Alt+Shift+X') && !drawerSrc.includes('Alt+Shift+P'), 'Settings drawer must reference Alt+Shift+X instead of Alt+Shift+P');
  assert.ok(drawerSrc.includes('toggle-apple-mode'), 'Settings drawer must provide Apple Glass light/dark toggle button');
  assert.ok(!drawerSrc.includes('appearance.glassEffect') && !drawerSrc.includes('Эффект стекла (Blur)'), 'Laggy glassEffect toggle must be removed from settings drawer');
  assert.ok(!drawerSrc.includes('fck-open-panel'), 'Separate panel tab button must be removed');

  const toastSrc = fs.readFileSync(path.join(rootDir, 'content', 'track-toast.js'), 'utf8');
  assert.ok(toastSrc.includes('window.VKMS.trackToast'), 'track-toast.js must export window.VKMS.trackToast');
  assert.ok(toastSrc.includes('VKMS_EXTRACT_COLOR'), 'track-toast.js must extract cover color');
  assert.ok(toastSrc.includes('bg-blur'), 'track-toast.js must include blurred cover backdrop');

  const popupHtml = fs.readFileSync(path.join(rootDir, 'popup', 'popup.html'), 'utf8');
  for (const removedId of ['openStageBtn', 'playerPills', 'colorPills', 'accentSwatches', 'zenToggle', 'topClickToggle', 'toastToggle', 'adsToggle']) {
    assert.ok(!popupHtml.includes(removedId), `popup.html must NOT contain duplicate #${removedId}`);
  }
  const popupJs = fs.readFileSync(path.join(rootDir, 'popup', 'popup.js'), 'utf8');
  for (const key of ['VKMS_GET_PLAYER_STATE', 'VKMS_PLAYER_CMD', 'VKMS_SET_SLEEP', 'VKMS_EXTRACT_COLOR']) {
    assert.ok(popupJs.includes(key), `popup.js must include ${key}`);
  }
  const popupCss = fs.readFileSync(path.join(rootDir, 'popup', 'popup.css'), 'utf8');
  assert.ok(popupCss.includes('.np-icon.active::after'), 'popup.css must show indicator dot for active shuffle/repeat/like buttons');
  const bootstrapSrc = fs.readFileSync(path.join(rootDir, 'content', 'bootstrap.js'), 'utf8');
  for (const key of ['VKMS_GET_PLAYER_STATE', 'VKMS_PLAYER_CMD', 'VKMS_SET_SLEEP']) {
    assert.ok(bootstrapSrc.includes(key), `bootstrap.js must handle ${key}`);
  }
  assert.ok(bootstrapSrc.includes("e.code !== 'KeyX'"), 'bootstrap.js must include Alt+Shift+X fallback listener');

  const stageSrc = fs.readFileSync(path.join(rootDir, 'content', 'spotify-stage.js'), 'utf8');
  const topbarMatch = stageSrc.match(/<header class="topbar">([\s\S]*?)<\/header>/);
  assert.ok(topbarMatch, 'Missing .topbar markup');
  const topbarHtml = topbarMatch[1];
  assert.ok(!topbarHtml.includes('data-act="view-lyrics"'), 'topbar must NOT duplicate view-lyrics');
  assert.ok(!topbarHtml.includes('data-act="view-queue"'), 'topbar must NOT duplicate view-queue');
  assert.ok(!topbarHtml.includes('data-act="fullscreen"'), 'topbar must NOT duplicate fullscreen');

  const fsButtonMatches = stageSrc.match(/<button[^>]*data-act="fullscreen"/g) || [];
  assert.equal(fsButtonMatches.length, 1, 'Expected exactly one fullscreen button element (in bottom player bar)');

  assert.ok(stageSrc.includes('isPlayerCoverClick'));
  assert.ok(stageSrc.includes('findPlayerCoverElement') && stageSrc.includes('data-vkms-cover-hover'), 'spotify-stage must apply universal cover hover highlight');
  assert.ok(stageSrc.includes('#top_profile_link') && stageSrc.includes('[class*="Avatar"]'), 'isPlayerCoverClick must exclude VK profile avatar');
  assert.ok(!stageSrc.includes("anc.id === 'page_header_cont' || /player"), 'isPlayerCoverClick must NOT treat page_header_cont as player bar');
  assert.ok(stageSrc.includes('lastSplitSig'));
  assert.ok(stageSrc.includes('recentTracks'));
  assert.ok(stageSrc.includes('autoHideChrome'));
  assert.ok(stageSrc.includes("e.key === '?'"));
  assert.ok(stageSrc.includes('class="vis-canvas"'), 'spotify-stage must render live canvas visualizer');
  assert.ok(!stageSrc.includes('.stage[data-skin="tidal"] .visualizer'), 'Tidal must NOT force visualizer visible');
  assert.ok(!stageSrc.includes('data-act="cycle-speed"'), 'cycle-speed must be removed from topbar');
  assert.ok(stageSrc.includes('overflow-x: hidden !important'), 'split-pane must hide horizontal scrollbar');
  assert.ok(stageSrc.includes('width: min(460px, 82vw)'), 'visualizer must be compact');
  assert.ok(stageSrc.includes('queue-search'), 'stage must include queue search');
  assert.ok(stageSrc.includes('copy-lyrics'), 'stage must include copy-lyrics button');
  assert.ok(stageSrc.includes('handleLikeResult'), 'spotify-stage must handle LIKE_RESULT');
  assert.ok(stageSrc.includes('bassPulse'), 'spotify-stage must include rhythm fallback when CORS blocks FFT');
  assert.ok(stageSrc.includes(".player-bar .play-btn"), 'els.playBtn must be scoped to .player-bar .play-btn');
  assert.ok(stageSrc.includes('.player-bar [data-act="view-lyrics"]'), 'els.lyricsBtn must be scoped to .player-bar');
  assert.ok(stageSrc.includes('.player-bar [data-act="view-queue"]'), 'els.queueBtn must be scoped to .player-bar');
  assert.ok(!stageSrc.includes("stage.querySelector('[data-act=\"play\"]')"), 'els.playBtn must not match hidden .sc-play');
  assert.ok(!stageSrc.includes('LRCLIB · Синхронизировано'), 'LRCLIB badge text must be removed');
  assert.ok(!stageSrc.includes('data-role="lyrics-source"'), 'lyrics-source badge must be removed');
  assert.ok(stageSrc.includes('d.stage.skin = nextSkin'), 'cycle-skin must update stage.skin only');
  assert.ok(!stageSrc.includes('d.themeId = nextSkin'), 'cycle-skin must NOT touch site themeId');
  assert.ok(!stageSrc.includes('setTrackCover'), 'spotify-stage must not call removed setTrackCover');

  const bridgeSrc = fs.readFileSync(path.join(rootDir, 'inject', 'vk-bridge.js'), 'utf8');
  assert.ok(bridgeSrc.includes('detectShuffleState'));
  assert.ok(bridgeSrc.includes('findShuffleButton') && bridgeSrc.includes('findRepeatButton') && bridgeSrc.includes('data-tooltip-text'), 'vk-bridge must locate shuffle/repeat/like buttons via tooltip and direct selectors');
  assert.ok(bridgeSrc.includes('getBtnIconClasses') && bridgeSrc.includes('vkuiIcon--shuffle') && bridgeSrc.includes('vkuiIcon--repeat') && bridgeSrc.includes('vkuiIcon--(?:add'), 'vk-bridge must detect VKUI icon classes for player buttons');
  assert.ok(bridgeSrc.includes('getPlayerBarScopes') && bridgeSrc.includes("act: 'add'") && bridgeSrc.includes("'al_audio.php'"), 'vk-bridge must fall back to geometric scopes and al_audio.php add/delete');
  assert.ok(bridgeSrc.includes('readDomTracks'), 'vk-bridge must enrich/fallback queue from DOM tracks');
  assert.ok(bridgeSrc.includes('if (!title && !artist) {'), 'readQueue must skip empty unloaded stub rows');
  assert.ok(bridgeSrc.includes('__VKMS_TRACK_META__'), 'vk-bridge must read shared track metadata cache from FckCensor hook');
  assert.ok(bridgeSrc.includes('[data-audio]'), 'readDomTracks must scan modern [data-audio] rows');
  assert.ok(bridgeSrc.includes('loadSilent'), 'readQueue must lazily hydrate unloaded playlist stubs');
  assert.ok(bridgeSrc.includes('domRowByKey'), 'PLAY_QUEUE_KEY must support clicking React rows via domRowByKey');
  const fckInjectSrc = fs.readFileSync(path.join(rootDir, 'modules', 'fckcensor', 'inject.js'), 'utf8');
  assert.ok(fckInjectSrc.includes('window.__VKMS_TRACK_META__'), 'FckCensor inject.js must populate shared __VKMS_TRACK_META__ cache');
  assert.ok(fckInjectSrc.includes('window.__VKMS_CURRENT_COVER__'), 'FckCensor inject.js must publish resolved __VKMS_CURRENT_COVER__');
  assert.ok(fckInjectSrc.includes('function insertByDate') && fckInjectSrc.includes('trackDateCache'), 'FckCensor insertIntoMyMusic must order saved deleted tracks chronologically by date');
  assert.ok(!fckInjectSrc.includes('ids.unshift(...prependIds)') && !fckInjectSrc.includes('response.items.unshift(...toAdd)'), 'FckCensor must not unconditionally prepend deleted tracks to position 0');
  assert.ok(bridgeSrc.includes('data:image\\/') && bridgeSrc.includes('blob:'), 'vk-bridge cleanUrl must allow blob: and data:image/ covers');
  assert.ok(bridgeSrc.includes("getAttribute?.('data-fck-cover')"), 'vk-bridge must read data-fck-cover attribute');
  assert.ok(bridgeSrc.includes('window.__VKMS_CURRENT_COVER__'), 'vk-bridge must read __VKMS_CURRENT_COVER__ fallback');
  assert.ok(stageSrc.includes('VKMS_FETCH_IMAGE_DATAURL'), 'spotify-stage must proxy CSP-blocked https covers via service worker');
  assert.ok(bridgeSrc.includes('detectPlayingState'), 'vk-bridge must check real playing state across audioEl/DOM');
  assert.ok(bridgeSrc.includes('!audioEl.paused'), 'vk-bridge must inspect audioEl.paused directly');
  assert.ok(bridgeSrc.includes('SET_VISUALIZER_ACTIVE'));
  assert.ok(bridgeSrc.includes("'SPECTRUM'"));
  assert.ok(bridgeSrc.includes('createMediaElementSource'));
  assert.ok(bridgeSrc.includes('captureStream'));
  assert.ok(bridgeSrc.includes('HTMLMediaElement.prototype.play'), 'vk-bridge must passively capture detached audio');
  assert.ok(stageSrc.includes('triggerSleepPause'), 'spotify-stage must use hardened triggerSleepPause');
  assert.ok(bridgeSrc.includes("'LIKE_RESULT'"), 'vk-bridge must report LIKE_RESULT');
  const pauseIdx = bridgeSrc.indexOf("case 'PAUSE':");
  const pauseEndIdx = bridgeSrc.indexOf("case 'NEXT':", pauseIdx);
  const pauseBlock = bridgeSrc.slice(pauseIdx, pauseEndIdx);
  assert.ok(pauseBlock.includes('findActiveAudioElement') && pauseBlock.includes('detectPlayingState'), 'PAUSE handler must pause audioEl and check detectPlayingState for sleep timer');
  assert.ok(pauseBlock.includes('lastPlayedMediaEl') && pauseBlock.includes('enforce'), 'PAUSE handler must pause detached media and support enforce retries');
  assert.ok(!pauseBlock.includes("'.audio_page_player_play'") && !pauseBlock.includes("'.top_audio_player_play'"), 'PAUSE handler must NEVER click toggle play/pause buttons');
});

test('block-hider strips CSS-module hashes safely (preserving URLs), allows scroll, snaps blocks & particles', () => {
  assert.deepEqual(blockHider.stripCssModuleHash('AudioRow__root--x7aB2'), { prefix: 'AudioRow__root', isHashed: true });
  assert.equal(blockHider.sanitizeSelector('.AudioRow__root--x7aB2 > .Banner_a1b2c'), '[class*="AudioRow__root"] > [class*="Banner"]');
  assert.equal(
    blockHider.sanitizeSelector('div.Card--a1b2c:has(a[href="https://vk.com/music/playlist/123_456"])'),
    'div[class*="Card"]:has(a[href="https://vk.com/music/playlist/123_456"])'
  );
  assert.equal(blockHider.sanitizeSelector('html'), '');
  assert.equal(blockHider.sanitizeSelector('body'), '');
  assert.equal(blockHider.sanitizeSelector('#page_layout'), '');
  assert.equal(typeof blockHider.findLogicalBlock, 'function');

  const bhSrc = fs.readFileSync(path.join(rootDir, 'content', 'block-hider.js'), 'utf8');
  assert.ok(bhSrc.includes('spawnDisintegrationParticles'));
  assert.ok(bhSrc.includes('if (!e.altKey && !e.shiftKey) return;'), 'Picker must NOT block normal page scroll');
  assert.ok(bhSrc.includes('data-vkms-hidden'));
  assert.ok(!bhSrc.includes('Шире ↑') && !bhSrc.includes('Точнее ↓'), 'HUD must NOT contain Шире/Точнее buttons');
  assert.ok(bhSrc.includes("e.code === 'KeyZ'"), 'Picker must support Ctrl+Z undo');
  assert.ok(bhSrc.includes('e.shiftKey'), 'Picker must support Ctrl+Shift+Z undo all');
  assert.ok(bhSrc.includes('undoAllHidden'), 'Picker must define undoAllHidden');
  assert.ok(bhSrc.includes('Отменить всё (Ctrl+Shift+Z)'), 'HUD must include Undo All button with shortcut');
  assert.ok(bhSrc.includes('snapToWholeControl'), 'Picker must snap to whole buttons/search controls');
  assert.ok(bhSrc.includes('climbTightWrappers'), 'Picker must climb tight single-child wrappers');
  assert.ok(bhSrc.includes('findCardElement'), 'Picker must support single playlist card selection');
  assert.ok(bhSrc.includes('data-vkms-hiding') && bhSrc.includes('pendingHides'), 'Picker must guard against double-click hiding and cancel pending hides on Esc');
});

test('13-bug audit fixes: sliders, hotkeys, fullscreen settings, covers, anchor order, bridge, light theme, tooltips', () => {
  const stageSrc = fs.readFileSync(path.join(rootDir, 'content', 'spotify-stage.js'), 'utf8');
  const popupJs = fs.readFileSync(path.join(rootDir, 'popup', 'popup.js'), 'utf8');
  const toastSrc = fs.readFileSync(path.join(rootDir, 'content', 'track-toast.js'), 'utf8');
  const bridgeSrc = fs.readFileSync(path.join(rootDir, 'inject', 'vk-bridge.js'), 'utf8');
  const fckInjectSrc = fs.readFileSync(path.join(rootDir, 'modules', 'fckcensor', 'inject.js'), 'utf8');
  const fckContentSrc = fs.readFileSync(path.join(rootDir, 'modules', 'fckcensor', 'content.js'), 'utf8');
  const themeSrc = fs.readFileSync(path.join(rootDir, 'content', 'theme-engine.js'), 'utf8');
  const storeSrc = fs.readFileSync(path.join(rootDir, 'content', 'store.js'), 'utf8');
  const swSrc = fs.readFileSync(path.join(rootDir, 'background', 'service-worker.js'), 'utf8');
  const drawerSrc = fs.readFileSync(path.join(rootDir, 'content', 'settings-drawer.js'), 'utf8');

  assert.ok(stageSrc.includes('if (e.ctrlKey || e.metaKey || e.altKey) return;'), 'Stage hotkeys must ignore Ctrl/Alt/Meta combos');
  assert.ok(stageSrc.includes("'pointercancel'") && stageSrc.includes("'lostpointercapture'"), 'Stage sliders must reset on pointercancel/lostpointercapture');
  assert.ok(stageSrc.includes('document.exitFullscreen?.().catch'), 'Stage must exit fullscreen when opening settings drawer');
  assert.ok(stageSrc.includes('track?.coverDataUrl'), 'Stage download/PiP must support coverDataUrl');

  assert.ok(popupJs.includes('extractColorFromDataUrl') && popupJs.includes('coverDataUrl'), 'Popup must support data:image/ covers from FckCensor');
  assert.ok(popupJs.includes("window.addEventListener('pointercancel'") && popupJs.includes("window.addEventListener('pointerup'"), 'Popup sliders must release on window pointerup/pointercancel');

  assert.ok(toastSrc.includes('extractAverageColorFromPixels') && toastSrc.includes('coverDataUrl'), 'Toast must support blob:/data:image/ covers and color extraction');

  assert.ok(bridgeSrc.includes("if (audioCtx.state !== 'running') return false;"), 'Visualizer must not mute audio when AudioContext is suspended');
  assert.ok(bridgeSrc.includes('PAUSE_ONLY_SELECTORS') && bridgeSrc.includes('shuffle_all'), 'Bridge must scope pause detection to player bars and exclude shuffle_all');
  assert.ok(bridgeSrc.includes('__VKMS_COVER_DATAURLS__'), 'Bridge must attach coverDataUrl from FckCensor cache');

  assert.ok(fckInjectSrc.includes('function insertByAnchorOrDate') && fckInjectSrc.includes('__VKMS_COVER_DATAURLS__'), 'FckCensor inject.js must support anchor ordering and export cover dataURLs');
  assert.ok(fckContentSrc.includes('anchorIds'), 'FckCensor content.js must preserve anchorIds during storage sync');

  assert.ok(themeSrc.includes('border-radius: 50% !important;') && themeSrc.includes('[class*="Avatar"]'), 'theme-engine must keep avatars circular');
  assert.ok(themeSrc.includes("const wpSurface = isLight ? 'rgba(255, 255, 255, 0.80)'"), 'theme-engine must use light panel surface over custom wallpaper in light themes');
  assert.ok(!themeSrc.includes('html[data-vkms-active="1"] .tt_w::before,\nhtml[data-vkms-active="1"] .tt_w::after'), 'theme-engine must not paint both top and bottom borders on tooltip arrows');

  assert.ok(storeSrc.includes("version: '1.0.1'"), 'store.js exportJson must report v1.0.1');
  assert.ok(swSrc.includes('lastFocusedWindow: true'), 'service-worker commands must query lastFocusedWindow');
  assert.ok(drawerSrc.includes('target.blur()') && drawerSrc.includes("e.key !== 'Enter' && e.key !== ' '"), 'settings-drawer must blur range inputs and support keyboard selection for theme cards');
});

test('2nd-pass audit fixes & behavioral checks: composedPath, anchor order, icon memoization, FckCensor mark, Esc priority', () => {
  const stageSrc = fs.readFileSync(path.join(rootDir, 'content', 'spotify-stage.js'), 'utf8');
  const bootstrapSrc = fs.readFileSync(path.join(rootDir, 'content', 'bootstrap.js'), 'utf8');
  const popupJs = fs.readFileSync(path.join(rootDir, 'popup', 'popup.js'), 'utf8');
  const swSrc = fs.readFileSync(path.join(rootDir, 'background', 'service-worker.js'), 'utf8');
  const bridgeSrc = fs.readFileSync(path.join(rootDir, 'inject', 'vk-bridge.js'), 'utf8');
  const themeSrc = fs.readFileSync(path.join(rootDir, 'content', 'theme-engine.js'), 'utf8');
  const drawerSrc = fs.readFileSync(path.join(rootDir, 'content', 'settings-drawer.js'), 'utf8');
  const fckInjectSrc = fs.readFileSync(path.join(rootDir, 'modules', 'fckcensor', 'inject.js'), 'utf8');

  // 1. Shadow DOM composedPath guards
  assert.ok(stageSrc.includes('e.composedPath()[0]'), 'spotify-stage onKeyDown must inspect composedPath()[0]');
  assert.ok(bootstrapSrc.includes('e.composedPath()[0]'), 'bootstrap keydown fallback must inspect composedPath()[0]');

  // 2. Anchor insertion order verified behaviorally: [D2 (newer), D1 (older), T1]
  const list = [{ id: 100, date: 1700000000 }];
  const entries = [
    { item: { id: 1 }, dateSec: 1700000010, anchorIds: [100] }, // D1 older
    { item: { id: 2 }, dateSec: 1700000020, anchorIds: [100] }, // D2 newer
  ];
  const sorted = [...entries].sort((a, b) => (b.dateSec || 0) - (a.dateSec || 0));
  for (const entry of sorted) {
    const idx = list.findIndex((el) => el.id === entry.anchorIds[0]);
    list.splice(idx, 0, entry.item);
  }
  assert.deepEqual(list.map((x) => x.id), [2, 1, 100], 'Newer deleted track must stay above older deleted track on shared anchor');
  assert.ok(fckInjectSrc.includes('for (const entry of sorted) {'), 'inject.js must iterate newest-first in insertByAnchorOrDate');

  // 3. Button innerHTML memoization & visualizer bridge dedupe
  assert.ok(stageSrc.includes('lastPlayState') && stageSrc.includes('lastLikedIcon') && stageSrc.includes('lastMutedIcon') && stageSrc.includes('lastVisBridgeActive'), 'spotify-stage must memoize icon DOM writes and visualizer bridge messages');
  assert.ok(popupJs.includes('lastPlayIcon') && popupJs.includes('lastLikeIcon') && popupJs.includes('lastMuteIcon'), 'popup.js must memoize icon DOM writes');

  // 4. FckCensor mark stripping
  assert.ok(swSrc.includes("replace(/\\s*\\u21C4\\s*/g, ' ')"), 'service-worker must strip ⇄ mark before LRCLIB query');
  assert.ok(stageSrc.includes('function stripFckMark') && popupJs.includes('function stripFckMark'), 'stage and popup must strip ⇄ mark for copy/YouTube/Genius');

  // 5. Shuffle/Repeat no false highlight
  assert.ok(bridgeSrc.includes('if (triggered) {\n            localShuffleState = !prev;'), 'TOGGLE_SHUFFLE must not flip localShuffleState when triggered is false');
  assert.ok(bridgeSrc.includes('if (triggered) {\n            localRepeatState = !prev;'), 'TOGGLE_REPEAT must not flip localRepeatState when triggered is false');

  // 6. Light-theme dropdown player play/active SVG protection
  assert.ok(!themeSrc.includes('html[data-vkms-active="1"] .audio_layer_wrap svg'), 'theme-engine must not blindly override Play/active SVG colors inside .audio_layer_wrap');

  // 7. Settings drawer Escape priority
  assert.ok(drawerSrc.includes('isOpen: () => drawerOpen') && drawerSrc.includes("if (!drawerOpen || e.key !== 'Escape') return;"), 'settings-drawer must expose isOpen() and close on Escape');
  assert.ok(stageSrc.includes('if (window.VKMS.settingsDrawer?.isOpen?.()) return;'), 'spotify-stage must let settings-drawer handle Escape first');

  // 8. Static anti-pattern scan across custom JS files
  for (const rel of ['content/spotify-stage.js', 'content/bootstrap.js', 'content/settings-drawer.js', 'content/block-hider.js', 'content/track-toast.js', 'content/theme-engine.js', 'popup/popup.js', 'inject/vk-bridge.js', 'background/service-worker.js']) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(!src.includes('innerHTML += '), `${rel} must not use innerHTML +=`);
    assert.ok(!/\bdebugger\b/.test(src), `${rel} must not contain debugger statement`);
    assert.ok(!src.includes('window.fetch ='), `${rel} must not overwrite window.fetch`);
  }
});

test('per-control accent overrides, color picker reset button, and applyBackdrop proxy', () => {
  const drawerSrc = fs.readFileSync(path.join(rootDir, 'content', 'settings-drawer.js'), 'utf8');
  const themeSrc = fs.readFileSync(path.join(rootDir, 'content', 'theme-engine.js'), 'utf8');
  const stageSrc = fs.readFileSync(path.join(rootDir, 'content', 'spotify-stage.js'), 'utf8');

  assert.ok(drawerSrc.includes('followCoverColor: false, globalColor:'), 'Manual color/swatch must disable followCoverColor');
  assert.ok(drawerSrc.includes("btn.setAttribute('data-override-reset', key);"), 'Picking a per-control accent color must immediately insert Сброс button');
  assert.ok(drawerSrc.includes("if (target.matches('input[type=\"color\"]')) {\n          render();\n        }"), 'Closing color picker must blur and sync drawer UI');

  assert.ok(themeSrc.includes('.vkuiButton--appearance-accent'), 'primaryButtons must style modern VKUI accent buttons');
  assert.ok(themeSrc.includes('button:not(.audio_page_player_play):not(.audio_page_player_add)'), 'Neutral player rule must not crush Like/Add button color');
  assert.ok(themeSrc.includes('.vkuiSlider__trackFill') && themeSrc.includes('--vkui--color_background_accent_themed: var(--vkms-progress) !important;'), 'progressBar must override VKUI slider tokens and track fill');
  assert.ok(themeSrc.includes('.audio_section_tab__active *,') && themeSrc.includes('.CatalogBlock__header a,'), 'linksAndTabs must override active tab children and section links');
  assert.ok(themeSrc.includes('[class*="AudioRow"][class*="current" i]'), 'activeTrack must highlight modern React AudioRow current/playing');

  assert.ok(stageSrc.includes("const cover = resolveCoverSrc(playerState.track?.coverDataUrl || playerState.track?.cover || '');"), 'applyBackdrop must use resolveCoverSrc for proxied covers');
});

test('60 FPS color drag optimization: split accent vars, rAF preview, debounce, echo dedupe, block-hider memo', () => {
  const themeSrc = fs.readFileSync(path.join(rootDir, 'content', 'theme-engine.js'), 'utf8');
  const storeSrc = fs.readFileSync(path.join(rootDir, 'content', 'store.js'), 'utf8');
  const bhSrc = fs.readFileSync(path.join(rootDir, 'content', 'block-hider.js'), 'utf8');
  const drawerSrc = fs.readFileSync(path.join(rootDir, 'content', 'settings-drawer.js'), 'utf8');

  assert.ok(themeSrc.includes("ACCENT_VARS_STYLE_ID = 'vkms-accent-vars-style'"), 'theme-engine must isolate accent variables into dedicated style tag');
  assert.ok(themeSrc.includes('function previewAccent(cfg)') && themeSrc.includes('lastStaticCss'), 'theme-engine must expose previewAccent and memoize static CSS');
  assert.ok(themeSrc.includes('--vkui--color_accent_blue: var(--vkms-progress) !important;'), 'progressBar must override VKUI blue accent token');
  assert.ok(themeSrc.includes(':not(:has(svg[class*="vkuiIcon--add"]))'), 'neutral toolbar rule must exclude modern VKUI add/done buttons');
  assert.ok(storeSrc.includes('JSON.stringify(next) === JSON.stringify(current)'), 'store must deduplicate chrome.storage.onChanged self-write echo');
  assert.ok(bhSrc.includes('lastBlockApplySig'), 'block-hider apply() must memoize selector validation');
  assert.ok(drawerSrc.includes('scheduleLiveAccentPreview') && drawerSrc.includes('flushPendingPersist') && drawerSrc.includes('cancelPendingPersist'), 'settings-drawer must debounce storage writes and preview colors via rAF');
});

test('TOGGLE_LIKE fix: EXCLUDE_RE must not reject player buttons, visibility guard, and fetch al_audio.php fallback', () => {
  const bridgeSrc = fs.readFileSync(path.join(rootDir, 'inject', 'vk-bridge.js'), 'utf8');
  const popupJs = fs.readFileSync(path.join(rootDir, 'popup', 'popup.js'), 'utf8');

  const exMatch = bridgeSrc.match(/const EXCLUDE_RE = (\/.*\/i);/);
  assert.ok(exMatch, 'findLikeButton must define EXCLUDE_RE');
  const excludeRe = eval(exMatch[1]);
  assert.equal(excludeRe.test('audio_page_player_add'), false, 'EXCLUDE_RE must NOT reject audio_page_player_add');
  assert.equal(excludeRe.test('AudioPagePlayer__btn'), false, 'EXCLUDE_RE must NOT reject AudioPagePlayer__btn');
  assert.equal(excludeRe.test('audio_page_player_play'), true, 'EXCLUDE_RE must still reject audio_page_player_play');
  assert.equal(excludeRe.test('Play'), true, 'EXCLUDE_RE must still reject Play');

  assert.ok(bridgeSrc.includes('function isVisibleEl('), 'vk-bridge must define isVisibleEl');
  assert.ok(bridgeSrc.includes("fetch(`/al_audio.php?act="), 'TOGGLE_LIKE must include fetch(/al_audio.php) fallback');
  assert.ok(popupJs.includes('setTimeout(refreshState, 900);'), 'popup sendPlayerCmd must refresh at 900ms for async network toggles');
});

test('My Music detection & add/remove reliability + 4 audit fixes', () => {
  const fckInjectSrc = fs.readFileSync(path.join(rootDir, 'modules', 'fckcensor', 'inject.js'), 'utf8');
  const bridgeSrc = fs.readFileSync(path.join(rootDir, 'inject', 'vk-bridge.js'), 'utf8');
  const drawerSrc = fs.readFileSync(path.join(rootDir, 'content', 'settings-drawer.js'), 'utf8');
  const themeSrc = fs.readFileSync(path.join(rootDir, 'content', 'theme-engine.js'), 'utf8');

  assert.ok(fckInjectSrc.includes('window.__VKMS_USER_ID__') && fckInjectSrc.includes('window.__VKMS_MY_AUDIO_IDS__') && fckInjectSrc.includes('window.__VKMS_FCK_SAVED__'), 'FckCensor inject.js must expose user ID, My Music IDs set, and saved toggle helper');

  assert.ok(bridgeSrc.includes('function getMyUserId()') && bridgeSrc.includes('addedCopyByKey'), 'vk-bridge must resolve user ID from FckCensor/VK and track newly added copies for deletion');
  assert.ok(bridgeSrc.includes('cancel|trash') && bridgeSrc.includes('window.__VKMS_MY_AUDIO_IDS__.has(id)'), 'detectLikedState must check My Music ID cache and cancel/trash icons');
  assert.ok(bridgeSrc.includes('Number(parsed.payload[0]) !== 0'), 'fetch(/al_audio.php) must validate payload[0] === 0 before reporting success');
  assert.ok(bridgeSrc.includes('runApiToggle()'), 'TOGGLE_LIKE must fall back to API when DOM click has no effect');

  assert.ok(drawerSrc.includes('pendingPersistDraft') && drawerSrc.includes('getOrClonePersistDraft()'), 'settings-drawer must merge rapid debounced edits into one draft');
  assert.ok(drawerSrc.includes('chrome.runtime.lastError'), 'settings-drawer must check chrome.runtime.lastError in sendMessage callbacks');

  assert.ok(themeSrc.includes('.audio_page_player_wrap button:has(svg[class*="vkuiIcon--add"]) svg path'), 'theme-engine must color SVG paths inside wrap/layer/row Like/Add buttons');
});

test('VK 2026 live player bar fixes: exact isSynth, VK Next exclusion, VKUI anchors, data-testactive, textContent, React action', () => {
  const bridgeSrc = fs.readFileSync(path.join(rootDir, 'inject', 'vk-bridge.js'), 'utf8');

  assert.ok(bridgeSrc.includes('ownerId === -1999999999'), 'isSynth must match exact SYNTH_OWNER -1999999999');
  assert.ok(!bridgeSrc.includes('ownerId < -1900000000'), 'must NOT treat official VK catalog tracks (-2001xxxxxx) as synthetic');

  const exMatch = bridgeSrc.match(/const EXCLUDE_RE = (\/.*\/i);/);
  assert.ok(exMatch, 'findLikeButton must define EXCLUDE_RE');
  const excludeRe = eval(exMatch[1]);
  assert.equal(excludeRe.test('vmsDownloadAudioButton--tOpkN'), true, 'EXCLUDE_RE must reject VK Next download button');
  assert.equal(excludeRe.test('vmsDownloadAudioButton__icon--cancel--oldSj'), true, 'EXCLUDE_RE must reject VK Next cancel SVG icon');

  assert.ok(bridgeSrc.includes('vkuiIcon--shuffle_outline_24') && bridgeSrc.includes('vkuiIcon--repeat_outline_24'), 'getPlayerBarScopes must anchor on VK 2026 VKUI icons');
  assert.ok(bridgeSrc.includes("btn.getAttribute('data-testactive') === 'true'") && bridgeSrc.includes("btn.hasAttribute('data-testactive')"), 'isButtonActive and hasExplicitButtonState must check data-testactive');
  assert.ok(bridgeSrc.includes("replace(/\\u00a0/g, ' ')") && bridgeSrc.includes('btn.textContent'), 'getBtnLabel must normalize nbsp and include textContent');
  assert.ok(bridgeSrc.includes('function getReactAction(') && bridgeSrc.includes("'MusicAudio_ToggleOwning'") && bridgeSrc.includes('function readLikeButtonState('), 'vk-bridge must read MusicAudio_ToggleOwning React action and button state');
  assert.ok(bridgeSrc.includes('ap.isRepeatAll') && bridgeSrc.includes('vkuiIcon--repeat_1'), 'detectRepeatState must support Repeat All and repeat_1 icon');

  const stageSrc = fs.readFileSync(path.join(rootDir, 'content', 'spotify-stage.js'), 'utf8');
  assert.ok(stageSrc.includes('vkuiIcon--shuffle_outline_24') && !stageSrc.includes('parseFloat(br) >= rect.width * 0.45'), 'findPlayerCoverElement must support 24px rounded covers and VK 2026 VKUI icons');

  const readmeSrc = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');
  assert.ok(readmeSrc.includes('1.0.1') && readmeSrc.includes('FckCensor') && readmeSrc.includes('0.6.0'), 'README.md must describe v1.0.1 and integrated FckCensor v0.6.0');

  const fckBgSrc = fs.readFileSync(path.join(rootDir, 'modules', 'fckcensor', 'background.js'), 'utf8');
  assert.ok(fckBgSrc.includes('SECONDARY_LIST_URL') && fckBgSrc.includes('mergeYandexCandidates') && fckBgSrc.includes('fetchSecondaryYandexList'), 'FckCensor background.js must include 0.6.0 dual-list support');
  assert.ok(fckBgSrc.includes('Neutralized inside VK Music Studio'), 'FckCensor background.js must keep syncActionIcon neutralized');

  const fckInjectSrc = fs.readFileSync(path.join(rootDir, 'modules', 'fckcensor', 'inject.js'), 'utf8');
  assert.ok(fckInjectSrc.includes('durationMatches') && fckInjectSrc.includes('NON_MY_MUSIC_URL') && fckInjectSrc.includes('NON_MY_MUSIC_SECTION'), 'FckCensor inject.js must include 0.6.0 duration and My Music filtering improvements');
  assert.ok(fckInjectSrc.includes('window.__VKMS_MY_AUDIO_IDS__') && fckInjectSrc.includes('window.__VKMS_FCK_SAVED__') && fckInjectSrc.includes('insertByAnchorOrDate'), 'FckCensor inject.js must preserve all custom VKMS hooks');
});
