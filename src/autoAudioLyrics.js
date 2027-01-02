// Transcribe an already-prepared local WAV. This module never downloads music.
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const exec = promisify(execFile);
let queue = Promise.resolve();

export async function transcribePreparedAudio(wav, seconds) {
  if (process.env.ASR_AUTO === '0') return null;
  const python = process.env.ASR_PYTHON ?? join(ROOT, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  if (!existsSync(python)) return null;
  const key = createHash('sha256').update(await readFile(wav)).update('large-v3-prepared-v1').digest('hex');
  const cacheDir = join(ROOT, 'preview', 'asr-cache');
  const output = join(cacheDir, `${key}.json`);
  const job = queue.then(async () => {
    try {
      await mkdir(cacheDir, { recursive: true });
      if (!existsSync(output)) {
        await exec(python, [join(ROOT, 'tools', 'transcribePreparedAudio.py'), wav, output], {
          cwd: ROOT, timeout: 5 * 60_000, maxBuffer: 1 << 20, windowsHide: true,
          env: { ...process.env, HF_HUB_OFFLINE: '1', PYTHONIOENCODING: 'utf-8' },
        });
      }
      const result = JSON.parse(await readFile(output, 'utf8'));
      if (result.blocked) {
        console.log('  Otomatik söz sonucu elendi; bilgi yazıları kullanılacak.');
        return null;
      }
      const lines = (result.lines ?? []).filter((l) =>
        typeof l.text === 'string' && l.text.trim() && Number.isFinite(l.t) && Number.isFinite(l.end) && l.t >= 0 && l.t < seconds && l.end > l.t
      ).map((l) => ({ ...l, end: Math.min(l.end, seconds) }));
      console.log(`  Ses kesitinden otomatik altyazı: ${lines.length} satır.`);
      return lines.length ? lines : null;
    } catch (err) {
      console.warn(`  ASR kullanılamadı (${err.code ?? 'hata'}); bilgi yazıları kullanılacak.`);
      return null;
    }
  });
  queue = job.catch(() => {});
  return job;
}
