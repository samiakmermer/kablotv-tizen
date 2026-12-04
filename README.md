# Kablo TV – Samsung Tizen TV kabuk uygulaması

Kablo TV Her Yerde'nin web sürümünü (https://tvheryerde.com.tr) eski Samsung Tizen TV'lerde
çalıştıran basit bir kabuk uygulaması. Samsung UE55RU7400 (2019, Tizen 5.0) üzerinde denendi.

> **Resmî değildir.** Bu proje Türksat ile bağlantılı değildir. "Kablo TV" ve "TV Her Yerde"
> adları ve logoları sahiplerine aittir. Uygulama içerik barındırmaz ve hiçbir kopya korumasını
> (DRM) aşmaz; yalnızca sitenin kendisini, kendi hesabınızla açar.

## Neden gerekli?

Tizen 5.0'ın tarayıcı motoru, sitenin kullandığı bazı yeni JavaScript özelliklerini
(`globalThis`, `Array.prototype.flat`, `Object.fromEntries` vb.) desteklemiyor. Bu yüzden
site TV tarayıcısında boş ekranda kalıyor.

Uygulama siteyi kendi içinde yükler ve sitenin kodu çalışmadan önce eksik özellikleri ekler
(`js/main.js` → `yamalariEkle`).

## Özellikler

- Kayıtlı adres varsa site doğrudan açılır.
- **Sarı tuş**: adres / teşhis ekranına döner.
- **Kırmızı tuş**: hata panelini açar/kapatır (JavaScript hataları, ağ hataları, video ve DRM olayları).
- **Teşhis** ekranı: tarayıcı motoru, sayfanın ve script dosyalarının indirilip çalıştırılabildiği.
- ES5 ile yazılmıştır, eski TV'lerde de çalışır.

## Kurulum

1. [Tizen Studio](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html) kurun.
   Package Manager'da: **Main SDK → Tizen SDK tools** (Baseline SDK + Web IDE),
   **Extension SDK → TV Extensions** ve **Samsung Certificate Extension**.
2. TV'de geliştirici modunu açın: **Uygulamalar** ekranında kumandadan `1 2 3 4 5` →
   *Developer mode* **On** → bilgisayarınızın IP adresi → TV'yi fişten çekip yeniden başlatın.
3. Tizen Studio'da **Device Manager** ile TV'ye bağlanın (IP, port 26101).
   Device Manager menüde yoksa: `C:\tizen-studio\tools\sdb connect <TV-IP>`.
4. **Certificate Manager** → `+` → **Samsung** → **TV** → yeni yazar sertifikası →
   Samsung hesabıyla giriş → yetki seviyesi **Public** (TV'nin DUID'i otomatik eklenir).
5. Tizen Studio'da **File → New → Tizen Project → Template → TV-samsung → Web Application →
   Basic Project** ile boş bir proje oluşturun ve bu depodaki dosyaları içine kopyalayın
   (`config.xml`, `index.html`, `icon.png`, `css/`, `js/`).
6. Projeye sağ tıklayın → **Run As → Tizen Web Application**.
7. TV'de adres olarak `https://tvheryerde.com.tr` girip **Kaydet ve aç**'a basın.

## Bilinen sorunlar

- **"Uninstalling the package... Fail"**: Bazı TV'lerde Tizen Studio eski sürümü silemiyor.
  `config.xml` içindeki `KbloTVKbk8` kimliğinin sonundaki sayıyı artırıp (her iki yerde)
  yeniden kurun, eski kopyayı TV'de **Uygulamalar → Ayarlar**'dan silin.
- **Debug As** bu TV'de çalışmıyor; hataları görmek için uygulamadaki kırmızı tuş paneli ve
  Teşhis ekranı kullanılabilir.
- Geliştirici modunda kurulan uygulamalar bir süre sonra TV'den silinebilir; yeniden kurmak gerekir.
- Site güncellenip yeni bir özellik kullanmaya başlarsa uygulama yeniden boş kalabilir.
  Kırmızı tuş panelinde görünen eksik özellik `yamalariEkle` içine eklenmelidir.

## Dosyalar

| Dosya | Açıklama |
|---|---|
| `config.xml` | Tizen uygulama ayarları (kimlik, izinler, içerik güvenlik politikası) |
| `index.html` | Adres, hata ve teşhis ekranları |
| `js/main.js` | Kumanda gezinmesi, teşhis, siteyi uygulama içinde çalıştırma, yamalar |
| `css/style.css` | 1920x1080 TV ekranı için stiller |
| `icon.png` | Uygulama simgesi |
