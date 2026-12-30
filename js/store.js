import { todayIso } from './jalali.js';
import { defaultData, syncMissions } from './models.js';

const STORAGE_KEY = 'pro_planner_pwa_data_v2';
const BACKUP_KEY = 'pro_planner_pwa_backups_v2';
const MAX_BACKUPS = 30;

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadData() {
  const base = defaultData();
  const saved = readJson(STORAGE_KEY, null);
  const merged = saved
    ? {
        ...base,
        ...saved,
        university: { semesters: saved.university?.semesters || [] },
        settings: { ...base.settings, ...(saved.settings || {}) }
      }
    : base;
  const synced = syncMissions(merged, todayIso());
  if (saved) saveData(synced);
  return synced;
}

export function saveData(data) {
  const today = todayIso();
  let next = data;
  if (data.settings.lastBackupDate !== today) {
    createBackupSnapshot(data, today);
    next = { ...data, settings: { ...data.settings, lastBackupDate: today } };
  }
  writeJson(STORAGE_KEY, next);
  return next;
}

export function listBackups() {
  const map = readJson(BACKUP_KEY, {});
  return Object.keys(map).sort().reverse();
}

export function createBackupSnapshot(data, dateKey = todayIso()) {
  const map = readJson(BACKUP_KEY, {});
  map[dateKey] = JSON.stringify(data);
  const keys = Object.keys(map).sort();
  while (keys.length > MAX_BACKUPS) {
    const oldest = keys.shift();
    delete map[oldest];
  }
  writeJson(BACKUP_KEY, map);
  return dateKey;
}

export function restoreBackupSnapshot(dateKey) {
  const map = readJson(BACKUP_KEY, {});
  if (!map[dateKey]) throw new Error('نسخه پشتیبان پیدا نشد');
  const parsed = JSON.parse(map[dateKey]);
  const base = defaultData();
  const merged = {
    ...base,
    ...parsed,
    university: { semesters: parsed.university?.semesters || [] },
    settings: { ...base.settings, ...(parsed.settings || {}) }
  };
  const synced = syncMissions(merged, todayIso());
  writeJson(STORAGE_KEY, synced);
  return synced;
}

export function resetAllData() {
  const empty = defaultData();
  writeJson(STORAGE_KEY, empty);
  return empty;
}
