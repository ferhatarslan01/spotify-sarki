// Canvas sağlık kontrolü: SP_DC tanımlı mı ve Spotify bu çerezi kabul ediyor mu?
// Bulutta (GitHub Actions) Canvas çalışmazsa videolar sessizce eski usulle (klip/kapak) çıkar; bu kontrol bunu görünür kılar
// (watchdog her çalışmada çağırır, sonucu data/canvasHealth.json'a yazar ve sorun uzarsa çalışmayı kırmızı bitirir).
import { getCanvas } from './spotifyCanvas.js';

// Herhangi bir geçerli Spotify şarkı kimliği: Canvas'ı olması gerekmez, yalnızca kimlik doğrulamanın çalıştığını sınarız
const PROBE_TRACK_ID = '0VjIjW4GlUZAMYd2vXMi3b';

// { ok, hasSecret, error, checkedAt }
export async function canvasHealth() {
  const checkedAt = new Date().toISOString();
  if (!(process.env.SP_DC ?? '').trim()) return { ok: false, hasSecret: false, error: 'SP_DC secret tanımlı değil', checkedAt };
  try {
    await getCanvas(PROBE_TRACK_ID); // Canvas yoksa null döner (sorun değil); kimlik/sınır hatasında fırlatır
    return { ok: true, hasSecret: true, error: null, checkedAt };
  } catch (err) {
    return { ok: false, hasSecret: true, error: String(err.message).split('\n')[0], checkedAt };
  }
}

// Canvas'lı LİSTE videoları (haftalık Top 10, yeni çıkanlar) Canvas çalışmıyorken eski usulle (klip/kapak) paylaşılmasın:
// bu akışlar bu seferlik vazgeçer, sonraki çalıştırmada (cron zaten tekrar eder) yeniden dener.
// Yalnızca bulutta (GitHub Actions) etkindir; yerelde CANVAS_REQUIRED=1 ile açılır. Kapatmak için CANVAS_REQUIRED=0.
export function canvasRequired() {
  const v = process.env.CANVAS_REQUIRED;
  if (v === '0') return false;
  return v === '1' || Boolean(process.env.GITHUB_ACTIONS);
}

// true: devam et (Canvas çalışıyor ya da koruma kapalı). false: Canvas çalışmıyor; çağıran bu seferlik vazgeçmeli.
export async function canvasReadyOrHold(label) {
  if (!canvasRequired()) return true;
  const h = await canvasHealth();
  if (h.ok) return true;
  console.log(`${label}: Canvas çalışmıyor (${h.error}); eski usul video paylaşılmayacak, sonraki çalıştırmada tekrar denenecek.`);
  ghWarning(`${label} bekletildi`, `Canvas çalışmıyor: ${h.error}`);
  return false;
}

// GitHub Actions'ta çalıştırma özetine görünen uyarı ("annotation"): halka açık depoda giriş yapmadan da okunabilir
export function ghWarning(title, message) {
  if (process.env.GITHUB_ACTIONS) console.log(`::warning title=${title}::${String(message).replace(/\r?\n/g, ' ')}`);
}
