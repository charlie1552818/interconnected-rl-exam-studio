export const THEME_STORAGE_KEY = 'irl-exam-studio-theme-v1';
export const DAILY_THEME_STORAGE_KEY = 'irl-exam-studio-daily-theme-v1';

export const THEME_CYCLE = ['suncoast', 'suncoast-dark', 'light', 'dark'];

export const THEME_META = {
  suncoast: {
    short: '海岸',
    label: '阳光海岸 UI（圆角暖沙白天）',
    themeColor: '#FFF6E6',
  },
  'suncoast-dark': {
    short: '海岸夜',
    label: '海岸黑夜 UI（圆角海夜深色）',
    themeColor: '#141629',
  },
  light: {
    short: '白天',
    label: '米纸白天 UI（直角浅色纸墨）',
    themeColor: '#ECE4D2',
  },
  dark: {
    short: '黑夜',
    label: '暗炭黑夜 UI（直角深色炭墨）',
    themeColor: '#141311',
  },
};

const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;

export function isValidThemeMode(value) {
  return (
    value === 'suncoast' ||
    value === 'suncoast-dark' ||
    value === 'light' ||
    value === 'dark'
  );
}

export function getBeijingClock(now = Date.now()) {
  const bj = new Date(now + BEIJING_OFFSET_MS);
  const year = bj.getUTCFullYear();
  const month = bj.getUTCMonth() + 1;
  const day = bj.getUTCDate();
  const hour = bj.getUTCHours();
  const minute = bj.getUTCMinutes();
  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const timeLabel = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const totalMinutes = hour * 60 + minute;

  let slotId;
  let slotLabel;
  if (totalMinutes >= 360 && totalMinutes < 750) {
    slotId = 'am';
    slotLabel = '上午 06:00–12:30';
  } else if (totalMinutes >= 750 && totalMinutes < 825) {
    slotId = 'nap';
    slotLabel = '午休 12:30–13:45';
  } else if (totalMinutes >= 825 && totalMinutes < 1080) {
    slotId = 'pm';
    slotLabel = '下午 13:45–18:00';
  } else {
    slotId = 'night';
    slotLabel = '夜晚 18:00–06:00';
  }

  let slotDateKey = dateKey;
  if (slotId === 'night' && totalMinutes < 360) {
    const prev = new Date(now + BEIJING_OFFSET_MS - 24 * 60 * 60 * 1000);
    slotDateKey = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}-${String(prev.getUTCDate()).padStart(2, '0')}`;
  }

  return {
    dateKey,
    hour,
    minute,
    totalMinutes,
    timeLabel,
    slotId,
    slotLabel,
    slotKey: `${slotDateKey}:${slotId}`,
  };
}

export function getOrCreateDailyAmTheme(dateKey) {
  try {
    const raw = window.localStorage.getItem(DAILY_THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed.dateKey === dateKey &&
        (parsed.amTheme === 'suncoast' || parsed.amTheme === 'light')
      ) {
        return parsed.amTheme;
      }
    }
  } catch {
    // ignore
  }

  const picked = Math.random() < 0.5 ? 'suncoast' : 'light';
  try {
    window.localStorage.setItem(
      DAILY_THEME_STORAGE_KEY,
      JSON.stringify({ dateKey, amTheme: picked })
    );
  } catch {
    // ignore
  }
  return picked;
}

export function resolveScheduledTheme(now = Date.now()) {
  const clock = getBeijingClock(now);
  const amTheme = getOrCreateDailyAmTheme(clock.dateKey);
  const pmTheme = amTheme === 'suncoast' ? 'light' : 'suncoast';

  let theme;
  if (clock.slotId === 'am') theme = amTheme;
  else if (clock.slotId === 'nap') theme = 'suncoast-dark';
  else if (clock.slotId === 'pm') theme = pmTheme;
  else theme = 'dark';

  return { ...clock, theme, amTheme, pmTheme };
}

function readManualOverride(expectedSlotKey) {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw || !raw.startsWith('{')) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed.mode === 'manual' &&
      parsed.slotKey === expectedSlotKey &&
      isValidThemeMode(parsed.theme)
    ) {
      return parsed.theme;
    }
  } catch {
    // ignore
  }
  return null;
}

export function loadEffectiveTheme(now = Date.now()) {
  const scheduled = resolveScheduledTheme(now);
  const manual = readManualOverride(scheduled.slotKey);
  if (manual && manual !== scheduled.theme) {
    return { theme: manual, isManual: true, scheduled };
  }
  return { theme: scheduled.theme, isManual: false, scheduled };
}

export function cycleThemeManually(currentTheme, now = Date.now()) {
  const scheduled = resolveScheduledTheme(now);
  const idx = THEME_CYCLE.indexOf(currentTheme);
  const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];

  if (next === scheduled.theme) {
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      // ignore
    }
    return { theme: next, isManual: false, scheduled };
  }

  try {
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ mode: 'manual', theme: next, slotKey: scheduled.slotKey })
    );
  } catch {
    // ignore
  }
  return { theme: next, isManual: true, scheduled };
}

export function applyThemeToDom(theme) {
  const safe = isValidThemeMode(theme) ? theme : 'suncoast';
  document.documentElement.setAttribute('data-theme', safe);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_META[safe].themeColor);
  }
}
