/**
 * BZG İnsan Kaynakları – Kurye Takip, Paket Dağıtım ve İş Başvuruları (sürüm 9)
 * Google Apps Script sunucusu. Ekranlar https://bzgik.github.io adresindedir;
 * bu dosya onlara JSON API olarak hizmet verir (doPost).
 *
 * Kurulum: Bu dosyanın tamamını Apps Script'teki "Kod.gs" dosyasına yapıştırın,
 * sonra Dağıt > Dağıtımları yönet > Düzenle > Yeni sürüm > Dağıt.
 */

var SURUM = 9;
var GEO_SURUM = '3'; // konum bulma yöntemi değişince artar; eski (yanlış olabilecek) konumlar bir kez yeniden hesaplanır
var TZ = 'Europe/Istanbul';
var TABLO_ID = '1kQ-FaFz4OmxiRQXftgWlMnYgRvnUL-0fCPYcM8ULr4o'; // "BZG Kurye Takip" Google Tablosu
var SITE = 'https://bzgik.github.io';
var SAYFA = { KURYE: 'Kuryeler', MESAI: 'Mesailer', AYAR: 'Ayarlar', PAKET: 'Paketler', BOLGE: 'Bölgeler' };

// Kuryeler sayfası sütunları
var K = { ID: 0, AD: 1, TEL: 2, ARAC: 3, DURUM: 4, KAYIT: 5, HASH: 6, TUZ: 7, TOKEN: 8, TOKEN_T: 9, DEPO: 10 };
var KURYE_BASLIK = ['ID', 'Ad Soyad', 'Telefon', 'Araç Tipi', 'Durum', 'Kayıt Tarihi',
  'Şifre Özeti', 'Tuz', 'Oturum Anahtarı', 'Oturum Tarihi', 'Depo'];

// Mesailer sayfası sütunları
var M = { ID: 0, KID: 1, KAD: 2, TARIH: 3, GIRIS: 4, FOTO: 5, CIKIS: 6, SURE: 7, PAKET: 8,
  KUCRET: 9, SPAY: 10, KKAZANC: 11, SKAZANC: 12, DURUM: 13, ODEME: 14, ODEME_T: 15, NOT: 16,
  IADE: 17, DEPO: 18, UYG: 19 };
var MESAI_BASLIK = ['ID', 'Kurye ID', 'Kurye', 'Tarih', 'Giriş', 'Giriş Fotoğrafı', 'Çıkış',
  'Süre (dk)', 'Paket', 'Kurye Ücreti / Paket', 'Şirket Payı / Paket', 'Kurye Kazancı',
  'Şirket Kazancı', 'Durum', 'Ödeme', 'Ödeme Tarihi', 'Not', 'İade Paket', 'Depo', 'Uygulamada Teslim'];

// Paketler sayfası sütunları
var P = { ID: 0, TAKIP: 1, AD: 2, TEL: 3, ADRES: 4, MAH: 5, ILCE: 6, IL: 7, NOT: 8, KID: 9, KAD: 10,
  DURUM: 11, EKLENME: 12, EKLEYEN: 13, ATANMA: 14, TESLIM_T: 15, TESLIM_ALAN: 16, TESLIM_FOTO: 17,
  TESLIM_KONUM: 18, SEBEP: 19, MESAI: 20, KUCRET: 21, SPAY: 22, KOD: 23, ENLEM: 24, BOYLAM: 25, GECMIS: 26, HASSAS: 27 };
var PAKET_BASLIK = ['ID', 'Takip / Barkod No', 'Müşteri', 'Telefon', 'Adres', 'Mahalle', 'İlçe', 'İl', 'Not',
  'Kurye ID', 'Kurye', 'Durum', 'Eklenme', 'Ekleyen', 'Atanma', 'Teslim / Deneme Zamanı', 'Teslim Alan',
  'Teslim Fotoğrafı', 'Teslim Konumu', 'Teslim Edilemedi Sebebi', 'Mesai ID', 'Kurye Ücreti', 'Şirket Payı',
  'Müşteri Takip Kodu', 'Enlem', 'Boylam', 'Geçmiş', 'Konum Hassasiyeti'];
var NP = PAKET_BASLIK.length;
var P_METIN = {};
[P.ID, P.TAKIP, P.AD, P.TEL, P.ADRES, P.MAH, P.ILCE, P.IL, P.NOT, P.KID, P.KAD, P.DURUM, P.EKLEYEN,
  P.TESLIM_ALAN, P.TESLIM_FOTO, P.TESLIM_KONUM, P.SEBEP, P.MESAI, P.KOD, P.GECMIS, P.HASSAS].forEach(function (i) { P_METIN[i] = true; });

// Bölgeler sayfası: hangi mahalleye hangi kurye bakıyor (yeni paketler otomatik atanır)
var B = { ANAHTAR: 0, MAH: 1, ILCE: 2, KID: 3, KAD: 4, GUNCEL: 5 };
var BOLGE_BASLIK = ['Mahalle Anahtarı', 'Mahalle', 'İlçe', 'Kurye ID', 'Kurye', 'Güncelleme'];

var PD = { DEPO: 'Depoda', KURYEDE: 'Kuryede', YOLDA: 'Dağıtımda', TESLIM: 'Teslim edildi', OLMADI: 'Teslim edilemedi', IPTAL: 'İptal' };
var TESLIM_ALANLAR = ['Kendisi', 'Ailesi', 'Komşusu', 'Kapıcı / Güvenlik', 'İş yeri', 'Diğer'];
var SEBEPLER = ['Adreste kimse yok', 'Adres bulunamadı', 'Müşteriye ulaşılamadı', 'Müşteri teslim almadı', 'Adres değişikliği istendi', 'Diğer'];

var AYAR = {
  KUCRET: 'Kurye paket ücreti (TL)',
  SPAY: 'Şirket paket payı (TL)',
  SIFRE: 'Yönetici şifresi',
  ONAY: 'Paket onayı gerekli (EVET/HAYIR)',
  DESTEK: 'Müşteri hizmetleri numarası',
  TFOTO: 'Teslimde fotoğraf zorunlu (EVET/HAYIR)'
};
var AYAR_VARSAYILAN = [[AYAR.KUCRET, 40], [AYAR.SPAY, 11.6], [AYAR.SIFRE, '1234'], [AYAR.ONAY, 'EVET'],
  [AYAR.DESTEK, "'0541 172 96 15"], [AYAR.TFOTO, 'HAYIR']];
var VARSAYILAN_SIFRE = '1234';
var VARSAYILAN_DESTEK = '0541 172 96 15';

var DURUM = { ACIK: 'Mesaide', BEKLIYOR: 'Onay bekliyor', ONAY: 'Onaylandı', RED: 'Reddedildi' };
var ODEME = { YOK: 'Ödenmedi', VAR: 'Ödendi' };

/* ------------------------------------------------------------------ */
/* Web uygulaması ve API                                               */
/* ------------------------------------------------------------------ */

// Tarayıcıdan çağrılabilen işlemler (başka hiçbir fonksiyon dışarıya açık değildir)
var API = {
  ping: ping,
  // kurye
  kuryeKayit: kuryeKayit, kuryeGiris: kuryeGiris, kuryeDurum: kuryeDurum, kuryeGecmis: kuryeGecmis,
  mesaiBaslat: mesaiBaslat, mesaiBitir: mesaiBitir, konumGonder: konumGonder,
  kuryePaketOkut: kuryePaketOkut, kuryePaketEkle: kuryePaketEkle, kuryePaketYolda: kuryePaketYolda,
  kuryeTeslimEt: kuryeTeslimEt, kuryeTeslimEdilemedi: kuryeTeslimEdilemedi, kuryeTeslimGeriAl: kuryeTeslimGeriAl,
  kuryeTeslimler: kuryeTeslimler, kuryeHarita: kuryeHarita, kuryeSifreDegistir: kuryeSifreDegistir,
  // yönetim
  yoneticiGiris: yoneticiGiris, yoneticiVeri: yoneticiVeri, mesaiGuncelle: mesaiGuncelle, topluOnayla: topluOnayla,
  odemeIsaretle: odemeIsaretle, fotoGetir: fotoGetir, ayarKaydet: ayarKaydet, kuryeDurumDegistir: kuryeDurumDegistir,
  kuryeSifreSifirla: kuryeSifreSifirla, yoneticiPaketler: yoneticiPaketler, paketOlustur: paketOlustur,
  paketEkleToplu: paketEkleToplu, paketAta: paketAta, paketGuncelle: paketGuncelle, paketSil: paketSil, paketTopluSil: paketTopluSil,
  yoneticiHarita: yoneticiHarita, paketKonumla: paketKonumla,
  bolgeler: bolgeler, bolgeKaydet: bolgeKaydet, bolgeyeGoreDagit: bolgeyeGoreDagit,
  ilanYonetim: ilanYonetim, ilanKaydet: ilanKaydet, ilanDurum: ilanDurum, ilanSil: ilanSil,
  basvurular: basvurular, basvuruGuncelle: basvuruGuncelle, basvuruSil: basvuruSil,
  // herkese açık: müşteri takibi, iş ilanları ve başvuru
  takipBilgi: takipBilgi, ilanlar: ilanlar, basvur: basvur, depoListesi: depoListesi
};

function doPost(e) {
  var cevap;
  try {
    var istek = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fn = (istek && typeof istek.fn === 'string' && API.hasOwnProperty(istek.fn)) ? API[istek.fn] : null;
    if (!fn) throw new Error('Geçersiz işlem.');
    var sonuc = fn.apply(null, Array.isArray(istek.args) ? istek.args : []);
    cevap = { ok: true, veri: sonuc === undefined ? null : sonuc };
  } catch (err) {
    cevap = { ok: false, hata: String((err && err.message) || err || 'Bir hata oluştu.') };
  }
  return ContentService.createTextOutput(JSON.stringify(cevap)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.api === 'ping') {
    return ContentService.createTextOutput(JSON.stringify({ ok: true, veri: ping() })).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.api === 'guncelle') {
    return ContentService.createTextOutput(JSON.stringify({ ok: true, veri: otoGuncelle(true) })).setMimeType(ContentService.MimeType.JSON);
  }
  // Eski ekran (Index dosyası duruyorsa) – yeni ekranlar bzgik.github.io'dadır
  try {
    kurulum_();
    var t = HtmlService.createTemplateFromFile('Index');
    t.mod = p.yonetim ? 'yonetim' : 'kurye';
    return t.evaluate()
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .setTitle('BZG Kurye Takip')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
  } catch (err) {
    return HtmlService.createHtmlOutput('<p style="font:16px sans-serif">BZG Kurye: <a href="' + SITE + '/kurye/">' + SITE + '/kurye/</a></p>');
  }
}

function ping() {
  var g = null;
  try { g = JSON.parse(PropertiesService.getScriptProperties().getProperty('SON_GUNCELLEME') || 'null'); } catch (e) { g = null; }
  return { surum: SURUM, zaman: Date.now(), guncelleme: g };
}

/* ------------------------------------------------------------------ */
/* Otomatik güncelleme: yeni sürüm GitHub'a konunca sunucu kendini      */
/* günceller ve aynı web uygulaması adresinde yeniden dağıtır.          */
/* ------------------------------------------------------------------ */

var GUNCELLEME_KAYNAK = 'https://raw.githubusercontent.com/bzgik/bzgik.github.io/main/sunucu/';
var DAGITIM_ID = 'AKfycbzFpr7xUlj-qtS5ivLnsMg8tzy-jGUl7V-uIslMPbIy4vE9_saVD-lbCAk2Zaf278Mg'; // web uygulaması adresindeki kimlik
var GUNCELLEME_DOSYALAR = [['Kod', 'SERVER_JS', 'Kod.gs'], ['Index', 'HTML', 'Index.html'], ['appsscript', 'JSON', 'appsscript.json']];

/** Apps Script düzenleyicisinde BİR KEZ çalıştırın: izinleri alır, 10 dakikada bir kontrolü kurar ve bu sürümü dağıtır. */
function otoGuncellemeKur() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'otoGuncelle') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('otoGuncelle').timeBased().everyMinutes(10).create();
  // bu sürüm zaten dağıtıldıysa tekrar sürüm oluşturma (tekrar tekrar çalıştırılsa da zararsız)
  if (PropertiesService.getScriptProperties().getProperty('DAGITILAN_SURUM') !== String(SURUM)) {
    surumuDagit_(SURUM, 'SÜRÜM ' + SURUM + ' · otomatik güncelleme kuruldu');
  }
  var g = otoGuncelle(true);
  var son = g && g.surum ? g.surum : SURUM;
  return 'Tamam: otomatik güncelleme kuruldu, sunucu sürümü ' + son + '.';
}

/** 10 dakikada bir zamanlayıcı, ya da ?api=guncelle ile hemen. GitHub'daki sürüm daha yeniyse kurar. */
function otoGuncelle(hemen) {
  var c = CacheService.getScriptCache(), p = PropertiesService.getScriptProperties();
  if (hemen === true && c.get('guncelleme_son')) return JSON.parse(c.get('guncelleme_son'));
  if (c.get('guncelleme_kilit')) return { ok: false, mesaj: 'Başka bir güncelleme sürüyor, biraz sonra tekrar deneyin.' };
  c.put('guncelleme_kilit', '1', 240);
  var sonuc;
  try {
    var bilgi = JSON.parse(guncellemeGetir_('surum.json'));
    var hedef = Number(bilgi.surum) || 0;
    var dagitilan = Number(p.getProperty('DAGITILAN_SURUM') || SURUM);
    if (hedef <= dagitilan) {
      sonuc = { ok: true, guncel: true, surum: dagitilan };
    } else {
      var dosyalar = GUNCELLEME_DOSYALAR.map(function (x) {
        var metin = guncellemeGetir_(x[2]);
        var beklenen = (bilgi.sha256 || {})[x[2]];
        if (!beklenen || sha256_(metin) !== beklenen) throw new Error(x[2] + ' doğrulanamadı, güncelleme yapılmadı.');
        return { name: x[0], type: x[1], source: metin };
      });
      if (dosyalar[0].source.indexOf('var SURUM = ' + hedef + ';') < 0) throw new Error('Kod.gs sürümü surum.json ile uyuşmuyor.');
      scriptApi_('put', '/content', { files: dosyalar });
      var v = surumuDagit_(hedef, 'SÜRÜM ' + hedef + ' · GitHub\'dan otomatik');
      sonuc = { ok: true, guncellendi: true, surum: hedef, versiyon: v };
    }
  } catch (e) {
    sonuc = { ok: false, hata: String(e && e.message || e) };
    guncellemeKayit_({ sonuc: 'hata', hata: sonuc.hata });
  } finally {
    c.remove('guncelleme_kilit');
  }
  if (hemen === true) c.put('guncelleme_son', JSON.stringify(sonuc), 60); // linke art arda basılırsa 1 dk aynı sonuç
  return sonuc;
}

/** Projenin şu anki kodundan yeni bir sürüm oluşturur ve web uygulamasını (aynı adres) ona geçirir. */
function surumuDagit_(surum, aciklama) {
  var v = scriptApi_('post', '/versions', { description: aciklama });
  scriptApi_('put', '/deployments/' + DAGITIM_ID, {
    deploymentConfig: { scriptId: ScriptApp.getScriptId(), versionNumber: v.versionNumber, manifestFileName: 'appsscript', description: aciklama }
  });
  PropertiesService.getScriptProperties().setProperty('DAGITILAN_SURUM', String(surum));
  guncellemeKayit_({ sonuc: 'dagitildi', surum: surum, versiyon: v.versionNumber });
  return v.versionNumber;
}

function scriptApi_(yontem, yol, govde) {
  var r = UrlFetchApp.fetch('https://script.googleapis.com/v1/projects/' + ScriptApp.getScriptId() + yol, {
    method: yontem, contentType: 'application/json', payload: JSON.stringify(govde || {}),
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
  });
  var kod = r.getResponseCode(), metin = r.getContentText();
  if (kod >= 300) {
    var m = metin;
    try { m = JSON.parse(metin).error.message; } catch (e) { /* ham metin */ }
    if (/not been used|disabled|has not enabled|SERVICE_DISABLED/i.test(metin)) {
      m = 'Apps Script API kapalı. script.google.com/home/usersettings adresinden açın. (' + m + ')';
    } else if (/insufficient|scope|PERMISSION_DENIED/i.test(metin)) {
      m = 'İzin eksik: appsscript.json dosyası güncel değil ya da izin verilmedi. (' + m + ')';
    }
    throw new Error('Apps Script API ' + kod + ': ' + m);
  }
  return metin ? JSON.parse(metin) : {};
}

function guncellemeGetir_(dosya) {
  var r = UrlFetchApp.fetch(GUNCELLEME_KAYNAK + dosya + '?t=' + Date.now(), { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) throw new Error(dosya + ' indirilemedi (' + r.getResponseCode() + ').');
  return r.getContentText('UTF-8');
}

function sha256_(metin) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, metin, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('');
}

function guncellemeKayit_(o) {
  o.zaman = fmt_(new Date(), 'dd.MM.yyyy HH:mm');
  PropertiesService.getScriptProperties().setProperty('SON_GUNCELLEME', JSON.stringify(o));
}

/** Kurulum: Apps Script düzenleyicisinde bir kez çalıştırın (izinleri de bu adımda verirsiniz). */
function kurulum() {
  var ss = ss_();
  PropertiesService.getScriptProperties().setProperty('SS_ID', ss.getId());
  try { ss.setSpreadsheetTimeZone(TZ); } catch (e) { /* yoksay */ }
  kurulum_();
  klasor_('FOTO_KLASOR', 'BZG Kurye Giriş Fotoğrafları');
  return 'Kurulum tamam.';
}

/* ------------------------------------------------------------------ */
/* Kurye: hesap ve mesai                                               */
/* ------------------------------------------------------------------ */

function kuryeKayit(f) {
  f = f || {};
  var ad = String(f.ad || '').trim().replace(/\s+/g, ' ');
  var tel = tel_(f.tel);
  var pin = String(f.pin || '').trim();
  var arac = f.arac === 'Araçlı' ? 'Araçlı' : 'Motorlu';
  var depo = alan_(f.depo, 60);
  if (ad.length < 3) throw new Error('Adınızı ve soyadınızı girin.');
  if (f.depo !== undefined && depo.length < 2) throw new Error('Çalışacağın depoyu yaz.');
  if (!/^0\d{10}$/.test(tel)) throw new Error('Telefon numarasını 05XX XXX XX XX şeklinde girin.');
  if (!/^\d{4,6}$/.test(pin)) throw new Error('Şifre 4-6 haneli rakamlardan oluşmalı.');

  return kilitle_(function () {
    var d = veri_(SAYFA.KURYE);
    for (var i = 0; i < d.rows.length; i++) {
      if (tel_(d.rows[i][K.TEL]) === tel) throw new Error('Bu telefon numarası zaten kayıtlı. Giriş yapın.');
    }
    var tuz = Utilities.getUuid();
    var token = Utilities.getUuid();
    var id = 'K' + kisaId_();
    var simdi = new Date();
    d.sh.appendRow([id, txt_(ad), "'" + tel, arac, 'Aktif', simdi, ozet_(pin, tuz), tuz, token, simdi, txt_(depo)]);
    return { token: token, kurye: { id: id, ad: ad, tel: tel, arac: arac, depo: depo } };
  });
}

function kuryeGiris(telGirdi, pin) {
  var tel = tel_(telGirdi);
  var cache = CacheService.getScriptCache();
  var anahtar = 'hata_' + tel;
  var hata = Number(cache.get(anahtar) || 0);
  if (hata >= 5) throw new Error('Çok fazla hatalı deneme. 10 dakika sonra tekrar deneyin.');

  return kilitle_(function () {
    var d = veri_(SAYFA.KURYE);
    for (var i = 0; i < d.rows.length; i++) {
      var r = d.rows[i];
      if (tel_(r[K.TEL]) !== tel) continue;
      if (ozet_(String(pin || '').trim(), String(r[K.TUZ])) !== String(r[K.HASH])) break;
      if (String(r[K.DURUM]) === 'Pasif') throw new Error('Hesabınız pasif. Yöneticinizle görüşün.');
      var token = Utilities.getUuid();
      d.sh.getRange(i + 2, K.TOKEN + 1, 1, 2).setValues([[token, new Date()]]);
      cache.remove(anahtar);
      return { token: token, kurye: kuryeOzet_(r) };
    }
    cache.put(anahtar, String(hata + 1), 600);
    throw new Error('Telefon numarası veya şifre hatalı.');
  });
}

function kuryeSifreDegistir(token, eski, yeni) {
  var y = String(yeni || '').trim();
  if (!/^\d{4,6}$/.test(y)) throw new Error('Yeni şifre 4-6 haneli rakamlardan oluşmalı.');
  return kilitle_(function () {
    var k = kuryeBul_(token);
    if (ozet_(String(eski || '').trim(), String(k.r[K.TUZ])) !== String(k.r[K.HASH])) throw new Error('Mevcut şifren hatalı.');
    var tuz = Utilities.getUuid();
    k.sh.getRange(k.satir, K.HASH + 1, 1, 2).setValues([[ozet_(y, tuz), tuz]]);
    return { ok: true };
  });
}

/** Kurye ana ekranı: mesai durumu, kazanç özeti, üzerindeki paketler. */
function kuryeDurum(token) {
  var k = kuryeBul_(token);
  var ay = ayarlar_();
  var md = veri_(SAYFA.MESAI).rows;
  var pd = veri_(SAYFA.PAKET).rows;
  var kid = String(k.r[K.ID]);
  var bugun = bugunStr_();
  var hb = haftaBasi_(new Date());
  var acik = null;
  var bug = { paket: 0, kazanc: 0, iade: 0 };
  var hafta = { paket: 0, kazanc: 0, bekleyen: 0, odenen: 0, iade: 0 };
  var son = [];

  for (var i = md.length - 1; i >= 0; i--) {
    var r = md[i];
    if (String(r[M.KID]) !== kid) continue;
    var durum = String(r[M.DURUM]);
    if (durum === DURUM.ACIK && !acik) acik = kuryeMesai_(r);
    var t = tarihStr_(r[M.TARIH]);
    if (durum !== DURUM.RED && durum !== DURUM.ACIK) {
      var p = sayi_(r[M.PAKET]), kz = sayi_(r[M.KKAZANC]), ia = sayi_(r[M.IADE]);
      if (t === bugun) { bug.paket += p; bug.kazanc += kz; bug.iade += ia; }
      if (t >= hb) {
        hafta.paket += p; hafta.kazanc += kz; hafta.iade += ia;
        if (durum === DURUM.BEKLIYOR) hafta.bekleyen += kz;
        if (String(r[M.ODEME]) === ODEME.VAR) hafta.odenen += kz;
      }
    }
    if (son.length < 15) son.push(kuryeMesai_(r));
  }

  var paketler = [], bugunTeslim = 0, bugunOlmadi = 0, acikPaket = 0, acikKazanc = 0;
  pd.forEach(function (r) {
    if (String(r[P.KID]) !== kid) return;
    var du = String(r[P.DURUM]);
    if (du === PD.KURYEDE || du === PD.YOLDA || du === PD.OLMADI) paketler.push(paketOzet_(r, 'kurye'));
    if (du === PD.TESLIM) {
      if (acik && String(r[P.MESAI]) === acik.id) { acikPaket++; acikKazanc += sayi_(r[P.KUCRET]); }
      if (tarihStr_(r[P.TESLIM_T]) === bugun) bugunTeslim++;
    }
    if (du === PD.OLMADI && tarihStr_(r[P.TESLIM_T]) === bugun) bugunOlmadi++;
  });
  if (acik) {
    acik.paket = acikPaket;
    acik.kazanc = yuvarla_(acikKazanc);
    if (acik.tarih === bugun) { bug.paket += acikPaket; bug.kazanc += acikKazanc; }
    if (acik.tarih >= hb) { hafta.paket += acikPaket; hafta.kazanc += acikKazanc; }
  }
  paketler.sort(paketSirala_);

  return {
    kurye: kuryeOzet_(k.r),
    acik: acik,
    bugun: { paket: bug.paket, kazanc: yuvarla_(bug.kazanc), iade: bug.iade, teslim: bugunTeslim, olmadi: bugunOlmadi },
    hafta: { paket: hafta.paket, kazanc: yuvarla_(hafta.kazanc), iade: hafta.iade, bekleyen: yuvarla_(hafta.bekleyen), odenen: yuvarla_(hafta.odenen) },
    depo: sonDepo_(md, k.r),
    son: son,
    paketler: paketler,
    ucret: ay.kuryeUcret,
    onay: ay.onay,
    destek: ay.destek,
    teslimFoto: ay.teslimFoto,
    teslimAlanlar: TESLIM_ALANLAR,
    sebepler: SEBEPLER,
    site: SITE
  };
}

/** Kuryenin geçmiş çalışmaları: seçilen tarih aralığındaki mesailer, toplamlar ve ay ay döküm. */
function kuryeGecmis(token, bas, bit) {
  var k = kuryeBul_(token);
  var ar = aralik_(bas, bit);
  bas = ar.bas; bit = ar.bit;

  var md = veri_(SAYFA.MESAI).rows;
  var kid = String(k.r[K.ID]);
  var ozet = { mesai: 0, paket: 0, iade: 0, kazanc: 0, dk: 0, odenen: 0, odenecek: 0, onayBekleyen: 0, reddedilen: 0 };
  var aylar = {}, gunler = {};
  var liste = [];
  var LIMIT = 500;

  for (var i = md.length - 1; i >= 0; i--) {
    var r = md[i];
    if (String(r[M.KID]) !== kid) continue;
    var tarih = tarihStr_(r[M.TARIH]);
    if (tarih < bas || tarih > bit) continue;
    var durum = String(r[M.DURUM]);
    if (liste.length < LIMIT) liste.push(kuryeMesai_(r));
    if (durum === DURUM.ACIK) continue;
    if (durum === DURUM.RED) { ozet.reddedilen++; continue; }
    var p = sayi_(r[M.PAKET]), kz = sayi_(r[M.KKAZANC]), ia = sayi_(r[M.IADE]);
    ozet.mesai++; ozet.paket += p; ozet.iade += ia; ozet.kazanc += kz; ozet.dk += sayi_(r[M.SURE]);
    var g = gunler[tarih] || (gunler[tarih] = { tarih: tarih, mesai: 0, paket: 0, iade: 0, kazanc: 0, dk: 0, bekleyen: 0, odendi: 0, depolar: [] });
    g.mesai++; g.paket += p; g.iade += ia; g.kazanc += kz; g.dk += sayi_(r[M.SURE]);
    if (durum === DURUM.BEKLIYOR) g.bekleyen++;
    if (String(r[M.ODEME]) === ODEME.VAR) g.odendi++;
    var dp = String(r[M.DEPO] || '').trim();
    if (dp && g.depolar.indexOf(dp) < 0) g.depolar.push(dp);
    if (String(r[M.ODEME]) === ODEME.VAR) ozet.odenen += kz;
    else ozet.odenecek += kz;
    if (durum === DURUM.BEKLIYOR) ozet.onayBekleyen += kz;
    var ay = tarih.slice(0, 7);
    var a = aylar[ay] || (aylar[ay] = { ay: ay, mesai: 0, paket: 0, kazanc: 0 });
    a.mesai++; a.paket += p; a.kazanc += kz;
  }

  liste.sort(function (x, y) { return y.girisMs - x.girisMs; });
  ['kazanc', 'odenen', 'odenecek', 'onayBekleyen'].forEach(function (x) { ozet[x] = yuvarla_(ozet[x]); });
  var ayListe = Object.keys(aylar).sort().reverse().map(function (x) {
    aylar[x].kazanc = yuvarla_(aylar[x].kazanc);
    return aylar[x];
  });
  var gunListe = Object.keys(gunler).sort().reverse().map(function (x) { gunler[x].kazanc = yuvarla_(gunler[x].kazanc); return gunler[x]; });
  return { bas: bas, bit: bit, ozet: ozet, aylar: ayListe, gunler: gunListe, mesailer: liste, kesik: liste.length >= LIMIT };
}

/** Mesai başlat. Fotoğraf istenmez (eski ekrandan gelirse yine kaydedilir). */
function mesaiBaslat(token, fotoDataUrl) {
  var foto = String(fotoDataUrl || '');
  if (foto.indexOf('data:image') !== 0) foto = '';
  if (foto.length > 4 * 1024 * 1024) throw new Error('Fotoğraf çok büyük, tekrar deneyin.');
  return kilitle_(function () {
    var k = kuryeBul_(token);
    var d = veri_(SAYFA.MESAI);
    var kid = String(k.r[K.ID]);
    if (acikMesaiBul_(d.rows, kid) >= 0) throw new Error('Zaten açık bir mesain var.');
    var simdi = new Date();
    var url = foto ? fotoKaydet_(foto, String(k.r[K.AD]) + ' ' + fmt_(simdi, 'yyyy-MM-dd HH-mm'), 'FOTO_KLASOR', 'BZG Kurye Giriş Fotoğrafları') : '';
    var id = 'M' + kisaId_();
    d.sh.appendRow([id, kid, txt_(k.r[K.AD]), "'" + fmt_(simdi, 'yyyy-MM-dd'), simdi, url,
      '', '', '', '', '', '', '', DURUM.ACIK, ODEME.YOK, '', '', '', txt_(sonDepo_(d.rows, k.r)), '']);
    return { ok: true, id: id };
  });
}

/** Kuryenin son çalıştığı depo: son kapanan mesaideki depo, yoksa kayıtta yazdığı depo. */
function sonDepo_(md, kr) {
  var kid = String(kr[K.ID]);
  for (var i = md.length - 1; i >= 0; i--) {
    if (String(md[i][M.KID]) === kid && String(md[i][M.DEPO] || '').trim()) return String(md[i][M.DEPO]).trim();
  }
  return String(kr[K.DEPO] || '').trim();
}

function iadeDogrula_(x) {
  var s = String(x === undefined || x === null ? '' : x).trim();
  if (s === '') return 0;
  if (!/^\d{1,4}$/.test(s)) throw new Error('İade paket sayısını rakamla girin.');
  var n = Number(s);
  if (n > 2000) throw new Error('İade paket sayısı çok yüksek, kontrol edin.');
  return n;
}

/** Mesai bitir. Kurye teslim ettiği (attığı) paketi, iade paketi ve çalıştığı depoyu yazar;
 *  hakediş teslim edilen paketten hesaplanır. Uygulamada okutulan teslim sayısı da kontrol için kaydedilir.
 *  (Eski ekran yalnızca sayı ya da hiçbir şey gönderir; o zaman eskisi gibi çalışır.) */
function mesaiBitir(token, girdi) {
  var yeni = girdi !== null && typeof girdi === 'object';
  var elle = null, iade = '', depo = null;
  if (yeni) {
    elle = paketDogrula_(girdi.teslim);
    iade = iadeDogrula_(girdi.iade);
    depo = alan_(girdi.depo, 60);
    if (depo.length < 2) throw new Error('Çalıştığın depoyu yaz.');
  } else if (girdi !== undefined && girdi !== null && String(girdi) !== '') elle = paketDogrula_(girdi);
  return kilitle_(function () {
    var k = kuryeBul_(token);
    var d = veri_(SAYFA.MESAI);
    var kid = String(k.r[K.ID]);
    var i = acikMesaiBul_(d.rows, kid);
    if (i < 0) throw new Error('Açık mesain bulunamadı.');
    var r = d.rows[i];
    var pd = veri_(SAYFA.PAKET).rows;
    var uyg = mesaiPaketSay_(pd, String(r[M.ID]));
    var paket = elle === null ? uyg : elle;
    var kalan = 0;
    pd.forEach(function (x) {
      var du = String(x[P.DURUM]);
      if (String(x[P.KID]) === kid && (du === PD.KURYEDE || du === PD.YOLDA || du === PD.OLMADI)) kalan++;
    });
    var s = kapat_(d.sh, i + 2, r, paket, ayarlar_(), new Date(), false);
    var dep = depo === null ? String(r[M.DEPO] || sonDepo_(d.rows, k.r)) : depo;
    d.sh.getRange(i + 2, M.IADE + 1, 1, 3).setValues([[iade, txt_(dep), uyg]]);
    if (depo && !String(k.r[K.DEPO] || '').trim()) k.sh.getRange(k.satir, K.DEPO + 1).setValue(txt_(depo));
    CacheService.getScriptCache().remove('depolar_v1');
    konumSil_(kid);
    return { ok: true, paket: paket, iade: iade === '' ? 0 : iade, depo: dep, uyg: uyg, kazanc: s.kk, durum: s.durum, kalan: kalan, sure: s.sure };
  });
}

/** Canlı konum: önbellekte tutulur (tabloya yazılmaz), yönetim haritası ve müşteri takibi buradan okur. */
function konumGonder(token, lat, lng, acc) {
  lat = Number(lat); lng = Number(lng);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error('Konum geçersiz.');
  var c = CacheService.getScriptCache();
  var k = tokenKurye_(token, c);
  konumYaz_(c, k.id, lat, lng, acc);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Kurye: paketler                                                     */
/* ------------------------------------------------------------------ */

/** Barkod okutuldu: kayıtlı paket ise kuryeye alır, değilse 'yeni' döner (kurye bilgileri girer). */
function kuryePaketOkut(token, takipGirdi) {
  var takip = takipTemizle_(takipGirdi);
  if (!takip) throw new Error('Barkod okunamadı, tekrar dene.');
  return kilitle_(function () {
    var k = kuryeBul_(token);
    var kid = String(k.r[K.ID]), kad = String(k.r[K.AD]);
    var d = veri_(SAYFA.PAKET);
    var i = takipBul_(d.rows, takip);
    if (i < 0) return { sonuc: 'yeni', takip: takip };
    var r = d.rows[i];
    var du = String(r[P.DURUM]);
    var sahip = String(r[P.KID] || '');
    if (du === PD.TESLIM) throw new Error('Bu paket zaten teslim edilmiş.');
    if (du === PD.IPTAL) throw new Error('Bu paket iptal edilmiş. Yöneticine sor.');
    if (sahip && sahip !== kid && du !== PD.DEPO) throw new Error('Bu paket başka bir kuryeye (' + String(r[P.KAD]) + ') atanmış. Yöneticine haber ver.');
    if (sahip === kid && (du === PD.KURYEDE || du === PD.YOLDA)) return { sonuc: 'zaten', paket: paketOzet_(r, 'kurye') };
    var simdi = new Date();
    r[P.KID] = kid; r[P.KAD] = kad; r[P.DURUM] = PD.KURYEDE; r[P.ATANMA] = simdi;
    olay_(r, simdi, 'atandi', 'Kurye barkodu okuttu: ' + kad);
    pYaz_(d.sh, d.rows, [i]);
    return { sonuc: 'alindi', paket: paketOzet_(r, 'kurye') };
  });
}

/** Kayıtlı olmayan barkodu kurye kendi üzerine ekler. */
function kuryePaketEkle(token, f) {
  f = f || {};
  var takip = takipTemizle_(f.takip);
  if (!takip) throw new Error('Barkod / takip numarası gerekli.');
  return kilitle_(function () {
    var k = kuryeBul_(token);
    var kid = String(k.r[K.ID]), kad = String(k.r[K.AD]);
    var d = veri_(SAYFA.PAKET);
    if (takipBul_(d.rows, takip) >= 0) throw new Error('Bu barkod zaten kayıtlı. Tekrar okut.');
    var simdi = new Date();
    f.takip = takip;
    var r = yeniPaket_(f, 'Kurye: ' + kad, simdi);
    r[P.KID] = kid; r[P.KAD] = kad; r[P.DURUM] = PD.KURYEDE; r[P.ATANMA] = simdi;
    olay_(r, simdi, 'atandi', 'Kurye ekledi: ' + kad);
    d.sh.getRange(d.sh.getLastRow() + 1, 1, 1, NP).setValues([pSatir_(r)]);
    return { sonuc: 'eklendi', paket: paketOzet_(r, 'kurye') };
  });
}

/** "Yola çıktım": paket dağıtıma çıkar (teslim edilemeyen paket tekrar denenebilir). */
function kuryePaketYolda(token, id) {
  return kilitle_(function () {
    var k = kuryeBul_(token);
    var d = veri_(SAYFA.PAKET);
    var i = kuryePaketi_(d.rows, id, String(k.r[K.ID]));
    var r = d.rows[i];
    var du = String(r[P.DURUM]);
    if (du !== PD.KURYEDE && du !== PD.OLMADI && du !== PD.YOLDA) throw new Error('Bu paket için bu işlem yapılamaz.');
    var simdi = new Date();
    r[P.DURUM] = PD.YOLDA;
    if (du === PD.OLMADI) r[P.SEBEP] = '';
    olay_(r, simdi, 'yolda', 'Dağıtıma çıktı');
    pYaz_(d.sh, d.rows, [i]);
    return { ok: true, paket: paketOzet_(r, 'kurye') };
  });
}

function kuryeTeslimEt(token, id, f) {
  f = f || {};
  var alan = TESLIM_ALANLAR.indexOf(f.alan) >= 0 ? f.alan : TESLIM_ALANLAR[0];
  var alanAd = String(f.alanAd || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  var not = String(f.not || '').trim().slice(0, 300);
  var foto = String(f.foto || '');
  if (foto && foto.indexOf('data:image') !== 0) foto = '';
  if (foto.length > 4 * 1024 * 1024) throw new Error('Fotoğraf çok büyük, tekrar çek.');
  var ay = ayarlar_();
  if (ay.teslimFoto && !foto) throw new Error('Teslim için fotoğraf çekmelisin.');

  return kilitle_(function () {
    var k = kuryeBul_(token);
    var kid = String(k.r[K.ID]);
    var md = veri_(SAYFA.MESAI).rows;
    var mi = acikMesaiBul_(md, kid);
    if (mi < 0) throw new Error('Teslim etmek için önce mesaiye başla.');
    var mesaiId = String(md[mi][M.ID]);
    var d = veri_(SAYFA.PAKET);
    var i = kuryePaketi_(d.rows, id, kid);
    var r = d.rows[i];
    var du = String(r[P.DURUM]);
    if (du === PD.TESLIM) throw new Error('Bu paket zaten teslim edilmiş.');
    if (du !== PD.KURYEDE && du !== PD.YOLDA && du !== PD.OLMADI) throw new Error('Bu paket teslim edilemez (' + du + ').');
    var simdi = new Date();
    var url = foto ? fotoKaydet_(foto, 'Teslim ' + String(r[P.TAKIP]) + ' ' + fmt_(simdi, 'yyyy-MM-dd HH-mm'), 'TESLIM_KLASOR', 'BZG Teslim Fotoğrafları') : '';
    var konum = konumMetni_(f.lat, f.lng);
    r[P.DURUM] = PD.TESLIM;
    r[P.TESLIM_T] = simdi;
    r[P.TESLIM_ALAN] = alan + (alanAd ? ' – ' + alanAd : '');
    r[P.TESLIM_FOTO] = url;
    r[P.TESLIM_KONUM] = konum;
    r[P.SEBEP] = not ? 'Not: ' + not : '';
    r[P.MESAI] = mesaiId;
    r[P.KUCRET] = ay.kuryeUcret;
    r[P.SPAY] = ay.sirketPay;
    olay_(r, simdi, 'teslim', 'Teslim edildi (' + alan + ')');
    pYaz_(d.sh, d.rows, [i]);
    if (konum) konumYaz_(CacheService.getScriptCache(), kid, f.lat, f.lng, f.acc);
    return { ok: true, paket: paketOzet_(r, 'kurye'), mesaiPaket: mesaiPaketSay_(d.rows, mesaiId) };
  });
}

function kuryeTeslimEdilemedi(token, id, f) {
  f = f || {};
  var sebep = SEBEPLER.indexOf(f.sebep) >= 0 ? f.sebep : '';
  if (!sebep) throw new Error('Bir sebep seç.');
  var not = String(f.not || '').trim().replace(/\s+/g, ' ').slice(0, 300);
  if (sebep === 'Diğer' && !not) throw new Error('Kısaca ne olduğunu yaz.');
  return kilitle_(function () {
    var k = kuryeBul_(token);
    var d = veri_(SAYFA.PAKET);
    var i = kuryePaketi_(d.rows, id, String(k.r[K.ID]));
    var r = d.rows[i];
    var du = String(r[P.DURUM]);
    if (du !== PD.KURYEDE && du !== PD.YOLDA && du !== PD.OLMADI) throw new Error('Bu paket için bu işlem yapılamaz.');
    var simdi = new Date();
    r[P.DURUM] = PD.OLMADI;
    r[P.TESLIM_T] = simdi;
    r[P.SEBEP] = sebep + (not ? ': ' + not : '');
    r[P.TESLIM_KONUM] = konumMetni_(f.lat, f.lng);
    olay_(r, simdi, 'olmadi', 'Teslim edilemedi: ' + sebep);
    pYaz_(d.sh, d.rows, [i]);
    return { ok: true, paket: paketOzet_(r, 'kurye') };
  });
}

/** Yanlışlıkla "teslim edildi" denen paketi 15 dakika içinde (mesai açıkken) geri al. */
function kuryeTeslimGeriAl(token, id) {
  return kilitle_(function () {
    var k = kuryeBul_(token);
    var kid = String(k.r[K.ID]);
    var d = veri_(SAYFA.PAKET);
    var i = kuryePaketi_(d.rows, id, kid);
    var r = d.rows[i];
    if (String(r[P.DURUM]) !== PD.TESLIM) throw new Error('Bu paket teslim edilmiş görünmüyor.');
    var t = r[P.TESLIM_T] instanceof Date ? r[P.TESLIM_T].getTime() : 0;
    if (!t || Date.now() - t > 15 * 60000) throw new Error('Teslim 15 dakikadan önce yapılmış, geri almak için yöneticine haber ver.');
    var md = veri_(SAYFA.MESAI).rows;
    var mi = acikMesaiBul_(md, kid);
    if (mi < 0 || String(md[mi][M.ID]) !== String(r[P.MESAI])) throw new Error('Bu teslimin mesaisi kapanmış, yöneticine haber ver.');
    var simdi = new Date();
    r[P.DURUM] = PD.KURYEDE;
    r[P.TESLIM_T] = ''; r[P.TESLIM_ALAN] = ''; r[P.TESLIM_FOTO] = ''; r[P.TESLIM_KONUM] = '';
    r[P.SEBEP] = ''; r[P.MESAI] = ''; r[P.KUCRET] = ''; r[P.SPAY] = '';
    olay_(r, simdi, 'geri', 'Teslim geri alındı');
    pYaz_(d.sh, d.rows, [i]);
    return { ok: true, paket: paketOzet_(r, 'kurye') };
  });
}

/** Teslim edilenler sekmesi: aralıktaki teslim edilen ve edilemeyen paketler. */
function kuryeTeslimler(token, bas, bit) {
  var k = kuryeBul_(token);
  var kid = String(k.r[K.ID]);
  var ar = aralik_(bas, bit);
  var pd = veri_(SAYFA.PAKET).rows;
  var md = veri_(SAYFA.MESAI).rows;
  var acikId = '';
  var mi = acikMesaiBul_(md, kid);
  if (mi >= 0) acikId = String(md[mi][M.ID]);
  var liste = [], ozet = { teslim: 0, kazanc: 0, olmadi: 0 };
  pd.forEach(function (r) {
    if (String(r[P.KID]) !== kid) return;
    var du = String(r[P.DURUM]);
    if (du !== PD.TESLIM && du !== PD.OLMADI) return;
    var t = tarihStr_(r[P.TESLIM_T]);
    if (!t || t < ar.bas || t > ar.bit) return;
    var o = paketOzet_(r, 'kurye');
    if (du === PD.TESLIM) {
      ozet.teslim++; ozet.kazanc += sayi_(r[P.KUCRET]);
      o.geriAlinabilir = !!acikId && String(r[P.MESAI]) === acikId && (Date.now() - o.teslimMs) < 15 * 60000;
    } else ozet.olmadi++;
    liste.push(o);
  });
  liste.sort(function (a, b) { return b.teslimMs - a.teslimMs; });
  ozet.kazanc = yuvarla_(ozet.kazanc);
  return { bas: ar.bas, bit: ar.bit, ozet: ozet, liste: liste.slice(0, 500), kesik: liste.length > 500 };
}

/** Kurye haritası: üzerindeki paketlerin konumları (adresler gerekirse konuma çevrilir). */
function kuryeHarita(token) {
  var k = kuryeBul_(token);
  var kid = String(k.r[K.ID]);
  var d = veri_(SAYFA.PAKET);
  var aktif = [];
  d.rows.forEach(function (r, i) {
    var du = String(r[P.DURUM]);
    if (String(r[P.KID]) === kid && (du === PD.KURYEDE || du === PD.YOLDA || du === PD.OLMADI)) aktif.push(i);
  });
  var sonuc = geokodlaListe_(d, aktif, 15);
  var pins = [];
  aktif.forEach(function (i) {
    var r = d.rows[i];
    if (typeof r[P.ENLEM] === 'number' && typeof r[P.BOYLAM] === 'number') {
      pins.push({ id: String(r[P.ID]), ad: String(r[P.AD]), mah: String(r[P.MAH]), ilce: String(r[P.ILCE]),
        durum: String(r[P.DURUM]), lat: r[P.ENLEM], lng: r[P.BOYLAM], hassas: String(r[P.HASSAS] || '') });
    }
  });
  return { paketler: pins, kalan: sonuc.kalan, dolu: sonuc.dolu };
}

/* ------------------------------------------------------------------ */
/* Yönetim                                                             */
/* ------------------------------------------------------------------ */

function yoneticiGiris(sifre) {
  var cache = CacheService.getScriptCache();
  var hata = Number(cache.get('yonetici_hata') || 0);
  if (hata >= 8) throw new Error('Çok fazla hatalı deneme. 10 dakika sonra tekrar deneyin.');
  var ay = ayarlar_();
  if (String(sifre || '') !== ay.sifre) {
    cache.put('yonetici_hata', String(hata + 1), 600);
    throw new Error('Şifre hatalı.');
  }
  cache.remove('yonetici_hata');
  var token = Utilities.getUuid();
  var liste = yoneticiOturumlar_();
  liste[token] = Date.now() + 14 * 24 * 3600 * 1000; // 14 gün
  yoneticiOturumKaydet_(liste);
  return { token: token };
}

function yoneticiVeri(token, bas, bit) {
  yoneticiKontrol_(token);
  bas = String(bas || bugunStr_());
  bit = String(bit || bas);
  var ss = ss_();
  var ay = ayarlar_();
  var kd = veri_(SAYFA.KURYE).rows;
  var md = veri_(SAYFA.MESAI).rows;
  var pd = veri_(SAYFA.PAKET).rows;

  var kuryeler = {};
  kd.forEach(function (r) {
    var o = kuryeOzet_(r);
    o.durum = String(r[K.DURUM] || 'Aktif');
    o.kayit = fmt_(r[K.KAYIT], 'dd.MM.yyyy');
    o.paket = 0; o.iade = 0; o.kazanc = 0; o.sirket = 0; o.mesai = 0; o.dk = 0; o.sahada = false; o.elde = 0;
    kuryeler[o.id] = o;
  });

  var mesailer = [];
  var sahada = [];
  var ozet = { paket: 0, iade: 0, kazanc: 0, sirket: 0, ciro: 0, mesai: 0, bekleyen: 0 };
  var mesaiPaket = {};
  pd.forEach(function (r) {
    if (String(r[P.DURUM]) === PD.TESLIM && r[P.MESAI]) mesaiPaket[String(r[P.MESAI])] = (mesaiPaket[String(r[P.MESAI])] || 0) + 1;
  });
  md.forEach(function (r) {
    var durum = String(r[M.DURUM]);
    var o = mesaiOzet_(r);
    if (durum === DURUM.ACIK) {
      o.canliPaket = mesaiPaket[o.id] || 0;
      sahada.push(o);
      if (kuryeler[o.kuryeId]) kuryeler[o.kuryeId].sahada = true;
    }
    if (o.tarih < bas || o.tarih > bit) return;
    if (durum === DURUM.ACIK) o.canliPaket = mesaiPaket[o.id] || 0;
    mesailer.push(o);
    if (durum === DURUM.BEKLIYOR) ozet.bekleyen++;
    if (durum === DURUM.RED || durum === DURUM.ACIK) return;
    ozet.paket += o.paket; ozet.iade += o.iade; ozet.kazanc += o.kazanc; ozet.sirket += o.sirket; ozet.mesai++;
    var k = kuryeler[o.kuryeId];
    if (k) { k.paket += o.paket; k.iade += o.iade; k.kazanc += o.kazanc; k.sirket += o.sirket; k.mesai++; k.dk += o.sure; }
  });
  ozet.ciro = yuvarla_(ozet.kazanc + ozet.sirket);
  ozet.kazanc = yuvarla_(ozet.kazanc);
  ozet.sirket = yuvarla_(ozet.sirket);

  var bugun = bugunStr_();
  var po = { depoda: 0, kuryede: 0, dagitimda: 0, olmadi: 0, bugunTeslim: 0, bugunEklenen: 0 };
  pd.forEach(function (r) {
    var du = String(r[P.DURUM]);
    if (du === PD.DEPO) po.depoda++;
    else if (du === PD.KURYEDE) po.kuryede++;
    else if (du === PD.YOLDA) po.dagitimda++;
    else if (du === PD.OLMADI) po.olmadi++;
    else if (du === PD.TESLIM && tarihStr_(r[P.TESLIM_T]) === bugun) po.bugunTeslim++;
    if (tarihStr_(r[P.EKLENME]) === bugun) po.bugunEklenen++;
    if ((du === PD.KURYEDE || du === PD.YOLDA || du === PD.OLMADI) && kuryeler[String(r[P.KID])]) kuryeler[String(r[P.KID])].elde++;
  });

  var kListe = Object.keys(kuryeler).map(function (id) {
    var k = kuryeler[id];
    k.kazanc = yuvarla_(k.kazanc); k.sirket = yuvarla_(k.sirket);
    return k;
  });
  mesailer.reverse();

  return {
    surum: SURUM,
    basvuruYeni: basvuruYeniSay_(),
    ayar: { kuryeUcret: ay.kuryeUcret, sirketPay: ay.sirketPay, onay: ay.onay, varsayilanSifre: ay.sifre === VARSAYILAN_SIFRE,
      destek: ay.destek, teslimFoto: ay.teslimFoto },
    ozet: ozet,
    paketOzet: po,
    mesailer: mesailer,
    sahada: sahada,
    kuryeler: kListe,
    tabloUrl: ss.getUrl(),
    kuryeLink: SITE + '/kurye/',
    yonetimLink: SITE + '/yonetim/',
    takipLink: SITE + '/takip/',
    sebepler: SEBEPLER
  };
}

/** Yönetici bir mesaiyi düzenler: paket sayısı, durum, not. Açık mesai ise kapatır (paket sayısı teslimlerden). */
function mesaiGuncelle(token, id, g) {
  yoneticiKontrol_(token);
  g = g || {};
  return kilitle_(function () {
    var d = veri_(SAYFA.MESAI);
    var i = satirBul_(d.rows, M.ID, id);
    if (i < 0) throw new Error('Kayıt bulunamadı.');
    var r = d.rows[i];
    var satir = i + 2;
    var ay = ayarlar_();
    var bos = g.paket === undefined || g.paket === null || String(g.paket) === '';
    if (String(r[M.DURUM]) === DURUM.ACIK) {
      var p0 = bos ? mesaiPaketSay_(veri_(SAYFA.PAKET).rows, String(r[M.ID])) : paketDogrula_(g.paket);
      kapat_(d.sh, satir, r, p0, ay, new Date(), true);
      konumSil_(String(r[M.KID]));
    } else if (!bos) {
      var p = paketDogrula_(g.paket);
      var ku = String(r[M.KUCRET]) === '' ? ay.kuryeUcret : sayi_(r[M.KUCRET]);
      var sp = String(r[M.SPAY]) === '' ? ay.sirketPay : sayi_(r[M.SPAY]);
      d.sh.getRange(satir, M.PAKET + 1, 1, 5).setValues([[p, ku, sp, yuvarla_(p * ku), yuvarla_(p * sp)]]);
    }
    if (g.durum && [DURUM.ONAY, DURUM.RED, DURUM.BEKLIYOR].indexOf(g.durum) >= 0 && String(r[M.DURUM]) !== DURUM.ACIK) {
      d.sh.getRange(satir, M.DURUM + 1).setValue(g.durum);
    }
    if (g.not !== undefined && g.not !== null) d.sh.getRange(satir, M.NOT + 1).setValue(txt_(g.not));
    if (g.iade !== undefined && g.iade !== null && String(g.iade) !== '') d.sh.getRange(satir, M.IADE + 1).setValue(iadeDogrula_(g.iade));
    if (g.depo !== undefined && g.depo !== null) d.sh.getRange(satir, M.DEPO + 1).setValue(txt_(alan_(g.depo, 60)));
    return { ok: true };
  });
}

function topluOnayla(token, idler) {
  yoneticiKontrol_(token);
  var set = kume_(idler);
  return kilitle_(function () {
    var d = veri_(SAYFA.MESAI);
    var n = 0;
    for (var i = 0; i < d.rows.length; i++) {
      if (set[String(d.rows[i][M.ID])] && String(d.rows[i][M.DURUM]) === DURUM.BEKLIYOR) {
        d.sh.getRange(i + 2, M.DURUM + 1).setValue(DURUM.ONAY);
        n++;
      }
    }
    return { ok: true, adet: n };
  });
}

function odemeIsaretle(token, idler) {
  yoneticiKontrol_(token);
  var set = kume_(idler);
  return kilitle_(function () {
    var d = veri_(SAYFA.MESAI);
    var simdi = new Date();
    var n = 0;
    for (var i = 0; i < d.rows.length; i++) {
      var r = d.rows[i];
      if (set[String(r[M.ID])] && String(r[M.DURUM]) === DURUM.ONAY && String(r[M.ODEME]) !== ODEME.VAR) {
        d.sh.getRange(i + 2, M.ODEME + 1, 1, 2).setValues([[ODEME.VAR, simdi]]);
        n++;
      }
    }
    return { ok: true, adet: n };
  });
}

function fotoGetir(token, url) {
  yoneticiKontrol_(token);
  var m = String(url || '').match(/[-\w]{25,}/);
  if (!m) throw new Error('Fotoğraf bulunamadı.');
  var blob = DriveApp.getFileById(m[0]).getBlob();
  return 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

function ayarKaydet(token, a) {
  yoneticiKontrol_(token);
  a = a || {};
  var ku = sayi_(a.kuryeUcret), sp = sayi_(a.sirketPay);
  if (!(ku >= 0) || !(sp >= 0) || String(a.kuryeUcret) === '' || String(a.sirketPay) === '') {
    throw new Error('Ücretleri doğru girin.');
  }
  var destek = String(a.destek === undefined ? '' : a.destek).trim().replace(/\s+/g, ' ').slice(0, 30);
  return kilitle_(function () {
    ayarYaz_(AYAR.KUCRET, yuvarla_(ku));
    ayarYaz_(AYAR.SPAY, yuvarla_(sp));
    ayarYaz_(AYAR.ONAY, a.onay ? 'EVET' : 'HAYIR');
    if (a.destek !== undefined) ayarYaz_(AYAR.DESTEK, destek ? "'" + destek : '');
    if (a.teslimFoto !== undefined) ayarYaz_(AYAR.TFOTO, a.teslimFoto ? 'EVET' : 'HAYIR');
    if (a.yeniSifre) {
      var s = String(a.yeniSifre).trim();
      if (s.length < 4) throw new Error('Yeni şifre en az 4 karakter olmalı.');
      ayarYaz_(AYAR.SIFRE, "'" + s);
      var liste = {};
      liste[token] = Date.now() + 14 * 24 * 3600 * 1000; // diğer oturumları kapat
      yoneticiOturumKaydet_(liste);
    }
    return { ok: true };
  });
}

function kuryeDurumDegistir(token, kuryeId, durum) {
  yoneticiKontrol_(token);
  durum = durum === 'Pasif' ? 'Pasif' : 'Aktif';
  return kilitle_(function () {
    var d = veri_(SAYFA.KURYE);
    var i = satirBul_(d.rows, K.ID, kuryeId);
    if (i < 0) throw new Error('Kurye bulunamadı.');
    d.sh.getRange(i + 2, K.DURUM + 1).setValue(durum);
    if (durum === 'Pasif') {
      tokenUnut_(d.rows[i][K.TOKEN]);
      d.sh.getRange(i + 2, K.TOKEN + 1).setValue('');
    }
    return { ok: true };
  });
}

function kuryeSifreSifirla(token, kuryeId, yeniPin) {
  yoneticiKontrol_(token);
  var pin = String(yeniPin || '').trim();
  if (!/^\d{4,6}$/.test(pin)) throw new Error('Şifre 4-6 haneli rakamlardan oluşmalı.');
  return kilitle_(function () {
    var d = veri_(SAYFA.KURYE);
    var i = satirBul_(d.rows, K.ID, kuryeId);
    if (i < 0) throw new Error('Kurye bulunamadı.');
    tokenUnut_(d.rows[i][K.TOKEN]);
    var tuz = Utilities.getUuid();
    d.sh.getRange(i + 2, K.HASH + 1, 1, 3).setValues([[ozet_(pin, tuz), tuz, '']]);
    return { ok: true };
  });
}

/* ---------- Yönetim: paketler ---------- */

/** Aktif paketlerin tamamı + seçilen tarih aralığında eklenen / teslim edilen / iptal edilenler. */
function yoneticiPaketler(token, bas, bit) {
  yoneticiKontrol_(token);
  var ar = aralik_(bas || bugunStr_(), bit || bas || bugunStr_());
  var pd = veri_(SAYFA.PAKET).rows;
  var liste = [];
  pd.forEach(function (r) {
    if (!r[P.ID]) return;
    var du = String(r[P.DURUM]);
    var aktif = du === PD.DEPO || du === PD.KURYEDE || du === PD.YOLDA || du === PD.OLMADI;
    if (!aktif) {
      var t = tarihStr_(r[P.TESLIM_T]) || tarihStr_(r[P.EKLENME]);
      var e = tarihStr_(r[P.EKLENME]);
      if (!((t >= ar.bas && t <= ar.bit) || (e >= ar.bas && e <= ar.bit))) return;
    }
    liste.push(paketOzet_(r, 'yonetici'));
  });
  liste.sort(function (a, b) { return b.eklenmeMs - a.eklenmeMs; });
  return { bas: ar.bas, bit: ar.bit, paketler: liste };
}

/** Tek paket oluştur (yönetim). İstenirse doğrudan kuryeye atanır. */
function paketOlustur(token, f, kuryeId, otomatik) {
  yoneticiKontrol_(token);
  f = f || {};
  var ad = String(f.ad || '').trim();
  var adres = String(f.adres || '').trim();
  if (ad.length < 2) throw new Error('Müşteri adını yazın.');
  if (adres.length < 5) throw new Error('Adresi yazın.');
  var takip = takipTemizle_(f.takip);
  return kilitle_(function () {
    var d = veri_(SAYFA.PAKET);
    if (takip && takipBul_(d.rows, takip) >= 0) throw new Error('Bu takip / barkod numarası zaten kayıtlı.');
    var kur = kuryeId ? aktifKurye_(kuryeId) : null;
    var simdi = new Date();
    f.takip = takip || otomatikTakip_();
    var r = yeniPaket_(f, 'Yönetici', simdi);
    var oto = null;
    if (!kur && otomatik) { oto = bolgeKuryesi_(bolgeHaritasi_(), r[P.MAH], r[P.ILCE]); kur = oto; }
    if (kur) ataSatir_(r, kur, simdi);
    d.sh.getRange(d.sh.getLastRow() + 1, 1, 1, NP).setValues([pSatir_(r)]);
    return { ok: true, paket: paketOzet_(r, 'yonetici'), otomatik: oto ? oto.ad : '' };
  });
}

/** Excel'den toplu paket ekleme. Aynı takip numarası varsa boş alanları tamamlar. */
function paketEkleToplu(token, satirlar, kuryeId, otomatik) {
  yoneticiKontrol_(token);
  if (!Array.isArray(satirlar) || !satirlar.length) throw new Error('Yüklenecek satır yok.');
  if (satirlar.length > 1000) throw new Error('Tek seferde en fazla 1000 satır yüklenebilir.');
  return kilitle_(function () {
    var d = veri_(SAYFA.PAKET);
    var kur = kuryeId ? aktifKurye_(kuryeId) : null;
    var bh = (!kur && otomatik) ? bolgeHaritasi_() : null;
    var simdi = new Date();
    var dizin = {};
    d.rows.forEach(function (r, i) { var t = String(r[P.TAKIP] || '').toUpperCase(); if (t) dizin[t] = i; });
    var yeni = [], yeniDizin = {}, degisen = [];
    var sonuc = { eklenen: 0, guncellenen: 0, atlanan: 0, tekrar: 0, otomatik: 0, dagilim: {} };
    function hedef(r) {
      if (kur) return kur;
      if (!bh) return null;
      var k = bolgeKuryesi_(bh, r[P.MAH], r[P.ILCE]);
      if (k) { sonuc.otomatik++; sonuc.dagilim[k.ad] = (sonuc.dagilim[k.ad] || 0) + 1; }
      return k;
    }
    satirlar.forEach(function (s) {
      s = s || {};
      var takip = takipTemizle_(s.takip);
      var ad = String(s.ad || '').trim(), adres = String(s.adres || '').trim();
      if (!takip && !ad && !adres) { sonuc.atlanan++; return; }
      var u = takip.toUpperCase();
      if (takip && yeniDizin.hasOwnProperty(u)) { sonuc.tekrar++; return; }
      if (takip && dizin.hasOwnProperty(u)) {
        var i = dizin[u], r = d.rows[i];
        var degisti = tamamla_(r, s);
        var du = String(r[P.DURUM]);
        var hk = du === PD.DEPO ? hedef(r) : null;
        if (hk) { ataSatir_(r, hk, simdi); degisti = true; }
        if (degisti) { degisen.push(i); sonuc.guncellenen++; } else sonuc.tekrar++;
        return;
      }
      s.takip = takip || otomatikTakip_();
      var yr = yeniPaket_(s, 'Excel', simdi);
      var yk = hedef(yr);
      if (yk) ataSatir_(yr, yk, simdi);
      yeniDizin[String(s.takip).toUpperCase()] = true;
      yeni.push(pSatir_(yr));
      sonuc.eklenen++;
    });
    pYaz_(d.sh, d.rows, degisen);
    if (yeni.length) d.sh.getRange(d.sh.getLastRow() + 1, 1, yeni.length, NP).setValues(yeni);
    return sonuc;
  });
}

/** Paketleri kuryeye ata. kuryeId boş ise paketler depoya alınır (atama kaldırılır). */
function paketAta(token, idler, kuryeId) {
  yoneticiKontrol_(token);
  var set = kume_(idler);
  return kilitle_(function () {
    var kur = kuryeId ? aktifKurye_(kuryeId) : null;
    var d = veri_(SAYFA.PAKET);
    var simdi = new Date();
    var degisen = [], atlanan = 0;
    d.rows.forEach(function (r, i) {
      if (!set[String(r[P.ID])]) return;
      var du = String(r[P.DURUM]);
      if (du === PD.TESLIM || du === PD.IPTAL) { atlanan++; return; }
      if (kur) {
        if (String(r[P.KID]) === kur.id && du !== PD.DEPO && du !== PD.OLMADI) { atlanan++; return; }
        ataSatir_(r, kur, simdi);
      } else {
        if (du === PD.DEPO) { atlanan++; return; }
        r[P.KID] = ''; r[P.KAD] = ''; r[P.DURUM] = PD.DEPO; r[P.ATANMA] = ''; r[P.SEBEP] = '';
        olay_(r, simdi, 'depo', 'Depoya alındı');
      }
      degisen.push(i);
    });
    pYaz_(d.sh, d.rows, degisen);
    return { ok: true, adet: degisen.length, atlanan: atlanan };
  });
}

/** Paket bilgilerini düzenle veya iptal et / geri al. */
function paketGuncelle(token, id, g) {
  yoneticiKontrol_(token);
  g = g || {};
  return kilitle_(function () {
    var d = veri_(SAYFA.PAKET);
    var i = satirBul_(d.rows, P.ID, id);
    if (i < 0) throw new Error('Paket bulunamadı.');
    var r = d.rows[i];
    var simdi = new Date();
    if (g.takip !== undefined) {
      var t = takipTemizle_(g.takip);
      if (!t) throw new Error('Takip numarası boş olamaz.');
      var j = takipBul_(d.rows, t);
      if (j >= 0 && j !== i) throw new Error('Bu takip numarası başka bir pakette kayıtlı.');
      r[P.TAKIP] = t;
    }
    var adresDegisti = false;
    [['ad', P.AD, 120], ['tel', P.TEL, 30], ['adres', P.ADRES, 400], ['mah', P.MAH, 80], ['ilce', P.ILCE, 60], ['il', P.IL, 40], ['not', P.NOT, 300]].forEach(function (x) {
      if (g[x[0]] === undefined) return;
      var v = x[0] === 'tel' ? telKaydet_(g[x[0]]) : String(g[x[0]] || '').trim().replace(/\s+/g, ' ').slice(0, x[2]);
      if (String(r[x[1]]) !== v && (x[0] === 'adres' || x[0] === 'mah' || x[0] === 'ilce' || x[0] === 'il')) adresDegisti = true;
      r[x[1]] = v;
    });
    if (String(r[P.AD]).length < 2) throw new Error('Müşteri adı boş olamaz.');
    if (adresDegisti) { r[P.ENLEM] = ''; r[P.BOYLAM] = ''; r[P.HASSAS] = ''; }
    var du = String(r[P.DURUM]);
    if (g.durum === PD.IPTAL) {
      if (du === PD.TESLIM) throw new Error('Teslim edilmiş paket iptal edilemez.');
      r[P.DURUM] = PD.IPTAL; olay_(r, simdi, 'iptal', 'İptal edildi');
    } else if (g.durum === PD.DEPO) {
      if (du === PD.TESLIM) throw new Error('Teslim edilmiş paket depoya alınamaz.');
      r[P.KID] = ''; r[P.KAD] = ''; r[P.DURUM] = PD.DEPO; r[P.ATANMA] = ''; r[P.SEBEP] = '';
      olay_(r, simdi, 'depo', du === PD.IPTAL ? 'İptal geri alındı' : 'Depoya alındı');
    }
    pYaz_(d.sh, d.rows, [i]);
    return { ok: true, paket: paketOzet_(r, 'yonetici') };
  });
}

/** Teslim edilmemiş paketleri sil. */
/** Mesaisi hâlâ açık olan teslimler silinmez (kuryenin o mesaideki ücreti bu paketlerden hesaplanır). Kapanmış mesainin tutarı Mesailer'de kayıtlı. */
function acikMesailer_() {
  var acik = {};
  veri_(SAYFA.MESAI).rows.forEach(function (r) { if (String(r[M.DURUM]) === DURUM.ACIK) acik[String(r[M.ID])] = true; });
  return acik;
}
function silinebilir_(r, acik) {
  return !(String(r[P.DURUM]) === PD.TESLIM && acik[String(r[P.MESAI])]);
}

/** Seçilen paketleri siler. */
function paketSil(token, idler) {
  yoneticiKontrol_(token);
  var set = kume_(idler);
  return kilitle_(function () {
    var d = veri_(SAYFA.PAKET), acik = acikMesailer_();
    var sil = [], atlanan = 0;
    d.rows.forEach(function (r, i) {
      if (!set[String(r[P.ID])]) return;
      if (!silinebilir_(r, acik)) { atlanan++; return; }
      sil.push(i);
    });
    satirlariSil_(d.sh, sil);
    return { ok: true, adet: sil.length, atlanan: atlanan };
  });
}

var TOPLU_SIL = {
  teslim: function (du) { return du === PD.TESLIM; },
  iptal: function (du) { return du === PD.IPTAL; },
  depo: function (du) { return du === PD.DEPO; },
  hepsi: function () { return true; }
};
/** Duruma göre toplu silme. onizle=true ise silmeden sayıları döndürür. */
function paketTopluSil(token, tur, onizle) {
  yoneticiKontrol_(token);
  var uy = TOPLU_SIL[tur];
  if (!uy && !onizle) throw new Error('Geçersiz seçim.');
  var hesap = function () {
    var d = veri_(SAYFA.PAKET), acik = acikMesailer_();
    var say = { teslim: 0, iptal: 0, depo: 0, hepsi: 0, korunan: 0 }, sil = [];
    d.rows.forEach(function (r, i) {
      if (!String(r[P.ID])) return;
      var du = String(r[P.DURUM]), ok = silinebilir_(r, acik);
      if (!ok) { say.korunan++; return; }
      say.hepsi++;
      if (du === PD.TESLIM) say.teslim++;
      if (du === PD.IPTAL) say.iptal++;
      if (du === PD.DEPO) say.depo++;
      if (uy && uy(du)) sil.push(i);
    });
    return { d: d, say: say, sil: sil };
  };
  if (onizle) return { ok: true, sayilar: hesap().say };
  return kilitle_(function () {
    var h = hesap();
    satirlariSil_(h.d.sh, h.sil);
    return { ok: true, adet: h.sil.length, korunan: h.say.korunan };
  });
}

/** Canlı harita: mesaideki kuryelerin son konumları, bugünkü teslim noktaları, konumlu aktif paketler. */
function yoneticiHarita(token) {
  yoneticiKontrol_(token);
  var kd = veri_(SAYFA.KURYE).rows, md = veri_(SAYFA.MESAI).rows, pd = veri_(SAYFA.PAKET).rows;
  var bugun = bugunStr_();
  var kur = {};
  kd.forEach(function (r) { var o = kuryeOzet_(r); kur[o.id] = o; });
  var sahada = {};
  md.forEach(function (r) {
    if (String(r[M.DURUM]) !== DURUM.ACIK) return;
    var o = mesaiOzet_(r);
    var k = kur[o.kuryeId] || { id: o.kuryeId, ad: o.kurye, tel: '', arac: '' };
    sahada[o.kuryeId] = { id: k.id, ad: k.ad, tel: k.tel, arac: k.arac, mesaiId: o.id, giris: o.giris, girisMs: o.girisMs,
      elde: 0, teslim: 0, olmadi: 0, mesaiPaket: 0, konum: null };
  });
  var teslimler = [], paketler = [];
  pd.forEach(function (r) {
    var kid = String(r[P.KID] || ''), du = String(r[P.DURUM]);
    var s = sahada[kid];
    if (du === PD.TESLIM && s && String(r[P.MESAI]) === s.mesaiId) s.mesaiPaket++;
    var tGun = tarihStr_(r[P.TESLIM_T]);
    if (du === PD.TESLIM && tGun === bugun) {
      if (s) s.teslim++;
      var kn = konumAyir_(r[P.TESLIM_KONUM]);
      if (kn) teslimler.push({ lat: kn.lat, lng: kn.lng, kurye: String(r[P.KAD]), kid: kid, saat: fmt_(r[P.TESLIM_T], 'HH:mm'), ad: String(r[P.AD]) });
    }
    if (du === PD.OLMADI && tGun === bugun && s) s.olmadi++;
    if ((du === PD.KURYEDE || du === PD.YOLDA || du === PD.OLMADI) && s) s.elde++;
    if ((du === PD.DEPO || du === PD.KURYEDE || du === PD.YOLDA || du === PD.OLMADI) && typeof r[P.ENLEM] === 'number' && typeof r[P.BOYLAM] === 'number') {
      paketler.push({ id: String(r[P.ID]), ad: String(r[P.AD]), mah: String(r[P.MAH]), ilce: String(r[P.ILCE]), durum: du,
        kid: kid, kurye: String(r[P.KAD]), lat: r[P.ENLEM], lng: r[P.BOYLAM], hassas: String(r[P.HASSAS] || '') });
    }
  });
  var ids = Object.keys(sahada);
  if (ids.length) {
    var c = CacheService.getScriptCache();
    var hepsi = c.getAll(ids.map(function (x) { return 'konum_' + x; })) || {};
    ids.forEach(function (x) {
      var v = hepsi['konum_' + x];
      if (v) { try { sahada[x].konum = JSON.parse(v); } catch (e) { /* yoksay */ } }
    });
  }
  return { kuryeler: ids.map(function (x) { return sahada[x]; }), teslimler: teslimler, paketler: paketler, simdi: Date.now() };
}

/** Aktif paketlerin adreslerini konuma çevir (harita için, parça parça). */
function paketKonumla(token) {
  yoneticiKontrol_(token);
  var d = veri_(SAYFA.PAKET);
  var aktif = [];
  d.rows.forEach(function (r, i) {
    var du = String(r[P.DURUM]);
    if (du === PD.DEPO || du === PD.KURYEDE || du === PD.YOLDA || du === PD.OLMADI) aktif.push(i);
  });
  return geokodlaListe_(d, aktif, 25);
}

/* ---------- Yönetim: kurye bölgeleri (mahalleler) ---------- */

/** Kayıtlı bölgeler ve paketlerde geçen tüm mahalleler (bölge ekranı için). */
function bolgeler(token) {
  yoneticiKontrol_(token);
  var bd = veri_(SAYFA.BOLGE).rows, pd = veri_(SAYFA.PAKET).rows;
  var kur = {};
  veri_(SAYFA.KURYE).rows.forEach(function (r) { kur[String(r[K.ID])] = { ad: String(r[K.AD]), pasif: String(r[K.DURUM]) === 'Pasif' }; });
  var m = {};
  bd.forEach(function (r) {
    var k = String(r[B.ANAHTAR] || ''); if (!k) return;
    var ku = kur[String(r[B.KID])];
    m[k] = { anahtar: k, mah: String(r[B.MAH]), ilce: String(r[B.ILCE]), kuryeId: String(r[B.KID]), kurye: ku ? ku.ad : String(r[B.KAD]),
      pasif: ku ? ku.pasif : true, paket: 0, depoda: 0 };
  });
  pd.forEach(function (r) {
    if (!String(r[P.MAH] || '').trim()) return;
    var k = mahAnahtar_(r[P.MAH], r[P.ILCE]);
    var x = m[k] || (m[k] = { anahtar: k, mah: mahGoster_(r[P.MAH]), ilce: String(r[P.ILCE] || ''), kuryeId: '', kurye: '', pasif: false, paket: 0, depoda: 0 });
    x.paket++;
    if (String(r[P.DURUM]) === PD.DEPO) x.depoda++;
  });
  var liste = Object.keys(m).map(function (k) { return m[k]; });
  liste.sort(function (a, b) { return (a.ilce + ' ' + a.mah).localeCompare(b.ilce + ' ' + b.mah, 'tr'); });
  return { mahalleler: liste };
}

/** Bölge ata / kaldır. liste: [{ mah, ilce, kuryeId }] – kuryeId boşsa o mahallenin bölgesi kaldırılır. */
function bolgeKaydet(token, liste) {
  yoneticiKontrol_(token);
  if (!Array.isArray(liste) || !liste.length) throw new Error('Kaydedilecek bölge yok.');
  if (liste.length > 500) throw new Error('Tek seferde en fazla 500 mahalle kaydedilebilir.');
  kilitle_(function () {
    var d = veri_(SAYFA.BOLGE);
    var kd = veri_(SAYFA.KURYE).rows;
    var dizin = {};
    d.rows.forEach(function (r, i) { if (r[B.ANAHTAR]) dizin[String(r[B.ANAHTAR])] = i; });
    var sil = [], simdi = new Date();
    liste.forEach(function (x) {
      x = x || {};
      var mah = mahGoster_(x.mah);
      if (!mah) throw new Error('Mahalle adı boş olamaz.');
      var ilce = alan_(x.ilce, 60);
      var k = mahAnahtar_(mah, ilce);
      var i = dizin.hasOwnProperty(k) ? dizin[k] : -1;
      if (!x.kuryeId) { if (i >= 0) sil.push(i); return; }
      var ki = satirBul_(kd, K.ID, x.kuryeId);
      if (ki < 0) throw new Error('Kurye bulunamadı.');
      var satir = ["'" + k, txt_(mah), txt_(ilce), "'" + String(kd[ki][K.ID]), txt_(kd[ki][K.AD]), simdi];
      if (i >= 0) d.sh.getRange(i + 2, 1, 1, satir.length).setValues([satir]);
      else { d.sh.appendRow(satir); dizin[k] = d.rows.length; d.rows.push(satir); }
    });
    satirlariSil_(d.sh, sil);
  });
  return bolgeler(token);
}

/** Depodaki (atanmamış) paketleri kayıtlı bölgelere göre kuryelere dağıt. */
function bolgeyeGoreDagit(token) {
  yoneticiKontrol_(token);
  return kilitle_(function () {
    var bh = bolgeHaritasi_();
    var d = veri_(SAYFA.PAKET), simdi = new Date();
    var degisen = [], dagilim = {};
    d.rows.forEach(function (r, i) {
      if (String(r[P.DURUM]) !== PD.DEPO) return;
      var k = bolgeKuryesi_(bh, r[P.MAH], r[P.ILCE]);
      if (!k) return;
      ataSatir_(r, k, simdi);
      degisen.push(i);
      dagilim[k.ad] = (dagilim[k.ad] || 0) + 1;
    });
    pYaz_(d.sh, d.rows, degisen);
    return { ok: true, adet: degisen.length, dagilim: dagilim };
  });
}

/* ------------------------------------------------------------------ */
/* İş ilanları ve başvurular                                           */
/* Ayrı bir Google Tablosunda tutulur: "BZG İş Başvuruları" (Drive'da) */
/* ------------------------------------------------------------------ */

var BSAYFA = { ILAN: 'İlanlar', BASVURU: 'Başvurular' };
var IL = { ID: 0, BASLIK: 1, FIRMA: 2, KONUM: 3, UCRET: 4, OZET: 5, DETAY: 6, BOLGE: 7, ARAC: 8, DURUM: 9, SIRA: 10, OLUSTUR: 11, GUNCEL: 12 };
var ILAN_BASLIK = ['ID', 'Başlık', 'Firma', 'Konum', 'Ücret', 'Kısa Açıklama', 'İş Detayı ve Şartlar', 'Bölgeler', 'Araç Tipleri',
  'Durum', 'Sıra', 'Oluşturma', 'Güncelleme'];
var BV = { ID: 0, TARIH: 1, IID: 2, ILAN: 3, AD: 4, TEL: 5, ARAC: 6, MODEL: 7, YIL: 8, BOLGE: 9, DENEYIM: 10, BASLA: 11, NOT: 12,
  DURUM: 13, YNOT: 14, GUNCEL: 15, KVKK: 16 };
var BASVURU_BASLIK = ['ID', 'Başvuru Tarihi', 'İlan ID', 'İlan', 'Ad Soyad', 'Telefon', 'Araç Tipi', 'Araç Marka / Model', 'Model Yılı',
  'Çalışmak İstediği Bölgeler', 'Kurye Deneyimi', 'Başlayabileceği Zaman', 'Adayın Notu', 'Durum', 'Yönetici Notu', 'Güncelleme', 'KVKK Onayı'];
var ILAN_DURUM = { YAYIN: 'Yayında', KAPALI: 'Kapalı' };
var BDURUM = ['Yeni', 'Arandı', 'Olumlu', 'Olumsuz', 'İşe başladı'];
var DENEYIMLER = ['Var', 'Yok'];
var BASLAMALAR = ['Hemen', '1 hafta içinde', '2 hafta veya sonra'];
var KANAL_LINK = 'https://whatsapp.com/channel/0029VbEhT7OElagofNFGOj23';
var ISTANBUL_AVRUPA = ['Arnavutköy', 'Avcılar', 'Bağcılar', 'Bahçelievler', 'Bakırköy', 'Başakşehir', 'Bayrampaşa', 'Beşiktaş', 'Beylikdüzü', 'Beyoğlu', 'Büyükçekmece', 'Çatalca', 'Esenler', 'Esenyurt', 'Eyüpsultan', 'Fatih', 'Gaziosmanpaşa', 'Güngören', 'Kağıthane', 'Küçükçekmece', 'Sarıyer', 'Silivri', 'Sultangazi', 'Şişli', 'Zeytinburnu'];
var ISTANBUL_ANADOLU = ['Adalar', 'Ataşehir', 'Beykoz', 'Çekmeköy', 'Kadıköy', 'Kartal', 'Maltepe', 'Pendik', 'Sancaktepe', 'Sultanbeyli', 'Şile', 'Tuzla', 'Ümraniye', 'Üsküdar'];
var ILAN_ORNEK = {
  baslik: 'Araçlı Kurye – Birgünde Kargo',
  firma: 'Birgünde Kargo',
  konum: 'İstanbul (tüm ilçeler)',
  ucret: 'Paket başı 40 TL',
  ozet: 'Kendi aracınla mahalle bazlı kargo dağıtımı. Günlük 80–120 paket, ödemeler aylık.',
  detay: ['İş detayı ve şartlar:',
    'Mahalle bazlı dağıtım gerçekleştiriliyor.',
    'Günlük performansınıza bağlı 80 - 100 - 120 paket atımı gerçekleştiriliyor.',
    'Ödemeler aylık yapılır.',
    'Yılbaşı öncesi fiyat paket başı 40 TL; yılbaşı sonrası fiyatlar güncellenecektir.',
    'Binek, Doblo veya panelvan aracınızla çalışabilirsiniz.',
    'Aranan şartlar:',
    'B sınıfı sürücü belgesi',
    'Akıllı telefon (BZG kurye uygulamasını kullanmak için)'].join('\n'),
  bolgeler: ISTANBUL_AVRUPA.concat(ISTANBUL_ANADOLU),
  araclar: ['Binek', 'Doblo', 'Panelvan'],
  durum: ILAN_DURUM.YAYIN,
  sira: 1
};

var BSS_ONBELLEK = null;
/** Başvuru tablosu: ilk kullanımda Drive'da "BZG İş Başvuruları" adıyla kendiliğinden oluşturulur. */
function bss_() {
  if (BSS_ONBELLEK) return BSS_ONBELLEK;
  var p = PropertiesService.getScriptProperties();
  var ac = function () {
    var id = p.getProperty('BASVURU_SS_ID');
    if (!id) return null;
    try { return SpreadsheetApp.openById(id); } catch (e) { return null; }
  };
  var ss = ac();
  if (!ss) {
    ss = kilitle_(function () {
      var x = ac();
      if (x) return x;
      var yeni = SpreadsheetApp.create('BZG İş Başvuruları');
      try { yeni.setSpreadsheetTimeZone(TZ); } catch (e) { /* yoksay */ }
      p.setProperty('BASVURU_SS_ID', yeni.getId());
      bKurulum_(yeni);
      return yeni;
    });
  }
  return (BSS_ONBELLEK = ss);
}

function bKurulum_(ss) {
  sayfaHazirla_(ss, BSAYFA.BASVURU, BASVURU_BASLIK);
  if (!ss.getSheetByName(BSAYFA.ILAN)) {
    var il = sayfaHazirla_(ss, BSAYFA.ILAN, ILAN_BASLIK);
    var s = new Date();
    il.appendRow(ilanSatir_(ILAN_ORNEK, kisaId_(), s, s));
  }
  try {
    ss.getSheets().forEach(function (sh) {
      var ad = sh.getName();
      if ((ad === 'Sayfa1' || ad === 'Sheet1') && sh.getLastRow() === 0 && ss.getSheets().length > 2) ss.deleteSheet(sh);
    });
  } catch (e) { /* yoksay */ }
}

function bveri_(ad) {
  var ss = bss_();
  var sh = ss.getSheetByName(ad);
  if (!sh) { bKurulum_(ss); sh = ss.getSheetByName(ad); }
  var v = sh.getDataRange().getValues();
  v.shift();
  var n = ad === BSAYFA.ILAN ? ILAN_BASLIK.length : BASVURU_BASLIK.length;
  v.forEach(function (r) { while (r.length < n) r.push(''); });
  return { sh: sh, rows: v };
}

function s_(v) { return String(v === undefined || v === null ? '' : v).replace(/^'/, '').trim(); }
function ms_(v) { if (v instanceof Date) return v.getTime(); var t = Date.parse(s_(v)); return isNaN(t) ? 0 : t; }
function liste_(v) {
  if (Array.isArray(v)) return v.map(function (x) { return s_(x); }).filter(function (x) { return x; });
  return s_(v).split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(function (x) { return x; });
}
function satirBulS_(rows, sutun, deger) {
  var d = String(deger === undefined || deger === null ? '' : deger);
  for (var i = 0; i < rows.length; i++) if (s_(rows[i][sutun]) === d) return i;
  return -1;
}

function ilanSatir_(o, id, olustur, guncel) {
  return ["'" + id, txt_(o.baslik), txt_(o.firma), txt_(o.konum), txt_(o.ucret), txt_(o.ozet), txt_(o.detay),
    txt_((o.bolgeler || []).join(', ')), txt_((o.araclar || []).join(', ')), o.durum || ILAN_DURUM.YAYIN, Number(o.sira) || 0, olustur, guncel];
}

function ilanJson_(r) {
  return {
    id: s_(r[IL.ID]), baslik: s_(r[IL.BASLIK]), firma: s_(r[IL.FIRMA]), konum: s_(r[IL.KONUM]), ucret: s_(r[IL.UCRET]),
    ozet: s_(r[IL.OZET]), detay: String(r[IL.DETAY] === undefined || r[IL.DETAY] === null ? '' : r[IL.DETAY]).replace(/^'/, ''),
    bolgeler: liste_(r[IL.BOLGE]), araclar: liste_(r[IL.ARAC]),
    durum: s_(r[IL.DURUM]) === ILAN_DURUM.KAPALI ? ILAN_DURUM.KAPALI : ILAN_DURUM.YAYIN, sira: Number(r[IL.SIRA]) || 0
  };
}
function ilanSirala_(a, b) { return (a.sira - b.sira) || a.baslik.localeCompare(b.baslik, 'tr'); }

/* ---------- Herkese açık: ilanlar ve başvuru ---------- */

/** Başvuru sayfası için yayındaki ilanlar (5 dk önbellekli). */
function ilanlar() {
  var c = CacheService.getScriptCache();
  var x = c.get('ilanlar_v1');
  if (x) { try { return JSON.parse(x); } catch (e) { /* yeniden oku */ } }
  var liste = bveri_(BSAYFA.ILAN).rows.filter(function (r) { return s_(r[IL.ID]); }).map(ilanJson_)
    .filter(function (o) { return o.durum === ILAN_DURUM.YAYIN; }).sort(ilanSirala_);
  var o = { ilanlar: liste, iletisim: ayarlar_().destek || VARSAYILAN_DESTEK, kanal: KANAL_LINK,
    secenek: { deneyim: DENEYIMLER, basla: BASLAMALAR } };
  try { c.put('ilanlar_v1', JSON.stringify(o), 300); } catch (e) { /* yoksay */ }
  return o;
}

/** Adayın başvurusu. Aynı numara aynı ilana 24 saat içinde tekrar başvurursa yeni satır açılmaz, kayıt güncellenir. */
function basvur(v) {
  v = v || {};
  if (s_(v.web)) return { ok: true }; // gizli alan doluysa bottur: sessizce yoksay
  var c = CacheService.getScriptCache();
  var genel = Number(c.get('bsv_genel') || 0);
  if (genel >= 60) throw new Error('Şu an çok yoğunuz, lütfen birkaç dakika sonra tekrar deneyin.');
  var ad = alan_(v.ad, 80);
  if (ad.length < 3 || ad.split(' ').length < 2) throw new Error('Adını ve soyadını yaz.');
  var tel = tel_(v.tel);
  if (!/^05\d{9}$/.test(tel)) throw new Error('Telefon numaranı 05XX XXX XX XX şeklinde yaz.');
  var tk = 'bsv_t_' + tel, tn = Number(c.get(tk) || 0);
  if (tn >= 5) throw new Error('Bu numarayla çok fazla başvuru yapıldı. Biraz sonra tekrar dene.');
  var ilanId = alan_(v.ilanId, 20), ilan = null;
  bveri_(BSAYFA.ILAN).rows.forEach(function (r) { if (s_(r[IL.ID]) === ilanId) ilan = ilanJson_(r); });
  if (!ilan || ilan.durum !== ILAN_DURUM.YAYIN) throw new Error('Bu ilan artık yayında değil. Sayfayı yenileyip başka bir ilan seç.');
  var arac = alan_(v.arac, 40);
  if (!arac) throw new Error('Araç tipini seç.');
  if (ilan.araclar.length && ilan.araclar.indexOf(arac) < 0) throw new Error('Araç tipini listeden seç.');
  var model = alan_(v.model, 60);
  if (model.length < 2) throw new Error('Aracının marka ve modelini yaz.');
  var yil = alan_(v.yil, 12);
  var yilN = Number(yil), buYil = Number(fmt_(new Date(), 'yyyy'));
  if (!(yil === 'Daha eski' || (/^\d{4}$/.test(yil) && yilN >= 1950 && yilN <= buYil + 1))) throw new Error('Aracının model yılını seç.');
  var bolgeler = liste_(Array.isArray(v.bolgeler) ? v.bolgeler.slice(0, 50) : []).map(function (x) { return alan_(x, 40); })
    .filter(function (x) { return !ilan.bolgeler.length || ilan.bolgeler.indexOf(x) >= 0; });
  if (ilan.bolgeler.length && !bolgeler.length) throw new Error('Çalışmak istediğin en az bir bölge seç.');
  var deneyim = DENEYIMLER.indexOf(String(v.deneyim)) >= 0 ? String(v.deneyim) : '';
  var basla = BASLAMALAR.indexOf(String(v.basla)) >= 0 ? String(v.basla) : '';
  if (v.kvkk !== true) throw new Error('Devam etmek için kişisel verilerinin işlenmesine onay ver.');
  var not = alan_(v.not, 500);
  return kilitle_(function () {
    var d = bveri_(BSAYFA.BASVURU), simdi = new Date(), i = -1;
    for (var j = d.rows.length - 1; j >= 0; j--) {
      var r = d.rows[j];
      if (tel_(s_(r[BV.TEL])) === tel && s_(r[BV.IID]) === ilan.id) { if (simdi.getTime() - ms_(r[BV.TARIH]) < 86400000) i = j; break; }
    }
    var eski = i >= 0 ? d.rows[i] : null;
    var satir = ["'" + (eski ? s_(eski[BV.ID]) : kisaId_()), eski ? eski[BV.TARIH] : simdi, "'" + ilan.id, txt_(ilan.baslik), txt_(ad), "'" + tel,
      txt_(arac), txt_(model), "'" + yil, txt_(bolgeler.join(', ')), deneyim, basla, txt_(not),
      eski ? (s_(eski[BV.DURUM]) || 'Yeni') : 'Yeni', eski ? eski[BV.YNOT] : '', simdi, simdi];
    if (eski) d.sh.getRange(i + 2, 1, 1, satir.length).setValues([satir]);
    else d.sh.appendRow(satir);
    c.put(tk, String(tn + 1), 3600);
    c.put('bsv_genel', String(genel + 1), 600);
    c.remove('bsv_sayi');
    return { ok: true, guncellendi: !!eski };
  });
}

/* ---------- Yönetim: ilanlar ve başvurular ---------- */

function ilanYonetim(token) {
  yoneticiKontrol_(token);
  var say = {}, yeni = {};
  bveri_(BSAYFA.BASVURU).rows.forEach(function (r) {
    var k = s_(r[BV.IID]); if (!k) return;
    say[k] = (say[k] || 0) + 1;
    if ((s_(r[BV.DURUM]) || 'Yeni') === 'Yeni') yeni[k] = (yeni[k] || 0) + 1;
  });
  var liste = bveri_(BSAYFA.ILAN).rows.filter(function (r) { return s_(r[IL.ID]); }).map(function (r) {
    var o = ilanJson_(r); o.basvuru = say[o.id] || 0; o.yeni = yeni[o.id] || 0; return o;
  }).sort(ilanSirala_);
  return { ilanlar: liste, tabloUrl: bss_().getUrl(), basvuruLink: SITE + '/basvuru/' };
}

function ilanKaydet(token, x) {
  yoneticiKontrol_(token);
  x = x || {};
  var o = {
    baslik: alan_(x.baslik, 100), firma: alan_(x.firma, 80), konum: alan_(x.konum, 80), ucret: alan_(x.ucret, 60), ozet: alan_(x.ozet, 300),
    detay: String(x.detay === undefined || x.detay === null ? '' : x.detay).replace(/\r/g, '').split('\n')
      .map(function (l) { return alan_(l, 300); }).filter(function (l) { return l; }).slice(0, 40).join('\n'),
    bolgeler: liste_(x.bolgeler).map(function (b) { return alan_(b, 40); }).filter(function (b) { return b; }).slice(0, 40),
    araclar: liste_(x.araclar).map(function (b) { return alan_(b, 40); }).filter(function (b) { return b; }).slice(0, 10),
    durum: x.durum === ILAN_DURUM.KAPALI ? ILAN_DURUM.KAPALI : ILAN_DURUM.YAYIN,
    sira: Math.max(0, Math.min(999, Math.round(sayi_(x.sira))))
  };
  if (o.baslik.length < 3) throw new Error('İlan başlığını yaz.');
  if (!o.araclar.length) throw new Error('En az bir araç tipi seç.');
  kilitle_(function () {
    var d = bveri_(BSAYFA.ILAN), simdi = new Date();
    var i = x.id ? satirBulS_(d.rows, IL.ID, x.id) : -1;
    if (x.id && i < 0) throw new Error('İlan bulunamadı. Sayfayı yenileyin.');
    if (i >= 0) d.sh.getRange(i + 2, 1, 1, ILAN_BASLIK.length).setValues([ilanSatir_(o, s_(d.rows[i][IL.ID]), d.rows[i][IL.OLUSTUR] || simdi, simdi)]);
    else d.sh.appendRow(ilanSatir_(o, kisaId_(), simdi, simdi));
  });
  CacheService.getScriptCache().remove('ilanlar_v1');
  return ilanYonetim(token);
}

function ilanDurum(token, id, durum) {
  yoneticiKontrol_(token);
  if (durum !== ILAN_DURUM.YAYIN && durum !== ILAN_DURUM.KAPALI) throw new Error('Geçersiz durum.');
  kilitle_(function () {
    var d = bveri_(BSAYFA.ILAN), i = satirBulS_(d.rows, IL.ID, id);
    if (i < 0) throw new Error('İlan bulunamadı. Sayfayı yenileyin.');
    d.sh.getRange(i + 2, IL.DURUM + 1).setValue(durum);
    d.sh.getRange(i + 2, IL.GUNCEL + 1).setValue(new Date());
  });
  CacheService.getScriptCache().remove('ilanlar_v1');
  return ilanYonetim(token);
}

function ilanSil(token, id) {
  yoneticiKontrol_(token);
  kilitle_(function () {
    var d = bveri_(BSAYFA.ILAN), i = satirBulS_(d.rows, IL.ID, id);
    if (i < 0) throw new Error('İlan bulunamadı. Sayfayı yenileyin.');
    satirlariSil_(d.sh, [i]);
  });
  CacheService.getScriptCache().remove('ilanlar_v1');
  return ilanYonetim(token);
}

function basvurular(token) {
  yoneticiKontrol_(token);
  var liste = bveri_(BSAYFA.BASVURU).rows.filter(function (r) { return s_(r[BV.ID]); }).map(function (r) {
    return {
      id: s_(r[BV.ID]), tarih: ms_(r[BV.TARIH]), ilanId: s_(r[BV.IID]), ilan: s_(r[BV.ILAN]), ad: s_(r[BV.AD]), tel: s_(r[BV.TEL]),
      arac: s_(r[BV.ARAC]), model: s_(r[BV.MODEL]), yil: s_(r[BV.YIL]), bolgeler: liste_(r[BV.BOLGE]), deneyim: s_(r[BV.DENEYIM]),
      basla: s_(r[BV.BASLA]), not: s_(r[BV.NOT]), durum: BDURUM.indexOf(s_(r[BV.DURUM])) >= 0 ? s_(r[BV.DURUM]) : 'Yeni',
      ynot: s_(r[BV.YNOT]), guncel: ms_(r[BV.GUNCEL])
    };
  });
  liste.sort(function (a, b) { return b.tarih - a.tarih; });
  return { basvurular: liste.slice(0, 3000), durumlar: BDURUM, tabloUrl: bss_().getUrl(), basvuruLink: SITE + '/basvuru/' };
}

function basvuruGuncelle(token, id, x) {
  yoneticiKontrol_(token);
  x = x || {};
  if (x.durum !== undefined && BDURUM.indexOf(x.durum) < 0) throw new Error('Geçersiz durum.');
  return kilitle_(function () {
    var d = bveri_(BSAYFA.BASVURU), i = satirBulS_(d.rows, BV.ID, id);
    if (i < 0) throw new Error('Başvuru bulunamadı. Sayfayı yenileyin.');
    if (x.durum !== undefined) d.sh.getRange(i + 2, BV.DURUM + 1).setValue(x.durum);
    if (x.not !== undefined) d.sh.getRange(i + 2, BV.YNOT + 1).setValue(txt_(alan_(x.not, 500)));
    d.sh.getRange(i + 2, BV.GUNCEL + 1).setValue(new Date());
    CacheService.getScriptCache().remove('bsv_sayi');
    return { ok: true };
  });
}

function basvuruSil(token, idler) {
  yoneticiKontrol_(token);
  var set = kume_(idler);
  return kilitle_(function () {
    var d = bveri_(BSAYFA.BASVURU), sil = [];
    d.rows.forEach(function (r, i) { if (set[s_(r[BV.ID])]) sil.push(i); });
    satirlariSil_(d.sh, sil);
    CacheService.getScriptCache().remove('bsv_sayi');
    return { ok: true, adet: sil.length };
  });
}

/** Panel rozetindeki "yeni başvuru" sayısı (2 dk önbellekli; hata olursa panel yine açılır). */
function basvuruYeniSay_() {
  try {
    var c = CacheService.getScriptCache(), x = c.get('bsv_sayi');
    if (x !== null && x !== undefined) return Number(x) || 0;
    var n = 0;
    bveri_(BSAYFA.BASVURU).rows.forEach(function (r) { if (s_(r[BV.ID]) && (s_(r[BV.DURUM]) || 'Yeni') === 'Yeni') n++; });
    c.put('bsv_sayi', String(n), 120);
    return n;
  } catch (e) { return 0; }
}

/* ------------------------------------------------------------------ */
/* Müşteri: "Paketim nerede?"                                          */
/* ------------------------------------------------------------------ */

function takipBilgi(kod) {
  kod = String(kod || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (kod.length < 6 || kod.length > 16) throw new Error('Takip kodu geçersiz.');
  var pd = veri_(SAYFA.PAKET).rows;
  var r = null;
  for (var i = 0; i < pd.length; i++) if (String(pd[i][P.KOD]).toUpperCase() === kod) { r = pd[i]; break; }
  if (!r) throw new Error('Takip kodu bulunamadı. Linki kontrol edin.');
  var ay = ayarlar_();
  var du = String(r[P.DURUM]);
  var kid = String(r[P.KID] || '');
  var o = {
    durum: du,
    ad: maske_(r[P.AD]),
    mah: String(r[P.MAH] || ''),
    ilce: String(r[P.ILCE] || ''),
    takipNo: takipMaske_(r[P.TAKIP]),
    olaylar: [],
    kurye: null,
    konum: null,
    teslim: null,
    sebep: '',
    destek: ay.destek,
    simdi: Date.now()
  };
  gecmis_(r).forEach(function (x) {
    var m = { eklendi: 'Paket sisteme eklendi', atandi: 'Paket kuryeye verildi', yolda: 'Kurye dağıtıma çıktı',
      teslim: 'Paket teslim edildi', olmadi: 'Teslimat yapılamadı', depo: 'Paket depoda', iptal: 'Gönderi iptal edildi', geri: 'Paket kuryede' }[x[1]];
    if (m) o.olaylar.push({ zaman: fmt_(new Date(x[0]), 'dd.MM.yyyy HH:mm'), ms: x[0], metin: m });
  });
  if (kid && (du === PD.KURYEDE || du === PD.YOLDA || du === PD.OLMADI)) {
    var kd = veri_(SAYFA.KURYE).rows;
    var ki = satirBul_(kd, K.ID, kid);
    if (ki >= 0) o.kurye = { ad: String(kd[ki][K.AD]).split(' ')[0], arac: String(kd[ki][K.ARAC] || '') };
    if (du === PD.KURYEDE || du === PD.YOLDA) {
      var md = veri_(SAYFA.MESAI).rows;
      if (acikMesaiBul_(md, kid) >= 0) {
        var v = CacheService.getScriptCache().get('konum_' + kid);
        if (v) {
          try {
            var kn = JSON.parse(v);
            if (Date.now() - kn.t < 20 * 60000) o.konum = { lat: kn.lat, lng: kn.lng, t: kn.t };
          } catch (e) { /* yoksay */ }
        }
      }
    }
  }
  if (du === PD.TESLIM) o.teslim = { zaman: fmt_(r[P.TESLIM_T], 'dd.MM.yyyy HH:mm'), alan: String(r[P.TESLIM_ALAN] || '').split(' – ')[0] };
  if (du === PD.OLMADI) o.sebep = String(r[P.SEBEP] || '').split(':')[0];
  return o;
}

/* ------------------------------------------------------------------ */
/* Yardımcılar (API listesinde olmayan fonksiyonlar dışarıdan çağrılamaz) */
/* ------------------------------------------------------------------ */

var SS_ONBELLEK = null;
function ss_() {
  if (SS_ONBELLEK) return SS_ONBELLEK;
  if (TABLO_ID) return (SS_ONBELLEK = SpreadsheetApp.openById(TABLO_ID));
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SS_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Tablo bulunamadı. TABLO_ID satırına Google Tablosu kimliğini yazın.');
  return (SS_ONBELLEK = ss);
}

function kurulum_() {
  var ss = ss_();
  sayfaHazirla_(ss, SAYFA.KURYE, KURYE_BASLIK);
  sayfaHazirla_(ss, SAYFA.MESAI, MESAI_BASLIK);
  sayfaHazirla_(ss, SAYFA.PAKET, PAKET_BASLIK);
  sayfaHazirla_(ss, SAYFA.BOLGE, BOLGE_BASLIK);
  var a = ss.getSheetByName(SAYFA.AYAR);
  if (!a) {
    a = ss.insertSheet(SAYFA.AYAR);
    a.getRange(1, 1, 1, 2).setValues([['Ayar', 'Değer']]).setFontWeight('bold');
    a.getRange(2, 1, AYAR_VARSAYILAN.length, 2).setValues(AYAR_VARSAYILAN);
    try { a.setColumnWidth(1, 300); } catch (e) { /* yoksay */ }
  }
  try {
    ss.getSheets().forEach(function (sh) {
      var ad = sh.getName();
      if ((ad === 'Sayfa1' || ad === 'Sheet1') && sh.getLastRow() === 0 && ss.getSheets().length > 3) ss.deleteSheet(sh);
    });
  } catch (e) { /* yoksay */ }
}

function sayfaHazirla_(ss, ad, baslik) {
  var sh = ss.getSheetByName(ad);
  if (!sh) {
    sh = ss.insertSheet(ad);
    sh.getRange(1, 1, 1, baslik.length).setValues([baslik]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function veri_(ad) {
  var ss = ss_();
  var sh = ss.getSheetByName(ad);
  if (!sh) { kurulum_(); sh = ss.getSheetByName(ad); }
  var v = sh.getDataRange().getValues();
  v.shift();
  if (ad === SAYFA.PAKET) {
    v.forEach(function (r) { while (r.length < NP) r.push(''); });
    var d = { sh: sh, rows: v };
    geoSurumKontrol_(d);
    return d;
  }
  var bas = ad === SAYFA.KURYE ? KURYE_BASLIK : ad === SAYFA.MESAI ? MESAI_BASLIK : null;
  if (bas) {
    sutunKontrol_(sh, bas);
    v.forEach(function (r) { while (r.length < bas.length) r.push(''); });
  }
  return { sh: sh, rows: v };
}

/** Eski tablolara yeni sütunları (İade Paket, Depo…) başlıklarıyla ekler; her çalışmada bir kez bakar. */
var SUTUN_TAMAM_ = {};
function sutunKontrol_(sh, baslik) {
  var ad = sh.getName();
  if (SUTUN_TAMAM_[ad]) return;
  SUTUN_TAMAM_[ad] = true;
  var n = sh.getLastColumn();
  if (n >= baslik.length) return;
  if (typeof sh.getMaxColumns === 'function' && sh.getMaxColumns() < baslik.length) sh.insertColumnsAfter(sh.getMaxColumns(), baslik.length - sh.getMaxColumns());
  sh.getRange(1, n + 1, 1, baslik.length - n).setValues([baslik.slice(n)]).setFontWeight('bold');
}

function ayarlar_() {
  var sh = ss_().getSheetByName(SAYFA.AYAR);
  var v = sh ? sh.getDataRange().getValues() : [];
  var m = {};
  for (var i = 1; i < v.length; i++) m[String(v[i][0]).trim()] = v[i][1];
  function al(k, vars) { return (m[k] === undefined || String(m[k]).trim() === '') ? vars : m[k]; }
  function evet(x) { x = String(x).trim().toUpperCase(); return !(x === 'HAYIR' || x === 'H' || x === 'YOK' || x === 'FALSE' || x === ''); }
  return {
    kuryeUcret: sayi_(al(AYAR.KUCRET, 40)),
    sirketPay: sayi_(al(AYAR.SPAY, 11.6)),
    sifre: String(al(AYAR.SIFRE, VARSAYILAN_SIFRE)).trim(),
    onay: evet(al(AYAR.ONAY, 'EVET')),
    destek: String(m[AYAR.DESTEK] === undefined ? VARSAYILAN_DESTEK : m[AYAR.DESTEK]).trim(),
    teslimFoto: evet(al(AYAR.TFOTO, 'HAYIR'))
  };
}

function ayarYaz_(anahtar, deger) {
  var sh = ss_().getSheetByName(SAYFA.AYAR);
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() === anahtar) { sh.getRange(i + 1, 2).setValue(deger); return; }
  }
  sh.appendRow([anahtar, deger]);
}

function kuryeBul_(token) {
  if (!token) throw new Error('OTURUM');
  var d = veri_(SAYFA.KURYE);
  for (var i = 0; i < d.rows.length; i++) {
    var r = d.rows[i];
    if (r[K.TOKEN] && String(r[K.TOKEN]) === String(token)) {
      if (String(r[K.DURUM]) === 'Pasif') throw new Error('Hesabınız pasif. Yöneticinizle görüşün.');
      return { satir: i + 2, r: r, sh: d.sh };
    }
  }
  throw new Error('OTURUM');
}

/** Sık gelen konum isteklerinde tabloyu okumamak için oturum anahtarı kısa süre önbellekte tutulur. */
function tokenKurye_(token, c) {
  if (!token) throw new Error('OTURUM');
  var x = c.get('tok_' + token);
  if (x) { try { return JSON.parse(x); } catch (e) { /* tekrar oku */ } }
  var k = kuryeBul_(token);
  var o = { id: String(k.r[K.ID]), ad: String(k.r[K.AD]) };
  c.put('tok_' + token, JSON.stringify(o), 1800);
  return o;
}

function tokenUnut_(token) {
  if (token) { try { CacheService.getScriptCache().remove('tok_' + token); } catch (e) { /* yoksay */ } }
}

function konumYaz_(c, kid, lat, lng, acc) {
  lat = Number(lat); lng = Number(lng);
  if (!isFinite(lat) || !isFinite(lng)) return;
  c.put('konum_' + kid, JSON.stringify({ lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6,
    acc: Math.round(Number(acc) || 0), t: Date.now() }), 21600);
}

function konumSil_(kid) { try { CacheService.getScriptCache().remove('konum_' + kid); } catch (e) { /* yoksay */ } }

function yoneticiOturumlar_() {
  var liste = {};
  try { liste = JSON.parse(PropertiesService.getScriptProperties().getProperty('YONETICI_OTURUM') || '{}'); } catch (e) { liste = {}; }
  var simdi = Date.now();
  Object.keys(liste).forEach(function (t) { if (liste[t] < simdi) delete liste[t]; });
  return liste;
}

function yoneticiOturumKaydet_(liste) {
  PropertiesService.getScriptProperties().setProperty('YONETICI_OTURUM', JSON.stringify(liste));
}

function yoneticiKontrol_(token) {
  var liste = yoneticiOturumlar_();
  if (!token || !liste[token]) throw new Error('OTURUM');
}

function acikMesaiBul_(rows, kid) {
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][M.KID]) === kid && String(rows[i][M.DURUM]) === DURUM.ACIK) return i;
  }
  return -1;
}

function mesaiPaketSay_(pd, mesaiId) {
  var n = 0;
  pd.forEach(function (r) { if (String(r[P.DURUM]) === PD.TESLIM && String(r[P.MESAI]) === mesaiId) n++; });
  return n;
}

function kapat_(sh, satir, r, paket, ay, cikis, yonetici) {
  var giris = r[M.GIRIS] instanceof Date ? r[M.GIRIS] : new Date(r[M.GIRIS]);
  var sure = isNaN(giris.getTime()) ? 0 : Math.max(0, Math.round((cikis.getTime() - giris.getTime()) / 60000));
  var kk = yuvarla_(paket * ay.kuryeUcret);
  var sk = yuvarla_(paket * ay.sirketPay);
  var durum = (ay.onay && !yonetici) ? DURUM.BEKLIYOR : DURUM.ONAY;
  sh.getRange(satir, M.CIKIS + 1, 1, 8).setValues([[cikis, sure, paket, ay.kuryeUcret, ay.sirketPay, kk, sk, durum]]);
  return { kk: kk, sk: sk, durum: durum, sure: sure };
}

function kuryeOzet_(r) {
  return { id: String(r[K.ID]), ad: String(r[K.AD]), tel: tel_(r[K.TEL]), arac: String(r[K.ARAC] || 'Motorlu'),
    depo: String(r[K.DEPO] === undefined || r[K.DEPO] === null ? '' : r[K.DEPO]) };
}

/** Herkese açık: kayıt ve mesai ekranında önerilecek depo adları (kuryelerin yazdıkları). */
function depoListesi() {
  var c = CacheService.getScriptCache(), x = c.get('depolar_v1');
  if (x) { try { return JSON.parse(x); } catch (e) { /* yeniden oku */ } }
  var say = {};
  var ekle = function (v) { var d = alan_(v, 60); if (d.length >= 2) say[d] = (say[d] || 0) + 1; };
  veri_(SAYFA.KURYE).rows.forEach(function (r) { ekle(r[K.DEPO]); });
  var md = veri_(SAYFA.MESAI).rows;
  for (var i = Math.max(0, md.length - 500); i < md.length; i++) ekle(md[i][M.DEPO]);
  var l = Object.keys(say).sort(function (a, b) { return say[b] - say[a] || a.localeCompare(b, 'tr'); }).slice(0, 40);
  try { c.put('depolar_v1', JSON.stringify(l), 600); } catch (e) { /* yoksay */ }
  return l;
}

function aktifKurye_(kuryeId) {
  var kd = veri_(SAYFA.KURYE).rows;
  var i = satirBul_(kd, K.ID, kuryeId);
  if (i < 0) throw new Error('Kurye bulunamadı.');
  if (String(kd[i][K.DURUM]) === 'Pasif') throw new Error('Bu kurye pasif, önce aktif yapın.');
  return { id: String(kd[i][K.ID]), ad: String(kd[i][K.AD]) };
}

function mesaiOzet_(r) {
  var giris = r[M.GIRIS] instanceof Date ? r[M.GIRIS] : (r[M.GIRIS] ? new Date(r[M.GIRIS]) : null);
  var cikis = r[M.CIKIS] instanceof Date ? r[M.CIKIS] : (r[M.CIKIS] ? new Date(r[M.CIKIS]) : null);
  return {
    id: String(r[M.ID]),
    kuryeId: String(r[M.KID]),
    kurye: String(r[M.KAD]),
    tarih: tarihStr_(r[M.TARIH]),
    tarihGoster: giris ? fmt_(giris, 'dd.MM.yyyy') : '',
    giris: giris ? fmt_(giris, 'HH:mm') : '',
    girisMs: giris ? giris.getTime() : 0,
    cikis: cikis ? fmt_(cikis, 'HH:mm') : '',
    cikisTarih: cikis ? fmt_(cikis, 'dd.MM.yyyy') : '',
    sure: sayi_(r[M.SURE]),
    paket: sayi_(r[M.PAKET]),
    kazanc: sayi_(r[M.KKAZANC]),
    sirket: sayi_(r[M.SKAZANC]),
    durum: String(r[M.DURUM]),
    odeme: String(r[M.ODEME] || ODEME.YOK),
    foto: String(r[M.FOTO] || ''),
    not: String(r[M.NOT] || ''),
    iade: sayi_(r[M.IADE]),
    depo: String(r[M.DEPO] === undefined || r[M.DEPO] === null ? '' : r[M.DEPO]),
    uyg: String(r[M.UYG]) === '' || r[M.UYG] === undefined ? null : sayi_(r[M.UYG])
  };
}

/** Kuryeye gösterilen mesai özeti: şirket payı ve fotoğraf adresi kuryeye gönderilmez. */
function kuryeMesai_(r) {
  var o = mesaiOzet_(r);
  delete o.sirket;
  delete o.foto;
  return o;
}

/* ---------- Paket yardımcıları ---------- */

/* ---------- Bölge yardımcıları ---------- */

/** Türkçe karakterleri sadeleştirir: "YAKUPLU MAHALLESİ" ile "Yakuplu Mah." aynı anahtarı verir. */
function sade_(s) {
  return String(s === undefined || s === null ? '' : s).replace(/İ/g, 'i').replace(/I/g, 'i').toLowerCase()
    .replace(/\u0307/g, '').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
function mahKok_(mah) { return sade_(mah).replace(/\s*(mahallesi|mah)$/, '').trim(); }
function mahAnahtar_(mah, ilce) { return mahKok_(mah) + '|' + sade_(ilce); }
function mahGoster_(mah) { return alan_(mah, 80).replace(/\s*(mahallesi|mah\.?)$/i, '').trim(); }

/** Bölgeler sayfasını okur: anahtar → kurye, ayrıca ilçesi olmayan paketler için mahalle adı → kurye(ler). */
function bolgeHaritasi_() {
  var aktif = {};
  veri_(SAYFA.KURYE).rows.forEach(function (r) { if (String(r[K.DURUM]) !== 'Pasif') aktif[String(r[K.ID])] = String(r[K.AD]); });
  var tam = {}, kok = {};
  veri_(SAYFA.BOLGE).rows.forEach(function (r) {
    var k = String(r[B.ANAHTAR] || ''), kid = String(r[B.KID] || '');
    if (!k || !aktif[kid]) return;
    var o = { id: kid, ad: aktif[kid] };
    tam[k] = o;
    var mk = k.split('|')[0];
    (kok[mk] = kok[mk] || []).push(o);
  });
  return { tam: tam, kok: kok };
}
function bolgeKuryesi_(bh, mah, ilce) {
  if (!bh || !String(mah || '').trim()) return null;
  var k = mahAnahtar_(mah, ilce);
  if (bh.tam[k]) return bh.tam[k];
  if (!sade_(ilce)) {
    var l = bh.kok[mahKok_(mah)] || [];
    var ids = {}; l.forEach(function (o) { ids[o.id] = o; });
    var tek = Object.keys(ids);
    if (tek.length === 1) return ids[tek[0]];
  }
  return null;
}

function paketOzet_(r, kim) {
  var t = r[P.TESLIM_T] instanceof Date ? r[P.TESLIM_T] : null;
  var e = r[P.EKLENME] instanceof Date ? r[P.EKLENME] : null;
  var a = r[P.ATANMA] instanceof Date ? r[P.ATANMA] : null;
  var o = {
    id: String(r[P.ID]),
    takip: String(r[P.TAKIP]),
    ad: String(r[P.AD]),
    tel: String(r[P.TEL]),
    adres: String(r[P.ADRES]),
    mah: String(r[P.MAH]),
    ilce: String(r[P.ILCE]),
    il: String(r[P.IL]),
    not: String(r[P.NOT]),
    kuryeId: String(r[P.KID]),
    kurye: String(r[P.KAD]),
    durum: String(r[P.DURUM]),
    eklenme: e ? fmt_(e, 'dd.MM.yyyy HH:mm') : '',
    eklenmeMs: e ? e.getTime() : 0,
    atanmaMs: a ? a.getTime() : 0,
    teslim: t ? fmt_(t, 'dd.MM.yyyy HH:mm') : '',
    teslimSaat: t ? fmt_(t, 'HH:mm') : '',
    teslimMs: t ? t.getTime() : 0,
    alan: String(r[P.TESLIM_ALAN]),
    sebep: String(r[P.SEBEP]),
    ucret: sayi_(r[P.KUCRET]),
    kod: String(r[P.KOD]),
    lat: typeof r[P.ENLEM] === 'number' ? r[P.ENLEM] : null,
    lng: typeof r[P.BOYLAM] === 'number' ? r[P.BOYLAM] : null,
    hassas: String(r[P.HASSAS] || '')
  };
  if (kim === 'yonetici') {
    o.ekleyen = String(r[P.EKLEYEN]);
    o.foto = String(r[P.TESLIM_FOTO]);
    o.konum = String(r[P.TESLIM_KONUM]);
    o.mesai = String(r[P.MESAI]);
    o.spay = sayi_(r[P.SPAY]);
    o.gecmis = gecmis_(r).map(function (x) { return { zaman: fmt_(new Date(x[0]), 'dd.MM.yyyy HH:mm'), metin: x[2] }; });
  }
  return o;
}

function paketSirala_(a, b) {
  var s = { 'Dağıtımda': 0, 'Kuryede': 1, 'Teslim edilemedi': 2 };
  var x = (s[a.durum] === undefined ? 3 : s[a.durum]) - (s[b.durum] === undefined ? 3 : s[b.durum]);
  if (x) return x;
  var m = (a.ilce + ' ' + a.mah).localeCompare(b.ilce + ' ' + b.mah, 'tr');
  return m || a.ad.localeCompare(b.ad, 'tr');
}

function yeniPaket_(f, ekleyen, simdi) {
  var r = [];
  for (var i = 0; i < NP; i++) r.push('');
  r[P.ID] = 'P' + kisaId_();
  r[P.TAKIP] = takipTemizle_(f.takip);
  r[P.AD] = alan_(f.ad, 120);
  r[P.TEL] = telKaydet_(f.tel);
  r[P.ADRES] = alan_(f.adres, 400);
  r[P.MAH] = alan_(f.mah, 80);
  r[P.ILCE] = alan_(f.ilce, 60);
  r[P.IL] = alan_(f.il, 40);
  r[P.NOT] = alan_(f.not, 300);
  r[P.DURUM] = PD.DEPO;
  r[P.EKLENME] = simdi;
  r[P.EKLEYEN] = ekleyen;
  r[P.KOD] = takipKodu_();
  r[P.GECMIS] = '';
  olay_(r, simdi, 'eklendi', 'Eklendi (' + ekleyen + ')');
  return r;
}

/** Var olan pakette boş kalan alanları Excel satırındaki bilgilerle doldurur. */
function tamamla_(r, s) {
  var degisti = false;
  [['ad', P.AD, 120], ['adres', P.ADRES, 400], ['mah', P.MAH, 80], ['ilce', P.ILCE, 60], ['il', P.IL, 40], ['not', P.NOT, 300], ['tel', P.TEL, 30]].forEach(function (x) {
    if (String(r[x[1]] || '').trim()) return;
    var v = x[0] === 'tel' ? telKaydet_(s.tel) : alan_(s[x[0]], x[2]);
    if (v) { r[x[1]] = v; degisti = true; }
  });
  return degisti;
}

function ataSatir_(r, kur, simdi) {
  var onceki = String(r[P.KAD] || '');
  r[P.KID] = kur.id; r[P.KAD] = kur.ad; r[P.DURUM] = PD.KURYEDE; r[P.ATANMA] = simdi; r[P.SEBEP] = '';
  olay_(r, simdi, 'atandi', (onceki && onceki !== kur.ad ? 'Kurye değişti: ' + onceki + ' → ' : 'Kuryeye atandı: ') + kur.ad);
}

function kuryePaketi_(rows, id, kid) {
  var i = satirBul_(rows, P.ID, id);
  if (i < 0) throw new Error('Paket bulunamadı. Listeyi yenile.');
  if (String(rows[i][P.KID]) !== kid) throw new Error('Bu paket artık sende değil. Listeyi yenile.');
  return i;
}

function olay_(r, simdi, kod, metin) {
  var g = gecmis_(r);
  g.push([simdi.getTime(), kod, String(metin).slice(0, 120)]);
  if (g.length > 30) g = g.slice(g.length - 30);
  r[P.GECMIS] = JSON.stringify(g);
}

function gecmis_(r) {
  try { var g = JSON.parse(String(r[P.GECMIS] || '[]')); return Array.isArray(g) ? g : []; } catch (e) { return []; }
}

/** Paket satırını tabloya yazılacak biçime çevirir: metin alanları ' ile başlar (sayıya / formüle dönmesin). */
function pSatir_(r) {
  var out = [];
  for (var j = 0; j < NP; j++) {
    var v = r[j];
    if (v === undefined || v === null) v = '';
    out.push(P_METIN[j] ? txt_(v) : v);
  }
  return out;
}

/** Değişen paket satırlarını yazar: az ise tek tek, çok ise tek blokta. */
function pYaz_(sh, rows, degisen) {
  if (!degisen || !degisen.length) return;
  degisen = degisen.slice().sort(function (a, b) { return a - b; });
  if (degisen.length <= 15) {
    degisen.forEach(function (i) { sh.getRange(i + 2, 1, 1, NP).setValues([pSatir_(rows[i])]); });
    return;
  }
  var a = degisen[0], b = degisen[degisen.length - 1], blok = [];
  for (var i = a; i <= b; i++) blok.push(pSatir_(rows[i]));
  sh.getRange(a + 2, 1, blok.length, NP).setValues(blok);
}

/** Satırları siler: art arda gelenleri tek seferde (yüzlerce paket de hızlı silinir). */
function satirlariSil_(sh, idx) {
  if (!idx.length) return;
  var s = idx.slice().sort(function (a, b) { return a - b; }), parca = [], bas = s[0], son = s[0];
  for (var k = 1; k <= s.length; k++) {
    if (k < s.length && s[k] === son + 1) { son = s[k]; continue; }
    parca.push([bas + 2, son - bas + 1]);
    if (k < s.length) { bas = son = s[k]; }
  }
  // Tablo, başlık dışındaki bütün satırların silinmesine izin vermez: gerekirse sona boş satır ekle
  var enSon = parca[parca.length - 1];
  if (typeof sh.getMaxRows === 'function' && enSon[0] + enSon[1] - 1 >= sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 1);
  parca.reverse().forEach(function (x) { if (x[1] === 1) sh.deleteRow(x[0]); else sh.deleteRows(x[0], x[1]); });
}

function takipTemizle_(s) { return String(s === undefined || s === null ? '' : s).trim().replace(/\s+/g, '').slice(0, 60); }

function takipBul_(rows, takip) {
  var u = String(takip).toUpperCase();
  for (var i = 0; i < rows.length; i++) if (String(rows[i][P.TAKIP]).toUpperCase() === u) return i;
  return -1;
}

function otomatikTakip_() { return 'BZG' + kisaId_().slice(0, 8); }

function takipKodu_() {
  var h = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
  var u = Utilities.getUuid().replace(/-/g, '');
  for (var i = 0; i < 8; i++) s += h.charAt(parseInt(u.substr(i * 2, 2), 16) % h.length);
  return s;
}

function alan_(v, max) { return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().replace(/\s+/g, ' ').slice(0, max || 200); }

function telKaydet_(t) {
  var s = String(t === undefined || t === null ? '' : t).trim();
  if (!s) return '';
  var n = tel_(s);
  return /^0\d{10}$/.test(n) ? n : s.replace(/[^\d+ ]/g, '').slice(0, 20);
}

function txt_(v) {
  var s = String(v === undefined || v === null ? '' : v);
  return s === '' ? '' : "'" + s;
}

function maske_(ad) {
  var p = String(ad || '').trim().split(/\s+/);
  if (!p[0]) return '';
  return p[0] + (p.length > 1 ? ' ' + p[p.length - 1].charAt(0) + '.' : '');
}

function takipMaske_(t) { t = String(t || ''); return t.length > 4 ? '••••' + t.slice(-4) : t; }

function konumMetni_(lat, lng) {
  lat = Number(lat); lng = Number(lng);
  if (lat === 0 && lng === 0) return '';
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return '';
  return (Math.round(lat * 1e6) / 1e6) + ',' + (Math.round(lng * 1e6) / 1e6);
}

function konumAyir_(s) {
  var m = String(s || '').split(',');
  if (m.length !== 2) return null;
  var lat = Number(m[0]), lng = Number(m[1]);
  return (isFinite(lat) && isFinite(lng) && String(m[0]).trim() !== '') ? { lat: lat, lng: lng } : null;
}

/* ---------- Adres → konum (Google Haritalar, günlük kota ~1000) ---------- */

/** Adresten konum bulmayı şaşırtan daire/kat/blok parçalarını atar. */
function adresTemiz_(s) {
  return String(s || '')
    .replace(/\b(daire|d)\s*[:.]?\s*\d+[a-zA-Z]?\b/gi, ' ')
    .replace(/\bkat\s*[:.]?\s*-?\d+\b/gi, ' ')
    .replace(/\b\d+\s*\.\s*kat\b/gi, ' ')
    .replace(/(^|[\s,])[A-Za-zÇĞİÖŞÜçğıöşü0-9]{1,2}\s*[-.]?\s*blok\b/gi, '$1')
    .replace(/\s{2,}/g, ' ').replace(/\s*,(\s*,)*\s*/g, ', ').replace(/^[\s,]+|[\s,]+$/g, '');
}

function adresMetni_(r) {
  var adres = adresTemiz_(r[P.ADRES]);
  var parca = [adres], kucuk = sade_(adres);
  var mah = String(r[P.MAH] || '').trim();
  if (mah && kucuk.indexOf(mahKok_(mah)) < 0) parca.push(mahKok_(mah) ? mahGoster_(mah) + ' Mahallesi' : '');
  [String(r[P.ILCE] || '').trim(), String(r[P.IL] || '').trim()].forEach(function (x) {
    if (x && kucuk.indexOf(sade_(x)) < 0) parca.push(x);
  });
  parca.push('Türkiye');
  return parca.filter(function (x) { return x; }).join(', ');
}

/** Sırayla denenecek aramalar: tam adres → mahalle merkezi → ilçe merkezi. */
function geoAdaylar_(r) {
  var mah = String(r[P.MAH] || '').trim(), ilce = String(r[P.ILCE] || '').trim(), il = String(r[P.IL] || '').trim() || 'İstanbul';
  var a = [];
  if (adresTemiz_(r[P.ADRES]).length >= 5) a.push({ q: adresMetni_(r), taban: 'tam' });
  if (mah && mahKok_(mah) && ilce) a.push({ q: mahGoster_(mah) + ' Mahallesi, ' + ilce + ', ' + il + ', Türkiye', taban: 'mahalle' });
  if (ilce) a.push({ q: ilce + ', ' + il + ', Türkiye', taban: 'ilce' });
  return a;
}

/** Google sonucu paketin ilçesinde (ilçe yoksa ilinde) mi? Aynı adlı mahalle/sokak başka ilçede çıkabiliyor. */
function geoUygun_(sonuc, ilce, il) {
  var hedef = sade_(ilce || il || '').replace(/ (ilcesi|ili)$/, '');
  if (!hedef) return true;
  return (sonuc.address_components || []).some(function (c) {
    return [c.long_name, c.short_name].some(function (n) {
      return sade_(n).replace(/ (ilcesi|ili)$/, '') === hedef;
    });
  });
}

var HASSAS_SIRA = { tam: 0, sokak: 1, mahalle: 2, ilce: 3 };
/** Google sonucunun ne kadar kesin olduğu: tam (kapı/bina), sokak, mahalle merkezi, ilçe merkezi. */
function geoHassas_(s) {
  var t = (s.types || []).join(' '), lt = (s.geometry && s.geometry.location_type) || '';
  if (/(street_address|premise|subpremise|establishment|point_of_interest)/.test(t) || lt === 'ROOFTOP' || lt === 'RANGE_INTERPOLATED') return 'tam';
  if (/(route|intersection)/.test(t)) return 'sokak';
  if (/(neighborhood|sublocality|administrative_area_level_4|administrative_area_level_5|postal_code)/.test(t)) return 'mahalle';
  return 'ilce';
}

/** Tek bir aramayı Google'a sorar; uygun sonuç yoksa null, kota dolduysa undefined. Sonuçlar 6 saat önbellekte. */
function geoSor_(adres, ilce, il) {
  var c = CacheService.getScriptCache();
  var anahtar = 'geo3_' + ozet_(adres + '|' + sade_(ilce) + '|' + sade_(il), 'g').slice(0, 40);
  var x = c.get(anahtar);
  if (x) return x === '-' ? null : JSON.parse(x);
  if (c.get('geo_dolu')) return undefined;
  try {
    var r = Maps.newGeocoder().setRegion('tr').setLanguage('tr').geocode(adres);
    if (r && r.status === 'OVER_QUERY_LIMIT') { c.put('geo_dolu', '1', 3600); return undefined; }
    var bul = null;
    ((r && r.status === 'OK' && r.results) || []).some(function (s) {
      if (geoUygun_(s, ilce, il)) { bul = s; return true; }
      return false;
    });
    if (bul) {
      var l = bul.geometry.location;
      var o = { lat: Math.round(l.lat * 1e6) / 1e6, lng: Math.round(l.lng * 1e6) / 1e6, h: geoHassas_(bul) };
      c.put(anahtar, JSON.stringify(o), 21600);
      return o;
    }
    c.put(anahtar, '-', 21600);
    return null;
  } catch (e) {
    c.put('geo_dolu', '1', 1800);
    return undefined;
  }
}

/** Paketin konumu: önce tam adres, olmazsa mahalle, olmazsa ilçe merkezi — hep doğru ilçede. */
function geokodla_(r) {
  var ilce = String(r[P.ILCE] || '').trim(), il = String(r[P.IL] || '').trim();
  var aday = geoAdaylar_(r);
  for (var i = 0; i < aday.length; i++) {
    var g = geoSor_(aday[i].q, ilce, il);
    if (g === undefined) return undefined;
    if (g) {
      var h = g.h || 'ilce', taban = aday[i].taban;
      if (HASSAS_SIRA[taban] > HASSAS_SIRA[h]) h = taban;
      return { lat: g.lat, lng: g.lng, h: h };
    }
  }
  return null;
}

/** Konum bulma yöntemi değiştiyse aktif paketlerin eski konumlarını bir kez sil (yeniden doğru hesaplansın). */
var GEO_TAMAM_ = false;
function geoSurumKontrol_(d) {
  if (GEO_TAMAM_) return;
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('GEO_SURUM') === GEO_SURUM) { GEO_TAMAM_ = true; return; }
  var aktif = {}; aktif[PD.DEPO] = 1; aktif[PD.KURYEDE] = 1; aktif[PD.YOLDA] = 1; aktif[PD.OLMADI] = 1;
  var sil = function () {
    if (typeof d.sh.getMaxColumns === 'function' && d.sh.getMaxColumns() < NP) d.sh.insertColumnsAfter(d.sh.getMaxColumns(), NP - d.sh.getMaxColumns());
    if (String(d.sh.getRange(1, NP).getValue()) !== PAKET_BASLIK[NP - 1]) d.sh.getRange(1, NP).setValue(PAKET_BASLIK[NP - 1]).setFontWeight('bold');
    var n = d.sh.getLastRow() - 1;
    if (n > 0) {
      var durum = d.sh.getRange(2, P.DURUM + 1, n, 1).getValues();
      var konum = d.sh.getRange(2, P.ENLEM + 1, n, 2).getValues();
      var hassas = d.sh.getRange(2, P.HASSAS + 1, n, 1).getValues();
      var degisti = false;
      for (var i = 0; i < n; i++) {
        if (aktif[String(durum[i][0])] && konum[i][0] !== '') { konum[i] = ['', '']; hassas[i] = ['']; degisti = true; }
      }
      if (degisti) {
        d.sh.getRange(2, P.ENLEM + 1, n, 2).setValues(konum);
        d.sh.getRange(2, P.HASSAS + 1, n, 1).setValues(hassas);
      }
    }
    p.setProperty('GEO_SURUM', GEO_SURUM);
  };
  if (KILITLI_) sil(); else kilitle_(sil);
  GEO_TAMAM_ = true;
  d.rows.forEach(function (r) {
    if (aktif[String(r[P.DURUM])]) { r[P.ENLEM] = ''; r[P.BOYLAM] = ''; r[P.HASSAS] = ''; }
  });
}

/** Seçilen satırlardan konumu olmayanların en fazla `limit` tanesini konuma çevirir ve tabloya yazar. */
function geokodlaListe_(d, idx, limit) {
  var eksik = idx.filter(function (i) {
    var r = d.rows[i];
    return r[P.ENLEM] === '' && String(r[P.ADRES] || '').trim().length >= 5;
  });
  var yapilan = [], dolu = false;
  for (var n = 0; n < eksik.length && yapilan.length < limit; n++) {
    var i = eksik[n], r = d.rows[i];
    var g = geokodla_(r);
    if (g === undefined) { dolu = true; break; }
    r[P.ENLEM] = g ? g.lat : 'yok';
    r[P.BOYLAM] = g ? g.lng : 'yok';
    r[P.HASSAS] = g ? g.h : '';
    yapilan.push(i);
  }
  if (yapilan.length) {
    kilitle_(function () {
      yapilan.forEach(function (i) {
        var r = d.rows[i];
        if (String(d.sh.getRange(i + 2, 1).getValue()) !== String(r[P.ID])) return; // satır kaymışsa yazma
        d.sh.getRange(i + 2, P.ENLEM + 1, 1, 2).setValues([[r[P.ENLEM], r[P.BOYLAM]]]);
        d.sh.getRange(i + 2, P.HASSAS + 1).setValue(r[P.HASSAS] ? txt_(r[P.HASSAS]) : '');
      });
    });
  }
  return { islenen: yapilan.length, kalan: Math.max(0, eksik.length - yapilan.length), dolu: dolu };
}

/* ---------- Genel yardımcılar ---------- */

function fotoKaydet_(dataUrl, ad, anahtar, klasorAdi) {
  var m = String(dataUrl).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) throw new Error('Fotoğraf okunamadı, tekrar çek.');
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], ad + '.jpg');
  return klasor_(anahtar || 'FOTO_KLASOR', klasorAdi || 'BZG Kurye Giriş Fotoğrafları').createFile(blob).getUrl();
}

function klasor_(anahtar, ad) {
  var p = PropertiesService.getScriptProperties();
  var id = p.getProperty(anahtar);
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* yeniden oluştur */ }
  }
  var f = DriveApp.createFolder(ad);
  p.setProperty(anahtar, f.getId());
  return f;
}

var KILITLI_ = false;
function kilitle_(fn) {
  if (KILITLI_) return fn();
  var lock = LockService.getScriptLock();
  try { lock.waitLock(25000); } catch (e) { throw new Error('Sistem şu an yoğun, birkaç saniye sonra tekrar deneyin.'); }
  KILITLI_ = true;
  try {
    var sonuc = fn();
    SpreadsheetApp.flush();
    return sonuc;
  } finally {
    KILITLI_ = false;
    lock.releaseLock();
  }
}

function aralik_(bas, bit) {
  var gecerli = /^\d{4}-\d{2}-\d{2}$/;
  bas = String(bas || ''); bit = String(bit || '');
  if (!gecerli.test(bas) || !gecerli.test(bit)) throw new Error('Geçerli bir tarih aralığı seçin.');
  if (bas > bit) { var t = bas; bas = bit; bit = t; }
  return { bas: bas, bit: bit };
}

function kume_(idler) {
  var set = {};
  (Array.isArray(idler) ? idler : []).forEach(function (x) { set[String(x)] = true; });
  return set;
}

function paketDogrula_(x) {
  var s = String(x === undefined || x === null ? '' : x).trim();
  if (!/^\d{1,4}$/.test(s)) throw new Error('Paket sayısını rakamla girin.');
  var n = Number(s);
  if (n > 2000) throw new Error('Paket sayısı çok yüksek, kontrol edin.');
  return n;
}

function satirBul_(rows, sutun, deger) {
  for (var i = 0; i < rows.length; i++) if (String(rows[i][sutun]) === String(deger)) return i;
  return -1;
}

function ozet_(pin, tuz) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tuz + '|' + pin, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('');
}

function kisaId_() { return Utilities.getUuid().replace(/-/g, '').substring(0, 10).toUpperCase(); }

function tel_(t) {
  var d = String(t === undefined || t === null ? '' : t).replace(/\D/g, '');
  if (d.length === 12 && d.indexOf('90') === 0) d = d.substring(2);
  if (d.length === 10) d = '0' + d;
  return d;
}

function fmt_(d, kalip) {
  if (!d) return '';
  var t = d instanceof Date ? d : new Date(d);
  if (isNaN(t.getTime())) return '';
  return Utilities.formatDate(t, TZ, kalip);
}

function tarihStr_(v) {
  if (v instanceof Date) return fmt_(v, 'yyyy-MM-dd');
  return String(v || '').trim().replace(/^'/, '');
}

function bugunStr_() { return fmt_(new Date(), 'yyyy-MM-dd'); }

function haftaBasi_(d) {
  var gun = Number(fmt_(d, 'u')); // 1 = Pazartesi … 7 = Pazar
  return fmt_(new Date(d.getTime() - (gun - 1) * 86400000), 'yyyy-MM-dd');
}

function yuvarla_(x) { return Math.round(Number(x) * 100) / 100; }

function sayi_(x) {
  if (typeof x === 'number') return x;
  var n = Number(String(x === undefined || x === null ? '' : x).replace(',', '.'));
  return isNaN(n) ? 0 : n;
}
