// Sarki adi + sanatci -> Spotify sarki kimligi: web oynaticisinin GIRIS YAPMAMIS ziyaretci aramasi (Premium ve cerez gerekmez).
// UYARI: RESMI DEGIL, Spotify sartlarina aykiri olabilir ve haber vermeden bozulabilir. Her hata null doner; bot yedek yoluna devam eder.
import { randomBytes } from 'node:crypto';
import { totp, totpSecret, UA_WEB } from './spotifyCanvas.js';

const HOME = 'https://open.spotify.com';
const timeout = () => AbortSignal.timeout(30_000);

// arama sorgusunun kimligi web oynaticisinin JS dosyalarindadir (Spotify guncelledikce degisir)
async function searchHash(page) {
  const main = [...page.matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]).find((u) => /\/web-player\.[0-9a-f]+\.js/.test(u));
  if (!main) return null;
  const js = await (await fetch(main, { signal: timeout() })).text();
  const find = (s) => /"searchTracks","query","([0-9a-f]{64})"/.exec(s)?.[1];
  if (find(js)) return find(js);
  // degilse ek parcalarda: {id:ad}[e]||e)+"."+{id:ozet}[e]+".js"
  const m = /(\{[^{}]*\})\)\[(\w)\]\|\|\2\)\+"\."\+\((\{[^{}]*\})\)\[\2\]\+"\.js"/.exec(js);
  if (!m) return null;
  const parse = (x) => Object.fromEntries([...x.matchAll(/(\d+):"([^"]*)"/g)].map((y) => [y[1], y[2]]));
  const names = parse(m[1]);
  const hashes = parse(m[3]);
  const isSearch = (id) => Number(/search/i.test(names[id] ?? ''));
  const base = main.slice(0, main.lastIndexOf('/') + 1);
  for (const id of Object.keys(hashes).sort((a, b) => isSearch(b) - isSearch(a)).slice(0, 40)) {
    const r = await fetch(`${base}${names[id] ?? id}.${hashes[id]}.js`, { signal: timeout() });
    const hash = r.ok && find(await r.text());
    if (hash) return hash;
  }
  return null;
}

async function openSession() {
  const page = await (await fetch(HOME, { headers: { 'User-Agent': UA_WEB }, signal: timeout() })).text();
  const cfg = /<script id="appServerConfig" type="text\/plain">([^<]+)<\/script>/.exec(page)?.[1];
  const clientVersion = JSON.parse(Buffer.from(cfg ?? '', 'base64').toString()).clientVersion;
  const { secret, version } = await totpSecret();
  const code = totp(secret, Date.now());
  const tok = await (
    await fetch(`${HOME}/api/token?reason=init&productType=web-player&totp=${code}&totpVer=${version}&totpServer=${code}`, {
      headers: { 'User-Agent': UA_WEB, Accept: 'application/json', Referer: `${HOME}/`, 'App-Platform': 'WebPlayer' },
      signal: timeout(),
    })
  ).json();
  if (!tok.accessToken) throw new Error('anonim anahtar alinamadi');
  const ct = await (
    await fetch('https://clienttoken.spotify.com/v1/clienttoken', {
      method: 'POST',
      headers: { 'User-Agent': UA_WEB, Accept: 'application/json', 'Content-Type': 'application/json', Origin: HOME },
      body: JSON.stringify({ client_data: { client_version: clientVersion, client_id: tok.clientId, js_sdk_data: { device_brand: 'unknown', device_model: 'unknown', os: 'windows', os_version: 'NT 10.0', device_id: randomBytes(16).toString('hex'), device_type: 'computer' } } }),
      signal: timeout(),
    })
  ).json();
  const clientToken = ct.granted_token?.token;
  const hash = await searchHash(page);
  if (!clientToken || !hash) throw new Error('arama hazirlanamadi');
  return {
    hash,
    headers: { Authorization: `Bearer ${tok.accessToken}`, 'Client-Token': clientToken, 'Spotify-App-Version': clientVersion, 'App-Platform': 'WebPlayer', Referer: `${HOME}/`, Origin: HOME, 'Content-Type': 'application/json', 'User-Agent': UA_WEB },
  };
}

const fold = (s) =>
  String(s ?? '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
const VERSION = /remix|live|canli|akustik|acoustic|speed|slowed|instrumental|enstrumantal|version|v\.\d/i;
const full = (s) => fold(String(s).replace(/[([]\s*(feat|ft|with)\b[^)\]]*[)\]]/gi, '')); // "(Live)" ile " - Live" ayni sayilir
const plain = (s) => fold(String(s).replace(/\(.*?\)|\[.*?\]/g, '').replace(/\s-\s.*$/, ''));

// sira: ad birebir -> (surumsuz adlarda) eklerden arindirilmis ad -> bu adli albumun ilk parcasi. Sanatci her durumda eslesmeli.
export function pickTrack(items, artist, title) {
  const names = String(artist).split(/\s*(?:&|,|\sft\.?\s|\sfeat\.?\s|\sx\s)\s*/i).map(fold).filter(Boolean);
  const own = items.filter((t) => t.artists?.items?.some((a) => names.includes(fold(a.profile?.name))));
  const hit =
    own.find((t) => full(t.name) === full(title)) ??
    (VERSION.test(title) ? undefined : own.find((t) => !VERSION.test(t.name) && plain(t.name) === plain(title))) ??
    own.find((t) => full(t.albumOfTrack?.name) === full(title));
  return hit?.id ?? null;
}

let session = null;
let lastCall = 0;
export async function searchTrackId(artist, title) {
  try {
    session ??= openSession();
    const { hash, headers } = await session;
    const wait = lastCall + 1500 - Date.now(); // sorgular arasi bosluk
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
    const q = new URLSearchParams({
      operationName: 'searchTracks',
      variables: JSON.stringify({ searchTerm: `${artist} ${title}`, offset: 0, limit: 10 }),
      extensions: JSON.stringify({ persistedQuery: { version: 1, sha256Hash: hash } }),
    });
    const res = await fetch(`https://api-partner.spotify.com/pathfinder/v1/query?${q}`, { method: 'POST', body: '', headers, signal: timeout() });
    if (!res.ok) throw new Error(`arama HTTP ${res.status}`);
    const body = await res.json();
    return pickTrack((body.data?.searchV2?.tracksV2?.items ?? []).map((x) => x.item.data), artist, title);
  } catch (err) {
    console.warn(`  Spotify anonim arama basarisiz: ${err.message}`);
    return null;
  }
}
