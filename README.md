<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/afis-koyu.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/afis-acik.svg">
  <img alt="tKit — macOS ve Windows" src="docs/readme/afis-koyu.svg" width="100%">
</picture>

<p align="center">
  <a href="LICENSE"><img alt="Lisans: MIT" src="https://img.shields.io/badge/lisans-MIT-c8b89a?style=flat-square&labelColor=0c0b0a"></a>
  <img alt="Platform: macOS ve Windows" src="https://img.shields.io/badge/platform-macOS%20%C2%B7%20Windows-c8b89a?style=flat-square&labelColor=0c0b0a">
  <a href="https://github.com/tarusatolye/tKit/releases/latest"><img alt="Son sürüm" src="https://img.shields.io/github/v/release/tarusatolye/tKit?style=flat-square&color=c8b89a&labelColor=0c0b0a&label=s%C3%BCr%C3%BCm"></a>
</p>

### ◢ Ne yapar

**tKit**, günlük dosya ve medya işlemlerini tek bir masaüstü/mobil uygulamada toplar. Hiçbir dosya harici sunucuya gönderilmez; yapay zekâ destekli ses deşifresi (Whisper) ve çeviri (OPUS-MT) dâhil tüm işlemler doğrudan cihazınızda çalışır.

<p align="center">
  <img src="docs/readme/ekran-ana.png" alt="tKit ana penceresi" width="100%" />
</p>

| Modül | Özellikler |
| --- | --- |
| **Dönüştür** | Akıllı sürükle-bırak ile WebP / PNG / JPEG / ICO / PDF, WAV ses, CSV ↔ JSON dönüştürme ve yerel FFmpeg desteği |
| **PDF Stüdyosu** | Birleştirme, bölme/ayırma, görselden PDF, döndürme, filigran, çizimle imza ekleme, sayfa silme ve metadata temizleme |
| **Görsel Stüdyosu** | Format/boyut/web optimizasyonu ve EXIF temizliği, kırpma/döndürme/yuvarlatma, filtreler, pikselleştirerek sansürleme, şeffaf imza çıkarıcı, filigran, ekran görüntüsü çerçevesi, birleştirme/ızgara bölme, palet/ASCII ve Favicon/`.ico` |
| **Çizim** | Yerleşik yerel Excalidraw tuvali |
| **Ses Stüdyosu** | Dalga formu üzerinde kırpma (`Space`, `←/→`, `I/O`) + fade + WAV dışa aktarım, videodan ses çıkarma, yerel Whisper deşifre, birleştirme, ton üreteci, mikrofon kaydı |
| **Video Stüdyosu** | Zaman çizelgesi + ses birleştirmeli `.webm` dışa aktarım + Whisper altyazı, In/Out kırpma, kare yakalama, ekran kaydı |
| **Metin & Çeviri** | Yerel OPUS-MT (`TR ↔ EN`) çeviri, Whisper dikte, metin temizleme/sansür, fark (Diff) karşılaştırma |
| **Veri & Geliştirici** | JSON biçimlendirme, CSV ↔ JSON, Regex test, Base64/URL, Unix zaman damgası, renk ve birim dönüştürücü |
| **Güvenlik & Kimlik** | Parola üreteci, geçici anahtar üreteci (`32–512 bit`, asla kaydedilmez), UUID v4, metin/dosya SHA-256/512, JWT çözücü, QR kod okuyucu |
| **Diğer Araçlar** | Çevrimdışı QR üreteci (`PNG`/`SVG`), KDV ve TR IBAN doğrulama, odak zamanlayıcısı |

- **`⌘K` / `Ctrl+K` Hızlı Arama:** Tüm araçlara anında geçiş.
- **Akıllı Dosya Bırakma:** Pencereye bırakılan dosyayı türüne göre uygun dönüştürme/işleme aracına yönlendirir.
- **Otomatik Güncelleme:** GitHub Releases üzerinden imzalı Tauri 2 güncelleyici.

### ◢ Kurulum

Hazır kurulum paketlerini [**Son Sürüm**](https://github.com/tarusatolye/tKit/releases/latest) sayfasından indirebilirsiniz:

- **macOS (Apple Silicon):** `tKit_0.0.4_aarch64.dmg`
- **Windows (x64):** `tKit_0.0.4_x64-setup.exe`

### ◢ Komut satırı

Uygulama ikili dosyası temel tanı ve yardım bayraklarını destekler:

| Bayrak | Açıklama |
| --- | --- |
| `--help`, `-h` | Kullanım bilgisini yazdırır |
| `--self-test` | Yerleşik temel doğrulama testini çalıştırır |

### ◢ Kaynaktan derleme

<details>
<summary>Gereksinimler ve derleme adımları</summary>

- **Node.js** 20+
- **Rust** (stable toolchain)
- **Tauri 2** sistem bağımlılıkları

```bash
git clone https://github.com/tarusatolye/tKit.git
cd tKit
npm install

# Geliştirme sunucusu
npm run tauri dev

# Tür kontrolü, denetim ve testler
npm run typecheck
npm run denetim
cargo test --manifest-path src-tauri/Cargo.toml --lib

# Üretim paketi
npm run tauri build
```

</details>

### ◢ Notlar ve sınırlar

- Tüm dosya, görsel, PDF, ses, video, çeviri ve güvenlik işlemleri cihaz içinde yürütülür; telemetri veya bulut API çağrısı yapılmaz.
- Video ve ses format dönüşümlerinde gelişmiş kodekler için sistemde kurulu `ffmpeg` kullanılır (yoksa tarayıcı/yerleşik akışlar devreye girer).
- İlk yerel Whisper deşifre veya OPUS-MT çeviri kullanımında ilgili model dosyaları yerel önbelleğe indirilir; sonrasında tamamen çevrimdışı çalışır.

### ◢ Lisans ve atıf

[MIT](LICENSE) © 2026 Tarus. Kullanım koşulları ve sorumluluk reddi: [KULLANIM-SOZLESMESI.md](KULLANIM-SOZLESMESI.md).

<p align="center"><sub><a href="https://tarus.tr">tarus.tr</a> · <a href="mailto:bilgi@tarus.tr">bilgi@tarus.tr</a> · PAFTA 10 · ATÖLYE · ÇARŞAMBA, SAMSUN</sub></p>
