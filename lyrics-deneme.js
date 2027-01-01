import { parseLyrics } from 'lyrics-lib';

const metin = "[00:00.00] Birinci deneme satırı\n[00:05.00] İkinci deneme satırı";

const sonuc = parseLyrics(metin);
console.log(sonuc.synced);
