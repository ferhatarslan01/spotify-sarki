// Paylasim saatleri: New York saatiyle (yaz/kis saati kendiliginden). Her kanalda her saate TEK gonderi, yani gunde en fazla 4.
// Bir gonderi en fazla LOOKAHEAD_H saat sonrasina siraya alinir; bos saat yoksa ATLANIR (ertesi gune birikmez).
// POST_SLOTS="00:17,03:30,12:30,21:30" ile degistirilebilir.
export const SLOTS = (process.env.POST_SLOTS || '00:17,03:30,12:30,21:30').split(',').map((s) => s.trim());
export const LOOKAHEAD_H = Number(process.env.POST_LOOKAHEAD_H || 12);

const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// Verilen anin New York duvar saati, UTC sayisi olarak (dakika hassasiyetinde)
function wall(ms) {
  const p = Object.fromEntries(NY.formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
}

// (from, to] araligindaki paylasim anlari (ms), sirali
export function slotsBetween(from, to, slots = SLOTS) {
  const out = [];
  const first = Math.floor(wall(from) / 86400e3) - 1;
  for (let day = first; day <= first + 3; day++) {
    for (const slot of slots) {
      const [h, m] = slot.split(':').map(Number);
      const local = day * 86400e3 + (h * 60 + m) * 60e3;
      let utc = local - (wall(local) - local);
      utc = local - (wall(utc) - utc);
      if (utc > from && utc <= to) out.push(utc);
    }
  }
  return out.sort((a, b) => a - b);
}

// Haftalik paylasimlar atlanmaz: 12 saat icinde bos saat yoksa daha ilerideki ilk bos saate yazilir.
export const PRIORITY_LOOKAHEAD_H = 48;

export function nextFreeSlot(taken, now = Date.now(), hours = LOOKAHEAD_H) {
  return slotsBetween(now + 2 * 60e3, now + hours * 3600e3).find((t) => !taken.has(t)) ?? null;
}

export const fmtNY = (ms) => new Intl.DateTimeFormat('tr-TR', { timeZone: 'America/New_York', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(ms);
