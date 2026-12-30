import { formatHoursMinutes, formatJalali, pad2, todayIso, toPersianDigits } from './jalali.js';
import { getActiveRoadmap, getStudyMinutesOn, newUid, normalizeStatus, STATUS_DONE, THEMES } from './models.js';
import { loadData, saveData } from './store.js';
import { renderDailyPlan, renderDashboard, renderDeadlines, renderMonthlyPlan, renderStudy } from './screens-core.js';
import { renderGoals, renderRoadmap, renderSettings, renderUniversity } from './screens-more.js';
import { escapeHtml, openModal, showToast } from './ui.js';

const DESTINATIONS = [
  { id: 'dashboard', title: 'داشبورد', short: 'داشبورد', emoji: '📊', render: renderDashboard },
  { id: 'daily', title: 'پلنر روزانه', short: 'روزانه', emoji: '📅', render: renderDailyPlan },
  { id: 'monthly', title: 'پلنر ماهانه', short: 'ماهانه', emoji: '🗓', render: renderMonthlyPlan },
  { id: 'deadlines', title: 'ددلاین‌ها', short: 'ددلاین', emoji: '⏰', render: renderDeadlines },
  { id: 'study', title: 'مطالعه', short: 'مطالعه', emoji: '📖', render: renderStudy },
  { id: 'roadmap', title: 'نقشه‌های راه', short: 'رودمپ', emoji: '🗺', render: renderRoadmap },
  { id: 'university', title: 'مسیر تحصیلی', short: 'تحصیلی', emoji: '🎓', render: renderUniversity },
  { id: 'goals', title: 'اهداف و ماموریت', short: 'اهداف', emoji: '🎯', render: renderGoals },
  { id: 'settings', title: 'تنظیمات', short: 'تنظیمات', emoji: '⚙️', render: renderSettings }
];

const BOTTOM_IDS = ['dashboard', 'daily', 'monthly', 'roadmap'];

let data = loadData();
let currentRoute = 'dashboard';
const uiState = {};

const pomodoro = {
  isWorkMode: true,
  isRunning: false,
  totalSeconds: (data.settings.pomodoroWork || 25) * 60,
  remainingSeconds: (data.settings.pomodoroWork || 25) * 60,
  focusTask: '',
  intervalId: null
};

function applyTheme(themeId) {
  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];
  document.documentElement.setAttribute('data-theme', theme.id);
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', theme.themeColor);
}

function mutate(updater, opts = {}) {
  data = saveData(updater(data));
  if (!opts.silentRender) renderApp();
}

function replaceData(next) {
  data = next;
  applyTheme(data.settings.theme);
  renderApp();
}

function resetPomodoro(workMin = data.settings.pomodoroWork || 25) {
  if (pomodoro.intervalId) { clearInterval(pomodoro.intervalId); pomodoro.intervalId = null; }
  pomodoro.isWorkMode = true;
  pomodoro.isRunning = false;
  pomodoro.totalSeconds = workMin * 60;
  pomodoro.remainingSeconds = workMin * 60;
  updatePomodoroWidgets();
}

function togglePomodoro() {
  if (pomodoro.isRunning) {
    clearInterval(pomodoro.intervalId);
    pomodoro.intervalId = null;
    pomodoro.isRunning = false;
  } else {
    pomodoro.isRunning = true;
    pomodoro.intervalId = setInterval(() => {
      if (pomodoro.remainingSeconds <= 1) {
        clearInterval(pomodoro.intervalId);
        pomodoro.intervalId = null;
        pomodoro.isRunning = false;
        if (pomodoro.isWorkMode) {
          const minutes = Math.max(1, Math.round(pomodoro.totalSeconds / 60));
          const topic = pomodoro.focusTask || 'تمرکز پومودورو';
          mutate((d) => ({
            ...d,
            studyLogs: [...d.studyLogs, { id: newUid(), date: todayIso(), minutes, topic, source: 'pomodoro' }]
          }));
          const br = Math.max(1, data.settings.pomodoroBreak || 5) * 60;
          pomodoro.isWorkMode = false;
          pomodoro.totalSeconds = br;
          pomodoro.remainingSeconds = br;
          showToast(`🍅 ${toPersianDigits(minutes)} دقیقه کار ثبت شد! وقت استراحت است`);
        } else {
          const wk = Math.max(1, data.settings.pomodoroWork || 25) * 60;
          pomodoro.isWorkMode = true;
          pomodoro.totalSeconds = wk;
          pomodoro.remainingSeconds = wk;
          showToast('☕ استراحت تمام شد — بریم سراغ پومودورو بعدی!');
        }
      } else {
        pomodoro.remainingSeconds--;
      }
      updatePomodoroWidgets();
    }, 1000);
  }
  updatePomodoroWidgets();
}

function pomodoroHtml() {
  const mm = Math.floor(Math.max(0, pomodoro.remainingSeconds) / 60);
  const ss = Math.max(0, pomodoro.remainingSeconds) % 60;
  const pct = pomodoro.totalSeconds ? (1 - pomodoro.remainingSeconds / pomodoro.totalSeconds) * 100 : 0;
  const todayMin = getStudyMinutesOn(data, todayIso());
  const goal = Math.max(15, data.settings.dailyGoalMinutes || 120);
  const goalPct = Math.min(100, Math.round((todayMin * 100) / goal));
  const openTasks = (getActiveRoadmap(data)?.phases || []).flatMap((p) => p.tasks || []).filter((t) => normalizeStatus(t.status) !== STATUS_DONE).slice(0, 25);

  return `
    <div class="pomodoro-box">
      <div class="row-between">
        <strong style="font-size:13px;">⏱ پومودورو</strong>
        <span class="pill" style="background:color-mix(in srgb,${pomodoro.isWorkMode ? 'var(--accent2)' : 'var(--green)'} 18%,transparent);color:${pomodoro.isWorkMode ? 'var(--accent2)' : 'var(--green)'};">
          ${pomodoro.isWorkMode ? 'تمرکز' : 'استراحت'}
        </span>
      </div>
      <select class="select" data-pomo-focus style="min-height:36px;font-size:12px;">
        <option value="">— بدون تمرکز خاص —</option>
        ${openTasks.map((t) => `<option value="${escapeHtml(t.activity)}" ${pomodoro.focusTask === t.activity ? 'selected' : ''}>${escapeHtml(t.activity)}</option>`).join('')}
      </select>
      <div class="pomodoro-time">${toPersianDigits(`${pad2(mm)}:${pad2(ss)}`)}</div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${pomodoro.isWorkMode ? 'var(--accent2)' : 'var(--green)'};"></div></div>
      <div class="row-nowrap">
        <button class="btn grow ${pomodoro.isRunning ? 'btn-orange' : ''}" data-pomo-toggle>
          ${pomodoro.isRunning ? '⏸ توقف' : pomodoro.remainingSeconds < pomodoro.totalSeconds ? '▶ ادامه' : '▶ شروع'}
        </button>
        <button class="btn btn-outline" data-pomo-reset aria-label="بازنشانی">↻</button>
      </div>
      <div class="muted" style="font-size:11px;">امروز: ${formatHoursMinutes(todayMin)} از هدف ${toPersianDigits(goal)} دقیقه (${toPersianDigits(goalPct)}٪)</div>
    </div>
  `;
}

function bindPomodoroEvents(container) {
  if (!container) return;
  const sel = container.querySelector('[data-pomo-focus]');
  if (sel) sel.onchange = () => { pomodoro.focusTask = sel.value; };
  const tog = container.querySelector('[data-pomo-toggle]');
  if (tog) tog.onclick = togglePomodoro;
  const rst = container.querySelector('[data-pomo-reset]');
  if (rst) rst.onclick = () => resetPomodoro();
}

function updatePomodoroWidgets() {
  const sidebarHost = document.getElementById('sidebar-pomodoro');
  if (sidebarHost) { sidebarHost.innerHTML = pomodoroHtml(); bindPomodoroEvents(sidebarHost); }
  const modalHost = document.getElementById('modal-pomo-host');
  if (modalHost) { modalHost.innerHTML = pomodoroHtml(); bindPomodoroEvents(modalHost); }
  const dot = document.getElementById('topbar-timer-dot');
  if (dot) dot.hidden = !pomodoro.isRunning;
}

function setDrawer(open) {
  document.getElementById('sidebar').classList.toggle('open', open);
  document.getElementById('drawer-backdrop').hidden = !open;
}

function navigate(routeId) {
  if (!DESTINATIONS.some((d) => d.id === routeId)) return;
  currentRoute = routeId;
  setDrawer(false);
  renderApp();
  window.scrollTo({ top: 0 });
}

function renderNav() {
  const sideNav = document.getElementById('sidebar-nav');
  sideNav.innerHTML = DESTINATIONS.map(
    (d) => `<button class="nav-item ${currentRoute === d.id ? 'active' : ''}" data-route="${d.id}">
      <span class="nav-emoji">${d.emoji}</span><span>${d.title}</span>
    </button>`
  ).join('');
  sideNav.querySelectorAll('[data-route]').forEach((b) => { b.onclick = () => navigate(b.dataset.route); });

  const bNav = document.getElementById('bottom-nav');
  const isMoreActive = !BOTTOM_IDS.includes(currentRoute);
  bNav.innerHTML = [
    ...BOTTOM_IDS.map((id) => {
      const d = DESTINATIONS.find((x) => x.id === id);
      return `<button class="bnav-btn ${currentRoute === id ? 'active' : ''}" data-route="${id}">
        <span class="bnav-icon">${d.emoji}</span><span>${d.short}</span>
      </button>`;
    }),
    `<button class="bnav-btn ${isMoreActive ? 'active' : ''}" id="bnav-more">
      <span class="bnav-icon">⋯</span><span>بیشتر</span>
    </button>`
  ].join('');
  bNav.querySelectorAll('[data-route]').forEach((b) => { b.onclick = () => navigate(b.dataset.route); });
  bNav.querySelector('#bnav-more').onclick = () => setDrawer(true);
}

function renderApp() {
  const dest = DESTINATIONS.find((d) => d.id === currentRoute) || DESTINATIONS[0];
  document.getElementById('page-emoji').textContent = dest.emoji;
  document.getElementById('page-title').textContent = dest.title;
  document.getElementById('sidebar-date').textContent = formatJalali(todayIso(), true);
  renderNav();
  updatePomodoroWidgets();
  const content = document.getElementById('app-content');
  dest.render(content, {
    data,
    uiState,
    navigate,
    mutate,
    replaceData,
    applyTheme,
    resetPomodoro,
    rerender: renderApp
  });
}

// Wire global chrome
document.getElementById('open-drawer-btn').onclick = () => setDrawer(true);
document.getElementById('close-drawer-btn').onclick = () => setDrawer(false);
document.getElementById('drawer-backdrop').onclick = () => setDrawer(false);
document.getElementById('open-pomodoro-btn').onclick = () => {
  openModal(`<div id="modal-pomo-host"></div><button class="btn btn-outline btn-full" id="close-pomo-m">بستن</button>`, (mRoot, close) => {
    mRoot.querySelector('#close-pomo-m').onclick = close;
    updatePomodoroWidgets();
  });
};

// PWA install prompt
let deferredPrompt = null;
const installBtn = document.getElementById('install-pwa-btn');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.hidden = false;
});
installBtn.onclick = async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
};

// Register Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

applyTheme(data.settings.theme);
renderApp();
