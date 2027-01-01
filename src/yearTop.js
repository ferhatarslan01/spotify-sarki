// Spotify 2026 Türkiye yıl sonu listeleri (şarkılar, sanatçılar, kadın solo sanatçılar, albümler) için Canvas'lı Top 10 videoları.
// Sıralama data/wrapped2026.json'da (elle girilir, kaynak orada yazılı). Dinlenme sayısı yayımlanmadığı için videoda sayı gösterilmez.
// Arka plan: şarkılar listesinde şarkının kendisi; sanatçı/albüm listelerinde adaylar arasında Canvas'ı olan en çok dinlenen şarkı
// -> resmî klip önizlemesi -> kapak. Küçük görsel: şarkı kapağı / sanatçı fotoğrafı / albüm kapağı (Spotify). Ses şarkı önizlemesidir.
import { readFile } from 'node:fs/promises';
import { getAccessToken } from './spotify.js';
import { fetchArtistTopSongs } from './artistTopSongs.js';
import { fetchBackdrop } from './backdrop.js';
import { fetchCanvasVideo } from './spotifyCanvas.js';
import { findSongAudio } from './artistSeries.js';
import { prepWeeklyClips, WEEKLY_CLIPS } from './videoPrep.js';

const DATA = new URL('../data/wrapped2026.json', import.meta.url);
const MAX_PROBE = 25; // sanatçı/albüm başına Canvas aranan aday şarkı sayısı (eski kataloglarda Canvas seyrek)

export const YEAR_LISTS = {
  songs: { l1: 'EN ÇOK DİNLENEN', l2: '10 ŞARKI', pill: 'Spotify Türkiye • 2026', title: "2026'da Türkiye'nin en çok dinlenen 10 şarkısı" },
  artists: { l1: 'EN ÇOK DİNLENEN', l2: '10 SANATÇI', pill: 'Spotify Türkiye • 2026', title: "2026'da Türkiye'nin en çok dinlenen 10 sanatçısı" },
  women: { l1: 'EN ÇOK DİNLENEN', l2: '10 KADIN SANATÇI', pill: 'Spotify Türkiye • 2026 • solo', title: "2026'da Türkiye'nin en çok dinlenen 10 kadın solo sanatçısı" },
  albums: { l1: 'EN ÇOK DİNLENEN', l2: '10 ALBÜM', pill: 'Spotify Türkiye • 2026', title: "2026'da Türkiye'nin en çok dinlenen 10 albümü" },
  // Son 10 yılın her yılı için Türkiye'de o yıl en çok dinlenen şarkı (data/wrapped2026.json -> decade; en yeni yıl başta = kahraman sahne)
  decade: { l1: 'YILIN EN ÇOK', l2: 'DİNLENEN ŞARKISI', pill: 'Spotify Türkiye • 2017–2026', title: "Türkiye'de son 10 yılın en çok dinlenen şarkıları (2017–2026)", tagX: '#Spotify', cta: 'Senin yılın şarkısı hangisiydi? 👇', source: 'Kaynak: Spotify Türkiye yıl sonu listeleri, 2017–2026.', tagTT: '#spotify #yılınşarkısı #türkçemüzik' },
};

const fold = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase();
const baseTitle = (t) => fold(t).replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^a-z0-9]/g, '');

const kworbCache = new Map();
async function kworbSongs(data, artist) {
  const id = data.ids[artist];
  if (!id) throw new Error(`Sanatçı kimliği yok: ${artist}`);
  if (!kworbCache.has(id)) kworbCache.set(id, await fetchArtistTopSongs(id, artist, { n: 300 }));
  return kworbCache.get(id);
}
const findTitle = (songs, title) => songs.find((s) => baseTitle(s.trackName) === baseTitle(title)) ?? songs.find((s) => baseTitle(s.trackName).startsWith(baseTitle(title)));
const cand = (artist, s) => ({ artist, title: s.trackName, trackId: s.trackId });

let token = null;
async function spotifyGet(path) {
  token ??= await getAccessToken();
  const r = await fetch(`https://api.spotify.com/v1/${path}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`Spotify ${r.status}: ${path.split('?')[0]}`);
  return r.json();
}

// --- liste turune gore satirlar: { title, sub, thumbUrl, cands: [{ artist, title, trackId }] }
async function songRow(data, e) {
  const [artist] = e.artists;
  let hit = findTitle(await kworbSongs(data, artist), e.title);
  if (!hit) {
    const j = await spotifyGet(`search?q=${encodeURIComponent(`track:${e.title} artist:${artist}`)}&type=track&limit=5&market=TR`);
    const t = j.tracks?.items?.find((x) => baseTitle(x.name) === baseTitle(e.title));
    if (t) hit = { trackName: t.name, trackId: t.id };
  }
  if (!hit) throw new Error(`Şarkı bulunamadı: ${artist} - ${e.title}`);
  // canvasFrom: şarkının kendi Canvas'ı uygun değilse (ör. alkol) görüntü başka bir şarkının Canvas'ından alınır; ses bu şarkıdır
  return { title: e.title, sub: e.artists.join(', '), name: artist, thumbUrl: `https://open.spotify.com/track/${hit.trackId}`, cands: [{ artist, title: e.title, trackId: e.canvasFrom ?? hit.trackId }] };
}

async function artistRow(data, e) {
  const songs = await kworbSongs(data, e.name);
  const preferred = (e.prefer ?? []).map((t) => findTitle(songs, t)).filter(Boolean);
  const byDaily = [...songs].sort((a, b) => b.daily - a.daily);
  const banned = (e.exclude ?? []).map(baseTitle); // görüntüsü uygun olmayan şarkılar (ör. alkol)
  const list = [...new Map([...preferred, ...byDaily].map((s) => [s.trackId, s])).values()].filter((s) => !banned.some((b) => baseTitle(s.trackName).startsWith(b)));
  return { title: e.name, sub: null, name: e.name, thumbUrl: `https://open.spotify.com/artist/${data.ids[e.name]}`, cands: list.map((s) => cand(e.name, s)) };
}

async function albumRow(data, e) {
  const [artist] = e.artists;
  const pick = (items) => items?.find((a) => baseTitle(a.name) === baseTitle(e.title) && a.artists.some((x) => fold(x.name) === fold(artist)));
  let album = pick((await spotifyGet(`search?q=${encodeURIComponent(`album:${e.title} artist:${artist}`)}&type=album&limit=10&market=TR`)).albums?.items);
  album ??= pick((await spotifyGet(`search?q=${encodeURIComponent(`${artist} ${e.title}`)}&type=album&limit=10&market=TR`)).albums?.items);
  if (!album) throw new Error(`Albüm bulunamadı: ${artist} - ${e.title}`);
  const tracks = (await spotifyGet(`albums/${album.id}/tracks?limit=50&market=TR`)).items ?? [];
  const songs = await kworbSongs(data, artist);
  const score = (t) => (songs.find((s) => s.trackId === t.id) ?? findTitle(songs, t.name))?.streams ?? 0;
  const ranked = [...tracks].sort((a, b) => score(b) - score(a));
  return { title: e.title, sub: e.artists.join(', '), name: artist, thumbUrl: `https://open.spotify.com/album/${album.id}`, cands: ranked.map((t) => ({ artist: t.artists[0]?.name ?? artist, title: t.name, trackId: t.id })) };
}

// Yılın şarkısı: sanatçı kimliği gerekmez, şarkı doğrudan Spotify aramasıyla bulunur. Aday tek şarkıdır (klip/kapak yedeği o şarkının kendisi).
async function decadeRow(data, e) {
  const [artist] = e.artists;
  let hit = null;
  if (e.trackId) hit = { id: e.trackId, name: e.title };
  for (const q of [`track:${e.title} artist:${artist}`, `${e.title} ${artist}`]) {
    if (hit) break;
    const j = await spotifyGet(`search?q=${encodeURIComponent(q)}&type=track&limit=10&market=TR`);
    hit = j.tracks?.items?.find((x) => baseTitle(x.name) === baseTitle(e.title) && x.artists.some((a) => fold(a.name) === fold(artist)));
  }
  if (!hit) throw new Error(`Şarkı bulunamadı: ${artist} - ${e.title} (${e.year})`);
  return { title: e.title, sub: e.artists.join(', '), name: artist, label: String(e.year), thumbUrl: `https://open.spotify.com/track/${hit.id}`, cands: [{ artist, title: e.title, trackId: e.canvasFrom ?? hit.id }] };
}

const ROWS = { songs: ['songs', songRow], artists: ['artists', artistRow], women: ['women', artistRow], albums: ['albums', albumRow], decade: ['decade', decadeRow] };

// 1) Canvas'ı (ve sesi) olan ilk aday, 2) resmî klibi olan ilk aday, 3) kapak + ses
async function choose(cands, used) {
  const free = cands.filter((c) => !used.has(c.trackId)).slice(0, MAX_PROBE);
  for (const c of free) {
    const cv = await fetchCanvasVideo(c.trackId); // kimlik hatasında fırlatır: bu videolar Canvas'sız üretilmez
    if (!cv) continue;
    const audio = await findSongAudio(c.artist, c.title);
    if (audio) return { c, b: { buffer: cv.buffer, kind: 'canvas', source: cv.url }, audio };
  }
  for (const c of free.slice(0, 10)) {
    const b = await fetchBackdrop(c.artist, c.title, c.trackId);
    if (b?.kind === 'clip') return { c, b, audio: null };
  }
  for (const c of free) {
    const audio = await findSongAudio(c.artist, c.title);
    if (audio) return { c, b: null, audio };
  }
  return null;
}

// { prepared, rows, groups, picked, canvasCount, clipCount } hazirlar
export async function prepareYearVideo({ list, seconds = 60 } = {}) {
  const head = YEAR_LISTS[list];
  if (!head) throw new Error(`Bilinmeyen liste: ${list}`);
  const data = JSON.parse(await readFile(DATA, 'utf-8'));
  const [key, build] = ROWS[list];
  const rows = [];
  for (const e of data[key]) rows.push(await build(data, e));
  const N = rows.length;
  const HERO_LEN = 10;
  const STEP = Math.max(3, (seconds - WEEKLY_CLIPS.INTRO - WEEKLY_CLIPS.TAIL - HERO_LEN) / (N - 1));
  const layout = { ...WEEKLY_CLIPS, N, STEP, HERO_LEN };

  const clips = {};
  const audioUrls = {};
  const picked = [];
  const used = new Set();
  for (const [i, row] of rows.entries()) {
    const rank = i + 1;
    const ch = await choose(row.cands, used);
    if (!ch) throw new Error(`Ses bulunamadı: ${row.title}; sessiz sahneli video üretilmez`);
    used.add(ch.c.trackId);
    if (ch.b) clips[rank] = ch.b;
    if (ch.audio) audioUrls[rank] = ch.audio;
    picked.push(ch);
    console.log(`  ${ch.b ? (ch.b.kind === 'clip' ? 'klip  ' : 'Canvas') : 'kapak '}: #${rank} ${row.title} -> ${ch.c.artist} - ${ch.c.title}`);
  }

  // sanatçı listelerinde alt satır: videoda çalan şarkı
  const subOf = (i) => rows[i].sub ?? `♪ ${picked[i].c.title.replace(/\s*[([].*$/, '').replace(/\s+-\s+(remaster|from|single|radio|20\d\d).*$/i, '')}`;
  const prepared = await prepWeeklyClips({
    entries: rows.map((r, i) => ({ rank: i + 1, trackName: r.title, artists: [{ name: r.sub ?? r.name }], streams: 0, trackUrl: r.thumbUrl })),
    clips,
    audioUrls,
    layout,
    header: { l1: head.l1, l2: head.l2, pill: head.pill },
    describe: (e) => ({ label: rows[e.rank - 1].label, sub: subOf(e.rank - 1), badge: '' }), // label: sıra numarası yerine yıl (yalnız "decade")
  });
  return {
    prepared,
    rows,
    groups: rows.map((r) => ({ name: r.name })),
    picked,
    canvasCount: picked.filter((p) => p.b?.kind === 'canvas').length,
    clipCount: picked.filter((p) => p.b?.kind === 'clip').length,
  };
}

// X (280 karakter) ve TikTok metinleri
export function yearTexts(list, rows) {
  const head = YEAR_LISTS[list];
  // X ağırlıklı sayar: U+1100 üstü karakterler (•, emoji vb.) 2 sayılır; "–" (U+2013) 1 sayılır
  const xLen = (s) => [...s].reduce((n, c) => { const p = c.codePointAt(0); return n + (p <= 0x10ff || (p >= 0x2000 && p <= 0x200d) || (p >= 0x2010 && p <= 0x201f) || (p >= 0x2032 && p <= 0x2037) ? 1 : 2); }, 0);
  const num = (r, i) => (r.label ? `${r.label} –` : `${i + 1}.`);
  const full = (r, i) => `${num(r, i)} ${r.title}${r.sub ? ` · ${r.sub}` : ''}`;
  const short = (r, i) => `${num(r, i)} ${r.title}`;
  const build = (line, tag) => [`🎧 ${head.title}`, '', ...rows.map(line), ...(tag ? ['', head.tagX ?? '#SpotifyWrapped'] : [])].join('\n');
  const x = [build(full, true), build(full, false), build(short, true), build(short, false)].find((t) => xLen(t) <= 280) ?? [`🎧 ${head.title}`, '', ...rows.slice(0, 5).map(short), '', 'Hepsi videoda 👇'].join('\n');
  const tiktok = [`🎧 ${head.title}`, '', ...rows.map(full), '', head.source ?? 'Kaynak: Spotify 2026 Türkiye yıl sonu listeleri.', head.cta ?? 'Senin listende kim var? 👇', head.tagTT ?? '#spotifywrapped #wrapped2026 #türkçemüzik'].join('\n');
  return { x, tiktok };
}
