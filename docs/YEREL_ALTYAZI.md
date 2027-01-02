# Yerel otomatik altyazı

Tek şarkılık CanvasLyrics paylaşımlarında sözler videonun ortasında, Lora italik yazı tipiyle gösterilir.

`loadLyrics(artist, title)` önce `sozler/Sanatçı - Şarkı.lrc` dosyasını okur. Dosya yoksa sağlanan yerel ses/video üzerinde large-v3 ASR çalıştırır. Şarkı veya söz indirmez. Ses dosyası ve model çıktıları dış servise gönderilmez.

Yerel kaynaklar: `muzik/Sanatçı - Şarkı.mp3` (`wav`, `m4a`, `flac` da desteklenir), `sozler/Sanatçı - Şarkı.audio`, `videolar/Sanatçı - Şarkı.mp4`, `preview/sarki-Sanatçı - Şarkı.mp4`. Dosya adlarındaki Windows için geçersiz karakterler `songFileName` ile çıkarılır.

ASR sonucu ve tam aynı ses kesiti `sozler/` içine LRC ve `.audio` olarak kaydedilir. Önceden var olan sözler ve sesler korunur. Anlamsız altyazı ifadeleri, boş sonuç veya yüksek oranda düşük güvenli kelime bulunursa söz kullanılmaz; mevcut bilgi yazılarıyla devam edilir. Bu kontroller doğruluk garantisi vermez.

## Kurulum

Python 3.10+, FFmpeg ve yaklaşık 3 GB model alanı gerekir:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r tools/requirements-asr.txt
```

Modeli ilk kez indirmek ve yerel bir videoda denemek:

```powershell
.\.venv\Scripts\python.exe tools/transcribeLocal.py "yerel-video.mp4"
```

Paylaşım hazırlama sırasında ASR çevrimdışıdır; model önceden kurulmuş olmalıdır. Ortam veya yerel kaynak yoksa paylaşım bilgi yazılarıyla devam eder. `ASR_AUTO=0` otomatik ASR'yi kapatır; farklı Python yolu `ASR_PYTHON` ile verilir.

## Klasör izleme

Windows'ta `soz-botu.cmd` dosyasını açın ve `videolar/` klasörüne video koyun. Sonuçlar `preview/soz-botu/` klasöründedir. Araç otomatik paylaşım yapmaz. Durdurmak için Ctrl+C.

## Bulut

`release-check`, `chart-trends` ve `tiktok-preview` iş akışları, `setup-asr` ortak adımıyla Python ortamını ve faster-whisper'ı kurar. large-v3 ağırlıkları GitHub Actions önbelleğinde tutulur. Repo değişkeni `ASR_AUTO=0` özelliği kapatır; boş veya `1` olması etkinleştirir.

Tek şarkılık CanvasLyrics videosunun ses kesiti ve ses seviyesi hazırlandıktan sonra ASR, bu yerel WAV üzerinde çalışır. Altyazı zamanları bu kesitin başına göredir; tam şarkının başlangıç saniyesini bulmaya gerek yoktur. Mevcut yerel LRC varsa öncelik ondadır ve ASR metnin üzerine yazmaz. ASR modülü hiçbir siteden müzik veya söz indirmez.

Sözler ortada Lora italik yazılır. Anlamsız/boş veya düşük güvenli sonuç elenirse, Python/model eksikse ya da ASR zaman aşımına uğrarsa video mevcut bilgi yazılarıyla devam eder. Kurulum hatası yayın iş akışını durdurmaz. Otomatik kontrol yanlış sözleri tamamen engelleme garantisi vermez.

Bu bağlantı tek şarkılık CanvasLyrics paylaşımları içindir. Çok şarkılı liste ve eski klasik şablonlara otomatik söz eklenmez. Kişisel dosyalar ve model Git'e eklenmez: `.env`, `.venv/`, `sozler/`, `muzik/`, `videolar/`, `preview/` dışarıda kalır.
