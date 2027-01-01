// Yeni paylasim stili: video (Spotify Canvas ya da kullanicinin verdigi video) + zamanli soz satirlari + sol altta bilgi.
// SOZLER: internetten cekilmez, uretilmez. Yalnizca kullanicinin koydugu .lrc dosyasindan okunur (zamanlar ses kesitinin basina gore).
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { run, FPS, fetchBuf, hueOf } from './videoAudio.js';

// "[00:04.20] satir" biciminde LRC; bos satir onceki satiri bitirir. [{ t, end, text }]
export function parseLrc(text, duration) {
  const rows = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const m = /^\s*\[(\d{1,2}):(\d{2}(?:[.:]\d{1,3})?)\]\s*(.*)$/.exec(raw);
    if (m) rows.push({ t: Number(m[1]) * 60 + Number(m[2].replace(':', '.')), text: m[3].trim() });
  }
  rows.sort((a, b) => a.t - b.t);
  return rows
    .map((r, i) => ({ t: r.t, end: Math.min(rows[i + 1]?.t ?? r.t + 5, duration), text: r.text }))
    .filter((r) => r.text && r.t < duration && r.end > r.t);
}

// video: Buffer (dikeye kirpilir ve sureye dongulenir); audioUrl: ses (ya da audio: Buffer)
export async function prepLyricsSong({ video, audioUrl, audio, audioStart = 0, title, artist, badge, lines = [], style = 'sade', seconds = 20 }) {
  const dir = await mkdtemp(join(tmpdir(), 'cl-'));
  try {
    const src = join(dir, 'in.mp4');
    const loop = join(dir, 'loop.mp4');
    await writeFile(src, video);
    await run('ffmpeg', ['-y', '-v', 'error', '-stream_loop', '-1', '-i', src, '-t', String(seconds + 0.5), '-vf', `fps=${FPS},scale=1080:1920:flags=lanczos:force_original_aspect_ratio=increase,crop=1080:1920,unsharp=5:5:0.5:5:5:0.0`, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '14', '-preset', 'medium', loop]);

    // vurgu rengi videonun kendisinden
    const frame = join(dir, 'frame.jpg');
    await run('ffmpeg', ['-y', '-v', 'error', '-ss', '1', '-i', loop, '-frames:v', '1', frame]);

    const aud = join(dir, 'aud.bin');
    await writeFile(aud, audio ?? (await fetchBuf(audioUrl)));
    const wav = join(dir, 'aud.wav');
    await run('ffmpeg', ['-y', '-v', 'error', '-i', aud, '-af', `atrim=start=${audioStart}:duration=${seconds},asetpts=PTS-STARTPTS,loudnorm=I=-15:TP=-1.5:LRA=9,aformat=sample_rates=44100:channel_layouts=stereo,afade=t=in:d=0.12,afade=t=out:st=${(seconds - 0.9).toFixed(2)}:d=0.9`, '-ar', '44100', '-ac', '2', wav]);

    return {
      composition: 'CanvasLyrics',
      dataKey: 'cl',
      crf: 18,
      jpegQuality: 95,
      imageFormat: 'png',
      data: { fps: FPS, durationSeconds: seconds, title, artist, hue: await hueOf(sharp, await readFile(frame)), style, badge, lines },
      assets: [
        { name: 'cl-video.mp4', buffer: await readFile(loop) },
        { name: 'cl-audio.wav', buffer: await readFile(wav) },
      ],
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
