# Yeni Şarkılarım botu

Türk sanatçıların Spotify çıkışlarını, listelerini ve trendlerini X (Buffer) ve TikTok'a otomatik paylaşır.
Her şey GitHub Actions üzerinde çalışır (bilgisayar açık olmak zorunda değil).

## Ne zaman ne paylaşılır

TikTok'a **dikey** (1080×1920) sahne videoları, X'e **kare** (1080×1080) "kapak + oynatıcı" videoları gider.

| Olay | X | TikTok (Remotion şablonu) |
|---|---|---|
| Yeni şarkı/albüm (3 saatte bir) | kare oynatıcı videosu | **NewRelease** ailesi: 9 şablon (aşağıda), şarkıya göre dönüşümlü |
| Yıl dönümü | kare oynatıcı videosu | **Anniversary**: VHS geri sarma |
| Sırada +10 ve üstü yükseliş | kare oynatıcı videosu | **RankRise** ailesi: 7 şablon (aşağıda), sıralı döngü |
| İlk kez Top 10 / stream rekoru / dünya listesi | kare oynatıcı videosu | **NewRelease** (özel metinlerle) |
| Haftalık Türkiye Top 5 (günlük paylaşım kapalı) | **5 tweetlik thread**: her şarkı kendi kare videosu | **TopBoard**: kalkış tablosu |
| Pazar gecesi haftalık özet | thread (ilk tweet video) | **TopBoard** (haftanın yeni şarkıları) |
| **Düello** (her gün 20:00 TRT) | dikey video + ilk yanıtta 2 Spotify linki; cevap metinde yazılmaz, yalnızca videoda açıklanır | **Duel**: iki şarkı, "hangisi daha çok dinlendi?" tahmini, sonuç anı |
| Dünya günlük Top 5 | 5 tweetlik thread | kapalı (açmak için `TIKTOK_GLOBAL=1`) |

- **Kare oynatıcı** (`CoverPlayer`): kapak tüm karede, üstte "ŞİMDİ ÇALIYOR", altta şarkı/sanatçı, ilerleme çubuğu ve
  oynatıcı düğmeleri; şarkının en enerjili 20 saniyesi çalar.
- **Top 5 thread'i**: ilk tweet liste metnini + 1. şarkının videosunu taşır; 2-5. şarkılar yanıt olarak gelir.
- X'te video tweet'i Buffer'da hata verirse otomatik olarak eski görselli tweet'e düşülür.
- **X'te her gönderi video olur:** Trend olayları dahil her tweet için kare oynatıcı videosu üretilir. TikTok videosu ise çalıştırma başına en fazla 1 trend olayı için (ve günlük 3 sınırı içinde) üretilir; sınır dolunca olay yine X'e videolu gider.
- **Önizleme (ses) bulma:** Deezer parça → iTunes parça → Deezer düz arama → parantez/" - Live" ekleri temizlenmiş ad → albümün ilk parçası (iTunes/Deezer). Hiçbir kaynakta ses yoksa X'e foto yerine **sessiz kapak videosu** (8 sn, "SPOTIFY'DA DİNLE" etiketi, oynatıcı çubuğu yok) gider; TikTok'a ses olmadan video gönderilmez.
- **Spotify linki X'te ilk yanıtta:** Ana tweet'teki dış link erişimi düşürdüğü için tekli paylaşımlarda (yeni şarkı, yıl dönümü, trend olayları)
  link ana tweet'ten çıkarılıp "🎧 Spotify'da dinle:" yanıtına konur (thread olarak). Top 5 thread'inde zaten her şarkının linki yanıttadır.
- **Kolay cevaplanan soru:** Her paylaşımın sonunda "Hit olur mu? 👇", "Puanın kaç? 👇" gibi kısa bir soru olur; "yaz" gibi komut eklenmez (`src/cta.js`).
  Top 5 / haftalık liste tweetinde yer kalmadığı için soru thread'in son tweetinde sorulur; TikTok açıklamasında liste altındadır.
- **TikTok hacmi:** Son 24 saatte en fazla 8 TikTok gönderisi (TikTok'un resmi limiti ~15, Buffer'ın 25; trend olayları en fazla 4 slot kullanır, geri kalanı Top 5, düello ve yeni şarkı için ayrılır). **Yıl dönümü videoları TikTok'a gönderilmez** (22 Aralık 2026 kararı; X'e devam eder, `TIKTOK_ANNIVERSARY=1` ile TikTok yeniden açılır).
  Sayı Buffer'dan okunur; sınıra gelince o olay yalnızca X'e gider. Hashtag sayısı gönderi başına 5.
- **Sanatçı etiketleme (X):** Tüm X paylaşımlarında sanatçı adının yanına `(@hesap)` eklenir: yeni şarkı, yıl dönümü, trend olayları (en fazla 2 kişi), liste ve haftalık özet (280 karaktere sığdığı kadar, sırayla). Takip edilen sanatçıların hesapları
  `src/artistHandles.js` içinde elle doğrulanmış listede; liste dışı sanatçılar (liste girdileri) MusicBrainz + Wikidata ile çapraz kontrol
  edilerek bulunur, emin olunamazsa etiket eklenmez. TikTok açıklamalarına etiket eklenmez.

## ComfyUI ile üretilen arka plan (tek seferlik, yerelde)

Yıl dönümü videosunun arka planı (`video/assets/anniv-bg.mp4`, 4 sn'lik kusursuz döngü) bu PC'deki ComfyUI + Wan 2.2 5B ile **bir kez** üretildi;
bulutta GPU gerekmez. Yeniden üretmek için (ComfyUI'yi `D:\ComfyUI\ComfyUI_windows_portable` içinde `--disable-pinned-memory` ile başlat):

```bash
node tools/comfy/bgGen.mjs room --seed 7 --tiled        # 704x1280, ~15 dk (8 GB VRAM için parçalı VAE şart)
python -I tools/comfy/cleanBlobs.py girdi.mp4 temiz.mp4  # yanıp sönen leke artefaktlarını temizler
node tools/comfy/makeLoop.mjs temiz.mp4 video/assets/anniv-bg.mp4
```

Dosya yoksa şablon eski (ızgara) arka planla çalışır.

## Yıl dönümü videosu: dönem girişleri (canlı, 20 Ekim 2026)

(Not: bu video artık TikTok'a gönderilmiyor, yalnızca X'e gider; aşağıdaki anlatım videonun yapısıdır.) **Yıl dönümü** videosu, şarkının çıkış yılına göre 8 sn'lik bir giriş sahnesiyle başlar (ComfyUI ile üretilmiş 2 sahne + radyo/cihaz sesinden yükselen şarkı), ardından "KAÇ YIL OLDU?" gelir:

| Çıkış yılı | Giriş | Vurgu |
|---|---|---|
| 1979 ve öncesi, 1980-89 | plak / pikap | kırmızı-turuncu |
| 1990-99 | radyo | amber |
| 2000-09 | bilgisayar | camgöbeği |
| 2010-19, 2020 ve sonrası | telefon + bluetooth hoparlör | pembe |

- Varsayılan **açık**; kapatmak için `ERA_INTROS=0`, yalnızca bazı dönemler için `ERA_INTROS=90s,2000s`.
- **X'e de aynı dikey (9:16) dönem videosu gider** (TikTok'la aynı video, tek kez barındırılır; TikTok günlük sınırı dolsa bile X videoyu alır). Eski kare oynatıcıya dönmek için `X_ERA_VIDEO=0`.
- Bu videolarda yapay zekâ görüntüsü olduğu için **"AI ile üretildi" etiketi otomatik açılır**: TikTok (`isAiGenerated`, yalnızca video gönderilerinde) ve X (`isAiGenerated`). Kapatmak için `TIKTOK_AI_LABEL=0` / `X_AI_LABEL=0`.
- Giriş klipleri `video/assets/era*.mp4`, üretim/araçlar `tools/comfy/`, ayrıntı `docs/DONEM_GIRISI_90LAR.md`.
- Bulutta render hata verirse video otomatik olarak yedek (Node) motora düşer, paylaşım durmaz.

## Yeni çıktı şablonları (9'lu aile)

Gerçek yeni şarkı/albüm için TikTok videosu 9 şablondan birini alır. Seçim **sıralı döngü**: en uzun süredir kullanılmayan şablon seçilir (hiç kullanılmayanlar önce), bir önceki şablon tekrar edilmez; 9'u da çıkmadan hiçbiri ikinci kez gelmez. Bir şarkı bir kez atandıysa aynı şablonu korur. Durum `data/nrTemplateState.json` içinde tutulur (release-check workflow'u commit eder; kod `src/nrTemplateState.js`).

| Şablon | Konsept | Arka plan |
|---|---|---|
| `drop` | "yükleniyor → DROP" (ilk şablon) | yok |
| `fragman` | Sinema fragmanı: BU HAFTA / YENİ BİR ŞARKI / SANATÇI vuruşları, flaş, afiş | ComfyUI (projektör) |
| `bulten` | Müzik Bülteni: "SON DAKİKA", alt bant, kayan yazı | ComfyUI (yayın stüdyosu) |
| `kilit` | Kilit ekranı bildirimi → oynatıcı | yok (kapaktan türer) |
| `neon` | Neon tüpler, harf harf yanan sanatçı adı, neon çerçeveli kapak | ComfyUI (dumanlı sahne) |
| `kaset` | Kalemle yazılan kaset etiketi, PLAY, dönen makaralar, VU ibreleri | ComfyUI (sıcak masa) |
| `tahmin` | "Bu şarkıyı tanıdın mı?": şarkı baştan çalar, bulanık kapak netleşir, harf ipuçları + geri sayım, cevap sonda | yok |
| `radyo` | Frekans arama: parazit içinde bantlı ses, sinyal oturunca kapak açılır ve ses berraklaşır | yok |
| `mesaj` | Sohbet: "yazıyor…" noktaları, mesajlar, Spotify link kartı, "Hemen açıyorum" → şarkı | yok |

- Kapatmak için `NR_VARIANTS=0` (hep `drop`); havuzu kısıtlamak için `NR_ONLY=fragman,kaset` gibi.
- Şablon hazırlanamazsa otomatik `drop`'a, o da olmazsa yedek Node motoruna düşer.
- ComfyUI arka planı olan şablonlarda **"AI ile üretildi" etiketi** otomatik açılır (`kilit`, `tahmin`, `radyo`, `mesaj` ve `drop`'ta açılmaz).
- X'e yeni şablonlar gitmez: X kare "kapak + oynatıcı" videosunu alır.
- Önizleme: `node --env-file=.env src/tiktokPreview.js preview --only nr-fragman,nr-bulten,nr-kilit,nr-neon,nr-kaset,nr-tahmin,nr-radyo,nr-mesaj` (hepsi: `--only nr`) (çıktı `preview/yeni-*.mp4`).
- Kod: `video/src/NR*.tsx`, ses/seçici `src/videoPrep.js` (`NR_TEMPLATES`), arka plan döngüleri `video/assets/nr-*-bg.mp4`, ComfyUI sahneleri `tools/comfy/bgGen.mjs`.

## Yükselen şarkı şablonları

"Sıra atladı" olayında (günlük listede +10 ve üstü yükseliş) TikTok videosu aşağıdaki şablonlardan birini alır. Seçim yeni çıktı ailesindeki gibi **sıralı döngü**dür
(en uzun süredir kullanılmayan şablon, art arda tekrar yok; durum `data/riseTemplateState.json`, `chart-trends` workflow'u commit eder).

| Şablon | Konsept |
|---|---|
| `rise` | Sıra merdiveni (ilk şablon): kart listede komşuları geçerek yükselir |
| `terminal` | Piyasa raporu: finans terminali, ticker kodu, dün → bugün sıra grafiği, istatistik kartları, kayan komşu bandı |
| `yayin` | Canlı yayın: TV/spor grafiği, dönen sıra göstergesi (DÜN → BUGÜN), "+N SIRA" slam'i, alt bant |
| `kart` | Dergi kartı: düz renk blokları, dev tipografi, kart geçişleri, zirve ilerleme çubuğu |
| `roket` | Görev kontrol: sıra = irtifa; geri sayım, kalkış, akan irtifa cetveli, kapak "yük" olarak, "yörüngeye X sıra kaldı" |
| `transfer` | Transfer haberi: SON DAKİKA → sözleşme + imza → RESMEN damgası + konfeti → forma (numara = yeni sıra) ve oyuncu kartı |
| `radar` | Hız radarı: sınır 10 sıra/gün, kapak yaklaşır, radar okuması +N, flaş, ceza makbuzu (aşım = N/10) |

- Tüm rakamlar gerçek: dün/bugün sırası, günlük + toplam stream, zirveye kalan sıra, listedeki komşular. Grafikteki eğri yalnızca iki gerçek nokta arasındaki görsel geçiştir.
- Kapatmak için `RISE_VARIANTS=0` (hep `rise`); havuzu kısıtlamak için `RISE_ONLY=terminal,roket`.
- Şablon hazırlanamazsa otomatik klasik `rise`'a, o da olmazsa yedek Node motoruna düşer. AI etiketi gerekmez (ComfyUI yok).
- X'e kare "kapak + oynatıcı" videosu gitmeye devam eder.
- Önizleme: `node --env-file=.env src/tiktokPreview.js preview --only rv` (ya da `rv-terminal`, `rv-yayin`, `rv-kart`, `rv-roket`, `rv-transfer`, `rv-radar`); çıktı `preview/yukselis-*.mp4`.
- Kod: `video/src/Rise*.tsx`, veri + ses `src/videoPrep.js` (`RISE_TEMPLATES`, `prepRiseVariant`).

## Haftalık liste şablonları

Türkiye haftalık listesinin TikTok videosu (`weekly-tr`) üç şablondan birini alır; seçim diğer ailelerdeki gibi **sıralı döngü**dür (haftada bir paylaşım, durum `data/weeklyTemplateState.json`, `weekly-chart` workflow'u commit eder).

| Şablon | Konsept |
|---|---|
| `board` | Klasik Top 5 "kalkış tablosu" (ilk şablon) |
| `countdown` | Hit listesi geri sayımı: 10 → 1; üstte o anki şarkı (geçen haftaya göre sıra değişimi, kaçıncı hafta, haftalık dinlenme), altta liste aşağıdan yukarı dolar, #1 final sahnesi |
| `rapor` | Haftanın raporu (story formatı): haftanın zirvesi (2.'ye oranı), en çok yükselen, en yüksek yeni giriş, listenin kıdemlisi, Top 5 özeti |

- Veri kworb haftalık listesinden: `weekChange` (geçen haftaya göre sıra, `NEW` dahil), `weeks`, `peak`/`peakTimes`, `streams`, `streamsChange`, `totalStreams` (`src/weeklyChart.js`). Rapor kartları bu veriden türetilir; olmayan kart (örn. yeni giriş yoksa) atlanır. Tüm rakamlar gerçektir.
- Müzik: haftanın 1 numaralı şarkısının önizlemesi (bulunamazsa sessiz, yalnızca efektler).
- Kapatmak için `WEEKLY_VARIANTS=0` (hep `board`); havuzu kısıtlamak için `WEEKLY_ONLY=rapor,countdown`. Şablon hazırlanamazsa otomatik klasik TopBoard'a, o da olmazsa yedek motora düşer.
- X tarafı değişmez (5 tweetlik kare video thread'i).
- Önizleme: `node --env-file=.env src/tiktokPreview.js preview --only wk` (ya da `wk-countdown`, `wk-rapor`); çıktı `preview/haftalik-*.mp4`.
- Kod: `video/src/Weekly*.tsx`, veri + ses `src/videoPrep.js` (`WEEKLY_TEMPLATES`, `weeklyCards`, `prepWeeklyVariant`).

## Haftalık klipli liste (her Pazar, 7 Kasım 2026)
- Arkada **orijinal klipler** (tam ekran), solda 1-10 liste (10 → 1 aşağıdan yukarı dolar), üstte başlık ve haftanın tarih aralığı. Her sıra kendi klibinin kesitiyle ve sesiyle çalar; o anki satır vurgulanır. Kompozisyon `WeeklyClips` (`video/src/WeeklyClips.tsx`), hazırlık `prepWeeklyClips` (`src/videoPrep.js`), klip kaynağı `src/clipSource.js`.
- **Klipler:** Apple/iTunes resmi klip önizlemeleri (~30 sn, 1080p). YouTube'dan indirme yapılmaz. Klibi olmayan sırada keskin kapak + şarkının ses önizlemesi gösterilir; en az 3 klip bulunamazsa video paylaşılmaz.
- **Akış:** `.github/workflows/weekly-clips.yml` her Pazar 19:00 TRT (yeniden deneme 21:30), `npm run weekly:clips` (`src/postWeeklyClips.js`). Durum `data/weeklyClipsState.json` (liste tarihi; X ve TikTok için ayrı bayrak): aynı liste bir kez paylaşılır, yalnızca eksik kalan platform tekrar denenir. Haftalık listenin verisi her Perşembe güncellenir, Pazar çalıştırması o haftanın listesini paylaşır.
- **Anahtarlar:** repo değişkeni `WEEKLY_CLIPS=0` bu akışı kapatır. Önizleme: `node --env-file=.env src/tiktokPreview.js preview --only wk-clips`. TikTok günlük sınırı ve `data/TIKTOK_PAUSED` bu akış için de geçerlidir.
- **Telif uyarısı:** gerçek klip görüntüsü X/TikTok'ta telif iddiasına (sessize alma, kaldırma, strike) yol açabilir; kullanım hesap sahibinin bilerek verdiği karardır. Sorun çıkarsa `WEEKLY_CLIPS=0` ile kapatın.
- İlk paylaşım elle yapıldı (5 Kasım listesi, 7 Kasım); ilk otomatik paylaşım 15 Kasım Pazarı (12 Kasım listesi).

## Sanatçı serisi: en çok dinlenen 7 şarkı (tek seferlik, 10-17 Kasım 2026)
- Sırayla UZI, BLOK3, Ati242, Tarkan, cakal, Lvbel C5, Sefo, Batuflex: her gün **20:00 TRT**'de bir sanatçının "en çok dinlenen 7 şarkısı" klipli liste videosu X ve TikTok'a gider (şarkı başına 5 sn, #1 8 sn). Sıralama ve başlangıç tarihi `data/artistSeries.json`, durum `data/artistSeriesState.json`.
- **Veri:** Spotify'da tüm zamanlar toplam dinlenme (kworb "Spotify Top Songs" sanatçı sayfası, `src/artistTopSongs.js`); remix/sped up/live sürümleri elenir. Videodaki dinlenme sayıları bu toplamlardır.
- **Arka plan sırası:** Spotify Canvas (dikey döngü video, tam ekran; `SP_DC` varsa) → iTunes resmi klip (BLOK3 7/7, cakal 2/7) → büyük kapak. Canvas tercih edilir (daha iyi görünüyor); `SP_DC` yoksa klip/kapakla devam edilir. Ses her zaman klipten ya da şarkı önizlemesinden gelir. Kompozisyon `WeeklyClips` (haftalık klipli listeyle ortak), hazırlık `prepWeeklyClips` (`layout`, `header`, `describe`).
- **Akış:** `.github/workflows/artist-series.yml` (20:00 ve yeniden deneme 22:30 TRT), `npm run artist:series` (`src/postArtistSeries.js`). Günde en fazla bir sanatçı; X ve TikTok ayrı takip edilir; 8 sanatçı bitince çalıştırmalar bir şey yapmaz (workflow silinebilir). Kapatmak için repo değişkeni `ARTIST_SERIES=0`.
- Önizleme: `node --env-file=.env src/tiktokPreview.js preview --only ser-uzi` (anahtarlar `ser-<key>`); bulutta denemek için Actions → "TikTok preview" → `only` kutusuna `ser-uzi`.

## Yeni çıkanlar klipli listesi (her Cumartesi 20:00 TRT)
- "Bu hafta çıkan yeni şarkılar": `data/weeklyReleaseLog.json` içindeki son 7 günün (bugün-6 .. bugün) yayınlarından (remix/sped up/live elenir; iş birlikli şarkılar tek satırda birleşir) en fazla 10 şarkı seçilir; arka planı (klip ya da Canvas) olanlar öncelikli, sonra en yeniler. Sol sütunda sıra yerine **çıkış günü** (PZT, SAL…) ve tarih rozeti görünür; en yeni şarkı en üstte ve sondaki kahraman sahnededir. Satır sayısı yayın sayısına göre 5-10 arasındadır (az şarkıda sahne uzar); 5'ten az uygun yayın varsa o hafta paylaşılmaz.
- **Arka plan sırası:** Spotify Canvas (`SP_DC`) → iTunes resmi klip → büyük kapak; ses klipten ya da şarkı önizlemesinden (bulunamazsa video paylaşılmaz, sessiz sahne olmaz).
- **Akış:** `.github/workflows/new-releases-clips.yml` (Cumartesi 20:00 ve yeniden deneme 22:30 TRT), `npm run new:clips` (`src/postNewReleasesClips.js`, hazırlık `src/newReleasesClips.js`). Durum `data/newReleasesClipsState.json` (gün başına bir kez; X ve TikTok ayrı bayrak). Pazar özeti kaydı Pazar gecesi temizlediği için Cumartesi çalıştırması o haftanın yayınlarını görür. Kapatmak için repo değişkeni `NEW_RELEASES_CLIPS=0`.
- Önizleme: `node --env-file=.env src/tiktokPreview.js preview --only new-clips`; çıktı `preview/yeni-cikanlar-klipli.mp4`.

## Spotify Canvas (isteğe bağlı arka plan)
- `src/spotifyCanvas.js`: bağımlılıksız, resmi olmayan Canvas istemcisi (Spotify'ın web istemcisinin kullandığı uç noktalar). `SP_DC` ortam değişkeni (open.spotify.com oturum çerezi) gerekir; yerelde `.env`, bulutta GitHub repo secret'ı `SP_DC`. Tanımlı değilse Canvas katmanı sessizce atlanır, video klip/kapakla yapılır.
- **Riskler:** resmi API değildir ve Spotify kullanım şartlarına aykırı olabilir; çerez süresi dolabilir ya da TOTP parametreleri değişebilir (kimlik hatasında Canvas o çalıştırma için kapanır, akış kapakla devam eder). Hesap riskine karşı ikincil bir Spotify hesabının çerezi önerilir. Canvas görüntüleri de telife tabidir (klipler gibi).

## Zamanlama güvenilirliği ve bekçi
- **Sorun:** GitHub'ın zamanlanmış (cron) çalıştırmaları 4-6 saat gecikebiliyor. Bu yüzden 20:00'ye kurulu işler gece 00:00-05:00 arası başlayıp paylaşım penceresine (09:00-23:30 TRT) takılıyor ve hiçbir şey paylaşmadan bitiyordu (haftalık liste, sanatçı serisi, Cumartesi yeni çıkanlar, Pazar özeti, düello).
- **Çözüm:** İşler gün içinde dört kez ERKEN çalışır (cron TRT 06:13-15:23 arası), videoyu hazırlayıp **Buffer'a hedef saate zamanlar** (`src/slots.js`, `bufferPost.js` içindeki `setPublishSchedule`). Hedef saatler (TRT): sanatçı serisi her gün 20:00, düello her gün 21:00, haftalık klipli liste Pazar 19:00 (kaçırılırsa Pzt-Çar telafi), Cumartesi yeni çıkanlar 20:00, Pazar özeti 22:00. Hedef saat geçmişse ve pencere açıksa hemen paylaşılır; pencere kapalıysa o gün atlanır.
- **Bekçi:** `.github/workflows/watchdog.yml` (günde 3 kez, `src/watchdog.js`) beklenen paylaşımların yapılıp yapılmadığına bakar, kaçanı `workflow_dispatch` ile kendisi tetikler; sorun 8 saatten uzun sürerse çalışma kırmızı biter (GitHub sahibine e-posta). `release-check` ve `chart-trends` için ikinci bir tetik de var.
- **Veriye dayalı notlar (Buffer metrikleri, 1.357 gönderi):** gece 00:00-08:00 TRT paylaşımları gönderi başına ~0,05 etkileşim alıyor (gündüz/akşam 0,5-0,9). X'te günlük/haftalık liste gönderileri medyan 144-182 gösterim alırken sıra atlama ve stream rekoru olayları ~30 alıyor.

## Günlük Top 5 şablonları

> **Günlük Türkiye Top 5 paylaşımı şu an KAPALI** (yalnızca haftalık liste paylaşılır). `daily-chart.yml` içindeki `schedule` zamanlaması kaldırıldı; elle çalıştırma açık. Yeniden açmak için workflow dosyasındaki yorum satırlarındaki `schedule` bloğunu geri ekle. Aşağıdaki şablonlar hazır bekliyor.

Türkiye günlük listesinin TikTok videosu (`daily-tr`) dört şablondan birini alır; seçim diğer ailelerdeki gibi **sıralı döngü**dür (günde bir paylaşım, durum `data/dailyTemplateState.json`, `daily-chart` workflow'u commit eder).

| Şablon | Konsept |
|---|---|
| `board` | Klasik Top 5 "kalkış tablosu" (ilk şablon) |
| `podyum` | Podyum: 5 → 1 basamaklar yükselir, kapaklar tepeye konar; #1'de spot ışığı, taç ve konfeti |
| `gazete` | Gazete: günün ilk sayfası dönerek gelir; #1 manşet ("Rakamlarla zirve" kutusu), 2-5 sütun haberleri |
| `galeri` | Galeri: müze sergisi; kamera duvar boyunca 5'ten 1'e kayar, kapaklar altın çerçevede, her eserin müze etiketi |

- Veri kworb günlük listesinden: `dayChange` (`=` dahil), `days` (listede kaç gün), `peak`/`peakTimes`, `streamsChange` (dünden fark), `weekStreams`, `totalStreams` (`src/dailyChart.js`). Başlık ve etiket metinleri bu veriden türetilir; tüm rakamlar gerçektir.
- Müzik: her şarkı kendi gösterim anında kendi önizleme hook'uyla çalar (önizlemesi bulunamayan şarkıda yedek olarak başka bir şarkı kullanılır).
- Kapatmak için `DAILY_VARIANTS=0` (hep `board`); havuzu kısıtlamak için `DAILY_ONLY=podyum,gazete`. Şablon hazırlanamazsa otomatik klasik TopBoard'a, o da olmazsa yedek motora düşer.
- X tarafı değişmez (5 tweetlik kare video thread'i). Yalnızca `daily-tr` etkilenir; dünya günlük listesi klasik kalır.
- Önizleme: `node --env-file=.env src/tiktokPreview.js preview --only dy` (ya da `dy-podyum`, `dy-gazete`, `dy-galeri`); çıktı `preview/gunluk-*.mp4`.
- Kod: `video/src/Daily*.tsx`, veri + ses `src/videoPrep.js` (`DAILY_TEMPLATES`, `prepDailyVariant`, `buildSequenceMusic`).

## Paylaşım penceresi (Türkiye saati)

Tüm saatler **Türkiye saatiyle** (Europe/Istanbul, UTC+3) hesaplanır; kullanıcının ya da makinenin yerel saati (ör. ABD) hiçbir yerde kullanılmaz.
**Varsayılan pencere 09:00-23:30 TRT.** Bu aralığın dışında çalışan paylaşım betikleri hiçbir şey paylaşmadan ve durum dosyalarına dokunmadan çıkar;
gece biriken olaylar (yeni şarkı, liste değişimi) sabah pencere açılınca yakalanıp paylaşılır. Pencere açılış turunda (ilk 3 saat) yeni şarkı kontrolü
tüm sanatçıları tarar, böylece gece çıkan şarkı sabah gecikmeden bulunur.

- Pencereyi değiştirmek: GitHub → Settings → Secrets and variables → Actions → **Variables** → `POST_WINDOW` = örn. `10:00-23:00` (kodda değişiklik gerekmez).
- Elle çalıştırma (Actions → Run workflow) pencereyi **yok sayar** (`POST_WINDOW=off`), test için.
- Yerelde: `POST_WINDOW=off node --env-file=.env src/postDuel.js` gibi.
- Mantık `src/postWindow.js` içinde; gece yarısını aşan pencereler (örn. `22:00-02:00`) de desteklenir.

**Yeni çıkan kontrolü (`release-check`) — Deezer ile tespit:** Yeni yayın tespiti Spotify kotasına bağlı değildir. Takip edilen sanatçıların (çekirdek liste `src/artists.js` + Türkiye listelerinden bulunan ek sanatçılar `data/extraArtists.json`) yayınları **Deezer**'dan her saat, hepsi birden taranır (Spotify Deezer'a göre sanatçı kimliği eşlemesi `data/deezerArtists.json`; `node tools/mapDeezerArtists.mjs` ile üretilir ve kworb şarkı listesiyle doğrulanır). Spotify yalnızca paylaşımdan hemen önce albümün linkini (UPC ile tam eşleşme, sanatçı kimliği doğrulanır) bulmak için kullanılır; Spotify engelliyse paylaşım Spotify arama bağlantısıyla devam eder. Deezer'da güvenilir hesabı olmayan çekirdek sanatçılar (şu an SNOW) Spotify yoluyla takip edilir; `RELEASE_SOURCE=spotify` eski (yalnızca Spotify) davranışı geri getirir. Katalog yeniden yayınları/derlemeleri ve 14 günden eski kayıtlar "yeni çıktı" sayılmaz. Yıl dönümleri tüm katalogdan taranır, remix/canlı/derleme sürümleri elenir ve günde en fazla 3 tanesi (önce albümler, sonra popülerlik) paylaşılır (`ANNIV_DAILY_MAX`). Test için: `POST_WINDOW=off DRY_RUN=1 node --env-file=.env src/checkNewReleases.js` (hiçbir şey paylaşılmaz/kaydedilmez; `DRY_STATE`, `TODAY_OVERRIDE`, `DRY_ANNIV=1` ile senaryolar denenir). Pencere (TRT) kapalıyken workflow ağır adımları (npm ci, ffmpeg) çalıştırmadan biter.

## Klasörler

- `src/` bot kodu. `videoPrep.js` (veri + ses), `remotionRender.js` (render), `tiktokVideo.js` (karar + paylaşım).
- `src/videoEngine.js` Remotion çalışmazsa devreye giren yedek video motoru.
- `video/` Remotion projesi (şablonlar: `TopBoard`, `NewRelease`, `RankRise`, `Anniversary`, `CoverPlayer`, `Duel`, `EraIntro`, yeni çıktı ailesi `NRFragman`/`NRBulten`/`NRKilit`/`NRNeon`/`NRKaset`/`NRTahmin`/`NRRadyo`/`NRMesaj`).
- `data/` botun durum dosyaları (workflow'lar commit eder).

## Anahtarlar (ortam değişkenleri / GitHub secrets)

`SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `BUFFER_API_KEY`, `BUFFER_CHANNEL_ID` (X), `BUFFER_TIKTOK_CHANNEL_ID`.

## Anahtarlar (davranış)

- `data/TIKTOK_PAUSED` dosyası varsa TikTok gönderisi duraklar (dosyayı silince devam eder).
- `TIKTOK_VIDEO=0` hareketli video yerine sadece foto kart (X: görselli tweet).
- `X_VIDEO=0` X'e video göndermez (TikTok etkilenmez).
- `TIKTOK_REMOTION=0` Remotion yerine yedek (Node) video motoru.
- `TIKTOK_HASHTAGS=0` hashtag eklemeyi kapatır.
- `TIKTOK_GLOBAL=1` dünya günlük listesi videosunu açar.
- `X_TAGS=0` X tweetlerinde sanatçı etiketlemeyi (@hesap) kapatır.
- `X_LINK_REPLY=0` Spotify linkini ana tweet'te bırakır (yanıta taşımaz).
- `CTA_QUESTIONS=0` paylaşımlara soru eklemeyi kapatır.
- `TIKTOK_DAILY_MAX=N` son 24 saatteki TikTok sınırı (varsayılan 8, `0` = sınırsız); GitHub → Settings → Secrets and variables → Actions → **Variables** → `TIKTOK_DAILY_MAX` ile kodsuz değiştirilebilir. `TIKTOK_TREND_RESERVE=N` trend olaylarına kapalı tutulan slot sayısı (varsayılan 4).

## Önizleme

Actions → **TikTok preview** → Run workflow. Hiçbir yere paylaşım yapmaz; bütün şablonların örnek videolarını
artifact olarak yükler.

## Yerelde render

```bash
cd video && npm ci
cd .. && node --env-file=.env src/tiktokPreview.js preview --only new,anniv,rise,board,digest
```

## Tek şarkılık videolar: Zarif stil (1 Ocak 2027)

Olay videoları (yeni çıkan, yıl dönümü, liste hareketi) Spotify Canvas + sol altta bilgi ("8 YIL OLDU", "100M STREAM'İ GEÇTİ") biçiminde üretilir (`video/src/CanvasLyrics.tsx`, `src/lyricsSong.js`, `src/songBadge.js`).
Sözler yalnızca kullanıcının kendi dosyasından okunur (`sozler/`, `.gitignore`'da). Buluttaki otomatik videolarda sözlerin yerinde, botun gerçek veriden kurduğu yazılar akar (`factLines`).

- Söz zamanlama: `node --env-file=.env tools/sozZamanla.mjs` → http://127.0.0.1:8790
- Şarkıdan video: `node --env-file=.env tools/sarkiVideo.mjs "Sanatçı" "Şarkı" [--link <spotify linki>] [--video dosya]`; paylaşım için aynı komuta `--post --at 21:00 [--tiktok]`
- Kendi videon: `videolar/Sanatçı - Şarkı.mp4`
- Spotify videosu olmayan şarkılar: rastgele arka plan videosu (`src/backgroundVideo.js`, `data/backgrounds.json`; hazırlamak için `tools/arkaplanHazirla.mjs`, dosyalar GitHub `arkaplan` sürümünde)
- Şarkı kimliği adla, Spotify web oynatıcısının girişsiz aramasıyla bulunur (`src/anonSearch.js`; resmi değildir, bozulursa kworb yedeğine döner).
