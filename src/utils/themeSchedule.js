export const THEME_STORAGE_KEY = 'irl-exam-studio-theme-v1';

export const THEME_CYCLE = ['suncoast', 'suncoast-dark', 'light', 'dark'];

export const THEME_META = {
  suncoast: {
    short: '海岸',
    label: '阳光海岸 UI · 圆角暖沙白天',
    themeColor: '#FFF6E6',
  },
  'suncoast-dark': {
    short: '海岸夜',
    label: '海岸黑夜 UI · 圆角海夜深色',
    themeColor: '#141629',
  },
  light: {
    short: '白天',
    label: '米纸白天 UI · 直角浅色纸墨',
    themeColor: '#ECE4D2',
  },
  dark: {
    short: '黑夜',
    label: '暗炭黑夜 UI · 直角深色炭墨',
    themeColor: '#141311',
  },
};

export function isValidThemeMode(value) {
  return (
    value === 'suncoast' ||
    value === 'suncoast-dark' ||
    value === 'light' ||
    value === 'dark'
  );
}

export function loadSavedTheme() {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return 'suncoast';
    const parsed = JSON.parse(raw);
    if (parsed && isValidThemeMode(parsed.theme)) return parsed.theme;
  } catch {
    // ignore
  }
  return 'suncoast';
}

export function saveThemeChoice(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ mode: 'manual', theme }));
  } catch {
    // ignore
  }
}

export function applyThemeToDom(theme) {
  const safe = isValidThemeMode(theme) ? theme : 'suncoast';
  document.documentElement.setAttribute('data-theme', safe);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_META[safe].themeColor);
  }
}
