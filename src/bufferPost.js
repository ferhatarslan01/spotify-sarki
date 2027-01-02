import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { xDirectEnabled, publishX } from './xDirect.js';
import { nextFreeSlot, fmtNY, LOOKAHEAD_H, PRIORITY_LOOKAHEAD_H } from './postSlots.js';

const { BUFFER_API_KEY, BUFFER_CHANNEL_ID } = process.env;

if (!BUFFER_API_KEY || !BUFFER_CHANNEL_ID) {
  console.error('BUFFER_API_KEY / BUFFER_CHANNEL_ID .env dosyasinda eksik.');
  process.exit(1);
}

// Zamanlanmis paylasim: setPublishSchedule(ISO) cagrilirsa bu surecteki TUM Buffer gonderileri o ana zamanlanir (mode: customScheduled),
// aksi halde hemen paylasilir (shareNow). GitHub zamanlayicisi saatlerce gecikebildiginden isler erken calisip hedef saate zamanlar.
let scheduledAt = null;
export function setPublishSchedule(iso) {
  scheduledAt = iso ? new Date(iso).toISOString() : null;
}
export function getPublishSchedule() {
  return scheduledAt;
}
// Gonderi zamani createPost icinde New York saat dilimlerinden (postSlots.js) secilip buraya yazilir.
const modeInput = () => '__MODE__';

// Buffer API limiti dolunca bu calistirmada yeni istek gonderilmez.
let rateLimited = false;
export const bufferRateLimited = () => rateLimited;

// X dogrudan mi gidecek? Zamanlanmis ve "yapay zeka" etiketli gonderiler Buffer'da kalir.
export const postsXDirectly = ({ aiGenerated = false } = {}) => !scheduledAt && !aiGenerated && xDirectEnabled();
const directIds = new Set();
async function direct(items) {
  const result = await publishX(items);
  directIds.add(result.post.id);
  return result;
}

async function graphql(query, variables = {}) {
  if (rateLimited) throw new Error('Buffer API limiti dolu; bu calistirmada yeni istek gonderilmiyor.');
  const res = await fetch('https://api.buffer.com', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${BUFFER_API_KEY}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = await res.json();
  if (json.errors) {
    if (json.errors.some((e) => e.extensions?.code === 'RATE_LIMIT_EXCEEDED')) rateLimited = true;
    throw new Error(`GraphQL hata: ${JSON.stringify(json.errors, null, 2)}`);
  }
  return json.data;
}

const SKIPPED = 'atlandi-bos-saat-yok';
const taken = new Map(); // kanal -> dolu paylasim anlari (calistirma basina bir kez Buffer'dan okunur)
const scheduledIds = new Set();
let lookaheadH = LOOKAHEAD_H;
// Haftalik paylasim betikleri basta cagirir: bu surecteki gonderiler bos saat beklese de atlanmaz.
export function setPriorityPost() {
  lookaheadH = PRIORITY_LOOKAHEAD_H;
}

async function takenTimes(channelId) {
  try {
    const org = await orgId();
    const data = await graphql(
      `
        query Queued($org: OrganizationId!, $channels: [ChannelId!], $since: DateTime!) {
          posts(first: 50, input: { organizationId: $org, filter: { channelIds: $channels, createdAt: { start: $since } } }) {
            edges {
              node {
                status
                dueAt
              }
            }
          }
        }
      `,
      { org, channels: [channelId], since: new Date(Date.now() - 48 * 3600e3).toISOString() }
    );
    const live = data.posts.edges.filter((e) => e.node.dueAt && ['scheduled', 'sending', 'sent'].includes(e.node.status));
    return new Set(live.map((e) => Math.floor(Date.parse(e.node.dueAt) / 60e3) * 60e3));
  } catch (err) {
    console.error(`  Buffer sırası okunamadı: ${err.message.split('\n')[0]}`);
    return new Set();
  }
}

// Gonderiyi siradaki bos saate yazar; bos saat yoksa atlar ve "gitti" gibi doner (tekrar denenmez).
async function createPost(channelId, query, variables) {
  if (!taken.has(channelId)) taken.set(channelId, await takenTimes(channelId));
  const slot = nextFreeSlot(taken.get(channelId), Date.now(), lookaheadH);
  if (slot === null) {
    console.log('  Boş paylaşım saati yok: gönderi atlandı, sonraya bırakılmayacak.');
    return { post: { id: SKIPPED } };
  }
  const data = await graphql(query.replace('__MODE__', `mode: customScheduled dueAt: "${new Date(slot).toISOString()}"`), variables);
  if (!data.createPost.message) {
    taken.get(channelId).add(slot);
    scheduledIds.add(data.createPost.post.id);
    console.log(`  Sıraya alındı: ${fmtNY(slot)} (New York)`);
  }
  return data.createPost;
}

export async function publishPost(text, imageUrl, videoUrl) {
  if (postsXDirectly()) return direct([{ text, imageUrl, videoUrl }]);
  return createPost(
    BUFFER_CHANNEL_ID,
    `
      mutation CreatePost($text: String!, $channelId: ChannelId!, $assets: [AssetInput!]) {
        createPost(
          input: {
            text: $text
            channelId: $channelId
            schedulingType: automatic
            ${modeInput()}
            assets: $assets
          }
        ) {
          ... on PostActionSuccess {
            post {
              id
              text
            }
          }
          ... on MutationError {
            message
          }
        }
      }
    `,
    {
      text,
      channelId: BUFFER_CHANNEL_ID,
      assets: videoUrl ? [{ video: { url: videoUrl } }] : imageUrl ? [{ image: { url: imageUrl } }] : undefined,
    }
  );
}

// TikTok foto gonderisi: 1-10 gorsel + baslik (title) + aciklama (text)
export async function publishTikTokPhoto(channelId, { text, imageUrls, title }) {
  return createPost(
    channelId,
    `
      mutation CreateTikTokPost(
        $text: String!
        $channelId: ChannelId!
        $assets: [AssetInput!]
        $title: String
      ) {
        createPost(
          input: {
            text: $text
            channelId: $channelId
            schedulingType: automatic
            ${modeInput()}
            assets: $assets
            metadata: { tiktok: { title: $title } }
          }
        ) {
          ... on PostActionSuccess {
            post {
              id
              text
            }
          }
          ... on MutationError {
            message
          }
        }
      }
    `,
    {
      text,
      channelId,
      assets: imageUrls.map((url) => ({ image: { url } })),
      title,
    }
  );
}

// TikTok video gonderisi: tek MP4 (herkese acik URL) + aciklama (text)
// aiGenerated: true ise TikTok'ta "AI ile uretildi" etiketi acilir (Buffer metadata.tiktok.isAiGenerated).
// coverMs: kapak (thumbnail) karesinin videodaki konumu, milisaniye (Buffer metadata.thumbnailOffset). Verilmezse TikTok ilk kareyi seçer.
export function tikTokVideoAssets(videoUrl, coverMs = null) {
  const video = { url: videoUrl };
  if (Number.isFinite(coverMs)) video.metadata = { thumbnailOffset: Math.max(0, Math.round(coverMs)) };
  return [{ video }];
}

export async function publishTikTokVideo(channelId, { text, videoUrl, aiGenerated = false, coverMs = null }) {
  return createPost(
    channelId,
    `
      mutation CreateTikTokVideo($text: String!, $channelId: ChannelId!, $assets: [AssetInput!], $ai: Boolean) {
        createPost(
          input: {
            text: $text
            channelId: $channelId
            schedulingType: automatic
            ${modeInput()}
            assets: $assets
            metadata: { tiktok: { isAiGenerated: $ai } }
          }
        ) {
          ... on PostActionSuccess {
            post {
              id
              text
            }
          }
          ... on MutationError {
            message
          }
        }
      }
    `,
    { text, channelId, assets: tikTokVideoAssets(videoUrl, coverMs), ai: Boolean(aiGenerated) }
  );
}

// items: [{ text, imageUrl? }, ...] - ilk eleman kok (root) tweet, digerleri sirayla yanit olarak zincirlenir
// opts.aiGenerated: true ise X'te "yapay zeka ile uretildi" etiketi (metadata.twitter.isAiGenerated); yalnizca true iken gonderilir.
export async function publishThread(items, { aiGenerated = false } = {}) {
  if (postsXDirectly({ aiGenerated })) return direct(items);
  const toAssets = (imageUrl, videoUrl) =>
    videoUrl ? [{ video: { url: videoUrl } }] : imageUrl ? [{ image: { url: imageUrl } }] : [];

  return createPost(
    BUFFER_CHANNEL_ID,
    `
      mutation CreateThread(
        $text: String!
        $channelId: ChannelId!
        $assets: [AssetInput!]
        $meta: PostInputMetaData
      ) {
        createPost(
          input: {
            text: $text
            channelId: $channelId
            schedulingType: automatic
            ${modeInput()}
            assets: $assets
            metadata: $meta
          }
        ) {
          ... on PostActionSuccess {
            post {
              id
              text
            }
          }
          ... on MutationError {
            message
          }
        }
      }
    `,
    {
      text: items[0].text,
      channelId: BUFFER_CHANNEL_ID,
      assets: toAssets(items[0].imageUrl, items[0].videoUrl),
      meta: {
        twitter: {
          thread: items.map((item) => ({ text: item.text, assets: toAssets(item.imageUrl, item.videoUrl) })),
          ...(aiGenerated ? { isAiGenerated: true } : {}),
        },
      },
    }
  );
}

// Gonderi durumu: { status, error } (sending | sent | error ...)
export async function getPostStatus(id) {
  const data = await graphql(
    `query PostStatus($id: PostId!) { post(input: { id: $id }) { id status error { message } } }`,
    { id }
  );
  return data.post;
}

// Gonderi "sending" durumundan cikana kadar en fazla UC kez sorar (her sorgu Buffer kotasindan yer; eskiden 25'e kadar cikiyordu).
// Dogrudan X gonderisi ve zamanlanmis gonderi icin hic sormaz.
export async function waitForPost(id, { delaysMs = [30_000, 45_000, 75_000] } = {}) {
  if (directIds.has(id) || id === SKIPPED) return { id, status: 'sent' };
  if (scheduledAt || scheduledIds.has(id)) return { id, status: 'scheduled' };
  let last = null;
  for (const ms of delaysMs) {
    if (rateLimited) break;
    await new Promise((r) => setTimeout(r, ms));
    try {
      last = await getPostStatus(id);
    } catch {
      continue;
    }
    if (last && !['sending', 'scheduled', 'queued'].includes(last.status)) return last;
  }
  return last;
}

let organizationId = null;
async function orgId() {
  if (!organizationId) {
    const org = await graphql('query Org { account { organizations { id } } }');
    organizationId = org.account.organizations[0]?.id ?? null;
  }
  return organizationId;
}

// Kanalda son `hours` saatte olusturulan (hata/taslak olmayan) gonderi sayisi; sorgu basarisizsa null.
export async function countRecentPosts(channelId, hours = 24) {
  try {
    if (!(await orgId())) return null;
    const since = new Date(Date.now() - hours * 3600e3).toISOString();
    const data = await graphql(
      `
        query RecentPosts($org: OrganizationId!, $channels: [ChannelId!], $since: DateTime!) {
          posts(first: 50, input: { organizationId: $org, filter: { channelIds: $channels, createdAt: { start: $since } } }) {
            edges {
              node {
                status
              }
            }
          }
        }
      `,
      { org: organizationId, channels: [channelId], since }
    );
    return data.posts.edges.filter((e) => ['sent', 'sending', 'scheduled'].includes(e.node.status)).length;
  } catch (err) {
    console.error(`  Buffer gönderi sayısı alınamadı: ${err.message.split('\n')[0]}`);
    return null;
  }
}

function isFailed(post) {
  return Boolean(post && (post.status === 'error' || post.status === 'failed' || post.error));
}

// Metindeki Spotify (URL) satirini ayirir: { main: linksiz metin, link }. URL yoksa link null.
export function splitLink(text) {
  const lines = text.split('\n');
  const idx = lines.findIndex((l) => /^https?:\/\/\S+$/.test(l.trim()));
  if (idx < 0) return { main: text, link: null };
  const main = lines
    .filter((_, i) => i !== idx)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { main, link: lines[idx].trim() };
}

// X'te ana tweet'teki dis link erisimi dusurur: Spotify linki ilk yanita tasinir.
// X_LINK_REPLY=0 ile eski davranis (link ana tweet'te).
export async function publishPostWithVideo(text, imageUrl, videoUrl, { aiGenerated = false } = {}) {
  const { main, link } = process.env.X_LINK_REPLY === '0' ? { main: text, link: null } : splitLink(text);
  if (!link) return publishSingleWithVideo(text, imageUrl, videoUrl);

  const items = [{ text: main, imageUrl, videoUrl }, { text: `🎧 Spotify'da dinle:\n${link}` }];
  const result = await publishThreadWithVideo(items, undefined, { aiGenerated });
  // Thread hic olusmadiysa (Buffer reddetti) eski tek tweet yoluna don; yarim kalan thread'de tekrar atilmaz.
  if (result.message) return publishSingleWithVideo(text, imageUrl, videoUrl);
  return result;
}

async function publishSingleWithVideo(text, imageUrl, videoUrl) {
  if (!videoUrl) return publishPost(text, imageUrl);
  try {
    const result = await publishPost(text, null, videoUrl);
    if (!result.message) {
      const status = await waitForPost(result.post.id);
      if (!isFailed(status)) {
        console.log(`  X video tweeti gönderildi (durum: ${status?.status ?? 'belirsiz'})`);
        return result;
      }
      console.error(`  X video tweeti başarısız (${status?.error?.message ?? status?.status}), görsele düşülüyor.`);
    } else {
      console.error(`  X video tweeti reddedildi (${result.message}), görsele düşülüyor.`);
    }
  } catch (err) {
    console.error(`  X video tweeti hatası (${err.message.split('\n')[0]}), görsele düşülüyor.`);
  }
  return publishPost(text, imageUrl);
}

// Thread'in kokunde video varsa ayni dogrulama/yedek mantigi; fallback: yedek paylasimi yapan fonksiyon.
export async function publishThreadWithVideo(items, fallback, { aiGenerated = false } = {}) {
  if (!items[0]?.videoUrl) return publishThread(items);
  try {
    // etiket yalnizca video denemesinde; gorsele dusulurse (yedek) etiket gonderilmez
    const result = await publishThread(items, { aiGenerated });
    if (!result.message) {
      const status = await waitForPost(result.post.id);
      if (!isFailed(status)) {
        console.log(`  X video thread'i gönderildi (durum: ${status?.status ?? 'belirsiz'})`);
        return result;
      }
      console.error(`  X video thread'i başarısız (${status?.error?.message ?? status?.status}), görsele düşülüyor.`);
    } else {
      console.error(`  X video thread'i reddedildi (${result.message}), görsele düşülüyor.`);
    }
  } catch (err) {
    console.error(`  X video thread hatası (${err.message.split('\n')[0]}), görsele düşülüyor.`);
  }
  return fallback ? fallback() : publishThread(items.map((i) => ({ ...i, videoUrl: undefined })));
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const testImageUrl = process.argv[2];
  const text = `Test paylasimi (gorselli) - bot kurulumu calisiyor ✅ (${new Date().toLocaleTimeString('tr-TR')})`;
  const result = await publishPost(text, testImageUrl);
  console.log(JSON.stringify(result, null, 2));
}
