import { formatFaNumber, formatFaPercent, formatJalali, formatMonthYear, jalaliMonthDays, todayIso, toPersianDigits } from './jalali.js';
import { courseStatusLabel, effectiveProgress, getOverallGpa, getPassedCredits, getRoadmapStats, getStudyStats, STATUS_LABELS, normalizeStatus } from './models.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

export function openModal(html, onBind) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-card">${html}</div>`;
  root.hidden = false;
  const close = () => {
    root.hidden = true;
    root.innerHTML = '';
  };
  root.onclick = (e) => {
    if (e.target === root) close();
  };
  if (onBind) onBind(root, close);
  return close;
}

export function confirmDialog(title, text, confirmLabel = 'تأیید', danger = false) {
  return new Promise((resolve) => {
    openModal(
      `
      <h3>${escapeHtml(title)}</h3>
      <p class="muted" style="font-size:13px;margin:0;line-height:1.7;">${escapeHtml(text)}</p>
      <div class="row-nowrap" style="justify-content:flex-end;margin-top:6px;">
        <button class="btn btn-outline" id="dlg-cancel">انصراف</button>
        <button class="btn ${danger ? 'btn-danger' : ''}" id="dlg-ok">${escapeHtml(confirmLabel)}</button>
      </div>
      `,
      (root, close) => {
        root.querySelector('#dlg-cancel').onclick = () => { close(); resolve(false); };
        root.querySelector('#dlg-ok').onclick = () => { close(); resolve(true); };
      }
    );
  });
}

function csvEscape(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportTasksCsv(data) {
  const lines = ['رودمپ,فاز,دسته,فعالیت,وضعیت,پیشرفت,ددلاین,یادداشت'];
  for (const rm of data.roadmaps) {
    for (const ph of rm.phases || []) {
      for (const t of ph.tasks || []) {
        const st = STATUS_LABELS[normalizeStatus(t.status)] || t.status;
        const dl = t.deadline ? formatJalali(t.deadline) : '';
        lines.push([rm.name, ph.name, t.category || '', t.activity, st, effectiveProgress(t), dl, t.notes || ''].map(csvEscape).join(','));
      }
    }
  }
  downloadTextFile('planner_tasks.csv', '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  showToast('فایل CSV تسک‌ها آماده شد');
}

export function exportUniversityCsv(data) {
  const lines = ['ترم,سال,درس,واحد,نمره,وضعیت'];
  for (const s of data.university?.semesters || []) {
    for (const c of s.courses || []) {
      lines.push([s.name, s.year || '', c.name, c.credits, c.grade ?? '', courseStatusLabel(c)].map(csvEscape).join(','));
    }
  }
  downloadTextFile('planner_university.csv', '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  showToast('فایل CSV دانشگاه آماده شد');
}

export function printFullReport(data) {
  const root = document.getElementById('print-root');
  const today = formatJalali(todayIso(), true);
  const st = getStudyStats(data);
  const gpa = getOverallGpa(data.university);

  const roadmapsHtml = data.roadmaps
    .map((rm) => {
      const rs = getRoadmapStats(rm);
      const rows = (rm.phases || [])
        .flatMap((ph) =>
          (ph.tasks || []).map(
            (t) =>
              `<tr><td>${escapeHtml(ph.name)}</td><td>${escapeHtml(t.activity)}</td><td>${escapeHtml(STATUS_LABELS[normalizeStatus(t.status)])}</td><td>${formatFaPercent(effectiveProgress(t))}</td><td>${t.deadline ? formatJalali(t.deadline) : '—'}</td></tr>`
          )
        )
        .join('');
      return `
        <h2>${escapeHtml(rm.icon || '🗺')} ${escapeHtml(rm.name)} (${formatFaPercent(rs.progress)})</h2>
        <table>
          <thead><tr><th>فاز</th><th>فعالیت</th><th>وضعیت</th><th>پیشرفت</th><th>ددلاین</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="5">تسکی ثبت نشده است.</td></tr>'}</tbody>
        </table>
      `;
    })
    .join('');

  const uniRows = (data.university?.semesters || [])
    .flatMap((s) =>
      (s.courses || []).map(
        (c) =>
          `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(c.name)}</td><td>${toPersianDigits(c.credits)}</td><td>${c.grade > 0 ? formatFaNumber(c.grade) : '—'}</td><td>${escapeHtml(courseStatusLabel(c))}</td></tr>`
      )
    )
    .join('');

  root.innerHTML = `
    <h1>گزارش جامع پلنر حرفه‌ای</h1>
    <p>تاریخ گزارش: ${today}</p>
    <table>
      <tr>
        <th>معدل کل</th><td>${gpa > 0 ? formatFaNumber(gpa) : '—'}</td>
        <th>واحد گذرانده</th><td>${toPersianDigits(getPassedCredits(data.university))}</td>
        <th>مطالعه کل</th><td>${toPersianDigits(st.total)} دقیقه</td>
      </tr>
    </table>
    ${roadmapsHtml}
    ${uniRows ? `<h2>مسیر تحصیلی</h2><table><thead><tr><th>ترم</th><th>درس</th><th>واحد</th><th>نمره</th><th>وضعیت</th></tr></thead><tbody>${uniRows}</tbody></table>` : ''}
  `;
  window.print();
}

export function printMonthlyPlan(plan) {
  const root = document.getElementById('print-root');
  const maxDay = jalaliMonthDays(plan.jy, plan.jm);
  const marks = new Set(plan.marks || []);
  const head = Array.from({ length: maxDay }, (_, i) => `<th>${toPersianDigits(i + 1)}</th>`).join('');
  const body = (plan.priorities || [])
    .map((p, r) => {
      const cells = Array.from({ length: maxDay }, (_, d) => `<td>${marks.has(`${r}:${d + 1}`) ? '✓' : ''}</td>`).join('');
      return `<tr><td style="min-width:140px;">${escapeHtml(p || `${toPersianDigits(r + 1)}.`)}</td>${cells}</tr>`;
    })
    .join('');
  const habits = (plan.habits || [])
    .filter((h) => h.label)
    .map((h) => `<li>${h.done ? '☑' : '☐'} ${escapeHtml(h.label)}</li>`)
    .join('');

  root.innerHTML = `
    <h1>پلنر ماهانه — ${formatMonthYear(plan.jy, plan.jm)}</h1>
    <table>
      <thead><tr><th>اولویت‌ها</th>${head}</tr></thead>
      <tbody>${body}</tbody>
    </table>
    ${habits ? `<h3>عادت‌های ماهانه</h3><ul>${habits}</ul>` : ''}
    ${plan.notes ? `<h3>یادداشت ماه</h3><p>${escapeHtml(plan.notes)}</p>` : ''}
  `;
  window.print();
}
