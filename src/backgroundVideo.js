// Spotify videosu (Canvas) yoksa arka plan: kullanicinin sectigi dikey videolardan rastgele biri.
// Dosyalar depoya girmez: bu bilgisayarda videolar/arkaplan/, bulutta GitHub "arkaplan" surumunun (release) ekleri.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const REPO = process.env.GITHUB_REPOSITORY || 'ferhatarslan01/spotify-sarki';

// rastgele bir video (Buffer); liste bossa ya da indirilemezse null
export async function randomBackground() {
  try {
    const names = JSON.parse(await readFile('data/backgrounds.json', 'utf-8'));
    if (!names.length) return null;
    const name = names[Math.floor(Math.random() * names.length)];
    const local = await readFile(join('videolar', 'arkaplan', name)).catch(() => null);
    if (local) return local;
    const res = await fetch(`https://github.com/${REPO}/releases/download/arkaplan/${name}`, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  } catch (err) {
    console.warn(`  Arka plan videosu alinamadi: ${err.message}`);
    return null;
  }
}
