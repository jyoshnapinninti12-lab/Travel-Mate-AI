export function addDaysIso(isoDate, offsetDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

export function diffDaysInclusive(startDate, endDate) {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  return Math.floor((end - start) / 86400000) + 1;
}

export function generateDateSequence(startDate, endDate) {
  const totalDays = diffDaysInclusive(startDate, endDate);
  const dates = [];
  for (let i = 0; i < totalDays; i += 1) {
    dates.push(addDaysIso(startDate, i));
  }
  return dates;
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount, currency = 'INR') {
  const symbol = currency === 'USD' ? '$' : '₹';
  const locale = currency === 'USD' ? 'en-US' : 'en-IN';
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: currency === 'USD' ? 2 : 0,
  }).format(Number(amount) || 0);
  return `${symbol}${formatted}`;
}
