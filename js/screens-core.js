import { addDaysIso, deadlineLabel, formatDurationCompact, formatDurationLong, formatFaNumber, formatFaPercent, formatHoursMinutes, formatJalali, formatMonthYear, fromPersianDigits, isoToJalali, jalaliMonthDays, jalaliToGregorian, pad2, parseDateInput, persianWeekdayOffset, todayIso, toPersianDigits, WEEKDAYS_SAT_SHORT } from './jalali.js';
import { DAILY_CATS, DAILY_GOALS, DAILY_SCHEDULE_END, DAILY_SCHEDULE_START, DAILY_TODO_ROWS, DEADLINE_CATS, emptyDailyPlan, emptyMonthlyPlan, getActiveRoadmap, getActivityHeatmap, getAllDeadlines, getOverallGpa, getPassedCredits, getPhaseProgress, getRoadmapStats, getStudyMinutesOn, getStudyStats, monthlyKey, MONTHLY_DAYS, MONTHLY_HABITS, MONTHLY_MAX_ROWS, MONTHLY_ROWS, MOOD_ICONS, MOOD_LABELS, newUid, REPEAT_DAILY, REPEAT_MONTHLY, REPEAT_WEEKLY, REVIEW_QUESTIONS, SOURCE_ALL, SOURCE_MANUAL, SOURCE_TASKS, STUDY_CATS, toggleMissionItem } from './models.js';
import { renderActivityHeatmap, renderPhaseBars, renderProgressRing, renderStatusDonut } from './charts.js';
import { confirmDialog, escapeHtml, openModal, printMonthlyPlan, showToast } from './ui.js';

export function renderDashboard(root, ctx) {
  const { data, navigate, mutate } = ctx;
  const today = todayIso();
  const rm = getActiveRoadmap(data);
  const rs = getRoadmapStats(rm);
  const gpa = getOverallGpa(data.university);
  const todayStudy = getStudyMinutesOn(data, today);
  const plannedToday = data.planned.filter((p) => p.date === today);
  const donePlanned = plannedToday.filter((p) => p.done).length;

  const openDeadlines = getAllDeadlines(data, today).filter((d) => !d.done);
  const overdue = openDeadlines.filter((d) => d.date < today);
  const upcoming = openDeadlines.filter((d) => d.date >= today && d.date <= addDaysIso(today, 30));
  const shownDl = [...overdue.slice(0, 4), ...upcoming].slice(0, 8);

  const order = { [REPEAT_DAILY]: 0, [REPEAT_WEEKLY]: 1, [REPEAT_MONTHLY]: 2 };
  const missions = [...data.missions].sort((a, b) => (a.done - b.done) || ((order[a.repeat] ?? 3) - (order[b.repeat] ?? 3)) || ((b.streak || 0) - (a.streak || 0)));

  const phaseData = rm ? (rm.phases || []).map((p) => ({ name: p.name, pct: getPhaseProgress(p) })) : [];

  root.innerHTML = `
    <div class="hero-card">
      <div class="grow">
        <div class="hero-date">${formatJalali(today, true)}</div>
        <h2>${rm ? `${escapeHtml(rm.icon || '🚀')} ${escapeHtml(rm.name)}` : 'خوش آمدی به پلنر حرفه‌ای'}</h2>
        <div class="muted">${rm ? `${toPersianDigits(rs.done)} از ${toPersianDigits(rs.total)} تسک انجام شده` : 'برای شروع یک رودمپ بساز یا برنامه امروزت را بچین'}</div>
      </div>
      ${renderProgressRing(rs.progress, rm?.color || 'var(--accent2)')}
    </div>

    <div class="grid grid-2">
      <div class="kpi-card clickable" data-nav="roadmap">
        <div class="kpi-head"><span class="kpi-emoji" style="background:color-mix(in srgb,var(--accent2) 16%,transparent);">🎯</span>پیشرفت رودمپ</div>
        <div class="kpi-value" style="color:var(--accent2);">${rm ? formatFaPercent(rs.progress) : '—'}</div>
      </div>
      <div class="kpi-card clickable" data-nav="roadmap">
        <div class="kpi-head"><span class="kpi-emoji" style="background:color-mix(in srgb,var(--green) 16%,transparent);">✅</span>تسک‌های انجام‌شده</div>
        <div class="kpi-value" style="color:var(--green);">${rm ? `${toPersianDigits(rs.done)}/${toPersianDigits(rs.total)}` : '—'}</div>
      </div>
      <div class="kpi-card clickable" data-nav="university">
        <div class="kpi-head"><span class="kpi-emoji" style="background:color-mix(in srgb,var(--blue) 16%,transparent);">🎓</span>معدل کل</div>
        <div class="kpi-value" style="color:var(--blue);">${gpa > 0 ? formatFaNumber(gpa) : '—'}</div>
        ${gpa > 0 ? `<div class="kpi-sub">${toPersianDigits(getPassedCredits(data.university))} واحد گذرانده</div>` : ''}
      </div>
      <div class="kpi-card clickable" data-nav="study">
        <div class="kpi-head"><span class="kpi-emoji" style="background:color-mix(in srgb,var(--pink) 16%,transparent);">📖</span>مطالعه امروز</div>
        <div class="kpi-value" style="color:var(--pink);">${formatHoursMinutes(todayStudy)}</div>
        <div class="kpi-sub">هدف: ${toPersianDigits(data.settings.dailyGoalMinutes)} دقیقه</div>
      </div>
      <div class="kpi-card clickable" data-nav="daily">
        <div class="kpi-head"><span class="kpi-emoji" style="background:color-mix(in srgb,var(--orange) 16%,transparent);">📅</span>برنامه امروز</div>
        <div class="kpi-value" style="color:var(--orange);">${toPersianDigits(donePlanned)}/${toPersianDigits(plannedToday.length)}</div>
      </div>
      <div class="kpi-card clickable" data-nav="deadlines">
        <div class="kpi-head"><span class="kpi-emoji" style="background:color-mix(in srgb,var(--red) 16%,transparent);">⏰</span>ددلاین نزدیک</div>
        <div class="kpi-value" style="color:${overdue.length ? 'var(--red)' : 'var(--yellow)'};">${toPersianDigits(overdue.length + upcoming.length)}</div>
        ${overdue.length ? `<div class="kpi-sub">${toPersianDigits(overdue.length)} گذشته</div>` : ''}
      </div>
    </div>

    <div class="grid grid-2">
      <div class="card">
        <div class="section-title"><h3>📊 پیشرفت فازها</h3></div>
        ${renderPhaseBars(phaseData, rm?.color || 'var(--accent2)')}
      </div>
      <div class="card">
        <div class="section-title"><h3>🍩 وضعیت تسک‌ها</h3></div>
        ${renderStatusDonut(rs.done, rs.inProgress, rs.notDone)}
      </div>
    </div>

    <div class="card">
      <div class="section-title">
        <h3>⏰ ددلاین‌های پیش‌رو</h3>
        <button class="btn btn-ghost btn-sm" data-nav="deadlines">مشاهده همه</button>
      </div>
      ${
        shownDl.length
          ? shownDl
              .map((d) => {
                const { label, kind } = deadlineLabel(d.date, today);
                return `<div class="list-item">
                  <div class="grow">
                    <div style="font-size:13px;font-weight:700;">${escapeHtml(d.title)}</div>
                    <div class="muted">${formatJalali(d.date)} • ${escapeHtml(d.source)}</div>
                  </div>
                  <span class="pill badge-${kind}">${label}</span>
                </div>`;
              })
              .join('')
          : '<div class="muted">ددلاین باز نزدیک وجود ندارد.</div>'
      }
    </div>

    <div class="card">
      <div class="section-title">
        <h3>🔥 ماموریت‌های فعال</h3>
        <button class="btn btn-ghost btn-sm" data-nav="goals">مدیریت</button>
      </div>
      ${
        missions.length
          ? missions
              .slice(0, 8)
              .map(
                (m) => `<div class="list-item ${m.done ? 'done' : ''}">
                  <button class="check-btn ${m.done ? 'checked' : ''}" data-toggle-mission="${escapeHtml(m.id)}" aria-label="تغییر وضعیت">${m.done ? '✓' : ''}</button>
                  <div class="grow">
                    <div class="${m.done ? 'strike' : ''}" style="font-size:13px;font-weight:600;">${escapeHtml(m.title)}</div>
                    <div class="muted">${escapeHtml(m.repeat)} ${m.streak > 0 ? `• 🔥 ${toPersianDigits(m.streak)}` : ''}</div>
                  </div>
                </div>`
              )
              .join('')
          : '<div class="muted">هنوز ماموریتی ثبت نشده است.</div>'
      }
    </div>

    <div class="card">
      <div class="section-title"><h3>🟩 فعالیت مطالعه ۳۰ روز اخیر</h3></div>
      ${renderActivityHeatmap(getActivityHeatmap(data, 30, today), 30)}
    </div>
  `;

  root.querySelectorAll('[data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });
  root.querySelectorAll('[data-toggle-mission]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.toggleMission;
      let toastMsg = '';
      mutate((d) => ({
        ...d,
        missions: d.missions.map((m) => {
          if (m.id !== id) return m;
          const res = toggleMissionItem(m, today);
          if (res.becameDone) toastMsg = `🔥 زنجیره ${toPersianDigits(res.item.streak)} تایی — آفرین!`;
          return res.item;
        })
      }));
      if (toastMsg) showToast(toastMsg);
    };
  });
}

export function renderDailyPlan(root, ctx) {
  const { data, uiState, mutate, rerender } = ctx;
  const today = todayIso();
  if (!uiState.dailyDate) uiState.dailyDate = today;
  if (uiState.dailyTab === undefined) uiState.dailyTab = 0;
  const selJ = isoToJalali(uiState.dailyDate);
  if (!uiState.calYear) { uiState.calYear = selJ.jy; uiState.calMonth = selJ.jm; }

  const plan = data.dailyPlans[uiState.dailyDate] || emptyDailyPlan(uiState.dailyDate);
  const savePlan = (updater) => {
    const key = uiState.dailyDate;
    mutate((d) => {
      const cur = d.dailyPlans[key] || emptyDailyPlan(key);
      return { ...d, dailyPlans: { ...d.dailyPlans, [key]: updater(cur) } };
    }, { silentRender: true });
  };

  const activities = data.planned
    .filter((a) => a.date === uiState.dailyDate)
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

  let bodyHtml = '';
  if (uiState.dailyTab === 0) {
    const goalsHtml = Array.from({ length: DAILY_GOALS }, (_, i) => `
      <div class="row-nowrap">
        <button class="check-btn ${plan.priorities[i] ? 'checked' : ''}" data-pri="${i}" aria-label="اولویت">${plan.priorities[i] ? '✓' : ''}</button>
        <input class="input" data-goal="${i}" value="${escapeHtml(plan.goals[i] || '')}" placeholder="هدف ${toPersianDigits(i + 1)} امروز..." />
      </div>
    `).join('');

    const moodHtml = MOOD_ICONS.map((icon, i) => `
      <button class="tracker-btn ${plan.mood === i ? 'active' : ''}" data-mood="${i}">
        <span>${icon}</span><small>${MOOD_LABELS[i]}</small>
      </button>
    `).join('');

    const waterHtml = Array.from({ length: 5 }, (_, i) => `
      <button class="tracker-btn water ${i < plan.water ? 'active' : ''}" data-water="${i + 1}">
        <span>${i < plan.water ? '💧' : '○'}</span><small>${toPersianDigits(i + 1)}</small>
      </button>
    `).join('');

    const todosHtml = Array.from({ length: DAILY_TODO_ROWS }, (_, i) => {
      const t = plan.todos[i] || { text: '', done: false };
      return `<div class="row-nowrap">
        <button class="check-btn ${t.done ? 'checked' : ''}" data-todo-done="${i}">${t.done ? '✓' : ''}</button>
        <input class="input ${t.done ? 'strike' : ''}" data-todo-text="${i}" value="${escapeHtml(t.text)}" placeholder="کار ${toPersianDigits(i + 1)}..." />
      </div>`;
    }).join('');

    const schedHtml = Array.from({ length: DAILY_SCHEDULE_END - DAILY_SCHEDULE_START }, (_, i) => {
      const h = DAILY_SCHEDULE_START + i;
      return `<div class="row-nowrap">
        <span class="muted" style="min-width:48px;font-weight:700;">${toPersianDigits(`${pad2(h)}:00`)}</span>
        <input class="input" data-sched="${i}" value="${escapeHtml(plan.schedule[i] || '')}" placeholder="برنامه ساعت ${toPersianDigits(h)}..." />
      </div>`;
    }).join('');

    const reviewHtml = REVIEW_QUESTIONS.map((q, i) => `
      <div class="row-nowrap" style="cursor:pointer;" data-review="${i}">
        <button class="check-btn ${plan.review[i] ? 'checked' : ''}">${plan.review[i] ? '✓' : ''}</button>
        <span style="font-size:13px;">${q}</span>
      </div>
    `).join('');

    bodyHtml = `
      <div class="card">
        <div class="section-title"><h3>🎯 ۳ هدف و اولویت اصلی امروز</h3></div>
        <div class="col">${goalsHtml}</div>
      </div>
      <div class="grid grid-2">
        <div class="card">
          <div class="section-title"><h3>😊 حال‌و‌هوا</h3></div>
          <div class="tracker-row">${moodHtml}</div>
        </div>
        <div class="card">
          <div class="section-title"><h3>💧 مصرف آب</h3></div>
          <div class="tracker-row">${waterHtml}</div>
        </div>
      </div>
      <div class="card">
        <div class="section-title"><h3>✅ لیست کارهای امروز</h3></div>
        <div class="col">${todosHtml}</div>
      </div>
      <div class="card">
        <div class="section-title"><h3>🕒 جدول زمانی (${toPersianDigits('06:00')} تا ${toPersianDigits('22:00')})</h3></div>
        <div class="col">${schedHtml}</div>
      </div>
      <div class="card">
        <div class="section-title"><h3>📝 یادداشت روز</h3></div>
        <textarea class="textarea" id="daily-notes" placeholder="نکات و افکار امروز...">${escapeHtml(plan.notes || '')}</textarea>
      </div>
      <div class="card">
        <div class="section-title"><h3>🌙 بازنگری پایان روز</h3></div>
        <div class="col">${reviewHtml}</div>
      </div>
    `;
  } else {
    // Jalali 42-cell calendar + activities
    const firstIso = jalaliToGregorian(uiState.calYear, uiState.calMonth, 1);
    const offset = persianWeekdayOffset(firstIso);
    const daysInMonth = jalaliMonthDays(uiState.calYear, uiState.calMonth);
    const activityDates = new Set(data.planned.map((p) => p.date));
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const dayOffset = i - offset;
      const cellIso = addDaysIso(firstIso, dayOffset);
      const inMonth = dayOffset >= 0 && dayOffset < daysInMonth;
      const j = isoToJalali(cellIso);
      const cls = ['cal-cell', !inMonth ? 'outside' : '', cellIso === today ? 'today' : '', cellIso === uiState.dailyDate ? 'selected' : ''].join(' ');
      cells.push(`<button class="${cls}" data-pick-date="${cellIso}"><span>${toPersianDigits(j.jd)}</span>${activityDates.has(cellIso) ? '<span class="cal-dot"></span>' : ''}</button>`);
    }

    bodyHtml = `
      <div class="card">
        <div class="row-between">
          <button class="btn btn-outline btn-sm" id="cal-prev">◀</button>
          <strong>${formatMonthYear(uiState.calYear, uiState.calMonth)}</strong>
          <button class="btn btn-outline btn-sm" id="cal-next">▶</button>
        </div>
        <div class="cal-grid">
          ${WEEKDAYS_SAT_SHORT.map((w) => `<div class="cal-head">${w}</div>`).join('')}
          ${cells.join('')}
        </div>
      </div>

      <div class="card">
        <div class="row-between">
          <h3>📌 فعالیت‌های ${formatJalali(uiState.dailyDate)}</h3>
          <div class="row-nowrap">
            <button class="btn btn-outline btn-sm" id="copy-prev-btn">کپی از دیروز</button>
            <button class="btn btn-sm" id="add-activity-btn">+ فعالیت</button>
          </div>
        </div>
        ${
          activities.length
            ? activities
                .map(
                  (a) => `<div class="list-item ${a.done ? 'done' : ''}">
                    <button class="check-btn ${a.done ? 'checked' : ''}" data-act-done="${escapeHtml(a.id)}">${a.done ? '✓' : ''}</button>
                    <div class="grow">
                      <div class="${a.done ? 'strike' : ''}" style="font-size:13px;font-weight:700;">${escapeHtml(a.title)}</div>
                      <div class="muted">${a.time ? `${toPersianDigits(a.time)} • ` : ''}${a.durationMin ? `${toPersianDigits(a.durationMin)} دقیقه • ` : ''}${escapeHtml(a.category || '')}</div>
                    </div>
                    <button class="icon-btn" data-act-edit="${escapeHtml(a.id)}" aria-label="ویرایش">✏️</button>
                    <button class="icon-btn" data-act-del="${escapeHtml(a.id)}" aria-label="حذف">🗑</button>
                  </div>`
                )
                .join('')
            : '<div class="muted">برای این روز فعالیتی ثبت نشده است.</div>'
        }
      </div>
    `;
  }

  root.innerHTML = `
    <div class="card">
      <div class="row-between">
        <button class="btn btn-outline btn-sm" id="day-prev">روز قبل</button>
        <div style="text-align:center;">
          <div style="font-weight:800;font-size:14px;">${formatJalali(uiState.dailyDate, true)}</div>
          ${uiState.dailyDate !== today ? '<button class="btn btn-ghost btn-sm" id="day-today">رفتن به امروز</button>' : ''}
        </div>
        <button class="btn btn-outline btn-sm" id="day-next">روز بعد</button>
      </div>
      <div class="tabs">
        <button class="tab-btn ${uiState.dailyTab === 0 ? 'active' : ''}" data-dtab="0">برگه روزانه</button>
        <button class="tab-btn ${uiState.dailyTab === 1 ? 'active' : ''}" data-dtab="1">تقویم و فعالیت‌ها</button>
      </div>
    </div>
    ${bodyHtml}
  `;

  root.querySelector('#day-prev').onclick = () => { uiState.dailyDate = addDaysIso(uiState.dailyDate, -1); rerender(); };
  root.querySelector('#day-next').onclick = () => { uiState.dailyDate = addDaysIso(uiState.dailyDate, 1); rerender(); };
  const todayBtn = root.querySelector('#day-today');
  if (todayBtn) todayBtn.onclick = () => { uiState.dailyDate = today; const j = isoToJalali(today); uiState.calYear = j.jy; uiState.calMonth = j.jm; rerender(); };
  root.querySelectorAll('[data-dtab]').forEach((b) => { b.onclick = () => { uiState.dailyTab = Number(b.dataset.dtab); rerender(); }; });

  if (uiState.dailyTab === 0) {
    root.querySelectorAll('[data-goal]').forEach((inp) => {
      inp.oninput = () => { const i = Number(inp.dataset.goal); savePlan((p) => { const g = [...p.goals]; g[i] = inp.value; return { ...p, goals: g }; }); };
    });
    root.querySelectorAll('[data-pri]').forEach((btn) => {
      btn.onclick = () => { const i = Number(btn.dataset.pri); savePlan((p) => { const pr = [...p.priorities]; pr[i] = !pr[i]; return { ...p, priorities: pr }; }); rerender(); };
    });
    root.querySelectorAll('[data-mood]').forEach((btn) => {
      btn.onclick = () => { const i = Number(btn.dataset.mood); savePlan((p) => ({ ...p, mood: p.mood === i ? -1 : i })); rerender(); };
    });
    root.querySelectorAll('[data-water]').forEach((btn) => {
      btn.onclick = () => { const n = Number(btn.dataset.water); savePlan((p) => ({ ...p, water: p.water === n ? n - 1 : n })); rerender(); };
    });
    root.querySelectorAll('[data-todo-done]').forEach((btn) => {
      btn.onclick = () => { const i = Number(btn.dataset.todoDone); savePlan((p) => { const list = [...p.todos]; list[i] = { ...(list[i] || { text: '' }), done: !list[i]?.done }; return { ...p, todos: list }; }); rerender(); };
    });
    root.querySelectorAll('[data-todo-text]').forEach((inp) => {
      inp.oninput = () => { const i = Number(inp.dataset.todoText); savePlan((p) => { const list = [...p.todos]; list[i] = { ...(list[i] || { done: false }), text: inp.value }; return { ...p, todos: list }; }); };
    });
    root.querySelectorAll('[data-sched]').forEach((inp) => {
      inp.oninput = () => { const i = Number(inp.dataset.sched); savePlan((p) => { const list = [...p.schedule]; list[i] = inp.value; return { ...p, schedule: list }; }); };
    });
    root.querySelectorAll('[data-review]').forEach((el) => {
      el.onclick = () => { const i = Number(el.dataset.review); savePlan((p) => { const list = [...p.review]; list[i] = !list[i]; return { ...p, review: list }; }); rerender(); };
    });
    root.querySelector('#daily-notes').oninput = (e) => savePlan((p) => ({ ...p, notes: e.target.value }));
  } else {
    root.querySelector('#cal-prev').onclick = () => { if (uiState.calMonth === 1) { uiState.calMonth = 12; uiState.calYear--; } else uiState.calMonth--; rerender(); };
    root.querySelector('#cal-next').onclick = () => { if (uiState.calMonth === 12) { uiState.calMonth = 1; uiState.calYear++; } else uiState.calMonth++; rerender(); };
    root.querySelectorAll('[data-pick-date]').forEach((btn) => {
      btn.onclick = () => { uiState.dailyDate = btn.dataset.pickDate; rerender(); };
    });
    root.querySelector('#copy-prev-btn').onclick = () => {
      const prev = addDaysIso(uiState.dailyDate, -1);
      const prevItems = data.planned.filter((a) => a.date === prev);
      if (!prevItems.length) { showToast('روز قبل فعالیتی ثبت نشده است'); return; }
      const copies = prevItems.map((a) => ({ ...a, id: newUid(), date: uiState.dailyDate, done: false }));
      mutate((d) => ({ ...d, planned: [...d.planned, ...copies] }));
      showToast(`${toPersianDigits(copies.length)} فعالیت از روز قبل کپی شد`);
    };
    const openActModal = (initial = null) => {
      openModal(
        `<h3>${initial ? 'ویرایش فعالیت' : 'فعالیت جدید'}</h3>
        <label class="field">عنوان فعالیت<input class="input" id="act-title" value="${escapeHtml(initial?.title || '')}" /></label>
        <div class="grid grid-2">
          <label class="field">ساعت (مثال: 09:30)<input class="input" id="act-time" value="${escapeHtml(initial?.time || '')}" /></label>
          <label class="field">مدت (دقیقه)<input class="input" type="number" id="act-dur" value="${initial?.durationMin || 30}" /></label>
        </div>
        <label class="field">دسته<select class="select" id="act-cat">${DAILY_CATS.map((c) => `<option ${initial?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="field">یادداشت<textarea class="textarea" id="act-notes">${escapeHtml(initial?.notes || '')}</textarea></label>
        <div class="row-nowrap" style="justify-content:flex-end;">
          <button class="btn btn-outline" id="m-cancel">انصراف</button>
          <button class="btn" id="m-save">ذخیره</button>
        </div>`,
        (mRoot, close) => {
          mRoot.querySelector('#m-cancel').onclick = close;
          mRoot.querySelector('#m-save').onclick = () => {
            const title = mRoot.querySelector('#act-title').value.trim();
            if (!title) { showToast('عنوان فعالیت الزامی است'); return; }
            const rec = {
              id: initial?.id || newUid(),
              date: uiState.dailyDate,
              title,
              time: fromPersianDigits(mRoot.querySelector('#act-time').value.trim()),
              durationMin: Math.max(0, Number(mRoot.querySelector('#act-dur').value || 0)),
              category: mRoot.querySelector('#act-cat').value,
              notes: mRoot.querySelector('#act-notes').value.trim(),
              done: !!initial?.done
            };
            mutate((d) => ({
              ...d,
              planned: initial ? d.planned.map((x) => (x.id === rec.id ? rec : x)) : [...d.planned, rec]
            }));
            close();
            showToast(initial ? 'فعالیت ویرایش شد' : 'فعالیت اضافه شد');
          };
        }
      );
    };
    root.querySelector('#add-activity-btn').onclick = () => openActModal();
    root.querySelectorAll('[data-act-done]').forEach((b) => {
      b.onclick = () => mutate((d) => ({ ...d, planned: d.planned.map((x) => (x.id === b.dataset.actDone ? { ...x, done: !x.done } : x)) }));
    });
    root.querySelectorAll('[data-act-edit]').forEach((b) => {
      b.onclick = () => openActModal(activities.find((x) => x.id === b.dataset.actEdit));
    });
    root.querySelectorAll('[data-act-del]').forEach((b) => {
      b.onclick = async () => {
        if (await confirmDialog('حذف فعالیت', 'این فعالیت حذف شود؟', 'حذف', true)) {
          mutate((d) => ({ ...d, planned: d.planned.filter((x) => x.id !== b.dataset.actDel) }));
        }
      };
    });
  }
}

export function renderMonthlyPlan(root, ctx) {
  const { data, uiState, mutate, rerender } = ctx;
  const todayJ = isoToJalali(todayIso());
  if (!uiState.mpYear) { uiState.mpYear = todayJ.jy; uiState.mpMonth = todayJ.jm; }

  const key = monthlyKey(uiState.mpYear, uiState.mpMonth);
  const plan = data.monthlyPlans[key] || emptyMonthlyPlan(uiState.mpYear, uiState.mpMonth);
  const maxDay = jalaliMonthDays(uiState.mpYear, uiState.mpMonth);
  const marks = new Set(plan.marks || []);
  const isCurrentMonth = uiState.mpYear === todayJ.jy && uiState.mpMonth === todayJ.jm;

  const saveMp = (updater, silent = true) => {
    mutate((d) => {
      const cur = d.monthlyPlans[key] || emptyMonthlyPlan(uiState.mpYear, uiState.mpMonth);
      return { ...d, monthlyPlans: { ...d.monthlyPlans, [key]: updater(cur) } };
    }, { silentRender: silent });
  };

  const dayHeaders = Array.from({ length: MONTHLY_DAYS }, (_, i) => {
    const day = i + 1;
    const disabled = day > maxDay;
    const isToday = isCurrentMonth && day === todayJ.jd;
    return `<th class="${disabled ? 'disabled-col' : isToday ? 'today-col' : ''}">${toPersianDigits(day)}</th>`;
  }).join('');

  const rowsHtml = plan.priorities.map((text, r) => {
    const cells = Array.from({ length: MONTHLY_DAYS }, (_, i) => {
      const day = i + 1;
      const disabled = day > maxDay;
      const marked = !disabled && marks.has(`${r}:${day}`);
      return `<td><button class="mp-cell ${marked ? 'marked' : ''}" ${disabled ? 'disabled' : ''} data-mp-cell="${r}:${day}">${marked ? '✓' : ''}</button></td>`;
    }).join('');
    const removeBtn = r >= MONTHLY_ROWS ? `<button style="border:none;background:transparent;color:#dc2626;cursor:pointer;font-size:12px;" data-mp-rm="${r}" title="حذف ردیف">✕</button>` : '';
    return `<tr>
      <td class="sticky-col">
        <div class="row-nowrap" style="gap:4px;">
          <span style="font-size:10px;color:var(--mp-muted);width:18px;">${toPersianDigits(r + 1)}</span>
          <input class="mp-input" data-mp-pri="${r}" value="${escapeHtml(text)}" placeholder="اولویت ${toPersianDigits(r + 1)}..." />
          ${removeBtn}
        </div>
      </td>
      ${cells}
    </tr>`;
  }).join('');

  const habitsHtml = Array.from({ length: MONTHLY_HABITS }, (_, i) => {
    const h = plan.habits[i] || { label: '', done: false };
    return `<div class="habit-item">
      <input type="checkbox" ${h.done ? 'checked' : ''} data-mp-hcheck="${i}" />
      <input class="mp-input" data-mp-hlabel="${i}" value="${escapeHtml(h.label)}" placeholder="عادت ${toPersianDigits(i + 1)}..." />
    </div>`;
  }).join('');

  root.innerHTML = `
    <div class="monthly-sheet">
      <div class="monthly-banner">
        <div>
          <h2>${formatMonthYear(uiState.mpYear, uiState.mpMonth)}</h2>
          <small>${toPersianDigits(maxDay)} روز • ${toPersianDigits(marks.size)} تیک ثبت شده</small>
        </div>
        <div class="row-nowrap">
          <button class="btn btn-sm" style="background:rgba(255,255,255,.16);" id="mp-prev">◀</button>
          <button class="btn btn-sm" style="background:rgba(255,255,255,.16);" id="mp-today">امروز</button>
          <button class="btn btn-sm" style="background:rgba(255,255,255,.16);" id="mp-next">▶</button>
          <button class="btn btn-sm btn-accent2" id="mp-pdf">📄 PDF</button>
        </div>
      </div>

      <div class="monthly-scroll">
        <table class="monthly-table">
          <thead><tr><th class="sticky-col">اولویت‌ها و اهداف ماه</th>${dayHeaders}</tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>

      <div class="monthly-footer">
        <div class="row-between">
          <strong style="font-size:13px;">عادت‌های ماهانه</strong>
          <button class="btn btn-sm" style="background:var(--mp-teal);color:#fff;" id="mp-add-row">+ افزودن ردیف</button>
        </div>
        <div class="grid grid-2">${habitsHtml}</div>
        <div>
          <strong style="font-size:13px;display:block;margin-bottom:6px;">یادداشت ماه</strong>
          <textarea class="textarea" id="mp-notes" style="background:#fff;color:var(--mp-ink);border-color:var(--mp-grid-line);" placeholder="مرور، دستاوردها و نکات مهم این ماه...">${escapeHtml(plan.notes || '')}</textarea>
        </div>
      </div>
    </div>
  `;

  root.querySelector('#mp-prev').onclick = () => { if (uiState.mpMonth === 1) { uiState.mpMonth = 12; uiState.mpYear--; } else uiState.mpMonth--; rerender(); };
  root.querySelector('#mp-next').onclick = () => { if (uiState.mpMonth === 12) { uiState.mpMonth = 1; uiState.mpYear++; } else uiState.mpMonth++; rerender(); };
  root.querySelector('#mp-today').onclick = () => { uiState.mpYear = todayJ.jy; uiState.mpMonth = todayJ.jm; rerender(); };
  root.querySelector('#mp-pdf').onclick = () => printMonthlyPlan(plan);
  root.querySelector('#mp-add-row').onclick = () => {
    if (plan.priorities.length >= MONTHLY_MAX_ROWS) { showToast(`حداکثر ${toPersianDigits(MONTHLY_MAX_ROWS)} اولویت مجاز است`); return; }
    saveMp((p) => ({ ...p, priorities: [...p.priorities, ''] }), false);
  };
  root.querySelectorAll('[data-mp-rm]').forEach((b) => {
    b.onclick = () => {
      const r = Number(b.dataset.mpRm);
      saveMp((p) => {
        const priorities = p.priorities.filter((_, idx) => idx !== r);
        const nextMarks = (p.marks || []).map((k) => {
          const [rr, dd] = k.split(':').map(Number);
          if (rr === r) return null;
          return `${rr > r ? rr - 1 : rr}:${dd}`;
        }).filter(Boolean);
        return { ...p, priorities, marks: nextMarks };
      }, false);
    };
  });
  root.querySelectorAll('[data-mp-cell]').forEach((b) => {
    b.onclick = () => {
      const [r, d] = b.dataset.mpCell.split(':').map(Number);
      saveMp((p) => {
        const s = new Set(p.marks || []);
        const k = `${r}:${d}`;
        if (s.has(k)) s.delete(k); else s.add(k);
        return { ...p, marks: Array.from(s) };
      }, false);
    };
  });
  root.querySelectorAll('[data-mp-pri]').forEach((inp) => {
    inp.oninput = () => { const r = Number(inp.dataset.mpPri); saveMp((p) => { const list = [...p.priorities]; list[r] = inp.value; return { ...p, priorities: list }; }); };
  });
  root.querySelectorAll('[data-mp-hcheck]').forEach((cb) => {
    cb.onchange = () => { const i = Number(cb.dataset.mpHcheck); saveMp((p) => { const list = [...p.habits]; list[i] = { ...(list[i] || { label: '' }), done: cb.checked }; return { ...p, habits: list }; }); };
  });
  root.querySelectorAll('[data-mp-hlabel]').forEach((inp) => {
    inp.oninput = () => { const i = Number(inp.dataset.mpHlabel); saveMp((p) => { const list = [...p.habits]; list[i] = { ...(list[i] || { done: false }), label: inp.value }; return { ...p, habits: list }; }); };
  });
  root.querySelector('#mp-notes').oninput = (e) => saveMp((p) => ({ ...p, notes: e.target.value }));
}

export function renderDeadlines(root, ctx) {
  const { data, uiState, mutate, rerender } = ctx;
  const today = todayIso();
  if (!uiState.dlSource) uiState.dlSource = SOURCE_ALL;
  const all = getAllDeadlines(data, today);
  const sources = [SOURCE_ALL, SOURCE_MANUAL, SOURCE_TASKS];
  const filtered = all.filter((d) =>
    uiState.dlSource === SOURCE_ALL ? true : uiState.dlSource === SOURCE_MANUAL ? d.kind === 'manual' : d.kind === 'task'
  );
  const overdue = filtered.filter((d) => !d.done && d.date < today).length;
  const soon = filtered.filter((d) => !d.done && d.date >= today && d.date <= addDaysIso(today, 7)).length;
  const closed = filtered.filter((d) => d.done).length;

  root.innerHTML = `
    <div class="row-between">
      <div class="chips">
        ${sources.map((s) => `<button class="chip ${uiState.dlSource === s ? 'active' : ''}" data-dl-src="${s}">${s}</button>`).join('')}
      </div>
      <button class="btn btn-sm" id="add-dl-btn">+ ددلاین</button>
    </div>

    <div class="card">
      <div class="row-between" style="font-size:12px;">
        <span style="color:var(--red);">🔴 ${toPersianDigits(overdue)} گذشته</span>
        <span style="color:var(--orange);">🟠 ${toPersianDigits(soon)} نزدیک</span>
        <span style="color:var(--green);">✅ ${toPersianDigits(closed)} بسته</span>
        <span class="muted">کل: ${toPersianDigits(filtered.length)}</span>
      </div>
    </div>

    <div class="col">
      ${
        filtered.length
          ? filtered
              .map((d) => {
                const { label, kind } = deadlineLabel(d.date, today);
                return `<div class="list-item ${d.done ? 'done' : ''}">
                  ${d.kind !== 'task' ? `<button class="check-btn ${d.done ? 'checked' : ''}" data-dl-done="${escapeHtml(d.id)}">${d.done ? '✓' : ''}</button>` : '<span>🗺</span>'}
                  <div class="grow">
                    <div class="${d.done ? 'strike' : ''}" style="font-weight:700;font-size:13px;">${escapeHtml(d.title)}</div>
                    <div class="muted">${formatJalali(d.date)} • ${escapeHtml(d.source)} ${d.category ? `• ${escapeHtml(d.category)}` : ''}</div>
                  </div>
                  <span class="pill badge-${kind}">${label}</span>
                  ${d.kind !== 'task' ? `<button class="icon-btn" data-dl-del="${escapeHtml(d.id)}">🗑</button>` : ''}
                </div>`;
              })
              .join('')
          : '<div class="card"><div class="empty-state"><div class="empty-icon">⏰</div><strong>ددلاینی ثبت نشده است</strong><span class="muted">با دکمه «+ ددلاین» یک سررسید جدید ثبت کن.</span></div></div>'
      }
    </div>
  `;

  root.querySelectorAll('[data-dl-src]').forEach((b) => { b.onclick = () => { uiState.dlSource = b.dataset.dlSrc; rerender(); }; });
  root.querySelector('#add-dl-btn').onclick = () => {
    openModal(
      `<h3>ددلاین جدید</h3>
      <label class="field">عنوان<input class="input" id="dl-title" /></label>
      <label class="field">تاریخ شمسی (مثال: 1405/06/31)<input class="input" id="dl-date" value="${formatJalali(today, false, false)}" /></label>
      <label class="field">دسته<select class="select" id="dl-cat">${DEADLINE_CATS.map((c) => `<option>${c}</option>`).join('')}</select></label>
      <label class="field">یادداشت<textarea class="textarea" id="dl-notes"></textarea></label>
      <div class="row-nowrap" style="justify-content:flex-end;">
        <button class="btn btn-outline" id="m-cancel">انصراف</button>
        <button class="btn" id="m-save">ذخیره</button>
      </div>`,
      (mRoot, close) => {
        mRoot.querySelector('#m-cancel').onclick = close;
        mRoot.querySelector('#m-save').onclick = () => {
          const title = mRoot.querySelector('#dl-title').value.trim();
          const date = parseDateInput(mRoot.querySelector('#dl-date').value);
          if (!title || !date) { showToast('عنوان و تاریخ معتبر وارد کنید'); return; }
          mutate((d) => ({
            ...d,
            deadlines: [...d.deadlines, { id: newUid(), title, date, source: SOURCE_MANUAL, kind: 'manual', category: mRoot.querySelector('#dl-cat').value, notes: mRoot.querySelector('#dl-notes').value.trim(), done: false }]
          }));
          close();
          showToast('ددلاین ثبت شد');
        };
      }
    );
  };
  root.querySelectorAll('[data-dl-done]').forEach((b) => {
    b.onclick = () => mutate((d) => ({ ...d, deadlines: d.deadlines.map((x) => (x.id === b.dataset.dlDone ? { ...x, done: !x.done } : x)) }));
  });
  root.querySelectorAll('[data-dl-del]').forEach((b) => {
    b.onclick = async () => {
      if (await confirmDialog('حذف ددلاین', 'این ددلاین حذف شود؟', 'حذف', true)) {
        mutate((d) => ({ ...d, deadlines: d.deadlines.filter((x) => x.id !== b.dataset.dlDel) }));
      }
    };
  });
}

export function renderStudy(root, ctx) {
  const { data, mutate } = ctx;
  const today = todayIso();
  const st = getStudyStats(data, today);

  const grouped = new Map();
  [...data.studyLogs]
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 100)
    .forEach((l) => {
      if (!grouped.has(l.date)) grouped.set(l.date, []);
      grouped.get(l.date).push(l);
    });

  root.innerHTML = `
    <div class="grid grid-4">
      <div class="kpi-card"><div class="kpi-head">امروز</div><div class="kpi-value" style="color:var(--accent2);">${formatHoursMinutes(st.today)}</div></div>
      <div class="kpi-card"><div class="kpi-head">۷ روز اخیر</div><div class="kpi-value" style="color:var(--blue);">${formatHoursMinutes(st.week)}</div></div>
      <div class="kpi-card"><div class="kpi-head">مجموع کل</div><div class="kpi-value" style="color:var(--accent);">${formatDurationCompact(st.total)}</div></div>
      <div class="kpi-card"><div class="kpi-head">روز فعال</div><div class="kpi-value" style="color:var(--green);">${toPersianDigits(st.activeDays)}</div></div>
    </div>

    <div class="card">
      <div class="section-title"><h3>➕ ثبت سریع مطالعه</h3></div>
      <div class="grid grid-2">
        <input class="input" id="st-topic" placeholder="موضوع مطالعه..." />
        <select class="select" id="st-cat">${STUDY_CATS.map((c) => `<option>${c}</option>`).join('')}</select>
      </div>
      <div class="row-nowrap">
        <input class="input" type="number" id="st-h" min="0" value="0" placeholder="ساعت" />
        <span class="muted">ساعت</span>
        <input class="input" type="number" id="st-m" min="0" value="30" placeholder="دقیقه" />
        <span class="muted">دقیقه</span>
        <button class="btn" id="st-add-btn">ثبت</button>
      </div>
    </div>

    ${
      grouped.size
        ? Array.from(grouped.entries())
            .map(([date, logs]) => {
              const total = logs.reduce((a, b) => a + Number(b.minutes || 0), 0);
              return `<div class="card">
                <div class="row-between">
                  <strong>${formatJalali(date, true)}</strong>
                  <span class="pill badge-normal">${formatDurationCompact(total)}</span>
                </div>
                ${logs
                  .map(
                    (l) => `<div class="list-item">
                      <div class="grow">
                        <div style="font-size:13px;font-weight:700;">${escapeHtml(l.topic || 'جلسه مطالعه')}</div>
                        <div class="muted">${formatDurationLong(l.minutes)} • ${l.source === 'pomodoro' ? '🍅 پومودورو' : '✍️ دستی'} ${l.category ? `• ${escapeHtml(l.category)}` : ''}</div>
                      </div>
                      <button class="icon-btn" data-st-del="${escapeHtml(l.id)}">🗑</button>
                    </div>`
                  )
                  .join('')}
              </div>`;
            })
            .join('')
        : '<div class="card"><div class="empty-state"><div class="empty-icon">📖</div><strong>هنوز مطالعه‌ای ثبت نشده</strong><span class="muted">از فرم بالا یا تایمر پومودورو استفاده کنید.</span></div></div>'
    }
  `;

  root.querySelector('#st-add-btn').onclick = () => {
    const mins = Math.max(0, Number(root.querySelector('#st-h').value || 0)) * 60 + Math.max(0, Number(root.querySelector('#st-m').value || 0));
    if (mins <= 0) { showToast('مدت مطالعه باید بیشتر از صفر باشد'); return; }
    const topic = root.querySelector('#st-topic').value.trim() || 'مطالعه آزاد';
    mutate((d) => ({
      ...d,
      studyLogs: [...d.studyLogs, { id: newUid(), date: today, minutes: mins, topic, category: root.querySelector('#st-cat').value, source: 'manual' }]
    }));
    showToast(`ثبت شد — ${formatDurationLong(mins)} مطالعه`);
  };
  root.querySelectorAll('[data-st-del]').forEach((b) => {
    b.onclick = async () => {
      if (await confirmDialog('حذف جلسه مطالعه', 'این رکورد حذف شود؟', 'حذف', true)) {
        mutate((d) => ({ ...d, studyLogs: d.studyLogs.filter((x) => x.id !== b.dataset.stDel) }));
      }
    };
  });
}
