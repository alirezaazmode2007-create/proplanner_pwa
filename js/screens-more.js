import { deadlineLabel, formatFaNumber, formatFaPercent, formatJalali, fromPersianDigits, isoToJalali, parseDateInput, todayIso, toPersianDigits } from './jalali.js';
import { ACHIEVEMENT_CATS, courseStatusLabel, effectiveProgress, exportRoadmapCompat, getActiveRoadmap, getOverallGpa, getPassedCredits, getPhaseProgress, getRoadmapStats, getSemesterGpa, getTotalCourses, newUid, normalizeStatus, parseRoadmapInput, REPEAT_DAILY, REPEAT_MONTHLY, REPEAT_WEEKLY, STATUS_DONE, STATUS_IN_PROGRESS, STATUS_LABELS, STATUS_NOT_DONE, THEMES, toggleMissionItem } from './models.js';
import { renderGpaTrend } from './charts.js';
import { createBackupSnapshot, listBackups, resetAllData, restoreBackupSnapshot } from './store.js';
import { confirmDialog, downloadTextFile, escapeHtml, exportTasksCsv, exportUniversityCsv, openModal, printFullReport, showToast } from './ui.js';

export function renderRoadmap(root, ctx) {
  const { data, uiState, mutate, rerender } = ctx;
  const rm = getActiveRoadmap(data);
  if (uiState.rmFilter === undefined) uiState.rmFilter = 'ALL';
  if (uiState.rmSearch === undefined) uiState.rmSearch = '';
  const query = uiState.rmSearch.trim().toLowerCase();

  const triggerImport = () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json,*/*';
    inp.onchange = async () => {
      const file = inp.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const res = parseRoadmapInput(text, file.name);
        if (res.kind === 'full') {
          mutate(() => res.data);
          showToast('داده‌ها با موفقیت بازیابی شد');
        } else if (res.kind === 'university') {
          mutate((d) => ({ ...d, university: { semesters: res.semesters } }));
          showToast(`اطلاعات تحصیلی وارد شد (${toPersianDigits(res.semesters.length)} ترم)`);
        } else {
          mutate((d) => ({
            ...d,
            roadmaps: [...d.roadmaps, res.roadmap],
            settings: { ...d.settings, activeRoadmapId: res.roadmap.id }
          }));
          const count = res.roadmap.phases.reduce((a, p) => a + p.tasks.length, 0);
          showToast(`رودمپ «${res.roadmap.name}» اضافه شد (${toPersianDigits(count)} تسک)`);
        }
      } catch (e) {
        showToast(`خطا در خواندن رودمپ: ${e.message}`);
      }
    };
    inp.click();
  };

  if (!rm) {
    root.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="empty-icon">🗺</div>
          <strong>هنوز رودمپی نداری</strong>
          <span class="muted">یک رودمپ جدید بساز یا یک رودمپ آماده را وارد کن.</span>
          <div class="row" style="justify-content:center;margin-top:6px;">
            <button class="btn" id="rm-new-empty">+ ساخت رودمپ</button>
            <button class="btn btn-outline" id="rm-import-empty">📥 ورود رودمپ</button>
          </div>
        </div>
      </div>
    `;
    root.querySelector('#rm-new-empty').onclick = () => openNewRoadmapModal(mutate);
    root.querySelector('#rm-import-empty').onclick = triggerImport;
    return;
  }

  const rs = getRoadmapStats(rm);
  const phasesHtml = (rm.phases || [])
    .map((ph) => {
      const tasks = (ph.tasks || []).filter((t) => {
        const matchStatus = uiState.rmFilter === 'ALL' || normalizeStatus(t.status) === uiState.rmFilter;
        const matchText = !query || t.activity.toLowerCase().includes(query) || (t.notes || '').toLowerCase().includes(query);
        return matchStatus && matchText;
      });
      const pct = getPhaseProgress(ph);
      return `<div class="card">
        <div class="row-between">
          <div class="grow">
            <strong>${escapeHtml(ph.name)}</strong>
            <div class="muted">${toPersianDigits((ph.tasks || []).length)} تسک • ${formatFaPercent(pct)}</div>
          </div>
          <button class="btn btn-sm btn-outline" data-add-task="${escapeHtml(ph.name)}">+ تسک</button>
          <button class="icon-btn" data-del-phase="${escapeHtml(ph.name)}">🗑</button>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${rm.color || 'var(--accent2)'};"></div></div>
        <div class="col">
          ${
            tasks.length
              ? tasks
                  .map((t) => {
                    const done = normalizeStatus(t.status) === STATUS_DONE;
                    const dl = t.deadline ? deadlineLabel(t.deadline) : null;
                    return `<div class="list-item ${done ? 'done' : ''}">
                      <button class="check-btn ${done ? 'checked' : ''}" data-t-toggle="${escapeHtml(ph.name)}||${escapeHtml(t.id)}">${done ? '✓' : ''}</button>
                      <div class="grow" data-t-edit="${escapeHtml(ph.name)}||${escapeHtml(t.id)}" style="cursor:pointer;">
                        <div class="${done ? 'strike' : ''}" style="font-size:13px;font-weight:700;">${escapeHtml(t.activity)}</div>
                        <div class="muted">${STATUS_LABELS[normalizeStatus(t.status)]} (${formatFaPercent(effectiveProgress(t))})</div>
                      </div>
                      ${dl ? `<span class="pill badge-${dl.kind}">${dl.label}</span>` : ''}
                      <button class="icon-btn" data-t-del="${escapeHtml(ph.name)}||${escapeHtml(t.id)}">🗑</button>
                    </div>`;
                  })
                  .join('')
              : '<div class="muted">تسکی در این فیلتر وجود ندارد.</div>'
          }
        </div>
      </div>`;
    })
    .join('');

  root.innerHTML = `
    <div class="card">
      <div class="row-nowrap">
        <select class="select grow" id="rm-select">
          ${data.roadmaps.map((r) => `<option value="${escapeHtml(r.id)}" ${r.id === rm.id ? 'selected' : ''}>${escapeHtml(r.icon || '🚀')} ${escapeHtml(r.name)}</option>`).join('')}
        </select>
        <button class="btn btn-sm" id="rm-new">+ جدید</button>
      </div>
      <div class="row">
        <button class="btn btn-sm btn-outline" id="rm-add-phase">🏗 فاز جدید</button>
        <button class="btn btn-sm btn-outline" id="rm-import">📥 ورود رودمپ</button>
        <button class="btn btn-sm btn-outline" id="rm-export">💾 خروجی رودمپ</button>
        <button class="btn btn-sm btn-outline" id="rm-rename">✏️ تغییر نام</button>
        <button class="btn btn-sm btn-outline" style="color:var(--red);" id="rm-del">🗑 حذف</button>
      </div>
      <div class="row-between">
        <span class="muted">${toPersianDigits(rs.done)} از ${toPersianDigits(rs.total)} تسک انجام شده</span>
        <strong style="color:var(--accent2);">${formatFaPercent(rs.progress)}</strong>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${rs.progress}%;background:${rm.color || 'var(--accent2)'};"></div></div>
    </div>

    <div class="row-nowrap">
      <input class="input grow" id="rm-search" placeholder="جستجو در تسک‌ها..." value="${escapeHtml(uiState.rmSearch)}" />
    </div>
    <div class="chips">
      ${[
        ['ALL', 'همه'],
        [STATUS_DONE, 'انجام شد'],
        [STATUS_IN_PROGRESS, 'در حال انجام'],
        [STATUS_NOT_DONE, 'شروع نشده']
      ]
        .map(([k, lbl]) => `<button class="chip ${uiState.rmFilter === k ? 'active' : ''}" data-rf="${k}">${lbl}</button>`)
        .join('')}
    </div>

    ${phasesHtml || '<div class="card"><div class="muted">هنوز فازی اضافه نشده است.</div></div>'}
  `;

  root.querySelector('#rm-select').onchange = (e) => mutate((d) => ({ ...d, settings: { ...d.settings, activeRoadmapId: e.target.value } }));
  root.querySelector('#rm-new').onclick = () => openNewRoadmapModal(mutate);
  root.querySelector('#rm-import').onclick = triggerImport;
  root.querySelector('#rm-export').onclick = () => {
    const safeName = rm.name.replace(/[/\\:*?"<>|]/g, '_');
    downloadTextFile(`${safeName}.json`, exportRoadmapCompat(rm), 'application/json');
    showToast('رودمپ آماده اشتراک‌گذاری شد');
  };
  root.querySelector('#rm-rename').onclick = () => {
    openModal(
      `<h3>تغییر نام رودمپ</h3>
      <input class="input" id="rn-inp" value="${escapeHtml(rm.name)}" />
      <div class="row-nowrap" style="justify-content:flex-end;">
        <button class="btn btn-outline" id="m-cancel">انصراف</button>
        <button class="btn" id="m-save">ذخیره</button>
      </div>`,
      (mRoot, close) => {
        mRoot.querySelector('#m-cancel').onclick = close;
        mRoot.querySelector('#m-save').onclick = () => {
          const name = mRoot.querySelector('#rn-inp').value.trim();
          if (!name) return;
          mutate((d) => ({ ...d, roadmaps: d.roadmaps.map((r) => (r.id === rm.id ? { ...r, name } : r)) }));
          close();
        };
      }
    );
  };
  root.querySelector('#rm-del').onclick = async () => {
    if (await confirmDialog('حذف رودمپ', `رودمپ «${rm.name}» و همه تسک‌های آن حذف شوند؟`, 'حذف', true)) {
      mutate((d) => {
        const rem = d.roadmaps.filter((r) => r.id !== rm.id);
        return { ...d, roadmaps: rem, settings: { ...d.settings, activeRoadmapId: rem[0]?.id || '' } };
      });
    }
  };
  root.querySelector('#rm-add-phase').onclick = () => {
    openModal(
      `<h3>فاز جدید</h3>
      <input class="input" id="ph-name" placeholder="مثلاً: فاز ۱ — مقدماتی" />
      <div class="row-nowrap" style="justify-content:flex-end;">
        <button class="btn btn-outline" id="m-cancel">انصراف</button>
        <button class="btn" id="m-save">افزودن</button>
      </div>`,
      (mRoot, close) => {
        mRoot.querySelector('#m-cancel').onclick = close;
        mRoot.querySelector('#m-save').onclick = () => {
          const name = mRoot.querySelector('#ph-name').value.trim();
          if (!name) return;
          mutate((d) => ({
            ...d,
            roadmaps: d.roadmaps.map((r) => (r.id === rm.id ? { ...r, phases: [...r.phases, { name, order: r.phases.length, tasks: [] }] } : r))
          }));
          close();
        };
      }
    );
  };
  root.querySelector('#rm-search').oninput = (e) => { uiState.rmSearch = e.target.value; rerender(); };
  root.querySelectorAll('[data-rf]').forEach((b) => { b.onclick = () => { uiState.rmFilter = b.dataset.rf; rerender(); }; });

  const openTaskModal = (phaseName, existing = null) => {
    const st = normalizeStatus(existing?.status);
    openModal(
      `<h3>${existing ? 'ویرایش تسک' : 'تسک جدید'}</h3>
      <label class="field">عنوان فعالیت<input class="input" id="tk-title" value="${escapeHtml(existing?.activity || '')}" /></label>
      <label class="field">وضعیت<select class="select" id="tk-status">
        <option value="${STATUS_NOT_DONE}" ${st === STATUS_NOT_DONE ? 'selected' : ''}>شروع نشده</option>
        <option value="${STATUS_IN_PROGRESS}" ${st === STATUS_IN_PROGRESS ? 'selected' : ''}>در حال انجام</option>
        <option value="${STATUS_DONE}" ${st === STATUS_DONE ? 'selected' : ''}>انجام شد</option>
      </select></label>
      <label class="field">درصد پیشرفت (۰ تا ۱۰۰)<input class="input" type="number" min="0" max="100" id="tk-pct" value="${existing?.progressPct || 0}" /></label>
      <label class="field">ددلاین شمسی (اختیاری)<input class="input" id="tk-dl" value="${existing?.deadline ? formatJalali(existing.deadline, false, false) : ''}" placeholder="1405/06/31" /></label>
      <label class="field">یادداشت<textarea class="textarea" id="tk-notes">${escapeHtml(existing?.notes || '')}</textarea></label>
      <div class="row-nowrap" style="justify-content:flex-end;">
        <button class="btn btn-outline" id="m-cancel">انصراف</button>
        <button class="btn" id="m-save">ذخیره</button>
      </div>`,
      (mRoot, close) => {
        mRoot.querySelector('#m-cancel').onclick = close;
        mRoot.querySelector('#m-save').onclick = () => {
          const activity = mRoot.querySelector('#tk-title').value.trim();
          if (!activity) { showToast('عنوان تسک الزامی است'); return; }
          const status = mRoot.querySelector('#tk-status').value;
          const pct = status === STATUS_DONE ? 100 : status === STATUS_NOT_DONE ? 0 : Math.max(0, Math.min(100, Number(mRoot.querySelector('#tk-pct').value || 0)));
          const rawDl = mRoot.querySelector('#tk-dl').value.trim();
          const dl = rawDl ? parseDateInput(rawDl) : null;
          if (rawDl && !dl) { showToast('فرمت تاریخ نامعتبر است'); return; }
          const task = { id: existing?.id || newUid(), phase: phaseName, activity, status, progressPct: pct, deadline: dl, notes: mRoot.querySelector('#tk-notes').value.trim() };
          mutate((d) => ({
            ...d,
            roadmaps: d.roadmaps.map((r) => {
              if (r.id !== rm.id) return r;
              return {
                ...r,
                phases: r.phases.map((p) => {
                  if (p.name !== phaseName) return p;
                  return {
                    ...p,
                    tasks: existing ? p.tasks.map((t) => (t.id === task.id ? task : t)) : [...p.tasks, task]
                  };
                })
              };
            })
          }));
          close();
        };
      }
    );
  };

  root.querySelectorAll('[data-add-task]').forEach((b) => { b.onclick = () => openTaskModal(b.dataset.addTask); });
  root.querySelectorAll('[data-del-phase]').forEach((b) => {
    b.onclick = async () => {
      if (await confirmDialog('حذف فاز', `فاز «${b.dataset.delPhase}» و همه تسک‌های آن حذف شوند؟`, 'حذف', true)) {
        mutate((d) => ({
          ...d,
          roadmaps: d.roadmaps.map((r) => (r.id === rm.id ? { ...r, phases: r.phases.filter((p) => p.name !== b.dataset.delPhase) } : r))
        }));
      }
    };
  });
  root.querySelectorAll('[data-t-toggle]').forEach((b) => {
    b.onclick = () => {
      const [phName, tid] = b.dataset.tToggle.split('||');
      mutate((d) => ({
        ...d,
        roadmaps: d.roadmaps.map((r) =>
          r.id !== rm.id
            ? r
            : {
                ...r,
                phases: r.phases.map((p) =>
                  p.name !== phName
                    ? p
                    : {
                        ...p,
                        tasks: p.tasks.map((t) => {
                          if (t.id !== tid) return t;
                          const done = normalizeStatus(t.status) !== STATUS_DONE;
                          return { ...t, status: done ? STATUS_DONE : STATUS_NOT_DONE, progressPct: done ? 100 : 0 };
                        })
                      }
                )
              }
        )
      }));
    };
  });
  root.querySelectorAll('[data-t-edit]').forEach((el) => {
    el.onclick = () => {
      const [phName, tid] = el.dataset.tEdit.split('||');
      const task = rm.phases.find((p) => p.name === phName)?.tasks.find((t) => t.id === tid);
      if (task) openTaskModal(phName, task);
    };
  });
  root.querySelectorAll('[data-t-del]').forEach((b) => {
    b.onclick = async () => {
      const [phName, tid] = b.dataset.tDel.split('||');
      if (await confirmDialog('حذف تسک', 'این تسک حذف شود؟', 'حذف', true)) {
        mutate((d) => ({
          ...d,
          roadmaps: d.roadmaps.map((r) =>
            r.id !== rm.id
              ? r
              : { ...r, phases: r.phases.map((p) => (p.name !== phName ? p : { ...p, tasks: p.tasks.filter((t) => t.id !== tid) })) }
          )
        }));
      }
    };
  });
}

function openNewRoadmapModal(mutate) {
  openModal(
    `<h3>ساخت رودمپ جدید</h3>
    <label class="field">نام رودمپ<input class="input" id="nrm-name" placeholder="مثلاً: یادگیری برنامه‌نویسی" /></label>
    <div class="row-nowrap" style="justify-content:flex-end;">
      <button class="btn btn-outline" id="m-cancel">انصراف</button>
      <button class="btn" id="m-save">ساخت</button>
    </div>`,
    (mRoot, close) => {
      mRoot.querySelector('#m-cancel').onclick = close;
      mRoot.querySelector('#m-save').onclick = () => {
        const name = mRoot.querySelector('#nrm-name').value.trim();
        if (!name) return;
        const rm = { id: newUid(), name, icon: '🚀', color: '#7c5cff', kind: 'generic', phases: [] };
        mutate((d) => ({ ...d, roadmaps: [...d.roadmaps, rm], settings: { ...d.settings, activeRoadmapId: rm.id } }));
        close();
        showToast(`رودمپ «${name}» ساخته شد`);
      };
    }
  );
}

function gpaColor(v) {
  if (!v || v <= 0) return 'var(--text-dim)';
  if (v >= 17) return 'var(--green)';
  if (v >= 14) return 'var(--yellow)';
  if (v >= 10) return 'var(--orange)';
  return 'var(--red)';
}

export function renderUniversity(root, ctx) {
  const { data, uiState, mutate, rerender } = ctx;
  const semesters = data.university?.semesters || [];
  if (!semesters.some((s) => s.name === uiState.selSem)) {
    uiState.selSem = semesters[semesters.length - 1]?.name || '';
  }
  const sem = semesters.find((s) => s.name === uiState.selSem) || null;
  const overall = getOverallGpa(data.university);
  const trend = semesters.filter((s) => getSemesterGpa(s) > 0).map((s) => ({ name: s.name, gpa: getSemesterGpa(s) }));

  root.innerHTML = `
    <div class="grid grid-2">
      <div class="kpi-card"><div class="kpi-head">🎓 معدل کل</div><div class="kpi-value" style="color:${gpaColor(overall)};">${overall > 0 ? formatFaNumber(overall) : '—'}</div></div>
      <div class="kpi-card"><div class="kpi-head">✅ واحد گذرانده</div><div class="kpi-value" style="color:var(--green);">${toPersianDigits(getPassedCredits(data.university))}</div></div>
      <div class="kpi-card"><div class="kpi-head">🗓 تعداد ترم</div><div class="kpi-value" style="color:var(--accent);">${toPersianDigits(semesters.length)}</div></div>
      <div class="kpi-card"><div class="kpi-head">📚 کل دروس</div><div class="kpi-value" style="color:var(--blue);">${toPersianDigits(getTotalCourses(data.university))}</div></div>
    </div>

    <div class="card">
      <div class="section-title"><h3>⚙️ مدیریت ترم‌ها</h3></div>
      <button class="btn btn-full" id="add-sem-btn">+ ترم جدید</button>
    </div>

    ${
      semesters.length
        ? `<div class="chips">${semesters.map((s) => `<button class="chip ${s.name === uiState.selSem ? 'active' : ''}" data-sem="${escapeHtml(s.name)}">${escapeHtml(s.name)}${s.year ? ` (${toPersianDigits(s.year)})` : ''}</button>`).join('')}</div>`
        : ''
    }

    ${
      !sem
        ? '<div class="card"><div class="empty-state"><div class="empty-icon">🎓</div><strong>هنوز ترمی ثبت نشده است</strong><span class="muted">با دکمه «ترم جدید» مسیر تحصیلی خود را شروع کنید.</span></div></div>'
        : `<div class="card">
            <div class="row-between">
              <div>
                <strong>${escapeHtml(sem.name)}</strong>
                <div class="muted">معدل ترم: ${getSemesterGpa(sem) > 0 ? formatFaNumber(getSemesterGpa(sem)) : '—'}</div>
              </div>
              <div class="row-nowrap">
                <button class="btn btn-sm btn-accent2" id="add-course-btn">+ افزودن درس</button>
                <button class="icon-btn" id="del-sem-btn">🗑</button>
              </div>
            </div>
            <div class="col">
              ${
                (sem.courses || []).length
                  ? sem.courses
                      .map((c, idx) => {
                        const hasG = Number(c.grade || 0) > 0;
                        const gc = hasG ? gpaColor(Number(c.grade)) : 'var(--text-dim)';
                        return `<div class="list-item">
                          <div class="grade-box" style="color:${gc};background:color-mix(in srgb,${gc} 16%,transparent);">${hasG ? formatFaNumber(c.grade, Number(c.grade) % 1 === 0 ? 0 : 2) : '—'}</div>
                          <div class="grow">
                            <div style="font-weight:700;font-size:13px;">${escapeHtml(c.name)}</div>
                            <div class="muted">${toPersianDigits(c.credits)} واحد • ${courseStatusLabel(c)}</div>
                          </div>
                          <button class="icon-btn" data-c-edit="${idx}">✏️</button>
                          <button class="icon-btn" data-c-del="${idx}">🗑</button>
                        </div>`;
                      })
                      .join('')
                  : '<div class="muted">درسی در این ترم ثبت نشده است.</div>'
              }
            </div>
          </div>`
    }

    ${trend.length ? `<div class="card"><div class="section-title"><h3>📈 روند معدل ترم‌ها</h3></div>${renderGpaTrend(trend)}</div>` : ''}
  `;

  root.querySelector('#add-sem-btn').onclick = () => {
    const defYear = isoToJalali(todayIso()).jy;
    openModal(
      `<h3>ترم جدید</h3>
      <label class="field">نام ترم<input class="input" id="sem-name" placeholder="مثلاً: ترم ۵" /></label>
      <label class="field">سال<input class="input" type="number" id="sem-year" value="${defYear}" /></label>
      <div class="row-nowrap" style="justify-content:flex-end;">
        <button class="btn btn-outline" id="m-cancel">انصراف</button>
        <button class="btn" id="m-save">ذخیره</button>
      </div>`,
      (mRoot, close) => {
        mRoot.querySelector('#m-cancel').onclick = close;
        mRoot.querySelector('#m-save').onclick = () => {
          const name = mRoot.querySelector('#sem-name').value.trim();
          if (!name) return;
          const year = Number(fromPersianDigits(mRoot.querySelector('#sem-year').value)) || defYear;
          mutate((d) => ({ ...d, university: { semesters: [...d.university.semesters, { name, year, courses: [] }] } }));
          uiState.selSem = name;
          close();
        };
      }
    );
  };
  root.querySelectorAll('[data-sem]').forEach((b) => { b.onclick = () => { uiState.selSem = b.dataset.sem; rerender(); }; });

  if (sem) {
    root.querySelector('#del-sem-btn').onclick = async () => {
      if (await confirmDialog('حذف ترم', `ترم «${sem.name}» و همه دروس آن حذف شوند؟`, 'حذف', true)) {
        mutate((d) => ({ ...d, university: { semesters: d.university.semesters.filter((x) => x.name !== sem.name) } }));
      }
    };
    const openCourseModal = (idx = null) => {
      const cur = idx !== null ? sem.courses[idx] : null;
      openModal(
        `<h3>${cur ? 'ویرایش درس' : 'افزودن درس'}</h3>
        <label class="field">نام درس<input class="input" id="c-name" value="${escapeHtml(cur?.name || '')}" /></label>
        <div class="grid grid-2">
          <label class="field">واحد (۱ تا ۶)<input class="input" type="number" min="1" max="6" id="c-cr" value="${cur?.credits || 3}" /></label>
          <label class="field">نمره (خالی = جاری)<input class="input" type="number" step="0.25" min="0" max="20" id="c-gr" value="${Number(cur?.grade || 0) > 0 ? cur.grade : ''}" /></label>
        </div>
        <label class="row-nowrap" style="font-size:13px;"><input type="checkbox" id="c-plan" ${cur?.isPlanned ? 'checked' : ''} /> درس برنامه‌ریزی‌شده</label>
        <div class="row-nowrap" style="justify-content:flex-end;">
          <button class="btn btn-outline" id="m-cancel">انصراف</button>
          <button class="btn" id="m-save">ذخیره</button>
        </div>`,
        (mRoot, close) => {
          mRoot.querySelector('#m-cancel').onclick = close;
          mRoot.querySelector('#m-save').onclick = () => {
            const name = mRoot.querySelector('#c-name').value.trim();
            if (!name) return;
            const credits = Math.max(1, Math.min(6, Number(mRoot.querySelector('#c-cr').value || 3)));
            const grRaw = mRoot.querySelector('#c-gr').value.trim();
            const grade = grRaw ? Number(grRaw) : null;
            const isPlanned = mRoot.querySelector('#c-plan').checked;
            if (grade !== null && (grade < 0 || grade > 20)) { showToast('نمره باید بین ۰ تا ۲۰ باشد'); return; }
            if (isPlanned && grade && grade > 0) { showToast('درس برنامه‌ریزی‌شده نمی‌تواند نمره داشته باشد'); return; }
            const course = { name, credits, grade: grade && grade > 0 ? grade : null, isPlanned };
            mutate((d) => ({
              ...d,
              university: {
                semesters: d.university.semesters.map((s) => {
                  if (s.name !== sem.name) return s;
                  const courses = [...(s.courses || [])];
                  if (idx === null) courses.push(course); else courses[idx] = course;
                  return { ...s, courses };
                })
              }
            }));
            close();
          };
        }
      );
    };
    root.querySelector('#add-course-btn').onclick = () => openCourseModal();
    root.querySelectorAll('[data-c-edit]').forEach((b) => { b.onclick = () => openCourseModal(Number(b.dataset.cEdit)); });
    root.querySelectorAll('[data-c-del]').forEach((b) => {
      b.onclick = async () => {
        if (await confirmDialog('حذف درس', 'این درس حذف شود؟', 'حذف', true)) {
          const i = Number(b.dataset.cDel);
          mutate((d) => ({
            ...d,
            university: {
              semesters: d.university.semesters.map((s) => (s.name !== sem.name ? s : { ...s, courses: s.courses.filter((_, idx) => idx !== i) }))
            }
          }));
        }
      };
    });
  }
}

export function renderGoals(root, ctx) {
  const { data, uiState, mutate, rerender } = ctx;
  if (uiState.gTab === undefined) uiState.gTab = 0;

  let body = '';
  if (uiState.gTab === 0) {
    const goals = [...data.goals].sort((a, b) => a.done - b.done);
    body = `
      <div class="row-between">
        <span class="muted">${toPersianDigits(goals.filter((g) => g.done).length)} از ${toPersianDigits(goals.length)} هدف تکمیل شده</span>
        <button class="btn btn-sm" id="add-goal-btn">+ هدف جدید</button>
      </div>
      ${
        goals.length
          ? goals
              .map(
                (g) => `<div class="card">
                  <div class="row-nowrap">
                    <button class="check-btn ${g.done ? 'checked' : ''}" data-g-done="${escapeHtml(g.id)}">${g.done ? '✓' : ''}</button>
                    <div class="grow">
                      <div class="${g.done ? 'strike' : ''}" style="font-weight:700;">${escapeHtml(g.title)}</div>
                      <div class="muted">${g.targetDate ? formatJalali(g.targetDate) : 'بدون تاریخ هدف'} ${g.category ? `• ${escapeHtml(g.category)}` : ''}</div>
                    </div>
                    <button class="icon-btn" data-g-del="${escapeHtml(g.id)}">🗑</button>
                  </div>
                  <div class="progress-track"><div class="progress-fill" style="width:${g.done ? 100 : g.progressPct || 0}%;background:${g.done ? 'var(--green)' : 'var(--accent)'};"></div></div>
                </div>`
              )
              .join('')
          : '<div class="card"><div class="empty-state"><div class="empty-icon">🎯</div><strong>هنوز هدفی ثبت نشده</strong></div></div>'
      }
    `;
  } else if (uiState.gTab === 1) {
    const missions = [...data.missions].sort((a, b) => (a.done - b.done) || ((b.streak || 0) - (a.streak || 0)));
    body = `
      <div class="card">
        <strong style="font-size:13px;">افزودن سریع ماموریت</strong>
        <div class="row-nowrap">
          <input class="input grow" id="ms-title" placeholder="مثلاً: ۳۰ دقیقه مطالعه انگلیسی" />
          <select class="select" id="ms-rep" style="width:110px;">
            <option>${REPEAT_DAILY}</option><option>${REPEAT_WEEKLY}</option><option>${REPEAT_MONTHLY}</option>
          </select>
          <button class="btn" id="ms-add">+</button>
        </div>
      </div>
      ${
        missions.length
          ? missions
              .map(
                (m) => `<div class="list-item ${m.done ? 'done' : ''}">
                  <button class="check-btn ${m.done ? 'checked' : ''}" data-m-toggle="${escapeHtml(m.id)}">${m.done ? '✓' : ''}</button>
                  <div class="grow">
                    <div class="${m.done ? 'strike' : ''}" style="font-weight:700;">${escapeHtml(m.title)}</div>
                    <div class="muted">${escapeHtml(m.repeat)} ${m.streak > 0 ? `• 🔥 ${toPersianDigits(m.streak)}` : ''}</div>
                  </div>
                  <button class="icon-btn" data-m-del="${escapeHtml(m.id)}">🗑</button>
                </div>`
              )
              .join('')
          : '<div class="card"><div class="empty-state"><div class="empty-icon">🔥</div><strong>ماموریتی ثبت نشده</strong></div></div>'
      }
    `;
  } else {
    const achs = [...data.achievements].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    body = `
      <div class="row-between">
        <span class="muted">${toPersianDigits(achs.length)} دستاورد ثبت شده</span>
        <button class="btn btn-sm" id="add-ach-btn">+ دستاورد جدید</button>
      </div>
      ${
        achs.length
          ? achs
              .map(
                (a) => `<div class="list-item">
                  <span style="font-size:24px;">🏅</span>
                  <div class="grow">
                    <div style="font-weight:700;">${escapeHtml(a.title)}</div>
                    <div class="muted">${escapeHtml(a.category || '')} ${a.date ? `• ${formatJalali(a.date)}` : ''}</div>
                  </div>
                  <button class="icon-btn" data-a-del="${escapeHtml(a.id)}">🗑</button>
                </div>`
              )
              .join('')
          : '<div class="card"><div class="empty-state"><div class="empty-icon">🏆</div><strong>هنوز دستاوردی ثبت نشده</strong></div></div>'
      }
    `;
  }

  root.innerHTML = `
    <div class="tabs">
      <button class="tab-btn ${uiState.gTab === 0 ? 'active' : ''}" data-gt="0">اهداف</button>
      <button class="tab-btn ${uiState.gTab === 1 ? 'active' : ''}" data-gt="1">ماموریت‌ها</button>
      <button class="tab-btn ${uiState.gTab === 2 ? 'active' : ''}" data-gt="2">دستاوردها</button>
    </div>
    ${body}
  `;

  root.querySelectorAll('[data-gt]').forEach((b) => { b.onclick = () => { uiState.gTab = Number(b.dataset.gt); rerender(); }; });

  if (uiState.gTab === 0) {
    root.querySelector('#add-goal-btn').onclick = () => {
      openModal(
        `<h3>هدف جدید</h3>
        <label class="field">عنوان<input class="input" id="g-title" /></label>
        <label class="field">تاریخ هدف شمسی (اختیاری)<input class="input" id="g-date" placeholder="1405/06/31" /></label>
        <label class="field">درصد پیشرفت<input class="input" type="number" min="0" max="100" id="g-pct" value="0" /></label>
        <div class="row-nowrap" style="justify-content:flex-end;">
          <button class="btn btn-outline" id="m-cancel">انصراف</button>
          <button class="btn" id="m-save">ذخیره</button>
        </div>`,
        (mRoot, close) => {
          mRoot.querySelector('#m-cancel').onclick = close;
          mRoot.querySelector('#m-save').onclick = () => {
            const title = mRoot.querySelector('#g-title').value.trim();
            if (!title) return;
            const dRaw = mRoot.querySelector('#g-date').value.trim();
            const targetDate = dRaw ? parseDateInput(dRaw) : null;
            mutate((d) => ({ ...d, goals: [...d.goals, { id: newUid(), title, targetDate, progressPct: Math.max(0, Math.min(100, Number(mRoot.querySelector('#g-pct').value || 0))), done: false }] }));
            close();
          };
        }
      );
    };
    root.querySelectorAll('[data-g-done]').forEach((b) => { b.onclick = () => mutate((d) => ({ ...d, goals: d.goals.map((g) => (g.id === b.dataset.gDone ? { ...g, done: !g.done } : g)) })); });
    root.querySelectorAll('[data-g-del]').forEach((b) => { b.onclick = () => mutate((d) => ({ ...d, goals: d.goals.filter((g) => g.id !== b.dataset.gDel) })); });
  } else if (uiState.gTab === 1) {
    root.querySelector('#ms-add').onclick = () => {
      const title = root.querySelector('#ms-title').value.trim();
      if (!title) return;
      mutate((d) => ({ ...d, missions: [...d.missions, { id: newUid(), title, repeat: root.querySelector('#ms-rep').value, streak: 0, bestStreak: 0, lastDone: '', done: false }] }));
    };
    root.querySelectorAll('[data-m-toggle]').forEach((b) => {
      b.onclick = () => {
        let msg = '';
        mutate((d) => ({
          ...d,
          missions: d.missions.map((m) => {
            if (m.id !== b.dataset.mToggle) return m;
            const res = toggleMissionItem(m, todayIso());
            if (res.becameDone) msg = `🔥 زنجیره ${toPersianDigits(res.item.streak)} تایی — آفرین!`;
            return res.item;
          })
        }));
        if (msg) showToast(msg);
      };
    });
    root.querySelectorAll('[data-m-del]').forEach((b) => { b.onclick = () => mutate((d) => ({ ...d, missions: d.missions.filter((m) => m.id !== b.dataset.mDel) })); });
  } else {
    root.querySelector('#add-ach-btn').onclick = () => {
      openModal(
        `<h3>دستاورد جدید</h3>
        <label class="field">عنوان<input class="input" id="a-title" /></label>
        <label class="field">دسته<select class="select" id="a-cat">${ACHIEVEMENT_CATS.map((c) => `<option>${c}</option>`).join('')}</select></label>
        <label class="field">تاریخ شمسی<input class="input" id="a-date" value="${formatJalali(todayIso(), false, false)}" /></label>
        <div class="row-nowrap" style="justify-content:flex-end;">
          <button class="btn btn-outline" id="m-cancel">انصراف</button>
          <button class="btn" id="m-save">ذخیره</button>
        </div>`,
        (mRoot, close) => {
          mRoot.querySelector('#m-cancel').onclick = close;
          mRoot.querySelector('#m-save').onclick = () => {
            const title = mRoot.querySelector('#a-title').value.trim();
            if (!title) return;
            const date = parseDateInput(mRoot.querySelector('#a-date').value) || todayIso();
            mutate((d) => ({ ...d, achievements: [...d.achievements, { id: newUid(), title, category: mRoot.querySelector('#a-cat').value, date }] }));
            close();
          };
        }
      );
    };
    root.querySelectorAll('[data-a-del]').forEach((b) => { b.onclick = () => mutate((d) => ({ ...d, achievements: d.achievements.filter((a) => a.id !== b.dataset.aDel) })); });
  }
}

export function renderSettings(root, ctx) {
  const { data, mutate, applyTheme, resetPomodoro, rerender } = ctx;
  const backups = listBackups();

  root.innerHTML = `
    <div class="card">
      <div class="section-title"><h3>🎨 پوسته و رنگ‌بندی</h3></div>
      <div class="col">
        ${THEMES.map(
          (t) => `<button class="theme-option ${data.settings.theme === t.id ? 'active' : ''}" data-theme-id="${t.id}">
            <span class="swatches">${t.swatches.map((c) => `<span class="swatch" style="background:${c};"></span>`).join('')}</span>
            <div class="grow">
              <div style="font-weight:700;font-size:13px;">${t.label}</div>
              <div class="muted">${t.desc}</div>
            </div>
            ${data.settings.theme === t.id ? '<strong style="color:var(--accent);">✓</strong>' : ''}
          </button>`
        ).join('')}
      </div>
    </div>

    <div class="card">
      <div class="section-title"><h3>⏱ تنظیمات پومودورو و هدف روزانه</h3></div>
      <div class="grid grid-2">
        <label class="field">کار (دقیقه)<input class="input" type="number" id="set-work" min="5" max="90" value="${data.settings.pomodoroWork}" /></label>
        <label class="field">استراحت (دقیقه)<input class="input" type="number" id="set-break" min="1" max="30" value="${data.settings.pomodoroBreak}" /></label>
      </div>
      <label class="field">هدف مطالعه روزانه (دقیقه)<input class="input" type="number" id="set-goal" min="15" max="720" value="${data.settings.dailyGoalMinutes}" /></label>
      <button class="btn btn-full" id="save-pomo-btn">ذخیره تنظیمات تایمر</button>
    </div>

    <div class="card">
      <div class="section-title"><h3>📤 گزارش‌ها و خروجی‌ها</h3></div>
      <button class="btn btn-accent2 btn-full" id="exp-pdf-btn">📄 چاپ / ذخیره گزارش کامل PDF</button>
      <div class="grid grid-2">
        <button class="btn btn-outline" id="exp-tasks-csv">CSV تسک‌ها</button>
        <button class="btn btn-outline" id="exp-uni-csv">CSV دانشگاه</button>
      </div>
    </div>

    <div class="card">
      <div class="section-title"><h3>💾 پشتیبان‌گیری و بازیابی</h3></div>
      <button class="btn btn-full" id="backup-now-btn">ایجاد پشتیبان همین الان</button>
      ${
        backups.length
          ? backups
              .slice(0, 15)
              .map(
                (k) => `<div class="row-between" style="padding:4px 0;border-bottom:1px solid color-mix(in srgb,var(--border) 50%,transparent);">
                  <span style="font-size:13px;font-weight:600;">پشتیبان ${formatJalali(k, true)}</span>
                  <button class="btn btn-ghost btn-sm" data-restore="${k}">بازیابی</button>
                </div>`
              )
              .join('')
          : '<div class="muted">هنوز نسخه پشتیبانی ذخیره نشده است.</div>'
      }
    </div>

    <div class="card card-danger">
      <div class="section-title"><h3>⚠️ ناحیه خطر</h3></div>
      <div class="muted">پاکسازی کامل همه نقشه‌های راه، دروس، اهداف، مطالعات و برنامه‌های روزانه و ماهانه.</div>
      <button class="btn btn-danger btn-full" id="reset-all-btn">حذف کامل همه داده‌ها</button>
    </div>

    <div class="card">
      <div class="section-title"><h3>ℹ️ درباره برنامه</h3></div>
      <div class="muted" style="line-height:1.8;">
        پلنر حرفه‌ای همراه روزانه شما برای برنامه‌ریزی، پیگیری اهداف، مدیریت مطالعه و زمان‌بندی با تقویم شمسی است. تمام اطلاعات شما به‌صورت امن و آفلاین روی دستگاه خودتان نگهداری می‌شود.
      </div>
      <div class="muted">نسخه ۱٫۰</div>
    </div>
  `;

  root.querySelectorAll('[data-theme-id]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.themeId;
      mutate((d) => ({ ...d, settings: { ...d.settings, theme: id } }));
      applyTheme(id);
      const t = THEMES.find((x) => x.id === id);
      showToast(`تم «${t?.label || id}» اعمال شد`);
    };
  });

  root.querySelector('#save-pomo-btn').onclick = () => {
    const w = Math.max(5, Math.min(90, Number(root.querySelector('#set-work').value || 25)));
    const br = Math.max(1, Math.min(30, Number(root.querySelector('#set-break').value || 5)));
    const g = Math.max(15, Math.min(720, Number(root.querySelector('#set-goal').value || 120)));
    mutate((d) => ({ ...d, settings: { ...d.settings, pomodoroWork: w, pomodoroBreak: br, dailyGoalMinutes: g } }));
    resetPomodoro(w);
    showToast(`تنظیمات ذخیره شد — کار ${toPersianDigits(w)} دقیقه، استراحت ${toPersianDigits(br)} دقیقه`);
  };

  root.querySelector('#exp-pdf-btn').onclick = () => printFullReport(data);
  root.querySelector('#exp-tasks-csv').onclick = () => exportTasksCsv(data);
  root.querySelector('#exp-uni-csv').onclick = () => exportUniversityCsv(data);
  root.querySelector('#backup-now-btn').onclick = () => {
    createBackupSnapshot(data);
    showToast('نسخه پشتیبان ساخته شد');
    rerender();
  };
  root.querySelectorAll('[data-restore]').forEach((b) => {
    b.onclick = async () => {
      const k = b.dataset.restore;
      if (await confirmDialog('بازیابی نسخه پشتیبان', `داده‌های فعلی با پشتیبان ${formatJalali(k, true)} جایگزین شوند؟`, 'بازیابی')) {
        const restored = restoreBackupSnapshot(k);
        ctx.replaceData(restored);
        showToast('بازیابی با موفقیت انجام شد');
      }
    };
  });
  root.querySelector('#reset-all-btn').onclick = async () => {
    if (await confirmDialog('حذف کامل داده‌ها', 'آیا مطمئن هستید؟ همه داده‌ها پاک می‌شوند.', 'بله، پاک کن', true)) {
      ctx.replaceData(resetAllData());
      resetPomodoro(25);
      showToast('همه داده‌ها پاک شد');
    }
  };
}
