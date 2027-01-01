import { getLyrics } from 'lyrics-lib';

const [artist, title] = process.argv.slice(2);

if (!artist || !title) {
  console.log('Kullanım: node soz-ara.js "Sanatçı" "Şarkı"');
  process.exit(1);
}

try {
  const sozler = await getLyrics({ artist, title });
  console.log(sozler ?? 'Şarkı sözleri bulunamadı.');
} catch (hata) {
  console.error('Arama hatası:', hata.message);
}
