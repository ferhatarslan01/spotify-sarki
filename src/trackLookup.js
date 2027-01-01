// Sarki adi + sanatci -> Spotify sarki kimligi, resmi Web API olmadan (arama Premium istiyor: 403).
// Kaynaklar: 1) Spotify'in anonim web aramasi (anonSearch.js), yedek: 2) kworb sanatci sayfasi, 3) kworb TR gunluk/haftalik listeleri.
// Yanlis sarkiyi almamak icin ad birebir eslesmeli (parantez ici ve noktalama yok sayilir). Bulunamazsa null.
import { artists } from './artists.js';
import { searchTrackId } from './anonSearch.js';
import { fetchArtistTopSongs } from './artistTopSongs.js';
import { fetchDailyChart } from './dailyChart.js';
import { fetchWeeklyChart } from './weeklyChart.js';

const fold = (s) =>
  String(s ?? '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/[^a-z0-9]/g, '');

const splitArtists = (s) => String(s ?? '').split(/\s*(?:&|,|\sft\.?\s|\sfeat\.?\s|\sx\s)\s*/i).map(fold).filter(Boolean);

export async function findTrackIdByName(artist, title) {
  const key = fold(title);
  const names = splitArtists(artist);
  if (!key || !names.length) return null;

  const searched = await searchTrackId(artist, title);
  if (searched) return searched;

  for (const a of artists.filter((x) => names.includes(fold(x.name)))) {
    const songs = await fetchArtistTopSongs(a.id, a.name, { n: 2000 }).catch(() => []);
    const hit = songs.find((s) => fold(s.trackName) === key);
    if (hit) return hit.trackId;
  }
  for (const chart of [fetchDailyChart, fetchWeeklyChart]) {
    const res = await chart().catch(() => null);
    const hit = res?.entries.find((e) => fold(e.trackName) === key && e.artists.some((x) => names.includes(fold(x.name))));
    if (hit) return hit.trackId;
  }
  return null;
}
