export const PERSIAN_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
];

export const WEEKDAYS_FA = [
  'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه', 'یکشنبه'
];

export const WEEKDAYS_SAT_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

export function toPersianDigits(input) {
  return String(input ?? '').replace(/[0-9]/g, (d) =>
    String.fromCharCode('۰'.charCodeAt(0) + Number(d))
  );
}

export function fromPersianDigits(text) {
  return String(text ?? '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - '۰'.charCodeAt(0)))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - '٠'.charCodeAt(0)));
}

export function formatFaNumber(value, decimals = 2) {
  const num = Number(value || 0).toFixed(decimals);
  return toPersianDigits(num).replace('.', '٫');
}

export function formatFaPercent(value) {
  const clamped = Math.max(0, Math.min(100, Number(value || 0)));
  return `${toPersianDigits(Math.round(clamped))}٪`;
}

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseIsoParts(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

export function addDaysIso(iso, days) {
  const p = parseIsoParts(iso);
  if (!p) return todayIso();
  const dt = new Date(p.y, p.m - 1, p.d, 12, 0, 0);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

export function daysUntil(fromIso, toIso) {
  const a = parseIsoParts(fromIso);
  const b = parseIsoParts(toIso);
  if (!a || !b) return 0;
  const msA = Date.UTC(a.y, a.m - 1, a.d);
  const msB = Date.UTC(b.y, b.m - 1, b.d);
  return Math.round((msB - msA) / 86400000);
}

/** Python weekday: Monday=0 .. Sunday=6 */
export function pythonWeekday(iso) {
  const p = parseIsoParts(iso);
  if (!p) return 0;
  const jsDay = new Date(p.y, p.m - 1, p.d, 12).getDay(); // Sun=0..Sat=6
  return (jsDay + 6) % 7;
}

/** Saturday-first offset: Saturday=0 .. Friday=6 */
export function persianWeekdayOffset(iso) {
  return (pythonWeekday(iso) + 2) % 7;
}

export function gregorianToJalali(gy, gm, gd) {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gy - 1600;
  const gm2 = gm - 1;
  const gd2 = gd - 1;

  let gDayNo =
    365 * gy2 +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400);
  gDayNo += gdm[gm2];
  if (gm2 > 1 && ((gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0)) {
    gDayNo += 1;
  }
  gDayNo += gd2;

  let jDayNo = gDayNo - 79;
  const jNp = Math.floor(jDayNo / 12053);
  jDayNo %= 12053;
  let jy = 979 + 33 * jNp + 4 * Math.floor(jDayNo / 1461);
  jDayNo %= 1461;
  if (jDayNo >= 366) {
    jy += Math.floor((jDayNo - 1) / 365);
    jDayNo = (jDayNo - 1) % 365;
  }

  const monthDays = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29];
  for (let i = 0; i < 11; i++) {
    if (jDayNo < monthDays[i]) {
      return { jy, jm: i + 1, jd: jDayNo + 1 };
    }
    jDayNo -= monthDays[i];
  }
  return { jy, jm: 12, jd: jDayNo + 1 };
}

export function jalaliToGregorian(jy, jm, jd) {
  const jy2 = jy - 979;
  const jm2 = jm - 1;
  const jd2 = jd - 1;

  let jDayNo = 365 * jy2 + Math.floor(jy2 / 33) * 8 + Math.floor(((jy2 % 33) + 3) / 4);
  const monthDays = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29];
  for (let i = 0; i < jm2; i++) jDayNo += monthDays[i];
  jDayNo += jd2;

  let gDayNo = jDayNo + 79;
  let gy = 1600 + 400 * Math.floor(gDayNo / 146097);
  gDayNo %= 146097;
  let leap = true;
  if (gDayNo >= 36525) {
    gDayNo -= 1;
    gy += 100 * Math.floor(gDayNo / 36524);
    gDayNo %= 36524;
    if (gDayNo >= 365) gDayNo += 1;
    else leap = false;
  }
  gy += 4 * Math.floor(gDayNo / 1461);
  gDayNo %= 1461;
  if (gDayNo >= 366) {
    leap = false;
    gDayNo -= 1;
    gy += Math.floor(gDayNo / 365);
    gDayNo %= 365;
  }

  const gdm = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 1;
  let gd = gDayNo;
  for (let i = 1; i <= 12; i++) {
    if (gd < gdm[i]) {
      gm = i;
      break;
    }
    gd -= gdm[i];
  }
  return `${String(gy).padStart(4, '0')}-${pad2(gm)}-${pad2(gd + 1)}`;
}

function jalaliYearStartDayNo(jy) {
  const jy2 = jy - 979;
  return 365 * jy2 + Math.floor(jy2 / 33) * 8 + Math.floor(((jy2 % 33) + 3) / 4);
}

export function isJalaliLeap(jy) {
  return jalaliYearStartDayNo(jy + 1) - jalaliYearStartDayNo(jy) === 366;
}

export function jalaliMonthDays(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeap(jy) ? 30 : 29;
}

export function isoToJalali(iso) {
  const p = parseIsoParts(iso);
  if (!p) return gregorianToJalali(new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate());
  return gregorianToJalali(p.y, p.m, p.d);
}

export function formatJalali(iso, withWeekday = false, persianDigits = true) {
  if (!iso) return '—';
  const j = isoToJalali(iso);
  const text = withWeekday
    ? `${WEEKDAYS_FA[pythonWeekday(iso)]} ${j.jd} ${PERSIAN_MONTHS[j.jm - 1]} ${j.jy}`
    : `${String(j.jy).padStart(4, '0')}/${pad2(j.jm)}/${pad2(j.jd)}`;
  return persianDigits ? toPersianDigits(text) : text;
}

export function formatMonthYear(jy, jm) {
  const idx = Math.max(0, Math.min(11, jm - 1));
  return `${PERSIAN_MONTHS[idx]} ${toPersianDigits(jy)}`;
}

export function parseDateInput(value) {
  const text = fromPersianDigits(String(value || '').trim());
  if (!text) return null;
  const m = /^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/.exec(text);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (y >= 1300 && y <= 1500) {
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= jalaliMonthDays(y, mo)) {
        return jalaliToGregorian(y, mo, d);
      }
      return null;
    }
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      const check = new Date(y, mo - 1, d);
      if (check.getFullYear() === y && check.getMonth() === mo - 1 && check.getDate() === d) {
        return `${String(y).padStart(4, '0')}-${pad2(mo)}-${pad2(d)}`;
      }
    }
    return null;
  }
  const dot = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text);
  if (dot) {
    const d = Number(dot[1]);
    const mo = Number(dot[2]);
    const y = Number(dot[3]);
    const check = new Date(y, mo - 1, d);
    if (check.getFullYear() === y && check.getMonth() === mo - 1 && check.getDate() === d) {
      return `${String(y).padStart(4, '0')}-${pad2(mo)}-${pad2(d)}`;
    }
  }
  return null;
}

export function deadlineLabel(iso, today = todayIso()) {
  if (!iso) return { label: 'بدون ددلاین', kind: 'normal' };
  const diff = daysUntil(today, iso);
  if (diff < 0) return { label: `${toPersianDigits(Math.abs(diff))} روز گذشته`, kind: 'overdue' };
  if (diff === 0) return { label: 'امروز', kind: 'today' };
  if (diff <= 7) return { label: `${toPersianDigits(diff)} روز مانده`, kind: 'soon' };
  return { label: `${toPersianDigits(diff)} روز مانده`, kind: 'normal' };
}

export function formatHoursMinutes(minutes) {
  const m = Math.max(0, Math.round(Number(minutes || 0)));
  return toPersianDigits(`${Math.floor(m / 60)}:${pad2(m % 60)}`);
}

export function formatDurationLong(minutes) {
  const m = Math.max(0, Math.round(Number(minutes || 0)));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  const parts = [];
  if (h > 0) parts.push(`${toPersianDigits(h)} ساعت`);
  if (rem > 0 || parts.length === 0) parts.push(`${toPersianDigits(rem)} دقیقه`);
  return parts.join(' و ');
}

export function formatDurationCompact(minutes) {
  const m = Math.max(0, Math.round(Number(minutes || 0)));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h > 0 && rem > 0) return `${toPersianDigits(`${h}:${pad2(rem)}`)} ساعت`;
  if (h > 0) return `${toPersianDigits(h)} ساعت`;
  return `${toPersianDigits(rem)} دقیقه`;
}
