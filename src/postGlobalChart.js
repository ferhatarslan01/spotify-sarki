import { postWindowOpen } from './postWindow.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { fetchGlobalChart, formatGlobalChartPost, pickFittingTopNGlobal } from './globalChart.js';
import { loadChartState, saveChartState } from './chartState.js';
import { publishPost, publishThreadWithVideo } from './bufferPost.js';
import { generateChartCollage } from './collage.js';
import { pushFile, getRawUrl } from './gitPublish.js';
import { makeChartVideo, makeChartThread, buildChartThreadItems, tiktokChartPostPrepared } from './tiktokVideo.js';
import { tagText } from './artistHandles.js';
import { canvasStyle } from './videoStyle.js';

const STATE_FILE = 'globalChartState.json';

async function main() {
  // Eski sablonlu dunya listesi kapali (VIDEO_STYLE=classic eski davranisi acar).
  if (canvasStyle()) {
    console.log('Eski şablonlu dünya listesi kapalı.');
    return;
  }

  // Paylaşım penceresi (TRT): pencere dışındaysa hiçbir şey paylaşılmaz, durum dosyalarına dokunulmaz.
  if (!postWindowOpen('Dünya listesi')) return;

  const { date, entries } = await fetchGlobalChart();

  if (!date || entries.length === 0) {
    console.error('Chart verisi alinamadi, cikiliyor.');
    process.exitCode = 1;
    return;
  }

  const state = await loadChartState(STATE_FILE);

  if (state.lastPostedDate === date) {
    console.log(`Bugunun global chart'i (${date}) zaten paylasilmis, atlaniyor.`);
    return;
  }

  const topN = pickFittingTopNGlobal(date, entries, 10);
  const text = formatGlobalChartPost(date, entries, 10);
  console.log(text);

  console.log('\nCollage olusturuluyor...');
  const collageBuffer = await generateChartCollage(entries.slice(0, topN));

  const safeDate = date.replace(/\./g, '-');
  const filePath = `public/charts/global-${safeDate}.png`;
  await mkdir('public/charts', { recursive: true });
  await writeFile(filePath, collageBuffer);

  console.log('Collage repoya push ediliyor...');
  pushFile(filePath, `Add global chart collage ${date} [skip ci]`);
  const imageUrl = getRawUrl(filePath);
  console.log('Gorsel URL:', imageUrl);

  console.log('\nPaylasiliyor...');

  // TikTok: dikey Top 5 videosu. X: 5 ayri kare "kapak + oynatici" videosu thread olarak (ilk tweet liste metnini tasir).
  const chartParams = { kind: 'daily-global', header: 'DÜNYA GÜNLÜK SPOTIFY', date, entries };
  // Dikey TikTok videosu sadece TIKTOK_GLOBAL=1 iken uretilir (gereksiz render olmasin).
  // X metni: Top 5 listesi (videolu thread ile ayni); etiketler sigsin diye 5 satirla sinirli.
  const xText = await tagText(
    formatGlobalChartPost(date, entries, 5),
    entries.slice(0, 10).flatMap((e) => e.artists),
    { max: 10 }
  );
  const handle = process.env.TIKTOK_GLOBAL === '1' ? await makeChartVideo(chartParams) : null;
  const thread = await makeChartThread(chartParams);
  const result = thread
    ? await publishThreadWithVideo(await buildChartThreadItems(thread, xText, chartParams.kind), () => publishPost(xText, imageUrl))
    : await publishPost(xText, imageUrl);
  if (result.message) {
    console.error(`Buffer hatasi: ${result.message}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Paylasildi (post id: ${result.post.id})`);
  // Hesap yeni oldugu icin dunya listesi videosu varsayilan olarak kapali (TIKTOK_GLOBAL=1 ile acilir).
  if (process.env.TIKTOK_GLOBAL === '1') {
    await tiktokChartPostPrepared(handle, chartParams);
  }
  await saveChartState({ lastPostedDate: date }, STATE_FILE);
}

main();
