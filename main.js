/*
 * Kablo TV Kabuk - Samsung Tizen TV için basit kabuk uygulaması.
 * Açılışta kayıtlı web adresine ulaşılabiliyor mu diye bakar,
 * ulaşılıyorsa doğrudan o sayfaya geçer; ulaşılamıyorsa nedenini açıklar.
 * "Teşhis" ekranı, sitenin bu TV'de neden açılmadığını bulmaya yardım eder.
 * Eski TV'lerle uyum için ES5 ile yazılmıştır.
 */
(function () {
  'use strict';

  // İsterseniz varsayılan adresi buraya yazın; boş bırakılırsa ilk açılışta sorulur.
  var VARSAYILAN_URL = '';
  var ANAHTAR = 'kablotv_url';
  var ZAMAN_ASIMI_MS = 12000;
  var BEKLEME_MS = 3000;   // açılışta "ayarlar için OK" süresi

  var TUS = { SOL: 37, YUKARI: 38, SAG: 39, ASAGI: 40, OK: 13, GERI: 10009,
              IME_TAMAM: 65376, IME_IPTAL: 65385 };

  var aktifEkran = null;
  var odakListesi = [];
  var odakIndex = 0;
  var siteModu = false;   // site uygulama içinde çalışırken kumanda tuşlarına karışmayız
  var oturum = 0;          // her yeni bağlantı denemesinde artar; eski denemeleri geçersiz kılar

  function $(id) { return document.getElementById(id); }

  function urlOku() {
    try { return localStorage.getItem(ANAHTAR) || VARSAYILAN_URL; }
    catch (e) { return VARSAYILAN_URL; }
  }
  function urlYaz(u) {
    try { localStorage.setItem(ANAHTAR, u); } catch (e) { /* yoksay */ }
  }
  function urlDuzelt(u) {
    u = (u || '').replace(/^\s+|\s+$/g, '');
    if (u && !/^https?:\/\//i.test(u)) { u = 'https://' + u; }
    return u;
  }

  // ---------- Ekran ve odak yönetimi ----------
  function ekranGoster(id) {
    var ekranlar = document.querySelectorAll('.ekran');
    for (var i = 0; i < ekranlar.length; i++) { ekranlar[i].className = 'ekran gizli'; }
    aktifEkran = $(id);
    aktifEkran.className = 'ekran';
    odakListesi = Array.prototype.slice.call(aktifEkran.querySelectorAll('button, input'));
    odakIndex = 0;
    odakla(0);
  }

  function odakla(i) {
    if (!odakListesi.length) { return; }
    if (i < 0) { i = 0; }
    if (i >= odakListesi.length) { i = odakListesi.length - 1; }
    for (var k = 0; k < odakListesi.length; k++) {
      odakListesi[k].className = odakListesi[k].className.replace(/\s*odak/g, '');
    }
    odakIndex = i;
    var el = odakListesi[i];
    el.className += ' odak';
    if (el.tagName !== 'INPUT') { el.focus(); }
  }

  function aktifEleman() { return odakListesi[odakIndex]; }

  // ---------- Basit XHR yardımcısı ----------
  function getir(url, bitince) {
    var bitti = false;
    function son(hata, metin, durum) {
      if (bitti) { return; }
      bitti = true;
      bitince(hata, metin, durum);
    }
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.timeout = ZAMAN_ASIMI_MS;
      xhr.onload = function () { son(null, xhr.responseText, xhr.status); };
      xhr.onerror = function () { son('erişilemedi (sertifika veya ağ hatası)'); };
      xhr.ontimeout = function () { son('zaman aşımı'); };
      xhr.send();
    } catch (e) {
      son('başlatılamadı: ' + e.message);
    }
    setTimeout(function () { son('yanıt yok'); }, ZAMAN_ASIMI_MS + 2000);
  }

  // ---------- Bağlantı denemesi ----------
  function baglan() {
    var url = urlOku();
    if (!url) { ayarAc(); return; }

    var benim = ++oturum;
    ekranGoster('ekran-baglan');
    $('durum').textContent = 'Bağlanılıyor… ' + url;
    $('ipucu').textContent = 'Ayarlar ve teşhis için OK tuşuna basın';

    setTimeout(function () {
      if (benim !== oturum) { return; }
      $('ipucu').textContent = '';
      getir(url, function (hata) {
        if (benim !== oturum) { return; }
        if (!hata) { ac(url); }
        else {
          hataGoster(url, 'Sunucuyla bağlantı kurulamadı (' + hata + '). Bu genellikle bir ' +
                          'sertifika (güvenlik) sorunu ya da internet bağlantısı sorunudur.');
        }
      });
    }, BEKLEME_MS);
  }

  function ac(url) {
    var benim = ++oturum;
    ekranGoster('ekran-baglan');
    $('durum').textContent = 'Açılıyor… ' + url;
    $('ipucu').textContent = '';
    // Sayfaya geçilebilirse bu sayfa (ve bu zamanlayıcı) yok olur.
    setTimeout(function () {
      if (benim !== oturum) { return; }
      hataGoster(url, 'Sunucuya ulaşıldı ama TV sayfaya geçemedi. Site bu TV\'nin tarayıcı ' +
                      'motorunu desteklemiyor ya da yönlendirmeyi engelliyor olabilir.');
    }, 20000);
    window.location.replace(url);
  }

  function hataGoster(url, mesaj) {
    oturum++;
    $('hata-mesaj').textContent = mesaj;
    $('hata-url').textContent = url;
    $('tv-saat').textContent = new Date().toLocaleString();
    ekranGoster('ekran-hata');
  }

  function ayarAc() {
    oturum++;
    $('url-girdi').value = urlOku();
    ekranGoster('ekran-ayar');
  }

  function cikis() {
    try { tizen.application.getCurrentApplication().exit(); }
    catch (e) { window.close(); }
  }

  // ---------- Teşhis ----------
  function satirEkle(metin) {
    var p = $('teshis-cikti');
    p.textContent += metin + '\n';
  }

  function ozellikDene(ad, kod) {
    try { new Function(kod); return ad + ': VAR'; }
    catch (e) { return ad + ': YOK'; }
  }

  function adresCoz(src, taban) {
    if (/^https?:\/\//i.test(src)) { return src; }
    var m = taban.match(/^(https?:)\/\/[^\/]+/i);
    var koken = m ? m[0] : '';
    var protokol = m ? m[1] : 'https:';
    if (src.indexOf('//') === 0) { return protokol + src; }
    if (src.charAt(0) === '/') { return koken + src; }
    var dizin = taban.replace(/[?#].*$/, '');
    dizin = dizin.substring(0, dizin.lastIndexOf('/') + 1);
    if (dizin.length <= koken.length) { dizin = koken + '/'; }
    return dizin + src;
  }

  function kisalt(s, n) { s = String(s); return s.length > n ? s.substring(0, n) + '…' : s; }

  function teshis() {
    var url = urlOku();
    oturum++;
    $('teshis-cikti').textContent = '';
    ekranGoster('ekran-teshis');

    var ua = navigator.userAgent;
    var krom = ua.match(/Chrome\/(\d+)/);
    satirEkle('Tarayıcı motoru: ' + (krom ? 'Chromium ' + krom[1] : 'bilinmiyor'));
    try { new Function('return 1'); satirEkle('Kod denetimi: açık'); }
    catch (e) { satirEkle('Kod denetimi: KAPALI (' + e.name + ') - aşağıdaki sonuçlar geçersiz'); }
    satirEkle('UA: ' + kisalt(ua, 150));
    satirEkle([
      ozellikDene('?.', 'var a; a?.b;'),
      ozellikDene('??', 'var a; a ?? 1;'),
      ozellikDene('async', 'async function f(){ await 1; }'),
      ozellikDene('...obj', 'var o = {...{a:1}};'),
      ozellikDene('#özel', 'class A { #x = 1; }'),
      ozellikDene('catch{}', 'try{}catch{}'),
      ozellikDene('for await', 'async function f(){ for await (var x of []){} }'),
      ozellikDene('**', 'var a = 2 ** 3;'),
      ozellikDene('=>', 'var f = () => 1;')
    ].join('   '));
    satirEkle('');
    satirEkle('Adres: ' + url);

    getir(url, function (hata, html, durum) {
      if (hata) { satirEkle('Sayfa: ' + hata); satirEkle('TESHIS BITTI'); return; }
      satirEkle('Sayfa: alındı (HTTP ' + durum + ', ' + html.length + ' bayt)');

      var etiketler = [];
      var re = /<script\b([^>]*)>/gi, m;
      while ((m = re.exec(html)) !== null) {
        var oz = m[1];
        var src = oz.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i);
        etiketler.push({
          src: src ? adresCoz(src[1], url) : null,
          modul: /\btype\s*=\s*["']?module/i.test(oz),
          nomodule: /\bnomodule\b/i.test(oz)
        });
      }
      var dissal = [];
      for (var i = 0; i < etiketler.length; i++) { if (etiketler[i].src) { dissal.push(etiketler[i]); } }
      satirEkle('Script sayısı: ' + etiketler.length + ' (dış dosya: ' + dissal.length + ')');
      dissal = dissal.slice(0, 10);

      var sira = 0;
      (function sonraki() {
        if (sira >= dissal.length) { satirEkle(''); satirEkle('TESHIS BITTI'); return; }
        var s = dissal[sira++];
        var ad = kisalt(s.src.replace(/^https?:\/\//, ''), 70) +
                 (s.modul ? ' [module]' : '') + (s.nomodule ? ' [nomodule]' : '');
        getir(s.src, function (h, kod) {
          if (h) { satirEkle('✗ ' + ad + ' → ' + h); sonraki(); return; }
          if (s.modul) {
            satirEkle('• ' + ad + ' → indirildi (module, sözdizimi denetlenmedi)');
          } else {
            try { new Function(kod); satirEkle('✓ ' + ad + ' → çalıştırılabilir'); }
            catch (e) { satirEkle('✗ ' + ad + ' → ' + e.name + ': ' + kisalt(e.message, 80)); }
          }
          sonraki();
        });
      })();
    });
  }


  // ---------- Siteyi uygulama içinde çalıştırma (test) ----------
  // Sitenin sayfasını ve kodunu bu uygulamanın içine yükler; oluşan hataları
  // ekranın altındaki kayıt panelinde gösterir.
  var kayitKutusu = null, kayitlar = [];
  var sonKayit = '', tekrar = 0, panelAcik = false;
  var baslangicAdresi = location.href;
  function kayit(m) {
    m = String(m);
    // İstatistik/reklam adreslerinin hataları önemsiz; paneli doldurmasın.
    if (/google-analytics|googletagmanager|doubleclick|gstatic\.com\/analytics/i.test(m)) { return; }
    m = kisalt(m, 170);
    if (m === sonKayit && kayitlar.length) {
      tekrar++;
      kayitlar[kayitlar.length - 1] = m + '  (x' + (tekrar + 1) + ')';
    } else {
      sonKayit = m; tekrar = 0;
      kayitlar.push(m);
      if (kayitlar.length > 16) { kayitlar.shift(); }
    }
    if (kayitKutusu) { kayitKutusu.textContent = kayitlar.join('\n'); }
  }
  function kayitKutusuEkle() {
    kayitKutusu = document.createElement('pre');
    kayitKutusu.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;margin:0;z-index:2147483647;' +
      'max-height:45%;overflow:hidden;background:rgba(0,0,0,.8);color:#ffde59;font:18px/1.3 monospace;' +
      'padding:10px 16px;white-space:pre-wrap;word-break:break-all;pointer-events:none;');
    kayitKutusu.textContent = kayitlar.join('\n');
    kayitKutusu.style.display = panelAcik ? 'block' : 'none';
    document.body.appendChild(kayitKutusu);
  }
  function hataDinleyicileri() {
    window.onerror = function (msg, src, satir, sutun) {
      kayit('HATA: ' + msg + (src ? ' @' + kisalt(src, 50) + ':' + satir + ':' + sutun : ''));
    };
    window.addEventListener('unhandledrejection', function (e) {
      var r = e.reason;
      kayit('PROMISE: ' + (r && (r.message || r)));
    });
    ['error', 'warn'].forEach(function (tur) {
      var eski = console[tur];
      console[tur] = function () {
        try { kayit('console.' + tur + ': ' + Array.prototype.slice.call(arguments).join(' ')); } catch (e) { }
        if (eski) { eski.apply(console, arguments); }
      };
    });

    // Video oynatıcı olayları (yalnızca kayıt; hiçbir şeyi değiştirmez).
    var medyaAdlari = { 1: 'İPTAL', 2: 'AĞ', 3: 'ÇÖZÜMLEME (decode)', 4: 'DESTEKLENMEYEN KAYNAK' };
    document.addEventListener('error', function (e) {
      var v = e.target;
      if (v && (v.tagName === 'VIDEO' || v.tagName === 'AUDIO')) {
        var me = v.error;
        kayit('VİDEO HATASI: ' + (me ? (medyaAdlari[me.code] || me.code) + (me.message ? ' - ' + me.message : '') : '?'));
      }
    }, true);
    ['loadedmetadata', 'playing', 'waiting', 'stalled', 'ended', 'encrypted'].forEach(function (olay) {
      document.addEventListener(olay, function (e) {
        var v = e.target;
        if (v && (v.tagName === 'VIDEO' || v.tagName === 'AUDIO')) {
          kayit('video: ' + olay + (olay === 'loadedmetadata' ? ' ' + v.videoWidth + 'x' + v.videoHeight : '') +
                (olay === 'encrypted' ? ' (korumalı yayın: ' + e.initDataType + ')' : ''));
        }
      }, true);
    });
    // Hangi kopya koruması sistemini istediğini ve TV'nin destekleyip desteklemediğini kaydet.
    if (navigator.requestMediaKeySystemAccess) {
      var drmEski = navigator.requestMediaKeySystemAccess.bind(navigator);
      navigator.requestMediaKeySystemAccess = function (ks, ayar) {
        return drmEski(ks, ayar).then(function (r) { kayit('DRM destekleniyor: ' + ks); return r; },
                                      function (e) { kayit('DRM desteklenmiyor: ' + ks + ' - ' + (e && e.message)); throw e; });
      };
    } else {
      kayit('Not: bu motorda EME (DRM arayüzü) yok');
    }
    if (window.MediaSource && MediaSource.isTypeSupported) {
      var turEski = MediaSource.isTypeSupported.bind(MediaSource), sorulan = {};
      MediaSource.isTypeSupported = function (t) {
        var r = turEski(t);
        if (!r && !sorulan[t]) { sorulan[t] = 1; kayit('Desteklenmeyen format: ' + t); }
        return r;
      };
    }
    var acEski = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m, u) {
      var x = this;
      x.addEventListener('error', function () { kayit('AĞ HATASI (xhr): ' + u); });
      x.addEventListener('load', function () { if (x.status >= 400) { kayit('HTTP ' + x.status + ': ' + u); } });
      return acEski.apply(x, arguments);
    };
    if (window.fetch) {
      var fEski = window.fetch;
      window.fetch = function (girdi, ayar) {
        var u = typeof girdi === 'string' ? girdi : (girdi && girdi.url);
        return fEski.call(window, girdi, ayar).then(function (r) {
          if (!r.ok) { kayit('HTTP ' + r.status + ' (fetch): ' + u); }
          return r;
        }, function (e) { kayit('AĞ HATASI (fetch): ' + u + ' ' + (e && e.message)); throw e; });
      };
    } else {
      kayit('Not: bu motorda fetch yok');
    }
  }


  // ---------- Eski motor için eksik özellik yamaları ----------
  // Tizen 5.0'ın tarayıcı motorunda olmayan, yeni sitelerin kullandığı özellikler.
  function tanimla(nesne, ad, deger) {
    if (nesne[ad]) { return false; }
    try { Object.defineProperty(nesne, ad, { value: deger, writable: true, configurable: true, enumerable: false }); }
    catch (e) { nesne[ad] = deger; }
    return true;
  }
  function yamalariEkle() {
    var eklenen = [];
    function ekle(nesne, ad, deger, etiket) { if (tanimla(nesne, ad, deger)) { eklenen.push(etiket || ad); } }

    if (typeof globalThis === 'undefined') { window.globalThis = window; eklenen.push('globalThis'); }
    ekle(window, 'queueMicrotask', function (cb) { Promise.resolve().then(cb); });
    ekle(Object, 'fromEntries', function (girdi) {
      var o = {};
      Array.from(girdi).forEach(function (c) { o[c[0]] = c[1]; });
      return o;
    });
    ekle(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
    ekle(Array.prototype, 'flat', function (derinlik) {
      derinlik = derinlik === undefined ? 1 : Number(derinlik);
      var sonuc = [];
      (function dolas(dizi, d) {
        for (var i = 0; i < dizi.length; i++) {
          if (!(i in dizi)) { continue; }
          if (Array.isArray(dizi[i]) && d > 0) { dolas(dizi[i], d - 1); } else { sonuc.push(dizi[i]); }
        }
      })(this, derinlik);
      return sonuc;
    }, 'flat');
    ekle(Array.prototype, 'flatMap', function (fn, bu) { return Array.prototype.map.call(this, fn, bu).flat(1); }, 'flatMap');
    function at(i) {
      i = Math.trunc(i) || 0;
      if (i < 0) { i += this.length; }
      return (i < 0 || i >= this.length) ? undefined : this[i];
    }
    ekle(Array.prototype, 'at', at, 'Array.at');
    ekle(String.prototype, 'at', at, 'String.at');
    ekle(Array.prototype, 'findLast', function (fn, bu) {
      for (var i = this.length - 1; i >= 0; i--) { if (fn.call(bu, this[i], i, this)) { return this[i]; } }
      return undefined;
    });
    ekle(Array.prototype, 'findLastIndex', function (fn, bu) {
      for (var i = this.length - 1; i >= 0; i--) { if (fn.call(bu, this[i], i, this)) { return i; } }
      return -1;
    });
    ekle(String.prototype, 'replaceAll', function (aranan, yerine) {
      if (aranan instanceof RegExp) { return this.replace(aranan, yerine); }
      if (typeof yerine === 'function') {
        return this.replace(new RegExp(String(aranan).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), yerine);
      }
      return String(this).split(String(aranan)).join(String(yerine));
    });
    ekle(String.prototype, 'matchAll', function (re) {
      var bayrak = re.flags !== undefined ? re.flags : 'g';
      if (bayrak.indexOf('g') < 0) { bayrak += 'g'; }
      var r = new RegExp(re.source !== undefined ? re.source : re, bayrak);
      var s = String(this), liste = [], m;
      while ((m = r.exec(s)) !== null) { liste.push(m); if (m[0] === '') { r.lastIndex++; } }
      return liste[Symbol.iterator]();
    });
    ekle(String.prototype, 'trimStart', function () { return String(this).replace(/^\s+/, ''); });
    ekle(String.prototype, 'trimEnd', function () { return String(this).replace(/\s+$/, ''); });
    ekle(Promise, 'allSettled', function (liste) {
      return Promise.all(Array.from(liste).map(function (p) {
        return Promise.resolve(p).then(function (v) { return { status: 'fulfilled', value: v }; },
                                       function (e) { return { status: 'rejected', reason: e }; });
      }));
    });
    ekle(Promise.prototype, 'finally', function (fn) {
      return this.then(function (v) { return Promise.resolve(fn()).then(function () { return v; }); },
                       function (e) { return Promise.resolve(fn()).then(function () { throw e; }); });
    }, 'Promise.finally');
    ekle(window, 'structuredClone', function (v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); });
    return eklenen;
  }

  function koduCalistir(kod, ad) {
    try { (0, eval)(kod); kayit('✓ çalıştı: ' + ad); }
    catch (e) { kayit('✗ ' + ad + ' → ' + e.name + ': ' + e.message); }
  }

  function siteIcindeCalistir() {
    var url = urlOku();
    var m = url.match(/^https?:\/\/[^\/]+/i);
    var koken = m ? m[0] : url;
    siteModu = true;
    oturum++;
    kayitlar = [];
    hataDinleyicileri();
    kayit('Uygulama içi açılış: ' + url);
    var y = yamalariEkle();
    kayit('Eklenen yamalar: ' + (y.length ? y.join(', ') : 'yok'));

    getir(url, function (hata, html) {
      if (hata) { kayitKutusuEkle(); kayit('Sayfa alınamadı: ' + hata); return; }
      var doc = new DOMParser().parseFromString(html, 'text/html');

      // Başlık bölümü: kendi stilimizi kaldır, sitenin stillerini ve base adresini ekle.
      document.head.innerHTML = '<meta charset="utf-8">';
      var base = document.createElement('base');
      base.href = koken + '/';
      document.head.appendChild(base);
      var parcalar = doc.head.querySelectorAll('link[rel="stylesheet"], style, meta[name="viewport"]');
      for (var i = 0; i < parcalar.length; i++) { document.head.appendChild(document.importNode(parcalar[i], true)); }

      // Gövde: sitenin gövdesi (scriptler hariç).
      var scriptler = Array.prototype.slice.call(doc.querySelectorAll('script'));
      for (var k = 0; k < scriptler.length; k++) {
        if (scriptler[k].parentNode) { scriptler[k].parentNode.removeChild(scriptler[k]); }
      }
      document.body.removeAttribute('style');
      document.body.innerHTML = doc.body.innerHTML;
      kayitKutusuEkle();

      try { history.replaceState(null, '', '/'); kayit('Adres "/" yapıldı'); }
      catch (e) { kayit('Adres değiştirilemedi: ' + e.message); }

      var sira = 0;
      (function sonraki() {
        if (sira >= scriptler.length) { kayit('Tüm scriptler yüklendi.'); return; }
        var s = scriptler[sira++];
        var src = s.getAttribute('src');
        if (!src) { koduCalistir(s.textContent, 'satır içi script'); sonraki(); return; }
        var adres = adresCoz(src, koken + '/');
        var ad = kisalt(adres.replace(/^https?:\/\//, ''), 60);
        getir(adres, function (h, kod) {
          if (h) { kayit('✗ indirilemedi: ' + ad + ' → ' + h); }
          else { koduCalistir(kod, ad); }
          sonraki();
        });
      })();
    });
  }

  // ---------- Düğme eylemleri ----------
  function eylem(ad) {
    switch (ad) {
      case 'tekrar': baglan(); break;
      case 'yine': ac(urlOku()); break;
      case 'ayar': ayarAc(); break;
      case 'teshis': teshis(); break;
      case 'icinde': siteIcindeCalistir(); break;
      case 'cikis': cikis(); break;
      case 'kaydet':
        var u = urlDuzelt($('url-girdi').value);
        if (u) { urlYaz(u); $('url-girdi').blur(); siteIcindeCalistir(); }
        break;
      case 'ayar-teshis':
        var t = urlDuzelt($('url-girdi').value);
        if (t) { urlYaz(t); $('url-girdi').blur(); teshis(); }
        break;
      case 'iptal':
        $('url-girdi').blur();
        if (urlOku()) { baglan(); } else { cikis(); }
        break;
    }
  }

  document.addEventListener('click', function (e) {
    var a = e.target && e.target.getAttribute && e.target.getAttribute('data-eylem');
    if (a) { eylem(a); }
  });

  // ---------- Kumanda tuşları ----------
  try { tizen.tvinputdevice.registerKey('ColorF0Red'); tizen.tvinputdevice.registerKey('ColorF2Yellow'); }
  catch (e) { /* TV dışı ortam */ }

  document.addEventListener('keydown', function (e) {
    // Kırmızı tuş: hata panelini aç/kapa.  Sarı tuş: ayarlar/teşhis ekranına dön.
    if (e.keyCode === 403 && kayitKutusu) {
      panelAcik = !panelAcik;
      kayitKutusu.style.display = panelAcik ? 'block' : 'none';
      e.preventDefault(); return;
    }
    if (e.keyCode === 405 && siteModu) {
      try { sessionStorage.setItem('kablotv_ayar', '1'); } catch (x) { }
      location.href = baslangicAdresi;
      e.preventDefault(); return;
    }
    if (siteModu) { return; }
    // Açılış ekranında OK: bağlantıyı durdur, ayarlara git.
    if (aktifEkran && aktifEkran.id === 'ekran-baglan') {
      if (e.keyCode === TUS.OK) { ayarAc(); e.preventDefault(); }
      else if (e.keyCode === TUS.GERI) { cikis(); e.preventDefault(); }
      return;
    }

    var el = aktifEleman();
    var girdideYaziyor = el && el.tagName === 'INPUT' && document.activeElement === el;

    // Ekran klavyesi açıkken sol/sağ tuşları imleci hareket ettirsin.
    if (girdideYaziyor && (e.keyCode === TUS.SOL || e.keyCode === TUS.SAG)) { return; }

    switch (e.keyCode) {
      case TUS.SOL:
      case TUS.YUKARI:
        if (girdideYaziyor) { el.blur(); }
        odakla(odakIndex - 1); e.preventDefault(); break;
      case TUS.SAG:
      case TUS.ASAGI:
        if (girdideYaziyor) { el.blur(); }
        odakla(odakIndex + 1); e.preventDefault(); break;
      case TUS.IME_TAMAM:
        if (girdideYaziyor) { el.blur(); odakla(odakIndex + 1); }
        break;
      case TUS.IME_IPTAL:
        if (girdideYaziyor) { el.blur(); }
        break;
      case TUS.OK:
        if (!el) { break; }
        if (el.tagName === 'INPUT') {
          if (girdideYaziyor) { el.blur(); odakla(odakIndex + 1); } else { el.focus(); }
        } else {
          eylem(el.getAttribute('data-eylem'));
        }
        e.preventDefault(); break;
      case TUS.GERI:
        if (girdideYaziyor) { el.blur(); }
        else if (aktifEkran && aktifEkran.id === 'ekran-teshis') { ayarAc(); }
                else { cikis(); }
        e.preventDefault(); break;
    }
  });

  // Adres kayıtlıysa site doğrudan uygulama içinde açılır.
  // Sarı tuşla dönüldüyse ya da adres yoksa adres/teşhis ekranı gelir.
  window.onload = function () {
    var ayarIstendi = false;
    try { ayarIstendi = sessionStorage.getItem('kablotv_ayar') === '1'; sessionStorage.removeItem('kablotv_ayar'); }
    catch (e) { }
    if (urlOku() && !ayarIstendi) { siteIcindeCalistir(); } else { ayarAc(); }
  };
})();
