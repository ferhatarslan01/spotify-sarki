// Turkiye listesinde yabanci sarkilar da var (orn. yilbasinda Wham! - Last Christmas). Trend duyurulari yalnizca Turk sarkilari icindir.
// 1) Takip listesindeki sanatci ya da adda Turkce harf -> Turk.
// 2) Sanatcisi Dunya / ABD / Ingiltere listesinde de olan -> yabanci.
// 3) Kalanlarda kworb sanatci sayfasi: cok sarkili olup adlarinda neredeyse hic Turkce harf yoksa yabanci, degilse Turk.
// Emin olunamazsa (kworb'a erisilemiyor) sarki atlanir: yabanciyi "bizden" diye duyurmaktansa atlamak yeg.
import { artists } from './artists.js';

const TRACKED = new Set(artists.map((a) => a.id));
const TR_LETTERS = /[ğĞşŞıİ]/; // ü/ö/ç baska dillerde de var, o yuzden sayilmaz
const CATALOG_LETTERS = /[ğĞşŞıİçÇöÖüÜ]/; // katalog genelinde (yurt disinda listede olmayanlar icin) bunlar da isaret
const ABROAD = ['global', 'us', 'gb'];
const BIG_CATALOG = 20;
const MIN_FRACTION = 0.05;

async function page(path) {
  const res = await fetch(`https://kworb.net/spotify/${path}`, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`kworb ${res.status}`);
  return res.text();
}

async function artistsAbroad() {
  const ids = new Set();
  for (const country of ABROAD) {
    const html = await page(`country/${country}_daily.html`);
    for (const m of html.matchAll(/artist\/([^"]+)\.html/g)) ids.add(m[1]);
  }
  return ids;
}

async function foreignCatalog(artistId) {
  // Sayfasi hic olmayan (404) sanatci kucuk yerel sanatcidir, yabanci sayilmaz.
  const html = await page(`artist/${artistId}_songs.html`).catch((err) => {
    if (/404/.test(err.message)) return '';
    throw err;
  });
  const titles = [...html.matchAll(/open\.spotify\.com\/track\/[^>]+>([^<]+)<\/a>/g)].map((m) => m[1]);
  return titles.length >= BIG_CATALOG && titles.filter((t) => CATALOG_LETTERS.test(t)).length / titles.length < MIN_FRACTION;
}

const obviouslyTurkish = (entry) =>
  TR_LETTERS.test(entry.trackName) || entry.artists.some((a) => TRACKED.has(a.id) || TR_LETTERS.test(a.name));

export async function turkishEntries(entries) {
  let abroad = null;
  try {
    abroad = await artistsAbroad();
  } catch (err) {
    console.error(`Yurt dışı listeleri okunamadı, yalnızca bilinen Türk şarkıları alınacak: ${err.message}`);
  }
  const cache = new Map(); // sanatci kimligi -> yabanci mi
  const kept = [];
  for (const entry of entries) {
    if (obviouslyTurkish(entry)) {
      kept.push(entry);
      continue;
    }
    if (!abroad || entry.artists.some((a) => abroad.has(a.id))) continue;
    let foreign = true; // sanatcilarin HEPSI yabanci gorunuyorsa yabanci
    for (const a of entry.artists) {
      if (!cache.has(a.id)) cache.set(a.id, await foreignCatalog(a.id).catch(() => true));
      foreign &&= cache.get(a.id);
    }
    if (!foreign) kept.push(entry);
  }
  return kept;
}
