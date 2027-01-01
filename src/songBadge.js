// Yeni paylasim stilinde sol alttaki bilgi: "7 YIL OLDU", "100M STREAM'İ GEÇTİ", "+5 SIRA"...
// Rakamlar yalnizca gercek veriden gelir; bulunamazsa o satir bos kalir.
import { artists } from './artists.js';
import { fetchArtistTopSongs, fmtStreamsTR } from './artistTopSongs.js';

// kworb sanatci sayfasindaki satir: { rank, streams, daily }; bulunamazsa null
export async function songStats(artist, trackId) {
  const first = String(artist).split(/\s*(?:&|,)\s*/)[0]; // ortak sarkida ilk sanatcinin sayfasina bakilir
  const known = artists.find((a) => a.name.toLocaleLowerCase('tr-TR') === first.toLocaleLowerCase('tr-TR'));
  if (!known || !trackId) return null;
  const songs = await fetchArtistTopSongs(known.id, known.name, { n: 2000 }).catch(() => []);
  return songs.find((s) => s.trackId === trackId) ?? null;
}

export const streamsLine = (n) => (n ? `Spotify'da ${fmtStreamsTR(n)} dinlenme` : '');

export function songBadge(params, stats) {
  const { kind, label, headline, subtitle, sceneData } = params;
  if (kind === 'anniversary') return { big: `${sceneData.number} YIL OLDU`, small: streamsLine(stats?.streams) };
  if (kind === 'release') return { big: label, small: subtitle };
  if (kind === 'trend-milestone') return { big: `${headline}'İ GEÇTİ`, small: '' };
  return { big: headline ?? label, small: headline ? label : '' };
}

// Sozlerin yerinde akan yazilar: botun gercek veriden kendi kurdugu cumleler (sarki sozu DEGIL).
export function factLines(params, stats, seconds = 15) {
  const { kind, label, artist, templateData } = params;
  const texts = [];
  if (kind === 'release') {
    texts.push(`${artist} yeni ${label === 'YENİ ALBÜM' ? 'albümüyle' : 'şarkısıyla'} geldi`, 'İlk dinleyişte kaç puan verirsin?');
  } else {
    const date = String(templateData?.releaseDate ?? '');
    if (/^\d{4}-\d{2}-\d{2}/.test(date)) texts.push(`Çıkış tarihi: ${new Date(date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}`);
    if (stats?.rank <= 10) texts.push(`Sanatçının en çok dinlenen ${stats.rank === 1 ? '' : `${stats.rank}. `}şarkısı`);
    if (stats?.daily >= 1000) texts.push(`Hâlâ günde ${fmtStreamsTR(stats.daily)} kez dinleniyor`);
    texts.push(kind === 'anniversary' ? 'Bu şarkı sana kimi hatırlatıyor?' : 'Senin listende var mı?');
  }
  const step = (seconds - 1) / texts.length;
  return texts.map((text, i) => ({ t: 0.6 + i * step, end: 0.6 + (i + 1) * step - 0.15, text }));
}
