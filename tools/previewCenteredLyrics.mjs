// Local-only preview using an existing user-provided silent background and audio.
import { readFile, writeFile } from 'node:fs/promises';
import { prepLyricsSong, loadLyrics } from '../src/lyricsSong.js';
import { renderPrepared } from '../src/remotionRender.js';

const [artist, title, background, output = 'preview/ortali-altyazi-onizleme.mp4'] = process.argv.slice(2);
if (!artist || !title || !background) throw new Error('Kullanım: node tools/previewCenteredLyrics.mjs "Sanatçı" "Şarkı" "yerel-arka-plan.mp4" [çıktı.mp4]');
const lyrics = await loadLyrics(artist, title);
if (!lyrics?.audio) throw new Error('Yerel deneme sesi yok.');
const video = await readFile(background);
const prepared = await prepLyricsSong({ video, audio: lyrics.audio, audioStart: 0,
  title, artist, badge: { big: 'ŞARKININ İÇİNDE', small: 'Otomatik altyazı · önizleme' },
  lines: lyrics.lines, seconds: 15, style: 'zarif' });
await writeFile(output, await renderPrepared(prepared));
console.log(output);
