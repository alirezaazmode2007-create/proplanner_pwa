import { addDaysIso, formatFaNumber, formatFaPercent, persianWeekdayOffset, todayIso, toPersianDigits } from './jalali.js';
import { escapeHtml } from './ui.js';

export function renderProgressRing(pct, color = 'var(--accent2)', size = 86, stroke = 8) {
  const clamped = Math.max(0, Math.min(100, Number(pct || 0)));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped / 100);
  return `
    <div style="position:relative;width:${size}px;height:${size}px;flex-shrink:0;">
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg);">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--bg-elev)" stroke-width="${stroke}" />
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
          stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />
      </svg>
      <div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;">
        <div>
          <div style="font-size:15px;font-weight:800;">${formatFaPercent(clamped)}</div>
          <div style="font-size:10px;color:var(--text-dim);">پیشرفت</div>
        </div>
      </div>
    </div>
  `;
}

export function renderPhaseBars(phases, barColor = 'var(--accent2)') {
  if (!phases || !phases.length) {
    return '<div class="muted">هنوز فازی ثبت نشده است.</div>';
  }
  return phases
    .map(
      (ph) => `
      <div class="col" style="gap:4px;">
        <div class="row-between">
          <span style="font-size:12px;">${escapeHtml(ph.name)}</span>
          <strong style="font-size:11px;color:${barColor};">${formatFaPercent(ph.pct)}</strong>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${Math.max(0, Math.min(100, ph.pct))}%;background:${barColor};"></div>
        </div>
      </div>`
    )
    .join('');
}

export function renderStatusDonut(done, inProgress, notDone) {
  const total = Math.max(0, done + inProgress + notDone);
  const pct = total ? (done * 100) / total : 0;
  const size = 104;
  const stroke = 13;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;

  const segs = [
    { count: done, color: 'var(--green)' },
    { count: inProgress, color: 'var(--orange)' },
    { count: notDone, color: 'var(--chart-not-done)' }
  ];
  let acc = 0;
  const circles = total
    ? segs
        .filter((s) => s.count > 0)
        .map((s) => {
          const len = (circ * s.count) / total;
          const dashOffset = -acc;
          acc += len;
          return `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${stroke}"
            stroke-dasharray="${len.toFixed(1)} ${(circ - len).toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" />`;
        })
        .join('')
    : '';

  return `
    <div class="donut-wrap">
      <div style="position:relative;width:${size}px;height:${size}px;flex-shrink:0;">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg);">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--border)" stroke-width="${stroke}" />
          ${circles}
        </svg>
        <div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;">
          <div>
            <div style="font-size:14px;font-weight:800;">${formatFaPercent(pct)}</div>
            <div style="font-size:10px;color:var(--text-dim);">تکمیل</div>
          </div>
        </div>
      </div>
      <div class="legend-col">
        <div class="legend-row"><span><span class="legend-dot" style="background:var(--green)"></span>انجام شد</span><strong>${toPersianDigits(done)}</strong></div>
        <div class="legend-row"><span><span class="legend-dot" style="background:var(--orange)"></span>در حال انجام</span><strong>${toPersianDigits(inProgress)}</strong></div>
        <div class="legend-row"><span><span class="legend-dot" style="background:var(--chart-not-done)"></span>شروع نشده</span><strong>${toPersianDigits(notDone)}</strong></div>
      </div>
    </div>
  `;
}

export function renderGpaTrend(semesters) {
  if (!semesters.length) {
    return '<div class="muted">هنوز ترم نمره‌داری برای نمایش روند معدل وجود ندارد.</div>';
  }
  const w = 360;
  const h = 140;
  const padX = 20;
  const padY = 16;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const pts = semesters.map((s, idx) => {
    const x = semesters.length === 1 ? w / 2 : padX + (plotW * idx) / (semesters.length - 1);
    const y = padY + plotH - plotH * (Math.max(0, Math.min(20, s.gpa)) / 20);
    return { x, y, ...s };
  });

  const grid = [0, 5, 10, 15, 20]
    .map((v) => {
      const y = padY + plotH - plotH * (v / 20);
      return `<line x1="${padX}" y1="${y}" x2="${w - padX}" y2="${y}" stroke="var(--border)" stroke-width="1" />`;
    })
    .join('');

  const line =
    pts.length >= 2
      ? `<polygon points="${pts[0].x},${padY + plotH} ${pts.map((p) => `${p.x},${p.y}`).join(' ')} ${pts[pts.length - 1].x},${padY + plotH}" fill="color-mix(in srgb, var(--accent2) 18%, transparent)" />
         <polyline points="${pts.map((p) => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="var(--accent2)" stroke-width="2.5" stroke-linecap="round" />`
      : '';

  const dots = pts
    .map(
      (p) =>
        `<circle cx="${p.x}" cy="${p.y}" r="5" fill="var(--accent2)" />
         <circle cx="${p.x}" cy="${p.y}" r="2.5" fill="var(--bg-card)" />`
    )
    .join('');

  const labels = semesters
    .map(
      (s) =>
        `<div style="flex:1;text-align:center;min-width:0;">
          <div style="font-size:11px;font-weight:700;color:var(--accent2);">${formatFaNumber(s.gpa)}</div>
          <div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.name)}</div>
        </div>`
    )
    .join('');

  return `
    <div class="chart-wrap">
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:140px;">${grid}${line}${dots}</svg>
      <div class="row-nowrap">${labels}</div>
    </div>
  `;
}

export function renderActivityHeatmap(minutesByDay, days = 30) {
  const today = todayIso();
  const start = addDaysIso(today, -(days - 1));
  const offset = persianWeekdayOffset(start);
  const maxMin = Math.max(0, ...Object.values(minutesByDay || {}));

  const cells = [];
  for (let i = 0; i < offset; i++) {
    cells.push('<div class="heat-cell" style="opacity:0;"></div>');
  }
  for (let i = 0; i < days; i++) {
    const day = addDaysIso(start, i);
    const mins = minutesByDay[day] || 0;
    const style =
      mins > 0 && maxMin > 0
        ? `background:var(--green);opacity:${(0.3 + 0.7 * Math.pow(mins / maxMin, 0.65)).toFixed(2)};`
        : '';
    cells.push(`<div class="heat-cell" title="${toPersianDigits(mins)} دقیقه" style="${style}"></div>`);
  }

  return `
    <div class="chart-wrap">
      <div class="heatmap-grid">${cells.join('')}</div>
      <div class="row-between">
        <div class="row-nowrap muted" style="gap:4px;">
          <span>کم</span>
          <span class="heat-cell" style="background:var(--green);opacity:.25;width:10px;height:10px;"></span>
          <span class="heat-cell" style="background:var(--green);opacity:.5;width:10px;height:10px;"></span>
          <span class="heat-cell" style="background:var(--green);opacity:.75;width:10px;height:10px;"></span>
          <span class="heat-cell" style="background:var(--green);opacity:1;width:10px;height:10px;"></span>
          <span>زیاد</span>
        </div>
        <span class="muted">${maxMin > 0 ? `بیشترین: ${toPersianDigits(maxMin)} دقیقه` : 'هنوز مطالعه‌ای ثبت نشده'}</span>
      </div>
    </div>
  `;
}
