const IST_TZ = 'Asia/Kolkata';

//  Returns current timestamp formatted as ISO-like IST string: "2026-12-20T17:05:00+05:30"
 
export function nowISTISO(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}+05:30`;
}


//  Returns "YYYY-MM-DD" in IST for any Date object or ISO string.
 
export function toISTDateKey(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

// Shifts a "YYYY-MM-DD" date key by deltaDays (e.g., -1 for yesterday).

export function shiftDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}
// Returns today's "YYYY-MM-DD" date key in IST
export function todayIST() {
  return toISTDateKey(new Date());
}