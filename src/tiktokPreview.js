// Onizleme: gercek verilerle her Remotion sablonundan bir ornek video uretir, HICBIR YERDE PAYLASMAZ.
// Kullanim: node src/tiktokPreview.js [cikti_klasoru] [--only anniv,nr,nr-fragman,nr-bulten,nr-kilit,nr-neon,nr-kaset,nr-tahmin,nr-radyo,nr-mesaj,rv-terminal,rv-yayin,rv-kart,rv-roket,rv-transfer,rv-radar,wk-countdown,wk-rapor,wk-clips,new-clips,zirve,gta,cs,ser-uzi,dy-podyum,dy-gazete,dy-galeri,era70,era80,era90,era2000,era2010,era2020,era-son10,era-son10b,era-hatira,rise,new,top10,board,digest,duel]
import { mkdir, writeFile } from 'node:fs/promises';
import { fetchDailyChart, getTrackThumbnail, formatStreams } from './dailyChart.js';
import { findPreview, prepCanvasEventVideo } from './tiktokVideo.js';
import { fetchBackdrop } from './backdrop.js';
import { loadSeries, prepareArtistVideo, findSongAudio } from './artistSeries.js';
import { loadReleaseLog, prepareNewReleasesVideo } from './newReleasesClips.js';
import { prepNewRelease, prepAnniversary, prepRankRise, prepTopBoard, prepCoverPlayer, prepDuel, prepAnniversaryAuto, prepNewReleaseVariant, NR_TEMPLATES, prepRiseVariant, RISE_TEMPLATES, prepWeeklyVariant, WEEKLY_TEMPLATES, prepDailyVariant, DAILY_TEMPLATES, prepWeeklyClips, WEEKLY_CLIPS } from './videoPrep.js';
import { fetchWeeklyChart } from './weeklyChart.js';
import { pickDuelPair } from './duelPick.js';
import { prepZirve } from './zirveGece.js';
import { prepGta } from './gtaCompare.js';
import { renderPrepared } from './remotionRender.js';

const args = process.argv.slice(2);
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? args[onlyIdx + 1].split(',') : null;
const outDir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--only') ?? 'preview';
const want = (n) => !only || only.includes(n);

async function buf(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`indirilemedi: ${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

const names = (e) => e.artists.map((a) => a.name).join(' & ');

async function trackInput(e) {
  const pv = await findPreview(e.artists[0].name, e.trackName);
  if (!pv) throw new Error(`onizleme yok: ${e.trackName}`);
  return {
    artist: names(e),
    title: e.trackName,
    cover: await buf(await getTrackThumbnail(e.trackUrl)),
    audioUrl: pv.url,
  };
}

const today = () => {
  const n = new Date();
  return `${String(n.getDate()).padStart(2, '0')}.${String(n.getMonth() + 1).padStart(2, '0')}.${n.getFullYear()}`;
};

async function main() {
  await mkdir(outDir, { recursive: true });
  const { date, entries } = await fetchDailyChart();
  const jobs = [];

  if (want('new')) {
    jobs.push(['yeni-sarki', async () => prepNewRelease({ ...(await trackInput(entries[3])), dateText: today() })]);
  }
  if (want('player')) {
    jobs.push(['kare-oynatici', async () => prepCoverPlayer(await trackInput(entries[3]))]);
  }
  if (want('top10')) {
    jobs.push([
      'top10-giris',
      async () =>
        prepNewRelease({
          ...(await trackInput(entries[8])),
          dateText: 'Türkiye günlük listesi',
          pill: `İLK KEZ TOP 10 · #${entries[8].rank}`,
          loadingLabel: 'TOP 10 YÜKLENİYOR',
          radarLabel: 'TÜRKİYE · TOP 10 RADARI',
        }),
    ]);
  }
  if (want('anniv')) {
    jobs.push([
      'yildonumu',
      async () => {
        const r = await (await fetch('https://itunes.apple.com/search?term=Duman+Her+%C5%9Eeyi+Yak&country=TR&entity=song&limit=5')).json();
        const s = r.results.find((x) => x.trackName === 'Her Şeyi Yak' && x.artistName === 'Duman');
        return prepAnniversary({
          artist: s.artistName,
          title: s.trackName,
          releaseDate: s.releaseDate.slice(0, 10),
          cover: await buf(s.artworkUrl100.replace('100x100bb', '600x600bb')),
          audioUrl: s.previewUrl,
        });
      },
    ]);
  }
  if (want('rise')) {
    jobs.push([
      'yukselis',
      async () => {
        const featured =
          [...entries].filter((e) => typeof e.positionChange === 'number' && e.positionChange > 0).sort((a, b) => b.positionChange - a.positionChange)[0] ??
          null;
        if (!featured) throw new Error('bugun yukselen sarki yok');
        const pv = await findPreview(featured.artists[0].name, featured.trackName);
        return prepRankRise({ entries, featured, date, audioUrl: pv.url });
      },
    ]);
  }
  if (want('board')) {
    jobs.push([
      'top5',
      async () => {
        const items = [];
        for (const e of entries.slice(0, 5)) {
          const ti = await trackInput(e);
          items.push({ rank: e.rank, title: ti.title, artist: ti.artist, streams: formatStreams(e.streams), change: e.positionChange ?? null, cover: ti.cover, audioUrl: ti.audioUrl });
        }
        const [dd, mm, yyyy] = date.split('.');
        return prepTopBoard({
          items,
          header: {
            hookTop: '1 NUMARAYI',
            hookBottom: 'TAHMİN ET',
            midTop: 'TÜRKİYE GÜNLÜK',
            midBottom: `TOP 5 · ${dd}.${mm}.${yyyy.slice(2)}`,
            heroTop: 'ZİRVEDE BUGÜN',
            closeTop: 'YARIN YENİ LİSTE',
            closeBottom: '@YENISARKILARIM',
          },
          heroLabel: 'ZİRVE · BİRİNCİ SIRA',
          date,
          dateShort: `${dd}.${mm}.${yyyy.slice(2)}`,
        });
      },
    ]);
  }
  // Spotify arka videosu (Canvas) stili, tek sarkilik olay videosu: --only cs (2 ornek: liste hareketi + yeni cikti)
  if (want('cs')) {
    const used = new Set();
    const sample = async (build) => {
      for (const e of entries.slice(0, 40)) {
        if (used.has(e.trackId)) continue;
        const r = await prepCanvasEventVideo(build(e));
        if (r) {
          used.add(e.trackId);
          console.log(`  ${names(e)} - ${e.trackName} (${r.visual} + ${r.source})`);
          return r.prepared;
        }
      }
      throw new Error('Canvas bulunan sarki yok');
    };
    const base = (e) => ({ artist: names(e), title: e.trackName, subtitle: names(e), trackUrl: e.trackUrl });
    jobs.push(['canvas-yukselis', () => sample((e) => ({ ...base(e), kind: 'trend-jump', label: 'SIRA ATLADI', headline: `+${Math.abs(Number(e.positionChange)) || 3} SIRA`, coverUrl: undefined }))]);
    jobs.push(['canvas-yeni-cikti', () => sample((e) => ({ ...base(e), kind: 'release', label: 'YENİ ŞARKI', subtitle: today(), headline: names(e), trackUrl: undefined }))]); // linksiz: arama da sinanir
  }
  // "GTA 5 -> GTA 6": en cok dinlenen 5 rapcinin eski/yeni fotografi (gta-foto/ klasoru); eksik foto yerine kapak + "ORNEK FOTO": --only gta
  if (want('gta')) {
    jobs.push([
      'gta5-gta6',
      async () => {
        const r = await prepGta();
        console.log(`  kworb guncelleme: ${r.updated}`);
        for (const it of [...r.items].reverse()) console.log(`  #${it.rank} ${it.name}: ${it.streamsText}, ${it.totalText} (kullanilan sarki: ${it.topSong})`);
        if (r.missing.length) console.log(`  eksik foto (kapakla gosterilir): ${r.missing.join(', ')}`);
        return r.prepared;
      },
    ]);
  }
  // "Zirveye Bir Gece Kala" (24 sn, senaryolu): --only zirve; paylasim paketi preview/zirve-paket.txt
  if (want('zirve')) {
    jobs.push([
      'zirve-bir-gece-kala',
      async () => {
        const r = await prepZirve({ entries, date });
        if (!r) throw new Error('zirve cifti bulunamadi');
        console.log(`  A=#${r.pair.a.rank} ${names(r.pair.a)} - ${r.pair.a.trackName} (${r.pair.a.streams}) | B=#${r.pair.b.rank} ${names(r.pair.b)} - ${r.pair.b.trackName} (${r.pair.b.streams})`);
        console.log(`  fark ${r.pair.gapNow}, onceki liste farki ${r.pair.gapPrev}, kapanan ${r.pair.closed}; en hizli yukselen=${r.pair.fastest}, yarin degisebilir=${r.pair.tomorrow}`);
        for (const v of r.voice) console.log(`  ses ${v.start.toFixed(2)}-${v.end.toFixed(2)} (x${v.tempo}): ${v.text}`);
        await writeFile(`${outDir}/zirve-paket.txt`, r.pack, 'utf8');
        return r.prepared;
      },
    ]);
  }
  if (want('duel')) {
    jobs.push([
      'duello',
      async () => {
        const pair = pickDuelPair(entries, { seed: Number(date.replace(/\D/g, '')) });
        if (!pair) throw new Error('duello cifti bulunamadi');
        console.log(`  duello: A=${names(pair.a)} (#${pair.a.rank}) vs B=${names(pair.b)} (#${pair.b.rank}), fark %${(pair.gap * 100).toFixed(1)}`);
        const [dd, mm, yyyy] = date.split('.');
        const side = async (e) => ({ ...(await trackInput(e)), rank: e.rank, streams: e.streams });
        return prepDuel({ a: await side(pair.a), b: await side(pair.b), dateShort: `${dd}.${mm}.${yyyy.slice(2)}` });
      },
    ]);
  }
  // "Yeni cikti" sablon ailesi: --only nr (hepsi) ya da nr-fragman gibi tek tek
  for (const name of Object.keys(NR_TEMPLATES)) {
    if (!want('nr') && !want(`nr-${name}`)) continue;
    jobs.push([
      `yeni-${name}`,
      async () => prepNewReleaseVariant(name, { ...(await trackInput(entries[5])), dateText: today() }),
    ]);
  }
  // Gunluk Top 5 sablon ailesi: --only dy (hepsi) ya da dy-podyum / dy-gazete / dy-galeri
  for (const name of Object.keys(DAILY_TEMPLATES)) {
    if (!want('dy') && !want(`dy-${name}`)) continue;
    jobs.push([
      `gunluk-${name}`,
      async () => {
        const audioUrls = {};
        for (const e of entries.slice(0, 5)) audioUrls[e.rank] = (await findPreview(e.artists[0].name, e.trackName))?.url ?? null;
        return prepDailyVariant(name, { entries, date, audioUrls });
      },
    ]);
  }
  // Haftalik liste sablon ailesi: --only wk (hepsi) ya da wk-countdown / wk-rapor
  for (const name of Object.keys(WEEKLY_TEMPLATES)) {
    if (!want('wk') && !want(`wk-${name}`)) continue;
    jobs.push([
      `haftalik-${name}`,
      async () => {
        const { date: wdate, entries: wentries } = await fetchWeeklyChart();
        const pv = await findPreview(wentries[0].artists[0].name, wentries[0].trackName);
        return prepWeeklyVariant(name, { entries: wentries, date: wdate, audioUrl: pv?.url ?? null });
      },
    ]);
  }
  // Bu hafta cikan yeni sarkilar, klipli liste (Canvas -> klip -> kapak): --only new-clips
  if (want('new-clips')) {
    jobs.push([
      'yeni-cikanlar-klipli',
      async () => {
        const r = await prepareNewReleasesVideo(await loadReleaseLog());
        if (!r) throw new Error('yeterli yeni yayin yok');
        console.log(`  ${r.picked.length} sarki: ${r.clipCount} resmi klip, ${r.canvasCount} Canvas`);
        return r.prepared;
      },
    ]);
  }
  // Sanatci serisi (tek seferlik, klipli liste): --only ser-uzi, ser-blok3, ... (ser = hepsi)
  for (const artist of await loadSeries()) {
    if (!want('ser') && !want(`ser-${artist.key}`)) continue;
    jobs.push([`seri-${artist.key}`, async () => (await prepareArtistVideo(artist)).prepared]);
  }
  // Haftalik liste, arkada ORIJINAL KLIPLER (iTunes resmi klip onizlemeleri): --only wk-clips
  if (want('wk-clips')) {
    jobs.push([
      'haftalik-klipli',
      async () => {
        const { date: wdate, entries: wentries } = await fetchWeeklyChart();
        const clips = {};
        const audioUrls = {};
        for (const e of wentries.slice(0, WEEKLY_CLIPS.N)) {
          const c = await fetchBackdrop(e.artists[0].name, e.trackName, e.trackId);
          if (c) {
            clips[e.rank] = c;
            console.log(`  ${c.kind === 'clip' ? 'klip' : 'Canvas'}: #${e.rank} ${e.artists[0].name} - ${e.trackName}`);
          } else {
            console.log(`  arka plan YOK: #${e.rank} ${e.artists[0].name} - ${e.trackName} (kapak + onizleme)`);
          }
          if (!c || c.kind === 'canvas') audioUrls[e.rank] = await findSongAudio(e.artists[0].name, e.trackName);
        }
        return prepWeeklyClips({ entries: wentries, date: wdate, clips, audioUrls });
      },
    ]);
  }
  // "Yukselen sarki" sablon ailesi: --only rv (hepsi) ya da rv-terminal gibi tek tek
  for (const name of Object.keys(RISE_TEMPLATES)) {
    if (!want('rv') && !want(`rv-${name}`)) continue;
    jobs.push([
      `yukselis-${name}`,
      async () => {
        const featured =
          [...entries].filter((e) => typeof e.positionChange === 'number' && e.positionChange > 0).sort((a, b) => b.positionChange - a.positionChange)[0] ?? null;
        if (!featured) throw new Error('bugun yukselen sarki yok');
        const pv = await findPreview(featured.artists[0].name, featured.trackName);
        return prepRiseVariant(name, { entries, featured, date, audioUrl: pv.url });
      },
    ]);
  }
  // Donem girisli yil donumu onizlemeleri: era90 (1990-1999) ve era2000 (2000-2009); klipleri hazir olan donemler calisir.
  const ERA_PREVIEWS = [
    {
      key: 'era-son10',
      name: 'yildonumu-son10yil',
      decade: /^20(1[6-9]|2[0-5])/, // son 10 yilin girisi (2010'lar girisiyle donusumlu); onizlemede yalnizca yeni giris zorlanir
      recent: '2020s', // onizlemede zorlanan son 10 yil girisi
      queries: ['Mabel Matiz Karmasik', 'Motive Akila', 'Poizi bi kahve yaptim', 'BLOK3 Sebebi Yar', 'Eypio Omrum', 'manifest Tralala', 'Model Mey', 'Murat Boz Janti'],
    },
    {
      key: 'era-son10b',
      name: 'yildonumu-son10yil-b',
      decade: /^20(1[6-9]|2[0-5])/,
      recent: '2020sb',
      queries: ['Mabel Matiz Karmasik', 'Motive Akila', 'Poizi bi kahve yaptim', 'BLOK3 Sebebi Yar', 'Eypio Omrum', 'manifest Tralala', 'Model Mey', 'Murat Boz Janti'],
    },
    {
      key: 'era-hatira',
      name: 'yildonumu-2006-2016-hatira',
      decade: /^20(0[6-9]|1[0-6])/,
      recent: 'memory',
      queries: ['Hadise Dum Tek Tek', 'Gulsen Be Adam', 'Murat Boz Janti', 'Tarkan Hepsi Senin Mi', 'Mabel Matiz Karmasik', 'Sila Yaz Bitmeden', 'Kenan Dogulu Yaparim Bilirsin', 'Mustafa Ceceli Sevdim Seni', 'Gokhan Ozen Bu Gece', 'Sezen Aksu Gulumse'],
    },
    {
      key: 'era2020',
      name: 'yildonumu-2020ler',
      decade: /^202[0-5]/, // en az 1 yil once cikmis olmali (yil donumu)
      queries: ['manifest Tralala', 'Motive Akila', 'Poizi bi kahve yaptim', 'BLOK3 Sebebi Yar', 'Eypio Omrum', 'Mabel Matiz A Canim', 'Model Mey'],
    },
    {
      key: 'era70',
      name: 'yildonumu-70ler',
      decade: /^19[0-7]\d/,
      queries: ['Baris Manco Daglar Daglar', 'Cem Karaca Tamirci Ustasi', 'Erkin Koray Fuzz Cemberi', 'Selda Bagcan Ince Ince Bir Kar Yagar', 'Baris Manco Sari Cizmeli Mehmet Aga', 'Neset Ertas Kul Olmaktan'],
    },
    {
      key: 'era80',
      name: 'yildonumu-80ler',
      decade: /^198\d/,
      queries: ['Baris Manco Gul Pembe', 'Sezen Aksu Hadi Bakalim', 'MFO Ele Gune Karsi Yapayalniz', 'Ajda Pekkan Yakar Gecerim', 'Cem Karaca Resimdeki Gozyaslari', 'Ibrahim Tatlises', 'Ferdi Tayfur Huzurum Kalmadi', 'Baris Manco Can Bedenden Cikmayinca', 'Sezen Aksu Gulumse'],
    },
    {
      key: 'era90',
      name: 'yildonumu-90lar',
      decade: /^199\d/,
      queries: ['Tarkan Simarik', 'MFO Ali Desidero', 'Sezen Aksu Gulumse', 'Mustafa Sandal Jest Oyna', 'Ajda Pekkan Bambaska Biri', 'Kenan Dogulu Yaparim Bilirsin'],
    },
    {
      key: 'era2010',
      name: 'yildonumu-2010lar',
      decade: /^201\d/,
      queries: ['Hadise Ask Kac Beden Giyer', 'Murat Boz Janti', 'Mabel Matiz Karmasik', 'Sila Yaz Bitmeden', 'Gripin Kafamda Deli Sorular', 'Mor ve Otesi Sonsuza Dek', 'Kenan Dogulu Yaparim Bilirsin', 'Yalin Sorma', 'Ceza Suspus', 'Sezen Aksu Gulumse'],
    },
    {
      key: 'era2000',
      name: 'yildonumu-2000ler',
      decade: /^200\d/,
      queries: ['Tarkan Kuzu Kuzu', 'Hakan Peker Karam', 'Mustafa Sandal Araba', 'Sertab Erener Everyway That I Can', 'Gulsen Be Adam', 'Teoman Papatya', 'Mor ve Otesi Daglari Delelim', 'Duman Her Seyi Yak'],
    },
  ];
  for (const era of ERA_PREVIEWS) {
    if (!want(era.key)) continue;
    process.env.ERA_INTROS = '1'; // onizlemede donem girisi her zaman acik
    // onizleme tek bir giris turunu gosterir: son 10 yil anahtari yeni girisi, digerleri (2010'lar dahil) eski davranisi
    jobs.push([
      era.name,
      async () => {
        process.env.ERA_RECENT = era.recent ?? '0';
        // O donemde cikmis bir sarki bul (iTunes surumleri yeniden yayin tarihi gosterebilir; donem tarihli olani sec)
        for (const q of era.queries) {
          const r = await (await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=TR&entity=song&limit=10`)).json();
          const s = r.results.find((x) => x.previewUrl && era.decade.test(x.releaseDate ?? ''));
          if (s) {
            console.log(`  ${era.key}: ${s.artistName} - ${s.trackName} (${s.releaseDate.slice(0, 10)})`);
            return prepAnniversaryAuto({
              artist: s.artistName,
              title: s.trackName,
              releaseDate: s.releaseDate.slice(0, 10),
              cover: await buf(s.artworkUrl100.replace('100x100bb', '600x600bb')),
              audioUrl: s.previewUrl,
            });
          }
        }
        throw new Error('Donem tarihli onizlemeli sarki bulunamadi');
      },
    ]);
  }
  if (want('digest')) {
    jobs.push([
      'haftalik-ozet',
      async () => {
        const items = [];
        for (const [i, e] of entries.slice(5, 9).entries()) {
          const ti = await trackInput(e);
          items.push({ rank: i + 1, title: ti.title, artist: ti.artist, streams: `0${i + 6}.10`, change: null, cover: ti.cover, audioUrl: ti.audioUrl });
        }
        return prepTopBoard({
          items,
          header: {
            hookTop: 'BU HAFTA KİM',
            hookBottom: 'ŞARKI ÇIKARDI?',
            midTop: 'HAFTANIN',
            midBottom: 'YENİ ŞARKILARI',
            heroTop: 'SON ÇIKAN',
            closeTop: 'PAZAR GECELERİ',
            closeBottom: '@YENISARKILARIM',
          },
          heroLabel: 'SON ÇIKAN',
          date: today(),
          dateShort: today().slice(0, 5),
        });
      },
    ]);
  }

  for (const [name, make] of jobs) {
    const t0 = Date.now();
    try {
      const prepared = await make();
      const video = await renderPrepared(prepared);
      await writeFile(`${outDir}/${name}.mp4`, video);
      console.log(`${name}: tamam (${Math.round((Date.now() - t0) / 1000)} sn, ${(video.length / 1024).toFixed(0)} KB)`);
    } catch (err) {
      console.error(`${name}: HATA ${err.message}`);
      process.exitCode = 1;
    }
  }
}

main();
