// Tek sarkilik paylasim (Zarif stil), bu bilgisayardan.
//   Onizleme: node --env-file=.env tools/sarkiVideo.mjs "Sanatci" "Sarki" [--link <spotify sarki linki>] [--video <dosya>]
//   Paylasim: ayni komut + --post --at 21:00 [--tiktok]   (onizlenen dosyayi Buffer'a zamanlar; TikTok yalnizca --tiktok ile)
// Video: --video ya da videolar/<Sanatci - Sarki>.mp4, yoksa Spotify Canvas, o da yoksa rastgele arka plan videosu. Sozler: sozler/ (tools/sozZamanla.mjs).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { resolveTrackId, fetchSongCanvas } from '../src/canvasSong.js';
import { findPreview, hostVideo, postVideoToTikTok } from '../src/tiktokVideo.js';
import { prepLyricsSong, loadLyrics, songFileName } from '../src/lyricsSong.js';
import { randomBackground } from '../src/backgroundVideo.js';
import { songStats, streamsLine, factLines } from '../src/songBadge.js';
import { renderPrepared } from '../src/remotionRender.js';
import { publishPost, waitForPost, setPublishSchedule } from '../src/bufferPost.js';
import { nextSlotAt } from '../src/slots.js';

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const [artist, title] = args;
if (!artist || !title || artist.startsWith('--') || title.startsWith('--')) throw new Error('Kullanım: sarkiVideo.mjs "Sanatçı" "Şarkı" [--link ...] [--video ...] [--post --at SS:DD] [--tiktok]');

const name = songFileName(artist, title);
const mp4 = join('preview', `sarki-${name}.mp4`);
const meta = join('preview', `sarki-${name}.json`);
const marker = join('preview', `sarki-${name}.posted.json`);

// cikis tarihi iTunes'tan; yalnizca ad birebir eslesirse
async function releaseDate() {
  const fold = (x) => String(x).toLocaleLowerCase('tr-TR').replace(/\(.*?\)/g, '').replace(/[^\p{L}\p{N}]/gu, '');
  const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(`${artist} ${title}`)}&country=TR&entity=song&limit=25`).then((x) => x.json()).catch(() => null);
  const dates = (r?.results ?? []).filter((t) => fold(t.trackName) === fold(title) && fold(t.artistName).includes(fold(artist))).map((t) => t.releaseDate).sort();
  return dates.length ? new Date(dates[0]) : null;
}

async function preview() {
  const link = opt('--link');
  const local = opt('--video') ?? join('videolar', `${name}.mp4`);
  const trackId = await resolveTrackId({ trackUrl: link ?? undefined, artist, title });
  let video = existsSync(local) ? await readFile(local) : null;
  let source = video ? 'dosya' : 'Spotify Canvas';
  if (!video && trackId) video = await fetchSongCanvas({ trackUrl: `track/${trackId}`, artist, title });
  if (!video) {
    video = await randomBackground();
    source = 'arka plan videosu';
  }
  if (!video) throw new Error('Video yok: ne Spotify videosu ne de arka plan videosu bulunamadı.');

  const lyrics = await loadLyrics(artist, title);
  const found = lyrics?.audio ? null : await findPreview(artist, title);
  if (!lyrics?.audio && !found) throw new Error('Ses önizlemesi bulunamadı.');

  const released = await releaseDate();
  let years = 0;
  if (released) {
    const now = new Date();
    years = now.getUTCFullYear() - released.getUTCFullYear();
    if (now < new Date(Date.UTC(now.getUTCFullYear(), released.getUTCMonth(), released.getUTCDate()))) years -= 1;
  }
  const stats = await songStats(artist, trackId);
  const streams = streamsLine(stats?.streams);
  const yil = years >= 1 && !args.includes('--tiktok'); // TikTok'a "kac yil oldu" videosu gitmez
  const fresh = released && Date.now() - released.getTime() < 45 * 86_400_000;
  const facts = factLines({ kind: yil ? 'anniversary' : 'song', artist, templateData: { releaseDate: released?.toISOString() } }, stats);
  const badge = yil
    ? { big: `${years} YIL OLDU`, small: streams }
    : { big: streams ? streams.replace("Spotify'da ", '').toLocaleUpperCase('tr-TR') : fresh ? 'YENİ ŞARKI' : 'GÜNÜN ŞARKISI', small: streams ? "Spotify'da" : '' };

  const prepared = await prepLyricsSong({ video, audio: lyrics?.audio ?? undefined, audioUrl: found?.url, title, artist, badge, audioStart: lyrics ? 0 : null, autoLyrics: !lyrics, lines: lyrics?.lines ?? facts, seconds: lyrics?.seconds ?? 15 });
  const out = await renderPrepared(prepared);
  await mkdir('preview', { recursive: true });
  await writeFile(mp4, out);
  const text = [`🎧 ${artist} - ${title}`, '', [badge.big, badge.small].filter(Boolean).join(' · ')].join('\n');
  await writeFile(meta, JSON.stringify({ text, years, anniversary: yil, link: trackId ? `https://open.spotify.com/track/${trackId}` : null }, null, 2));
  console.log(`Video kaynağı: ${source} | yazılar: ${lyrics ? 'kullanıcı sözü, ' + lyrics.lines.length + ' satır' : facts.map((l) => l.text).join(' / ')} | bilgi: ${badge.big} ${badge.small}\nYazıldı: ${mp4}`);
}

async function post() {
  if (!existsSync(mp4) || !existsSync(meta)) throw new Error('Önce önizleme çalıştırın.');
  const at = opt('--at');
  if (!/^\d{1,2}:\d{2}$/.test(at ?? '')) throw new Error('--at SS:DD (Türkiye saati) gerekli.');
  const [hh, mm] = at.split(':').map(Number);
  const done = existsSync(marker) ? JSON.parse(await readFile(marker, 'utf-8')) : { x: false, tiktok: false };
  const m = JSON.parse(await readFile(meta, 'utf-8'));
  if (args.includes('--tiktok') && m.anniversary) throw new Error('"Yıl oldu" videosu TikTok\'a gönderilmez; önizlemeyi --tiktok ile yeniden üretin.');
  setPublishSchedule(nextSlotAt(hh, mm).toISOString());
  const handle = { kind: 'song', video: await readFile(mp4), caption: m.text, artists: [artist], note: 'şarkı videosu (Zarif)', aiGenerated: false };

  if (!done.x) {
    const res = await publishPost(m.link ? `${m.text}\n\n${m.link}` : m.text, null, hostVideo(handle));
    if (res.message) throw new Error(res.message);
    const status = await waitForPost(res.post.id);
    if (status?.error || status?.status === 'error') throw new Error(status.error?.message ?? status.status);
    done.x = true;
    await writeFile(marker, JSON.stringify(done));
    console.log(`X'e zamanlandı (${at} TRT, post id: ${res.post.id})`);
  } else console.log('X zaten zamanlanmış, atlanıyor.');

  if (args.includes('--tiktok') && !done.tiktok && (await postVideoToTikTok(handle))) {
    done.tiktok = true;
    await writeFile(marker, JSON.stringify(done));
  }
}

if (args.includes('--post')) await post();
else await preview();
