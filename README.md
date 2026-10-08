<div align="center">

<img src="assets/icon.png" width="112" alt="Ödeme Takip uygulama simgesi" />

# Ödeme Takip

**Aylık ödemelerini tek ekranda takip et.**<br />
Fatura, kira, kredi kartı ve taksitler: ne ödendi, ne kaldı, maaşının ne kadarı gidiyor.

![Platform](https://img.shields.io/badge/platform-Android-3DDC84?logo=android&logoColor=white)
![Expo SDK](https://img.shields.io/badge/Expo%20SDK-57-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.86-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Sürüm](https://img.shields.io/badge/s%C3%BCr%C3%BCm-1.0.0-173F3D)

</div>

---

## Kurulum

<table>
  <tr>
    <td width="200" align="center">
      <img src="docs/install-qr.png" width="180" alt="Kurulum sayfası QR kodu" />
    </td>
    <td>

1. QR kodu telefonunun kamerasıyla okut ya da [kurulum sayfasını aç](https://expo.dev/accounts/batuhankanber/projects/odemetakip/builds/87840d1a-1464-46e4-8d3e-5ff7fd660204).
2. **Install**'a dokun ve APK'yı indir.
3. İstenirse tarayıcına "bilinmeyen uygulamaları yükleme" izni ver.

**Sürüm** 1.0.0 (build 6) · **Boyut** 17,7 MB · **Gereksinim** Android 7.0 ve üzeri

</td>
  </tr>
</table>

> [!NOTE]
> Uygulama Play Store'da değildir; Expo (EAS) üzerinden imzalı APK olarak dağıtılır. Yeni sürümler aynı anahtarla imzalandığı için mevcut kurulumun üzerine kurulur ve veriler korunur.

## Ekran görüntüleri

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/home.png" width="170" alt="Ana ekran" /><br /><sub>Aylık özet</sub></td>
    <td align="center"><img src="docs/screenshots/list.png" width="170" alt="Tekrar etiketli ödeme listesi" /><br /><sub>Tekrarlayan ödemeler</sub></td>
    <td align="center"><img src="docs/screenshots/new-payment.png" width="170" alt="Tekrar seçimli yeni ödeme formu" /><br /><sub>Tekrar seçimi</sub></td>
    <td align="center"><img src="docs/screenshots/settings.png" width="170" alt="Ayarlar" /><br /><sub>Ayarlar</sub></td>
    <td align="center"><img src="docs/screenshots/home-dark.png" width="170" alt="Gece modunda ana ekran" /><br /><sub>Gece modu · Lacivert</sub></td>
  </tr>
</table>

## Özellikler

- **Tekrarlayan ödemeler:** ödemeyi tek sefer, 2–12 ay ya da her ay olarak ayarla; seçtiğin süre boyunca her ay listede görünür. Ödendi bilgisi ay bazındadır: bu ayı ödemek sonraki ayı etkilemez. Ay sonu ödemeleri kısa aylarda son güne kayar (31 Ocak → 28 Şubat).
- **Aylık özet:** kalan, ödenen ve toplam tutar; ilerleme çubuğu; sıradaki ödeme ve gecikme uyarısı.
- **Gruplu liste:** ödemeler *Gecikmiş*, *Bekleyen* ve *Ödenen* başlıkları altında; tekrarlayanlarda `3/12` ya da `Her ay` etiketi; durum filtresi ve aylar arası gezinme.
- **Tek dokunuşla ödendi:** satırdaki ✓ yalnızca o ayı işaretler; yanlışlıkla yaptıysan bildirimden **Geri Al**.
- **Hızlı giriş:** hazır ad önerileri (Elektrik, Kira, Aidat…) kategoriyi de seçer; *Bugün*, *Yarın*, *1 hafta sonra*, *Ay sonu* kısayolları.
- **Maaş analizi:** ödemelerin maaşa oranı, maaştan kalan tutar ve aşım uyarısı; her ödemenin maaştaki payı.
- **Hatırlatıcı:** her ayın ödenmemiş ödemesi için son günden bir gün önce yerel bildirim; saat ayarlanabilir.
- **Kişiselleştirme:** açık, koyu veya sistem teması; beş tema rengi (Petrol, Lacivert, Mürdüm, Kahve, Grafit).
- **Veri yönetimi:** tek tek ya da tüm ödemeleri silme (geri alınabilir) ve uygulamayı sıfırlama.
- **Türkçe:** ₺ biçimi (`1.250,50 ₺`), yerelleştirilmiş tarihler ve doğru ekler (`%45'i`, `%36'sı`, `%10'u`).

## Gizlilik

Tüm veriler yalnızca cihazda saklanır. Hesap, sunucu, reklam ve takip yoktur; uygulama ağ üzerinden veri göndermez. Kullanıcıdan istenen tek izin, hatırlatıcılar için bildirim iznidir.

## Teknolojiler

| Alan | Kullanılan |
| --- | --- |
| Çatı | Expo SDK 57, React Native 0.86 (New Architecture), React 19 |
| Dil | TypeScript, `strict` mod, `any` kullanılmaz |
| Depolama | `@react-native-async-storage/async-storage` |
| Bildirim | `expo-notifications` (yerel, zamanlanmış) |
| Tarih/saat seçimi | `@react-native-community/datetimepicker` |
| Build ve dağıtım | EAS Build (dahili dağıtım, uzaktan sürüm numarası) |

## Mimari

Proje **Clean Architecture** ile katmanlara ayrılmıştır. Bağımlılıklar her zaman içe, `domain` katmanına doğrudur; `domain` hiçbir kütüphaneye bağlı değildir.

```mermaid
flowchart LR
    presentation["presentation<br/>ekranlar · bileşenler · context"] --> domain["domain<br/>varlıklar · kurallar · arayüzler"]
    data["data<br/>AsyncStorage · bildirimler"] --> domain
    app["App.tsx<br/>bağımlılıkları birleştirir"] --> presentation
    app --> data
```

| Katman | Sorumluluk |
| --- | --- |
| `domain` | Ödeme planı, aylık örnek, maaş, görünüm ve hatırlatıcı varlıkları; doğrulama, tekrar hesabı, aylık özet, maaş oranı ve hatırlatma planlama gibi saf iş kuralları; repository ve servis arayüzleri. |
| `data` | Arayüzlerin uygulamaları: sürümlü JSON kayıtları, sıralı yazma kuyruğu, bozuk veriye karşı yedekleme, `expo-notifications` tabanlı planlayıcı. |
| `presentation` | React Native ekranları, ortak arayüz bileşenleri, durum yönetimi (context), tema ve biçimlendirme. |

Öne çıkan kararlar:

- **Ödeme bir plan, ekrandaki satır onun aylık örneğidir.** Plan; tutarı, ilk son ödeme tarihini ve tekrar sayısını (1–12 ya da süresiz) tutar. Ödendi bilgisi ay anahtarlarıyla (`2026-10`) saklanır, aylık örnekler bu bilgiden hesaplanır. Böylece süresiz tekrar için sonsuz kayıt üretilmez.
- **Kayıt biçimi sürümlüdür.** Eski (tek aylık) kayıtlar ilk açılışta yeni biçime otomatik taşınır; taşımadan önce ham veri yedeklenir.
- **Para kuruş cinsinden tam sayı** olarak tutulur; ondalık hatası oluşmaz.
- **Repository'ler yazmaları sıraya alır**; eşzamanlı işlemler birbirini ezmez. Okunamayan kayıt silinmez, yedeklenir.
- **İş kuralları saf fonksiyonlardır** (`getOccurrencesInMonth`, `planReminders`, `calculateSalaryBreakdown`); arayüzden bağımsız test edilebilir.
- **Formlar ve sayfalar aynı pencerede açılır.** Android'de React Native `Modal` ayrı bir pencere olduğundan kenardan kenara ekran modunda klavye olaylarını almaz; aynı pencerede kalmak klavyenin kaydet düğmesini kapatmasını önler.

<details>
<summary><b>Klasör yapısı</b></summary>

```text
src/
├── domain/
│   ├── entities/        # Payment (plan + aylık örnek), Salary, Appearance, Reminder
│   ├── repositories/    # Repository arayüzleri
│   ├── services/        # IReminderScheduler
│   └── errors.ts        # DomainError, PersistenceError
├── data/
│   ├── repositories/    # AsyncStorage tabanlı uygulamalar
│   ├── notifications/   # ExpoReminderScheduler
│   └── storage/         # KeyValueStorage, VersionedJsonStore, JSON yardımcıları
└── presentation/
    ├── screens/         # Ana ekran, ödeme formu, maaş, ayarlar
    ├── components/      # Uygulamaya özel bileşenler
    │   └── ui/          # Genel bileşenler: Button, Chip, AmountField, SheetModal…
    ├── context/         # Ödeme, maaş, hatırlatıcı, diyalog, bildirim çubuğu
    ├── hooks/           # usePaymentRemoval, usePersistedState, useAppReset…
    ├── theme/           # Paletler, tema sağlayıcı, ortak stiller
    └── utils/           # Tarih, para ve yüzde biçimlendirme
```

</details>

## Geliştirme

**Gereksinimler:** Node.js 20.19+ / 22.13+ / 24.3+, JDK 17, Android SDK (emülatör ya da USB hata ayıklaması açık bir cihaz).

```bash
git clone https://github.com/BatuhanKANBER/OdemeTakip.git
cd OdemeTakip
npm install
npx expo run:android      # geliştirme derlemesini kurar ve Metro'yu başlatır
```

`android/` klasörü `app.json` ayarlarından üretilir (Continuous Native Generation) ve depoya eklenmez; native ayarlar `app.json` ve `plugins/` üzerinden yapılır.

| Komut | Açıklama |
| --- | --- |
| `npm run typecheck` | TypeScript tip kontrolü |
| `npx expo-doctor` | Bağımlılık ve yapılandırma kontrolü |
| `npx expo run:android --variant release` | Yerelde release derlemesi |

## Build ve dağıtım

Build'ler [EAS Build](https://docs.expo.dev/build/introduction/) ile alınır. Android imza anahtarı EAS'te saklanır; `versionCode` her production build'de otomatik artar.

```bash
npx eas-cli build -p android --profile production   # imzalı APK, dahili dağıtım
```

APK'yı küçük tutmak için `expo-build-properties` ile şu ayarlar açıktır:

- **Yalnızca ARM mimarileri** (`arm64-v8a`, `armeabi-v7a`). Telefonların neredeyse tamamı ARM işlemcilidir; x86 kütüphaneleri pratikte yalnızca emülatörlerde kullanılır. Geliştirme derlemesi bağlı cihazın mimarisine göre derlendiği için x86 emülatörlerde de çalışır. x86 bir emülatörde release derlemesi denemek için `buildArchs` listesine `x86_64` eklenmelidir.
- **R8 ile kod küçültme** ve kullanılmayan kaynakların temizlenmesi.
- **Sıkıştırılmış native kütüphaneler** (`useLegacyPackaging`). Kütüphanelerin indirme boyutu yarıdan fazla azalır; kurulumda yalnızca cihazın mimarisine ait olanlar açılır.

Build tamamlandığında Expo bir kurulum sayfası ve QR kod üretir. Yeni bir sürüm yayınlandığında bu README'deki bağlantı ve [`docs/install-qr.png`](docs/install-qr.png) güncellenmelidir.

| Profil | Çıktı | Kullanım |
| --- | --- | --- |
| `production` | APK, dahili dağıtım | Telefona doğrudan kurulum |
| `preview` | APK, dahili dağıtım | Test sürümleri |
