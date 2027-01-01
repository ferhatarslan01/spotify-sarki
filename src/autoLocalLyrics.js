// ASR only reads user-provided local material. Never fetch audio or lyrics here.
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const exec = promisify(execFile);
const ROOT = fileURLToPath(new URL('../', import.meta.url));
let queue = Promise.resolve();
const pending = new Map();

export function ensureLocalLyrics(name, dir = 'sozler') {
  if (process.env.ASR_AUTO === '0') return Promise.resolve(false);
  const output = resolve(dir);
  const key = join(output, name);
  if (existsSync(`${key}.lrc`)) return Promise.resolve(true);
  if (pending.has(key)) return pending.get(key);
  const audioDir = resolve(process.env.MUSIC_DIR ?? 'muzik');
  const candidates = [
    ...['.mp3', '.wav', '.m4a', '.flac'].map((ext) => join(audioDir, name + ext)),
    join(output, `${name}.audio`),
    join(ROOT, 'videolar', `${name}.mp4`),
    join(ROOT, 'preview', `sarki-${name}.mp4`),
  ];
  const input = candidates.find((p) => existsSync(p));
  if (!input) return Promise.resolve(false);
  const python = process.env.ASR_PYTHON ?? join(ROOT, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  if (!existsSync(python)) {
    console.log('  Yerel ASR ortamı yok; söz yerine bilgi yazıları kullanılacak.');
    return Promise.resolve(false);
  }
  const job = queue.then(async () => {
    try {
      const { stdout } = await exec(python, [join(ROOT, 'tools', 'autoLocalLyrics.py'), input, key], {
        cwd: ROOT, timeout: 5 * 60_000, maxBuffer: 1 << 20,
        env: { ...process.env, HF_HUB_OFFLINE: '1', PYTHONIOENCODING: 'utf-8' },
        windowsHide: true,
      });
      console.log(`  ${stdout.trim()}`);
      return existsSync(`${key}.lrc`);
    } catch (err) {
      console.error(`  Yerel ASR tamamlanamadı; bilgi yazıları kullanılacak (${err.code ?? 'hata'}).`);
      return false;
    }
  });
  queue = job.catch(() => {});
  pending.set(key, job);
  job.finally(() => pending.delete(key));
  return job;
}
