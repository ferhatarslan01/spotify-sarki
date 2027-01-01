// Video stili anahtari. VIDEO_STYLE=canvas (varsayilan): tek sarkilik olay videolari (yeni cikti, yil donumu, liste hareketleri)
// yeni stille (Zarif) yapilir: Spotify Canvas, yoksa rastgele arka plan videosu; eski sablonlar yedek olarak KULLANILMAZ.
// Liste/duello/ozet videolari eskisi gibi uretilir. VIDEO_STYLE=classic yeni stili kapatir (yalniz eski sablonlar).
export function videoStyle() {
  return process.env.VIDEO_STYLE === 'classic' ? 'classic' : 'canvas';
}

export function canvasStyle() {
  return videoStyle() === 'canvas';
}
