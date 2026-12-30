import { addDaysIso, daysUntil, isoToJalali, jalaliMonthDays, parseDateInput, persianWeekdayOffset, todayIso } from './jalali.js';

export const STATUS_DONE = 'Done';
export const STATUS_IN_PROGRESS = 'In Progress';
export const STATUS_NOT_DONE = 'Not Done';

export const STATUS_LABELS = {
  [STATUS_DONE]: 'انجام شد',
  [STATUS_IN_PROGRESS]: 'در حال انجام',
  [STATUS_NOT_DONE]: 'شروع نشده'
};

export const REPEAT_DAILY = 'روزانه';
export const REPEAT_WEEKLY = 'هفتگی';
export const REPEAT_MONTHLY = 'ماهانه';

export const SOURCE_ALL = 'همه';
export const SOURCE_MANUAL = 'دستی';
export const SOURCE_TASKS = 'تسک‌های رودمپ';

export const MONTHLY_ROWS = 10;
export const MONTHLY_MAX_ROWS = 60;
export const MONTHLY_DAYS = 31;
export const MONTHLY_HABITS = 10;

export const DAILY_GOALS = 3;
export const DAILY_TODO_ROWS = 12;
export const DAILY_SCHEDULE_START = 6;
export const DAILY_SCHEDULE_END = 23;
export const DAILY_SCHEDULE_SLOTS = DAILY_SCHEDULE_END - DAILY_SCHEDULE_START;

export const STUDY_CATS = ['📚 درس', '💻 پروژه', '🗣 زبان', '📰 مقاله/کتاب', '📌 دیگر'];
export const DAILY_CATS = ['📚 درس', '💻 پروژه', '🗣 زبان', '🏋️ ورزش', '💼 کار', '📌 دیگر'];
export const DEADLINE_CATS = ['📌 دیگر', '🎓 تحصیلی', '✈️ مهاجرت', '💼 کاری', '🗣 آزمون زبان'];
export const ACHIEVEMENT_CATS = ['🎯 درسی', '💻 فنی', '🗣 زبان', '🏆 مسابقه', '📜 مدرک'];
export const MOOD_ICONS = ['😞', '😕', '😐', '🙂', '😄'];
export const MOOD_LABELS = ['خیلی بد', 'بد', 'معمولی', 'خوب', 'عالی'];
export const REVIEW_QUESTIONS = [
  'آیا به اهدافم رسیدم؟',
  'چه چیز خوبی پیش رفت؟',
  'چه چیزی را بهتر کنم؟'
];

export const THEMES = [
  { id: 'violet', label: 'بنفش شبانه', desc: 'تم تیره با لهجه بنفش و برگه ماهانه سرمه‌ای–فیروزه‌ای', swatches: ['#1f8a8a', '#7c5cff', '#17243a'], themeColor: '#12141d' },
  { id: 'ocean', label: 'آبی اقیانوس', desc: 'تم تیره آبی با لهجه آبی–فیروزه‌ای', swatches: ['#1677a8', '#3b82f6', '#0f2a4a'], themeColor: '#0b1420' },
  { id: 'emerald', label: 'سبز زمردی', desc: 'تم تیره سبز با لهجه زمردی', swatches: ['#1e8a62', '#10b981', '#14352b'], themeColor: '#0c1714' },
  { id: 'sunset', label: 'مرجانی غروب', desc: 'تم تیره گرم با لهجه رز–مرجانی', swatches: ['#b04668', '#f43f5e', '#3a1f2b'], themeColor: '#1a1115' },
  { id: 'light', label: 'روز روشن', desc: 'تم روشن با پس‌زمینه سفید و لهجه نیلی', swatches: ['#0f766e', '#4f46e5', '#1e2a4a'], themeColor: '#f1f5f9' }
];

export function newUid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  }
  return Math.random().toString(36).slice(2, 14);
}

export function normalizeStatus(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (['done', 'complete', 'completed', 'انجام شد'].includes(s)) return STATUS_DONE;
  if (['in progress', 'in_progress', 'inprogress', 'doing', 'در حال انجام'].includes(s)) return STATUS_IN_PROGRESS;
  return STATUS_NOT_DONE;
}

export function effectiveProgress(task) {
  const st = normalizeStatus(task.status);
  if (st === STATUS_DONE) return 100;
  if (st === STATUS_NOT_DONE) return 0;
  return Math.max(0, Math.min(100, Number(task.progressPct || 0)));
}

export function defaultData() {
  return {
    version: 2,
    roadmaps: [],
    university: { semesters: [] },
    goals: [],
    missions: [],
    achievements: [],
    deadlines: [],
    studyLogs: [],
    planned: [],
    monthlyPlans: {},
    dailyPlans: {},
    settings: {
      activeRoadmapId: '',
      theme: 'violet',
      pomodoroWork: 25,
      pomodoroBreak: 5,
      dailyGoalMinutes: 120,
      lastBackupDate: ''
    }
  };
}

export function emptyDailyPlan(iso) {
  return {
    date: iso,
    goals: Array(DAILY_GOALS).fill(''),
    priorities: [false, false, false],
    mood: -1,
    water: 0,
    todos: Array.from({ length: DAILY_TODO_ROWS }, () => ({ text: '', done: false })),
    schedule: Array(DAILY_SCHEDULE_SLOTS).fill(''),
    notes: '',
    review: [false, false, false]
  };
}

export function monthlyKey(jy, jm) {
  return `${String(jy).padStart(4, '0')}-${String(Math.max(1, Math.min(12, jm))).padStart(2, '0')}`;
}

export function emptyMonthlyPlan(jy, jm) {
  return {
    jy,
    jm,
    priorities: Array(MONTHLY_ROWS).fill(''),
    marks: [],
    habits: Array.from({ length: MONTHLY_HABITS }, () => ({ label: '', done: false })),
    notes: ''
  };
}

export function getActiveRoadmap(data) {
  return (
    data.roadmaps.find((r) => r.id === data.settings.activeRoadmapId) ||
    data.roadmaps[0] ||
    null
  );
}

export function getRoadmapStats(rm) {
  if (!rm) return { total: 0, done: 0, inProgress: 0, notDone: 0, progress: 0 };
  const phases = rm.phases || [];
  let total = 0;
  let done = 0;
  let inProgress = 0;
  let phaseSum = 0;
  for (const ph of phases) {
    const tasks = ph.tasks || [];
    total += tasks.length;
    let pSum = 0;
    for (const t of tasks) {
      const st = normalizeStatus(t.status);
      if (st === STATUS_DONE) done++;
      else if (st === STATUS_IN_PROGRESS) inProgress++;
      pSum += effectiveProgress(t);
    }
    phaseSum += tasks.length ? pSum / tasks.length : 0;
  }
  return {
    total,
    done,
    inProgress,
    notDone: Math.max(0, total - done - inProgress),
    progress: phases.length ? phaseSum / phases.length : 0
  };
}

export function getPhaseProgress(ph) {
  const tasks = ph?.tasks || [];
  if (!tasks.length) return 0;
  return tasks.reduce((acc, t) => acc + effectiveProgress(t), 0) / tasks.length;
}

export function courseStatusLabel(c) {
  const hasGrade = c.grade !== null && c.grade !== undefined && Number(c.grade) > 0;
  if (c.isPlanned) return 'برنامه‌ریزی‌شده';
  if (!hasGrade) return 'جاری';
  return Number(c.grade) >= 10 ? 'گذرانده' : 'مردود';
}

export function getSemesterGpa(s) {
  const graded = (s.courses || []).filter((c) => c.grade !== null && c.grade !== undefined && Number(c.grade) > 0);
  const credits = graded.reduce((acc, c) => acc + Number(c.credits || 0), 0);
  if (!credits) return 0;
  return graded.reduce((acc, c) => acc + Number(c.grade) * Number(c.credits || 0), 0) / credits;
}

export function getOverallGpa(uni) {
  let credits = 0;
  let points = 0;
  for (const s of uni?.semesters || []) {
    for (const c of s.courses || []) {
      const g = Number(c.grade || 0);
      if (g > 0) {
        credits += Number(c.credits || 0);
        points += g * Number(c.credits || 0);
      }
    }
  }
  return credits ? points / credits : 0;
}

export function getPassedCredits(uni) {
  let sum = 0;
  for (const s of uni?.semesters || []) {
    for (const c of s.courses || []) {
      if (Number(c.grade || 0) >= 10) sum += Number(c.credits || 0);
    }
  }
  return sum;
}

export function getTotalCourses(uni) {
  return (uni?.semesters || []).reduce((acc, s) => acc + (s.courses?.length || 0), 0);
}

export function getStudyMinutesOn(data, iso) {
  return data.studyLogs
    .filter((l) => l.date === iso)
    .reduce((acc, l) => acc + Number(l.minutes || 0), 0);
}

export function getStudyStats(data, today = todayIso()) {
  const since = addDaysIso(today, -6);
  const todayMin = getStudyMinutesOn(data, today);
  const weekMin = data.studyLogs
    .filter((l) => l.date >= since)
    .reduce((acc, l) => acc + Number(l.minutes || 0), 0);
  const totalMin = data.studyLogs.reduce((acc, l) => acc + Number(l.minutes || 0), 0);
  const activeDays = new Set(data.studyLogs.map((l) => l.date)).size;
  return { today: todayMin, week: weekMin, total: totalMin, activeDays, sessions: data.studyLogs.length };
}

export function getActivityHeatmap(data, days = 30, today = todayIso()) {
  const since = addDaysIso(today, -(days - 1));
  const map = {};
  for (const l of data.studyLogs) {
    if (l.date >= since) {
      map[l.date] = (map[l.date] || 0) + Number(l.minutes || 0);
    }
  }
  return map;
}

export function getAllDeadlines(data, today = todayIso()) {
  const out = [];
  for (const d of data.deadlines) {
    out.push({
      id: d.id,
      kind: d.kind === 'file' ? 'file' : 'manual',
      title: d.title,
      date: d.date,
      source: d.source || SOURCE_MANUAL,
      category: d.category || '',
      notes: d.notes || '',
      done: !!d.done
    });
  }
  for (const rm of data.roadmaps) {
    for (const ph of rm.phases || []) {
      for (const t of ph.tasks || []) {
        if (!t.deadline) continue;
        out.push({
          id: t.id,
          kind: 'task',
          title: t.activity,
          date: t.deadline,
          source: rm.name,
          category: ph.name,
          notes: t.notes || '',
          done: normalizeStatus(t.status) === STATUS_DONE
        });
      }
    }
  }
  return out.sort((a, b) => daysUntil(today, a.date) - daysUntil(today, b.date));
}

export function missionPeriodKey(repeat, iso) {
  if (repeat === REPEAT_WEEKLY) {
    return `W:${addDaysIso(iso, -persianWeekdayOffset(iso))}`;
  }
  if (repeat === REPEAT_MONTHLY) {
    const j = isoToJalali(iso);
    return `M:${j.jy}-${j.jm}`;
  }
  return `D:${iso}`;
}

export function prevMissionPeriodKey(repeat, iso) {
  if (repeat === REPEAT_WEEKLY) {
    return `W:${addDaysIso(iso, -(persianWeekdayOffset(iso) + 7))}`;
  }
  if (repeat === REPEAT_MONTHLY) {
    const j = isoToJalali(iso);
    const py = j.jm === 1 ? j.jy - 1 : j.jy;
    const pm = j.jm === 1 ? 12 : j.jm - 1;
    return `M:${py}-${pm}`;
  }
  return `D:${addDaysIso(iso, -1)}`;
}

export function syncMissions(data, today = todayIso()) {
  let changed = false;
  const missions = data.missions.map((m) => {
    const cur = missionPeriodKey(m.repeat, today);
    const prev = prevMissionPeriodKey(m.repeat, today);
    const last = m.lastDone || '';
    let done = !!m.done;
    let streak = Number(m.streak || 0);
    if (!last) {
      if (done || streak !== 0) { done = false; streak = 0; changed = true; }
    } else {
      const lk = missionPeriodKey(m.repeat, last);
      if (done && lk !== cur) { done = false; changed = true; }
      if (lk !== cur && lk !== prev && streak !== 0) { streak = 0; changed = true; }
    }
    return { ...m, done, streak };
  });
  return changed ? { ...data, missions } : data;
}

export function toggleMissionItem(m, today = todayIso()) {
  if (m.done) {
    return {
      item: { ...m, done: false, streak: Math.max(0, Number(m.streak || 0) - 1) },
      becameDone: false
    };
  }
  const cur = missionPeriodKey(m.repeat, today);
  const prev = prevMissionPeriodKey(m.repeat, today);
  const lastKey = m.lastDone ? missionPeriodKey(m.repeat, m.lastDone) : '';
  const streak = lastKey === cur || lastKey === prev ? Number(m.streak || 0) + 1 : 1;
  return {
    item: {
      ...m,
      done: true,
      streak,
      bestStreak: Math.max(Number(m.bestStreak || 0), streak),
      lastDone: today
    },
    becameDone: true
  };
}

export function parseRoadmapInput(rawText, fileName = 'رودمپ جدید') {
  const trimmed = String(rawText || '').trim().replace(/^\uFEFF/, '');
  if (!trimmed) throw new Error('محتوای رودمپ خالی است');
  const parsed = JSON.parse(trimmed);

  // Full backup/store restore compatibility
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.roadmaps && parsed.settings) {
    return { kind: 'full', data: parsed };
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('ساختار رودمپ معتبر نیست');
  }
  const first = parsed[0];
  if (first && first.courses && first.name) {
    return { kind: 'university', semesters: parsed };
  }
  const phaseMap = new Map();
  let rmKind = 'education';
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    if (item.category || item.deadline) rmKind = 'migration';
    const activity = String(item.activity || item.title || '').trim();
    if (!activity) continue;
    const pName = String(item.phase || 'بدون فاز').trim() || 'بدون فاز';
    const status = normalizeStatus(item.status);
    const task = {
      id: item.id || newUid(),
      phase: pName,
      activity,
      status,
      progressPct: status === STATUS_DONE ? 100 : status === STATUS_NOT_DONE ? 0 : Math.max(0, Math.min(100, Number(item.progress_pct ?? item.progressPct ?? 0))),
      category: String(item.category || '').trim(),
      deadline: parseDateInput(item.deadline || item.date || '') || null,
      notes: String(item.notes || '').trim()
    };
    if (!phaseMap.has(pName)) phaseMap.set(pName, []);
    phaseMap.get(pName).push(task);
  }
  const phases = Array.from(phaseMap.entries()).map(([name, tasks], idx) => ({
    name,
    order: idx,
    tasks
  }));
  if (!phases.length) throw new Error('هیچ تسک معتبری در این رودمپ پیدا نشد');
  const cleanName = String(fileName || '').replace(/\.[^.]+$/, '').trim() || 'رودمپ جدید';
  return {
    kind: 'roadmap',
    roadmap: {
      id: newUid(),
      name: cleanName,
      kind: rmKind,
      icon: rmKind === 'migration' ? '✈️' : '🚀',
      color: rmKind === 'migration' ? '#f59e0b' : '#7c5cff',
      phases
    }
  };
}

export function exportRoadmapCompat(roadmap) {
  const rows = [];
  for (const ph of roadmap.phases || []) {
    for (const t of ph.tasks || []) {
      rows.push({
        phase: ph.name,
        category: t.category || '',
        activity: t.activity,
        status: t.status,
        progress_pct: effectiveProgress(t),
        deadline: t.deadline || '',
        notes: t.notes || ''
      });
    }
  }
  return JSON.stringify(rows, null, 2);
}

export function clampMonthlyDayMark(plan, row, day) {
  const maxDay = jalaliMonthDays(plan.jy, plan.jm);
  if (day < 1 || day > maxDay) return plan;
  const key = `${row}:${day}`;
  const set = new Set(plan.marks || []);
  if (set.has(key)) set.delete(key);
  else set.add(key);
  return { ...plan, marks: Array.from(set) };
}
