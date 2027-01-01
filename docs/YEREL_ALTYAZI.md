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

Kodun GitHub'a gönderilmesi Python ortamını, modeli veya kişisel dosyaları GitHub Actions'a taşımaz. Bulut ortamında yerel kaynaklar ve model ayrıca sağlanmadıkça ASR çalışmaz. `.env`, `.venv/`, `sozler/`, `muzik/`, `videolar/` ve `preview/` depoya eklenmez.
