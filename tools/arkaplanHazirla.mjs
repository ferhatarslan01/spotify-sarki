// Arka plan videolarini hazirlar: node tools/arkaplanHazirla.mjs "<klasor>" [--haric 18,19]
// 720x1280, sessiz, en cok 20 sn -> videolar/arkaplan/ (depoya girmez) ve ad listesi data/backgrounds.json.
// Buluta gonderme: gh release upload arkaplan videolar/arkaplan/*.mp4 --clobber
import { mkdir, readdir, writeFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { run } from '../src/videoAudio.js';

const [source] = process.argv.slice(2);
const i = process.argv.indexOf('--haric');
const skip = new Set(i > 0 ? process.argv[i + 1].split(',') : []);
if (!source) throw new Error('Kullanım: arkaplanHazirla.mjs "<video klasörü>" [--haric 18,19]');

const out = join('videolar', 'arkaplan');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const names = [];
let bytes = 0;
for (const file of (await readdir(source)).filter((f) => f.endsWith('.mp4')).sort()) {
  if (skip.has(file.split('_')[0])) continue;
  await run('ffmpeg', ['-y', '-v', 'error', '-i', join(source, file), '-t', '20', '-an', '-vf', 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280', '-r', '30', '-c:v', 'libx264', '-crf', '26', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, file)]);
  bytes += (await stat(join(out, file))).size;
  names.push(file);
}
await writeFile('data/backgrounds.json', `${JSON.stringify(names, null, 2)}\n`);
console.log(`${names.length} video hazır (${Math.round(bytes / 1e6)} MB)`);
