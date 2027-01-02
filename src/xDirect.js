// X'e Buffer'siz, dogrudan resmi X API ile paylasim. YALNIZCA X_DIRECT=1 ve dort TWITTER_* anahtari tanimliyken devreye girer.
// X API ucretlidir (docs.x.com, Ocak 2027): gonderi 0,015 $, icinde baglanti olan gonderi 0,20 $.
// Bu yuzden baglanti satirlari varsayilan olarak atilir (X_DIRECT_LINK=1 ile kalir). TikTok bu yoldan gitmez (Buffer'da kalir).
import { TwitterApi } from 'twitter-api-v2';

const KEYS = ['TWITTER_API_KEY', 'TWITTER_API_SECRET', 'TWITTER_ACCESS_TOKEN', 'TWITTER_ACCESS_SECRET'];
const URL_LINE = /^\s*https?:\/\/\S+\s*$/;

export function xDirectEnabled(env = process.env) {
  return env.X_DIRECT === '1' && KEYS.every((k) => env[k]);
}

let client = null;
export function setXClient(fake) {
  client = fake; // testler icin
}
function api() {
  client ??= new TwitterApi({
    appKey: process.env.TWITTER_API_KEY,
    appSecret: process.env.TWITTER_API_SECRET,
    accessToken: process.env.TWITTER_ACCESS_TOKEN,
    accessSecret: process.env.TWITTER_ACCESS_SECRET,
  }).v2;
  return client;
}

const describe = (err) => err.data?.detail || err.data?.title || err.message;

// Baglanti satirlarini atar; yalnizca baglanti icin var olan yanitlar tamamen dusurulur.
export function withoutLinks(items) {
  return items.flatMap((item, i) => {
    const lines = item.text.split('\n');
    const kept = lines.filter((l) => !URL_LINE.test(l));
    if (kept.length === lines.length) return [item];
    const text = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (i > 0 && !item.imageUrl && !item.videoUrl && (!text || text.endsWith(':'))) return [];
    return [{ ...item, text }];
  });
}

async function payloadFor({ imageUrl, videoUrl }) {
  const url = videoUrl || imageUrl;
  if (!url) return {};
  const res = await fetch(url);
  if (!res.ok) throw new Error(`medya okunamadi (HTTP ${res.status})`);
  const type = videoUrl ? 'video/mp4' : /\.png($|\?)/i.test(url) ? 'image/png' : /\.webp($|\?)/i.test(url) ? 'image/webp' : 'image/jpeg';
  const id = await api().uploadMedia(Buffer.from(await res.arrayBuffer()), { media_type: type });
  return { media: { media_ids: [id] } };
}

// items: [{ text, imageUrl?, videoUrl? }] - ilk eleman ana gonderi, digerleri sirayla yanit.
// Ana gonderi olusmazsa hata firlatir; yanitlardan biri olusmazsa ana gonderi tekrar atilmaz.
export async function publishX(items) {
  const list = process.env.X_DIRECT_LINK === '1' ? items : withoutLinks(items);
  let rootId = null;
  let lastId = null;
  for (const item of list) {
    try {
      const payload = await payloadFor(item);
      if (lastId) payload.reply = { in_reply_to_tweet_id: lastId };
      const { data } = await api().tweet(item.text, payload);
      lastId = data.id;
      rootId ??= data.id;
    } catch (err) {
      if (!rootId) throw new Error(`X hata: ${describe(err)}`);
      console.error(`  X yaniti gonderilemedi (${describe(err)}); ana gonderi yayinda, tekrar atilmiyor.`);
      break;
    }
  }
  console.log(`  X'e dogrudan gonderildi (id: ${rootId})`);
  return { post: { id: rootId } };
}
