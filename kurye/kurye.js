/* BZG Kurye uygulaması (sürüm 2) */
var $app = document.getElementById('app');
var KT = 'bzg_kurye_token';
var S = {
  veri: null,
  sekme: 'paketler',
  ekran: null,          // Hesabım alt ekranı: kazanc | gecmis | ayarlar | destek | yardim
  ara: '',
  filtre: 'hepsi',
  td: { aralik: 'bugun', veri: null, istek: 0, yukleniyor: false, hata: '' },
  kg: { aralik: 'buay', bas: '', bit: '', veri: null, istek: 0, yukleniyor: false, hata: '' },
  teslim: null,
  siralama: depo.al('bzg_siralama') || 'rota', // rota: yakından uzağa | mahalle
  yukleniyor: false,
  ilkYukleme: true
};
function token() { return depo.al(KT); }

/* ================================================================= */
/* Giriş / kayıt                                                      */
/* ================================================================= */
function girisEkrani(sekme) {
  konumDurdur();
  haritaGizle();
  document.body.classList.add('giris');
  var tel = depo.al('bzg_kurye_tel') || '';
  var h = '<div class="kap"><div class="ust">' + logoHtml('KURYE') + '</div>' +
    '<div class="sekme"><button data-is="gSekme" data-s="giris" class="' + (sekme === 'giris' ? 'aktif' : '') + '">Giriş yap</button>' +
    '<button data-is="gSekme" data-s="kayit" class="' + (sekme === 'kayit' ? 'aktif' : '') + '">Kayıt ol</button></div><div class="kart">';
  if (sekme === 'giris') {
    h += '<h2>Hesabına giriş yap</h2>' +
      '<form id="fGiris"><label for="gTel">Telefon numarası</label>' +
      '<input id="gTel" type="tel" inputmode="numeric" autocomplete="tel" placeholder="05XX XXX XX XX" value="' + esc(tel) + '" required>' +
      '<label for="gPin">Şifre</label><input id="gPin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" placeholder="4-6 haneli şifren" required>' +
      '<button class="btn mt" type="submit">Giriş yap</button><div id="gHata"></div></form>' +
      '<p class="not-kucuk">Şifreni unuttuysan yöneticine haber ver, sıfırlasın.</p>';
  } else {
    h += '<h2>Yeni kurye kaydı</h2>' +
      '<form id="fKayit"><label for="rAd">Ad soyad</label><input id="rAd" autocomplete="name" required>' +
      '<label for="rTel">Telefon numarası</label><input id="rTel" type="tel" inputmode="numeric" autocomplete="tel" placeholder="05XX XXX XX XX" required>' +
      '<label for="rArac">Araç tipi</label><select id="rArac"><option>Motorlu</option><option>Araçlı</option></select>' +
      '<label for="rDepo">Çalışacağın depo</label><input id="rDepo" list="depoListe" maxlength="60" autocomplete="off" placeholder="Örn. Birgünde Kargo Bahçelievler" required><datalist id="depoListe"></datalist>' +
      '<div class="iki"><div><label for="rPin">Şifre belirle</label><input id="rPin" type="password" inputmode="numeric" maxlength="6" placeholder="4-6 rakam" required></div>' +
      '<div><label for="rPin2">Şifre tekrar</label><input id="rPin2" type="password" inputmode="numeric" maxlength="6" required></div></div>' +
      '<button class="btn mt" type="submit">Kayıt ol</button><div id="rHata"></div></form>' +
      '<p class="not-kucuk">Mesai, teslimat ve konum bilgilerin yalnızca BZG İnsan Kaynakları tarafından dağıtım takibi ve ödeme hesabı için kullanılır.</p>';
  }
  $app.innerHTML = h + '</div></div>';
  var f = document.getElementById(sekme === 'giris' ? 'fGiris' : 'fKayit');
  f.addEventListener('submit', function (e) { e.preventDefault(); sekme === 'giris' ? girisYap(f) : kayitOl(f); });
  if (sekme !== 'giris') depoOnerileri();
}

function girisYap(f) {
  var bitti = mesgul(f.querySelector('button'), 'Giriş yapılıyor…');
  var tel = document.getElementById('gTel').value, pin = document.getElementById('gPin').value;
  api('kuryeGiris', tel, pin).then(function (r) {
    depo.koy(KT, r.token); depo.koy('bzg_kurye_tel', tel); S.veri = null; yukle(true);
  }).catch(function (e) { bitti(); hataGoster(document.getElementById('gHata'), e); });
}

function kayitOl(f) {
  var hEl = document.getElementById('rHata');
  var pin = document.getElementById('rPin').value, pin2 = document.getElementById('rPin2').value;
  if (pin !== pin2) { hataGoster(hEl, 'Şifreler aynı değil.'); return; }
  var bitti = mesgul(f.querySelector('button'), 'Kaydediliyor…');
  var tel = document.getElementById('rTel').value;
  var depoAd = document.getElementById('rDepo').value.trim();
  if (depoAd.length < 2) { bitti(); hataGoster(hEl, 'Çalışacağın depoyu yaz.'); return; }
  api('kuryeKayit', { ad: document.getElementById('rAd').value, tel: tel, arac: document.getElementById('rArac').value, pin: pin, depo: depoAd })
    .then(function (r) { depo.koy(KT, r.token); depo.koy('bzg_kurye_tel', tel); S.veri = null; bildir('Kaydın tamamlandı, hoş geldin!'); yukle(true); })
    .catch(function (e) { bitti(); hataGoster(hEl, e); });
}

/* Depo adları için öneri listesi (yazarken açılır; listede yoksa kurye kendisi yazar) */
var DEPOLAR = null;
function depoOnerileri() {
  var doldur = function () {
    var dl = document.getElementById('depoListe');
    if (dl && DEPOLAR) dl.innerHTML = DEPOLAR.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
  };
  if (DEPOLAR) { doldur(); return; }
  api('depoListesi').then(function (l) { DEPOLAR = Array.isArray(l) ? l : []; doldur(); }).catch(function () { DEPOLAR = []; });
}

function oturumKapat(mesaj) {
  depo.sil(KT); S.veri = null; modalKapat(); tarayiciKapat(true);
  if (mesaj) bildir(mesaj);
  girisEkrani('giris');
}
function hataIsle(e, el) {
  var m = hataMetni(e);
  if (m === 'OTURUM') { oturumKapat('Oturumun sona erdi, tekrar giriş yap.'); return true; }
  if (/pasif/i.test(m)) { oturumKapat(m); return true; }
  if (el !== false) hataGoster(el, e);
  return false;
}

/* ================================================================= */
/* Veri yükleme ve ana kabuk                                          */
/* ================================================================= */
function yukle(ilk) {
  if (!token()) { girisEkrani('giris'); return Promise.resolve(); }
  if (S.yukleniyor) { S.tekrar = true; return S.yukleniyor; }
  var onceki = S.veri ? S.veri.paketler.map(function (p) { return p.id; }) : null;
  S.yukleniyor = api('kuryeDurum', token()).then(function (d) {
    S.veri = d;
    document.body.classList.remove('giris');
    if (onceki) {
      var yeni = d.paketler.filter(function (p) { return onceki.indexOf(p.id) < 0; }).length;
      if (yeni > 0 && !TR.acik) { bildir(yeni + ' yeni paket sana atandı'); titret([80, 60, 80]); }
    }
    if (ilk || !document.getElementById('ustBar')) ciz(); else arkaPlanCiz();
    konumBaslat();
    konumlariTamamla();
  }).catch(function (e) {
    if (hataIsle(e, false)) return;
    if (!S.veri) {
      $app.innerHTML = '<div class="kap"><div class="ust">' + logoHtml('KURYE') + '</div><div class="hata-mesaj">' + esc(hataMetni(e)) + '</div><button class="btn mt" data-is="yenile">Tekrar dene</button></div>';
    } else if (ilk) bildir(hataMetni(e));
  }).then(function () {
    S.yukleniyor = false;
    if (S.tekrar) { S.tekrar = false; return yukle(); } // bu arada yapılan değişiklikler için tekrar oku
  });
  return S.yukleniyor;
}

function ciz() {
  if (!S.veri) return;
  var y = window.scrollY;
  $app.innerHTML = ustBarHtml() + '<main class="icerik" id="icerik"' + (S.sekme === 'harita' ? ' hidden' : '') + '>' + icerikHtml() + '</main>' + altMenuHtml();
  if (S.sekme === 'harita') haritaGoster(); else haritaGizle();
  window.scrollTo(0, y);
  sayacKur();
}

/** Arka plan yenilemesi: kullanıcı bir alana yazıyorsa içeriği bozmadan sadece üst bar ve menüyü günceller. */
function arkaPlanCiz() {
  var a = document.activeElement;
  var yaziyor = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest && a.closest('#icerik');
  if (yaziyor || S.ekran === 'ayarlar') {
    ustBarGuncelle();
    var n = document.querySelector('.alt-menu'); if (n) { var t = document.createElement('div'); t.innerHTML = altMenuHtml(); n.replaceWith(t.firstChild); }
    sayacKur();
    return;
  }
  ciz();
}

function icerikCiz(basaDon) {
  var el = document.getElementById('icerik');
  if (!el) { ciz(); return; }
  el.innerHTML = icerikHtml();
  if (basaDon) window.scrollTo(0, 0);
}

function sekmeAc(s) {
  if (s === S.sekme && !S.ekran) { if (s !== 'harita') window.scrollTo(0, 0); return; }
  if (S.ekran) { katmanCikar(); S.ekran = null; }
  S.sekme = s;
  if (s === 'teslimler') teslimlerYukle();
  ciz();
  window.scrollTo(0, 0);
}

function ustBarHtml() {
  var d = S.veri, a = d.acik;
  var h = '<header class="ust-bar" id="ustBar"><div class="ic">' + logoHtml('KURYE') +
    '<div class="baslik">Merhaba<b>' + esc(d.kurye.ad.split(' ')[0]) + '</b></div></div>';
  if (a) {
    h += '<div class="mesai-bar acik"><div class="bilgi"><b><span class="nokta"></span>Mesaidesin · <span id="gecenSure">' + esc(gecen(a.girisMs)) + '</span></b>' +
      '<span>' + sayiF(a.paket) + ' teslim · ' + esc(tl(a.kazanc)) + '</span></div>' +
      '<button class="btn beyaz" data-is="mesaiBitir">Bitir</button></div>';
    if (KON.durum === 'izin-yok' || KON.durum === 'desteklenmiyor') {
      h += '<button class="konum-uyari" data-is="konumYardim" style="border:0;width:100%;text-align:left;cursor:pointer">' + IK.uyari +
        '<span>Konum izni kapalı. Yönetici seni haritada göremiyor. Açmak için dokun.</span></button>';
    }
  } else {
    h += '<div class="mesai-bar kapali"><div class="bilgi"><b>Mesai başlamadı</b><span>Teslimata başlamadan mesaini aç.</span></div>' +
      '<button class="btn" data-is="mesaiBasla">Mesaiye başla</button></div>';
  }
  return h + '</header>';
}

function ustBarGuncelle() {
  var el = document.getElementById('ustBar');
  if (!el || !S.veri) return;
  var t = document.createElement('div'); t.innerHTML = ustBarHtml();
  el.replaceWith(t.firstChild);
  if (S.sekme === 'harita') haritaKonumla();
}

function altMenuHtml() {
  var n = S.veri.paketler.length;
  var m = [['harita', IK.harita, 'Harita'], ['paketler', IK.paket, 'Paketler'], ['teslimler', IK.tikDaire, 'Teslim edilenler'], ['hesap', IK.kullanici, 'Hesabım']];
  return '<nav class="alt-menu"><div class="ic">' + m.map(function (x) {
    return '<button data-is="sekme" data-s="' + x[0] + '" class="' + (S.sekme === x[0] ? 'aktif' : '') + '"' + (S.sekme === x[0] ? ' aria-current="page"' : '') + '>' + x[1] +
      '<span>' + x[2] + '</span>' + (x[0] === 'paketler' && n ? '<span class="rozet">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</button>';
  }).join('') + '</div></nav>';
}

function icerikHtml() {
  if (S.sekme === 'harita') return '';
  if (S.sekme === 'teslimler') return teslimlerHtml();
  if (S.sekme === 'hesap') return hesapHtml();
  return paketlerHtml();
}

var sayacT = null;
function sayacKur() {
  clearInterval(sayacT);
  if (!S.veri || !S.veri.acik) return;
  sayacT = setInterval(function () { var s = document.getElementById('gecenSure'); if (s && S.veri && S.veri.acik) s.textContent = gecen(S.veri.acik.girisMs); }, 30000);
}

/* ================================================================= */
/* Paketler sekmesi                                                   */
/* ================================================================= */
var DURUM_SIRA = { 'Dağıtımda': 0, 'Kuryede': 1, 'Teslim edilemedi': 2 };

function paketBul(id) { return S.veri ? S.veri.paketler.filter(function (p) { return p.id === id; })[0] : null; }

function paketlerHtml() {
  var list = S.veri.paketler;
  var h = '<div class="bolum-bas"><h1>Paketlerim' + (list.length ? ' <span class="soluk" style="font-size:16px;font-weight:600">(' + list.length + ')</span>' : '') + '</h1>' +
    '<button class="btn kucuk" data-is="tara">' + IK.barkod + ' Barkod okut</button></div>';
  if (!list.length) {
    return h + '<div class="kart bos-mesaj">' + IK.paket + '<b style="color:var(--yazi);font-size:17px">Üzerinde paket yok</b>' +
      '<p class="mt8">Depoda paketlerin barkodunu okutarak üzerine alabilir ya da yöneticinin sana paket atamasını bekleyebilirsin.</p>' +
      '<button class="btn mt" data-is="tara">' + IK.barkod + ' Barkod okut</button></div>';
  }
  var say = function (d) { return list.filter(function (p) { return p.durum === d; }).length; };
  var on = [['hepsi', 'Tümü', list.length], ['Dağıtımda', 'Dağıtımda', say('Dağıtımda')], ['Kuryede', 'Bekleyen', say('Kuryede')], ['Teslim edilemedi', 'Teslim edilemedi', say('Teslim edilemedi')]];
  h += '<div class="arama">' + IK.ara + '<input id="pAra" type="search" placeholder="İsim, mahalle, adres ya da barkod ara" value="' + esc(S.ara) + '" autocomplete="off"></div>';
  h += '<div class="filtre kaydir">' + on.filter(function (x) { return x[0] === 'hepsi' || x[2]; }).map(function (x) {
    return '<button class="on ' + (S.filtre === x[0] ? 'aktif' : '') + '" data-is="pFiltre" data-f="' + esc(x[0]) + '">' + x[1] + '<small>' + x[2] + '</small></button>';
  }).join('') + '</div>';
  h += '<div class="sirala"><span>Sırala:</span><button class="' + (S.siralama === 'rota' ? 'aktif' : '') + '" data-is="sirala" data-s="rota">' + IK.yol + ' Yakından uzağa</button>' +
    '<button class="' + (S.siralama === 'mahalle' ? 'aktif' : '') + '" data-is="sirala" data-s="mahalle">' + IK.liste + ' Mahalleye göre</button></div>';
  if (S.siralama === 'rota' && !KON.son && !rotaKonumIstendi) { rotaKonumIstendi = true; anlikKonum(8000).then(function (k) { if (k) listeyiTazele(); }); }
  return h + '<div id="pListe">' + paketListeHtml() + '</div>';
}

function paketListeHtml() {
  var q = S.ara.trim().toLocaleLowerCase('tr');
  var list = S.veri.paketler.filter(function (p) {
    if (S.filtre !== 'hepsi' && p.durum !== S.filtre) return false;
    if (!q) return true;
    return [p.ad, p.mah, p.ilce, p.adres, p.takip, p.tel].join(' ').toLocaleLowerCase('tr').indexOf(q) >= 0;
  });
  if (!list.length) return '<div class="kart bos-mesaj">Aramana uyan paket yok.</div>';
  if (S.siralama === 'rota') return rotaListeHtml(list);
  var yolda = list.filter(function (p) { return p.durum === 'Dağıtımda'; });
  var olmadi = list.filter(function (p) { return p.durum === 'Teslim edilemedi'; });
  var diger = list.filter(function (p) { return p.durum === 'Kuryede'; });
  var h = '';
  if (yolda.length) h += '<div class="grup-bas"><span>Şu an dağıtımda</span><span>' + yolda.length + '</span></div>' + yolda.map(pkartHtml).join('');
  var gruplar = {}, sira = [];
  diger.sort(function (a, b) {
    return (a.ilce + '|' + a.mah).localeCompare(b.ilce + '|' + b.mah, 'tr') || a.ad.localeCompare(b.ad, 'tr');
  }).forEach(function (p) {
    var g = semt(p) || 'Mahalle bilgisi yok';
    if (!gruplar[g]) { gruplar[g] = []; sira.push(g); }
    gruplar[g].push(p);
  });
  sira.forEach(function (g) { h += '<div class="grup-bas"><span>' + esc(g) + '</span><span>' + gruplar[g].length + '</span></div>' + gruplar[g].map(pkartHtml).join(''); });
  if (olmadi.length) h += '<div class="grup-bas"><span>Teslim edilemeyenler</span><span>' + olmadi.length + '</span></div>' + olmadi.map(pkartHtml).join('');
  return h;
}

/* ---------- Rota sıralaması: bulunduğun yerden en yakın pakete, oradan bir sonraki en yakına ---------- */
var ROTA = { sira: {}, mesafe: {}, toplam: 0, basladi: null }, rotaKonumIstendi = false;
function rotaHesapla() {
  var aktif = S.veri.paketler.filter(function (p) { return p.durum === 'Kuryede' || p.durum === 'Dağıtımda'; });
  // aynı noktadaki paketler (aynı sokak / mahalle merkezi) adres sırasıyla gelsin: sokak sokak, kapı no sırasıyla
  var konumlu = aktif.filter(function (p) { return p.lat != null && p.lng != null; })
    .sort(function (a, b) { return String(a.adres || '').localeCompare(String(b.adres || ''), 'tr', { numeric: true, sensitivity: 'base' }); });
  var bas = KON.son && Date.now() - KON.son.t < 10 * 60000 ? { lat: KON.son.lat, lng: KON.son.lng } : null;
  var sira = [], kalan = konumlu.slice(), cur = bas;
  while (kalan.length) {
    var en = 0, ed = Infinity;
    if (cur) kalan.forEach(function (p, i) { var d = mesafe(cur, p); if (d < ed) { ed = d; en = i; } });
    cur = kalan.splice(en, 1)[0]; sira.push(cur);
  }
  if (sira.length > 3 && sira.length <= 300) ikiOpt(sira, bas);
  ROTA = { sira: {}, mesafe: {}, toplam: 0, basladi: !!bas, liste: sira };
  var once = bas;
  sira.forEach(function (p, i) {
    ROTA.sira[p.id] = i + 1;
    if (once) { var d = mesafe(once, p); ROTA.mesafe[p.id] = d; ROTA.toplam += d; }
    once = p;
  });
  return ROTA;
}
/** Rotadaki çaprazlamaları düzeltir (2-opt, başlangıç noktası sabit). */
function ikiOpt(r, bas) {
  var pts = (bas ? [bas] : []).concat(r);
  var tur = 0, iyilesti = true;
  while (iyilesti && tur < 6) {
    iyilesti = false; tur++;
    for (var i = 0; i < pts.length - 2; i++) {
      for (var k = i + 2; k < pts.length; k++) {
        var a = pts[i], b = pts[i + 1], c = pts[k], d = pts[k + 1];
        var simdi = mesafe(a, b) + (d ? mesafe(c, d) : 0);
        var yeni = mesafe(a, c) + (d ? mesafe(b, d) : 0);
        if (yeni + 1 < simdi) {
          var parca = pts.slice(i + 1, k + 1).reverse();
          Array.prototype.splice.apply(pts, [i + 1, parca.length].concat(parca));
          iyilesti = true;
        }
      }
    }
  }
  var son = bas ? pts.slice(1) : pts;
  for (var j = 0; j < son.length; j++) r[j] = son[j];
}
function mesafeF(m) { return m < 1000 ? Math.round(m / 10) * 10 + ' m' : (Math.round(m / 100) / 10).toLocaleString('tr-TR') + ' km'; }
function rotaListeHtml(list) {
  var R = rotaHesapla();
  var sirali = list.filter(function (p) { return R.sira[p.id]; }).sort(function (a, b) { return R.sira[a.id] - R.sira[b.id]; });
  var konumsuz = list.filter(function (p) { return !R.sira[p.id] && p.durum !== 'Teslim edilemedi'; });
  var olmadi = list.filter(function (p) { return p.durum === 'Teslim edilemedi'; });
  var h = '';
  if (sirali.length) {
    h += '<div class="rota-bilgi">' + IK.yol + '<span>' + (R.basladi ?
      'Bulunduğun yerden başlayarak en yakından en uzağa sıralandı' + (R.toplam ? ' · toplam ~' + mesafeF(R.toplam) + ' (kuş uçuşu)' : '') :
      'Konumun alınamadığı için sıra ilk paketten başlıyor. <button class="metin-btn" data-is="rotaKonum">Konumumu al</button>') + '</span></div>';
    h += sirali.map(pkartHtml).join('');
  }
  if (konumsuz.length) {
    h += '<div class="grup-bas"><span>' + (GEO.calisiyor ? 'Adresler haritaya yerleştiriliyor…' : 'Adresi haritada bulunamayanlar') + '</span><span>' + konumsuz.length + '</span></div>' + konumsuz.map(pkartHtml).join('');
  }
  if (olmadi.length) h += '<div class="grup-bas"><span>Teslim edilemeyenler</span><span>' + olmadi.length + '</span></div>' + olmadi.map(pkartHtml).join('');
  return h;
}

/* Adresi henüz konuma çevrilmemiş paketleri arka planda konumla (sıralama ve harita için) */
var GEO = { calisiyor: false, bitti: {} };
function konumlariTamamla() {
  if (GEO.calisiyor || !S.veri || !token()) return;
  var eksik = S.veri.paketler.filter(function (p) { return p.lat == null && String(p.adres || '').trim().length >= 5 && !GEO.bitti[p.id] && p.durum !== 'Teslim edilemedi'; });
  if (!eksik.length) return;
  GEO.calisiyor = true;
  var tur = 0;
  function adim() {
    return api('kuryeHarita', token()).then(function (r) {
      var m = {};
      r.paketler.forEach(function (x) { m[x.id] = x; });
      if (S.veri) S.veri.paketler.forEach(function (p) { if (m[p.id]) { p.lat = m[p.id].lat; p.lng = m[p.id].lng; p.hassas = m[p.id].hassas || p.hassas; } });
      tur++;
      if (r.kalan > 0 && !r.dolu && tur < 12) return adim();
      if (S.veri) S.veri.paketler.forEach(function (p) { if (p.lat == null) GEO.bitti[p.id] = true; });
    });
  }
  adim().catch(function () { /* sonra tekrar denenir */ }).then(function () {
    GEO.calisiyor = false;
    listeyiTazele();
  });
}
function listeyiTazele() {
  var l = document.getElementById('pListe');
  if (l && S.sekme === 'paketler') l.innerHTML = paketListeHtml();
}

function mesafeChip(p, no) {
  var d = ROTA.mesafe[p.id], ek = no === 1 ? ' uzakta' : ' sonra';
  if (yaklasikMi(p)) return '<span class="chip c-bekliyor" title="Adres haritada tam bulunamadı, ' + yaklasikMetin(p) + ' kullanılıyor">' + (d < 50 ? '≈ aynı mahallede' : '≈ ' + esc(mesafeF(d)) + ek) + '</span>';
  return '<span class="chip c-pasif">' + (d < 30 ? (no === 1 ? 'Çok yakında' : 'Hemen yakında') : esc(mesafeF(d)) + ek) + '</span>';
}
function pkartHtml(p) {
  var cls = { 'Dağıtımda': 'yolda', 'Teslim edilemedi': 'olmadi' }[p.durum] || '';
  var alt = '';
  if (p.durum === 'Dağıtımda') alt = paketChip(p.durum);
  if (p.durum === 'Teslim edilemedi') alt = paketChip(p.durum) + (p.sebep ? ' <span>' + esc(p.sebep) + '</span>' : '');
  var no = S.siralama === 'rota' && ROTA.sira[p.id];
  if (no && ROTA.mesafe[p.id] != null) alt = mesafeChip(p, no) + (alt ? ' ' + alt : '');
  return '<div class="pkart ' + cls + '" data-is="pDetay" data-id="' + esc(p.id) + '" role="button" tabindex="0">' +
    (no ? '<div class="sira-no">' + no + '</div>' : '') +
    '<div class="govde"><div class="ad' + (p.ad ? '' : ' bos') + '">' + esc(p.ad || 'İsimsiz paket · ' + p.takip) + '</div>' +
    '<div class="semt">' + esc(semt(p) || p.adres || 'Adres bilgisi yok') + '</div>' +
    (alt ? '<div class="alt">' + alt + '</div>' : '') + '</div>' +
    '<div class="pk-dugmeler">' +
    (p.adres || p.lat != null ? '<a class="ikon-btn ana-acik yuvarlak" data-is="konumAc" href="' + esc(haritaLink(p)) + '" target="_blank" rel="noopener" aria-label="' + esc((p.ad || 'Paket') + ' konumunu haritada aç') + '">' + IK.konum + '</a>' : '') +
    '<button class="ikon-btn ana-acik yuvarlak" data-is="ara" data-id="' + esc(p.id) + '" aria-label="' + esc((p.ad || 'Müşteri') + ' ara') + '">' + IK.tel + '</button></div></div>';
}

/* ---------- Arama (onaylı) ---------- */
function aramaSor(ad, tel) {
  if (!telDuz(tel)) { bildir('Bu pakette telefon numarası yok.'); return; }
  modalAc('<h2 style="padding-right:44px">Arama yapılsın mı?</h2><p class="soluk">' + esc(ad || 'Müşteri') + '</p>' +
    '<div class="destek-no">' + esc(telGoster(tel)) + '</div>' +
    '<a class="btn" href="' + esc(telLink(tel)) + '" data-is="aramaYap">' + IK.tel + ' Evet, ara</a>' +
    '<button class="btn ikincil mt8" data-is="kapat">Vazgeç</button>', { odak: false });
}

/* ---------- Paket detayı ---------- */
function detayAc(id) {
  var p = paketBul(id);
  if (!p) { bildir('Paket bulunamadı, liste yenileniyor.'); yukle(); return; }
  var adresAlt = [p.mah ? p.mah + (/mah/i.test(p.mah) ? '' : ' Mah.') : '', p.ilce, p.il].filter(function (x) { return x; }).join(' · ');
  var h = '<div class="d-bas"><div class="ust-satir">' + paketChip(p.durum) + '<span>' + IK.barkod.replace('<svg', '<svg style="width:15px;height:15px;vertical-align:-3px"') + ' ' + esc(p.takip) + '</span></div>' +
    '<h2 style="font-size:22px;margin:0">' + esc(p.ad || 'İsimsiz paket') + '</h2></div>';
  h += '<div class="adres-kart"><div class="metin">' + (p.adres ? esc(p.adres) : '<i class="soluk">Adres girilmemiş</i>') +
    (adresAlt ? '<small>' + esc(adresAlt) + '</small>' : '') + '</div>' +
    '<div class="dugmeler"><a class="ikon-btn ana" href="' + esc(haritaLink(p)) + '" target="_blank" rel="noopener" aria-label="Konumu haritada aç">' + IK.konum + '</a></div></div>';
  if (yaklasikMi(p)) h += '<div class="yaklasik-not">Bu adres uygulamanın haritasında tam bulunamadı; sıralamada <b>' + yaklasikMetin(p) + '</b> kullanılıyor. Yol tarifi için konum düğmesine bas.</div>';
  if (telDuz(p.tel)) {
    h += '<div class="tel-satir"><div><span class="soluk">Telefon</span><br><b>' + esc(telGoster(p.tel)) + '</b></div>' +
      '<button class="ikon-btn ana yuvarlak" data-is="ara" data-id="' + esc(p.id) + '" aria-label="Müşteriyi ara">' + IK.tel + '</button></div>';
  } else {
    h += '<div class="tel-satir"><span class="soluk">Telefon numarası yok</span></div>';
  }
  if (p.not) h += '<div class="not-kutu"><b>Not:</b> ' + esc(p.not) + '</div>';
  if (p.durum === 'Teslim edilemedi') h += '<div class="hata-mesaj" style="margin:0 0 10px">Teslim edilemedi: ' + esc(p.sebep) + '</div>';
  h += '<div class="eylemler"><button class="btn" data-is="teslimAc" data-id="' + esc(p.id) + '">' + IK.tikDaire + ' Teslim et</button>';
  if (p.durum === 'Kuryede') h += '<button class="btn ikincil" data-is="yolda" data-id="' + esc(p.id) + '">' + IK.yol + ' Yola çıktım</button>';
  if (p.durum === 'Teslim edilemedi') h += '<button class="btn ikincil" data-is="yolda" data-id="' + esc(p.id) + '">' + IK.yol + ' Tekrar dağıtıma çık</button>';
  h += '<button class="btn kirmizi-cizgi" data-is="olmadiAc" data-id="' + esc(p.id) + '">Teslim edilemedi</button>';
  var wa = p.kod ? waLink(p.tel, takipMesaji(p)) : '';
  if (wa) h += '<a class="btn ikincil" href="' + esc(wa) + '" target="_blank" rel="noopener">' + IK.whatsapp + ' Müşteriye takip linki gönder</a>';
  h += '</div>';
  modalAc(h, { odak: false });
}

function takipMesaji(p) {
  var ad = String(p.ad || '').trim().split(/\s+/)[0];
  return 'Merhaba' + (ad ? ' ' + ad : '') + ', BZG kuryesi olarak paketinizi getiriyorum. Paketinizin durumunu buradan takip edebilirsiniz: ' + takipLinki(p.kod);
}

function paketGuncelleYerel(p) {
  if (!S.veri) return;
  var i = -1;
  S.veri.paketler.forEach(function (x, j) { if (x.id === p.id) i = j; });
  var aktif = p.durum === 'Kuryede' || p.durum === 'Dağıtımda' || p.durum === 'Teslim edilemedi';
  if (i >= 0 && aktif) S.veri.paketler[i] = p;
  else if (i >= 0) S.veri.paketler.splice(i, 1);
  else if (aktif) S.veri.paketler.push(p);
}

function yoldaYap(id, btn) {
  var bitti = mesgul(btn, 'Kaydediliyor…');
  api('kuryePaketYolda', token(), id).then(function (r) {
    paketGuncelleYerel(r.paket); modalKapat(); ciz();
    var wa = r.paket.kod ? waLink(r.paket.tel, takipMesaji(r.paket)) : '';
    if (wa) bildir('Dağıtıma çıktın', 'Müşteriye yaz', function () { window.open(wa, '_blank'); });
    else bildir('Dağıtıma çıktın');
  }).catch(function (e) { bitti(); if (!hataIsle(e, false)) bildir(hataMetni(e)); });
}

/* ---------- Teslim et ---------- */
function teslimAc(id) {
  var p = paketBul(id);
  if (!p) return;
  if (!S.veri.acik) {
    modalAc('<h2 style="padding-right:44px">Önce mesaiye başla</h2><p class="soluk">Teslim ettiğin paketler mesaine yazılır ve kazancına eklenir.</p>' +
      '<button class="btn mt" data-is="mesaiBaslaTeslim" data-id="' + esc(id) + '">Mesaiye başla ve devam et</button>' +
      '<button class="btn ikincil mt8" data-is="kapat">Vazgeç</button>', { odak: false });
    return;
  }
  S.teslim = { id: id, foto: '' };
  var alanlar = S.veri.teslimAlanlar || ['Kendisi', 'Ailesi', 'Komşusu', 'Kapıcı / Güvenlik', 'İş yeri', 'Diğer'];
  var h = '<h2 style="padding-right:44px">Teslim et</h2><p class="soluk">' + esc(p.ad || p.takip) + (semt(p) ? ' · ' + esc(semt(p)) : '') + '</p>' +
    '<label>Kime teslim edildi?</label><div class="secenek">' + alanlar.map(function (a, i) {
      return '<label><input type="radio" name="tAlan" value="' + esc(a) + '"' + (i === 0 ? ' checked' : '') + '><span>' + esc(a) + '</span></label>';
    }).join('') + '</div>' +
    '<div id="tAdKap" class="gizli"><label for="tAd">Teslim alanın adı <span class="soluk">(isteğe bağlı)</span></label><input id="tAd" maxlength="60" autocomplete="off"></div>' +
    '<label>Fotoğraf ' + (S.veri.teslimFoto ? '<span class="chip c-bekliyor">zorunlu</span>' : '<span class="soluk">(isteğe bağlı)</span>') + '</label>' +
    '<div id="tFoto">' + teslimFotoHtml() + '</div>' +
    '<button class="btn mt" data-is="teslimGonder">' + IK.tik + ' Teslim edildi</button><div id="tHata"></div>';
  modalAc(h, { odak: false });
}
function teslimFotoHtml() {
  if (S.teslim && S.teslim.foto) {
    return '<div class="foto-onizleme"><img src="' + S.teslim.foto + '" alt="Teslim fotoğrafı"><div><button class="btn ikincil kucuk" data-is="fotoCek" data-amac="teslim">Değiştir</button> ' +
      '<button class="metin-btn" data-is="tFotoSil" style="margin-left:8px;color:var(--hata)">Kaldır</button></div></div>';
  }
  return '<button class="btn ikincil" data-is="fotoCek" data-amac="teslim">' + IK.kamera + ' Fotoğraf çek</button>';
}

function teslimGonder(btn) {
  var t = S.teslim; if (!t) return;
  var p = paketBul(t.id);
  var secili = document.querySelector('input[name=tAlan]:checked');
  var f = { alan: secili ? secili.value : 'Kendisi', alanAd: (document.getElementById('tAd') || {}).value || '', foto: t.foto || '' };
  if (S.veri.teslimFoto && !f.foto) { hataGoster(document.getElementById('tHata'), 'Teslim için fotoğraf çekmelisin.'); return; }
  var bitti = mesgul(btn, 'Kaydediliyor…');
  anlikKonum(4000).then(function (k) {
    if (k) { f.lat = k.lat; f.lng = k.lng; f.acc = k.acc; }
    return api('kuryeTeslimEt', token(), t.id, f);
  }).then(function (r) {
    S.teslim = null;
    paketGuncelleYerel(r.paket);
    if (S.veri.acik) { S.veri.acik.paket = r.mesaiPaket; S.veri.acik.kazanc = Math.round(r.mesaiPaket * S.veri.ucret * 100) / 100; }
    modalKapat(); ciz(); titret(60);
    S.td.veri = null;
    bildir('Teslim edildi · bu mesaide ' + r.mesaiPaket + ' paket', 'Geri al', function () { geriAl(r.paket.id); });
    yukle();
  }).catch(function (e) { bitti(); if (!hataIsle(e, document.getElementById('tHata'))) { /* gösterildi */ } });
}

function geriAl(id, btn) {
  var bitti = mesgul(btn, 'Geri alınıyor…');
  api('kuryeTeslimGeriAl', token(), id).then(function (r) {
    paketGuncelleYerel(r.paket); S.td.veri = null; bildir('Teslim geri alındı, paket tekrar listende.');
    yukle().then(function () { if (S.sekme === 'teslimler') teslimlerYukle(); });
  }).catch(function (e) { bitti(); if (!hataIsle(e, false)) bildir(hataMetni(e)); });
}

/* ---------- Teslim edilemedi ---------- */
function olmadiAc(id) {
  var p = paketBul(id); if (!p) return;
  var seb = S.veri.sebepler || ['Adreste kimse yok', 'Adres bulunamadı', 'Müşteriye ulaşılamadı', 'Müşteri teslim almadı', 'Adres değişikliği istendi', 'Diğer'];
  modalAc('<h2 style="padding-right:44px">Teslim edilemedi</h2><p class="soluk">' + esc(p.ad || p.takip) + '</p>' +
    '<label>Sebep</label><div class="liste-secenek">' + seb.map(function (s) {
      return '<label><input type="radio" name="oSebep" value="' + esc(s) + '"> ' + esc(s) + '</label>';
    }).join('') + '</div>' +
    '<label for="oNot">Açıklama <span class="soluk">(isteğe bağlı)</span></label><textarea id="oNot" maxlength="300" placeholder="Örn. zil çalışmıyor, müşteri 18.00\'den sonra evde"></textarea>' +
    '<button class="btn kirmizi mt" data-is="olmadiGonder" data-id="' + esc(id) + '">Kaydet</button><div id="oHata"></div>', { odak: false });
}
function olmadiGonder(id, btn) {
  var s = document.querySelector('input[name=oSebep]:checked');
  if (!s) { hataGoster(document.getElementById('oHata'), 'Bir sebep seç.'); return; }
  var not = document.getElementById('oNot').value;
  var bitti = mesgul(btn, 'Kaydediliyor…');
  anlikKonum(3000).then(function (k) {
    return api('kuryeTeslimEdilemedi', token(), id, { sebep: s.value, not: not, lat: k && k.lat, lng: k && k.lng });
  }).then(function (r) {
    paketGuncelleYerel(r.paket); S.td.veri = null; modalKapat(); ciz(); bildir('Kaydedildi. Paket "Teslim edilemeyenler" altında.');
  }).catch(function (e) { bitti(); hataIsle(e, document.getElementById('oHata')); });
}

/* ================================================================= */
/* Mesai                                                              */
/* ================================================================= */
function mesaiBasla(btn, sonra) {
  var bitti = mesgul(btn, 'Başlatılıyor…');
  api('mesaiBaslat', token()).then(function () {
    bildir('Mesai başladı, kolay gelsin!');
    return yukle().then(function () { if (sonra) sonra(); });
  }).catch(function (e) {
    bitti();
    if (hataIsle(e, false)) return;
    if (/Zaten açık/.test(hataMetni(e))) { yukle(); return; }
    bildir(hataMetni(e));
  });
}

function mesaiBitirModal() {
  var a = S.veri.acik; if (!a) return;
  var kalan = S.veri.paketler.length;
  var yeni = S.veri.depo !== undefined; // sunucu sürüm 9+: teslim, iade ve depo kurye tarafından yazılır
  var h = '<h2 style="padding-right:44px">Mesaiyi bitir</h2><p class="soluk">Giriş ' + esc(a.giris) + ' · ' + esc(gecen(a.girisMs)) + '</p>';
  if (yeni) {
    h += '<form id="fBitir" novalidate>' +
      '<label for="mbDepo">Çalıştığın depo</label><input id="mbDepo" list="depoListe" maxlength="60" autocomplete="off" value="' + esc(S.veri.depo || S.veri.kurye.depo || '') + '" placeholder="Örn. Birgünde Kargo Bahçelievler"><datalist id="depoListe"></datalist>' +
      '<div class="iki"><div><label for="mbTeslim">Teslim ettiğin paket</label><input id="mbTeslim" type="number" inputmode="numeric" min="0" max="2000" value="' + (a.paket > 0 ? a.paket : '') + '" placeholder="0"></div>' +
      '<div><label for="mbIade">İade paket</label><input id="mbIade" type="number" inputmode="numeric" min="0" max="2000" placeholder="0"></div></div>' +
      (a.paket > 0 ? '<p class="not-kucuk">Uygulamada okutarak teslim ettiğin: ' + sayiF(a.paket) + ' paket.</p>' : '') +
      '<div class="istat mt"><div class="kutu ana tam"><div class="e">BUGÜNKÜ HAKEDİŞİN</div><div class="d" id="mbKazanc">' + esc(tl(a.paket > 0 ? a.paket * S.veri.ucret : 0)) + '</div>' +
      '<div class="a" id="mbHesap">' + sayiF(a.paket > 0 ? a.paket : 0) + ' paket × ' + esc(tl(S.veri.ucret)) + '</div></div></div>' +
      '<p class="not-kucuk">Hakediş teslim ettiğin paketten hesaplanır; iade paketler ayrıca kaydedilir.</p>' +
      (kalan ? '<div class="uyari-bant">Uygulamada üzerinde ' + kalan + ' paket görünüyor. Mesaiyi bitirsen de bu paketler sende kalır.</div>' : '') +
      (S.veri.onay ? '<p class="not-kucuk">Mesain yönetici onayından sonra ödemeye geçer.</p>' : '') +
      '<button class="btn mt" type="submit" id="mbGonder">Mesaiyi bitir</button><button class="btn ikincil mt8" type="button" data-is="kapat">Vazgeç</button><div id="mbHata"></div></form>';
  } else {
    h += '<div class="istat mt"><div class="kutu"><div class="e">TESLİM</div><div class="d">' + sayiF(a.paket) + '</div><div class="a">paket</div></div>' +
      '<div class="kutu ana"><div class="e">KAZANÇ</div><div class="d">' + esc(tl(a.kazanc)) + '</div><div class="a">' + sayiF(a.paket) + ' × ' + esc(tl(S.veri.ucret)) + '</div></div></div>' +
      (kalan ? '<div class="uyari-bant">Üzerinde teslim edilmemiş ' + kalan + ' paket var. Mesaiyi bitirsen de paketler sende kalır, sonraki mesaide teslim edebilirsin.</div>' : '') +
      (S.veri.onay ? '<p class="not-kucuk">Mesain yönetici onayından sonra ödemeye geçer.</p>' : '') +
      '<button class="btn mt" data-is="mesaiBitirGonder">Mesaiyi bitir</button><button class="btn ikincil mt8" data-is="kapat">Vazgeç</button><div id="mbHata"></div>';
  }
  modalAc(h, { odak: false });
  if (!yeni) return;
  depoOnerileri();
  var hesapla = function () {
    var n = Number(document.getElementById('mbTeslim').value) || 0;
    document.getElementById('mbKazanc').textContent = tl(n * S.veri.ucret);
    document.getElementById('mbHesap').textContent = sayiF(n) + ' paket × ' + tl(S.veri.ucret);
  };
  document.getElementById('mbTeslim').addEventListener('input', hesapla);
  document.getElementById('fBitir').addEventListener('submit', function (e) { e.preventDefault(); mesaiBitirGonder(document.getElementById('mbGonder')); });
  if (!(a.paket > 0)) setTimeout(function () { var t = document.getElementById('mbTeslim'); if (t) t.focus(); }, 300);
}
function mesaiBitirGonder(btn) {
  var hEl = document.getElementById('mbHata');
  var girdi;
  if (document.getElementById('fBitir')) {
    var teslim = document.getElementById('mbTeslim').value.trim(), iade = document.getElementById('mbIade').value.trim(), depoAd = document.getElementById('mbDepo').value.trim();
    if (depoAd.length < 2) { hataGoster(hEl, 'Çalıştığın depoyu yaz.'); document.getElementById('mbDepo').focus(); return; }
    if (!/^\d{1,4}$/.test(teslim)) { hataGoster(hEl, 'Teslim ettiğin paket sayısını yaz (hiç yoksa 0).'); document.getElementById('mbTeslim').focus(); return; }
    if (!/^\d{1,4}$/.test(iade)) { hataGoster(hEl, 'İade paket sayısını yaz (hiç yoksa 0).'); document.getElementById('mbIade').focus(); return; }
    girdi = { teslim: teslim, iade: iade, depo: depoAd };
  }
  var bitti = mesgul(btn, 'Bitiriliyor…');
  (girdi ? api('mesaiBitir', token(), girdi) : api('mesaiBitir', token())).then(function (r) {
    konumDurdur(); modalKapat();
    bildir('Mesai bitti: ' + sayiF(r.paket) + ' paket' + (r.iade ? ', ' + sayiF(r.iade) + ' iade' : '') + ' · ' + tl(r.kazanc) + '. Eline sağlık!');
    if (S.kg) S.kg.veri = null;
    yukle();
  }).catch(function (e) { bitti(); hataIsle(e, hEl); });
}

/* ================================================================= */
/* Konum paylaşımı (mesaideyken, uygulama açıkken)                    */
/* ================================================================= */
var KON = { izle: null, son: null, gonderilen: null, gonderT: 0, bekliyor: false, durum: 'bilinmiyor' };
function mesafe(a, b) {
  var R = 6371000, r = Math.PI / 180;
  var dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(x));
}
function konumBaslat() {
  if (!S.veri || !S.veri.acik) { konumDurdur(); return; }
  if (KON.izle !== null) return;
  if (!navigator.geolocation) { KON.durum = 'desteklenmiyor'; ustBarGuncelle(); return; }
  KON.izle = navigator.geolocation.watchPosition(function (pos) {
    KON.son = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy, t: Date.now() };
    if (KON.durum !== 'acik') { KON.durum = 'acik'; ustBarGuncelle(); }
    konumGonderBelki();
    if (S.sekme === 'harita') haritaBenim();
  }, function (err) {
    if (err && err.code === 1) {
      KON.durum = 'izin-yok';
      if (KON.izle !== null) { navigator.geolocation.clearWatch(KON.izle); KON.izle = null; }
      ustBarGuncelle();
    }
  }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 60000 });
}
function konumDurdur() {
  if (KON.izle !== null && navigator.geolocation) navigator.geolocation.clearWatch(KON.izle);
  KON.izle = null; KON.gonderilen = null;
}
function konumGonderBelki(zorla) {
  var s = KON.son;
  if (!s || !S.veri || !S.veri.acik || KON.bekliyor || !token()) return;
  var simdi = Date.now(), g = KON.gonderilen;
  if (!zorla && g && simdi - KON.gonderT < 45000 && mesafe(g, s) < 150) return;
  KON.bekliyor = true;
  api('konumGonder', token(), s.lat, s.lng, s.acc).then(function () {
    KON.gonderilen = s; KON.gonderT = Date.now();
  }).catch(function (e) { hataIsle(e, false); }).then(function () { KON.bekliyor = false; });
}
/** Teslim anındaki konum: son konum tazeyse onu kullan, değilse kısa süre bekle (bulamazsa boş geç). */
function anlikKonum(ms) {
  if (KON.son && Date.now() - KON.son.t < 120000) return Promise.resolve(KON.son);
  if (!navigator.geolocation || KON.durum === 'izin-yok') return Promise.resolve(null);
  return new Promise(function (res) {
    var bitti = false;
    var t = setTimeout(function () { if (!bitti) { bitti = true; res(null); } }, ms);
    navigator.geolocation.getCurrentPosition(function (p) {
      if (bitti) return; bitti = true; clearTimeout(t);
      KON.son = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() };
      res(KON.son);
    }, function () { if (!bitti) { bitti = true; clearTimeout(t); res(null); } }, { enableHighAccuracy: true, maximumAge: 60000, timeout: ms });
  });
}
function konumYardim() {
  modalAc('<h2 style="padding-right:44px">Konum iznini aç</h2>' +
    '<ol class="adimlar mt"><li>Telefonunda <b>Konum</b> (GPS) açık olsun.</li>' +
    '<li>Chrome\'da adres çubuğunun solundaki <b>ayar simgesine</b> dokun.</li>' +
    '<li><b>İzinler → Konum → İzin ver</b> seç.</li>' +
    '<li>Uygulamayı ana ekrandan açtıysan: telefon <b>Ayarlar → Uygulamalar → Chrome → İzinler → Konum → İzin ver</b>.</li></ol>' +
    '<p class="soluk">Konum yalnızca mesaideyken ve uygulama açıkken paylaşılır.</p>' +
    '<button class="btn mt" data-is="konumTekrar">Tekrar dene</button>', { odak: false });
}
setInterval(function () { if (document.visibilityState === 'visible') konumGonderBelki(); }, 30000);

/* ================================================================= */
/* Harita sekmesi                                                     */
/* ================================================================= */
var H = { harita: null, katman: null, ben: null, sayac: 0, ilk: true };
function haritaGoster() {
  var kap = document.getElementById('haritaKap');
  kap.classList.remove('gizli');
  haritaKonumla();
  leafletYukle().then(function () {
    if (!H.harita) {
      H.harita = haritaHazirla(L.map('kHarita', { zoomControl: false, attributionControl: true }).setView([41.02, 28.95], 11));
      haritaKatman(L).addTo(H.harita);
      L.control.zoom({ position: 'bottomright' }).addTo(H.harita);
      H.katman = L.layerGroup().addTo(H.harita);
      document.querySelector('[data-is=hKonumum]').innerHTML = IK.hedef;
      document.querySelector('[data-is=hYenile]').innerHTML = IK.yenile;
    }
    setTimeout(function () { H.harita.invalidateSize(); }, 50);
    haritaVeri();
    haritaBenim();
    if (!KON.son) anlikKonum(8000).then(function () { haritaBenim(); });
  }).catch(function (e) { document.getElementById('hBilgi').textContent = hataMetni(e); });
}
function haritaKonumla() {
  var kap = document.getElementById('haritaKap'), ust = document.getElementById('ustBar');
  if (kap && ust) kap.style.top = ust.offsetHeight + 'px';
}
function haritaGizle() { var k = document.getElementById('haritaKap'); if (k) k.classList.add('gizli'); }
function haritaVeri(tekrar) {
  if (!H.harita || !token()) return;
  var bilgi = document.getElementById('hBilgi');
  if (!tekrar) { H.sayac = 0; bilgi.textContent = 'Paketler yükleniyor…'; }
  api('kuryeHarita', token()).then(function (r) {
    H.katman.clearLayers();
    var sinir = [];
    if (S.veri) {
      var m = {};
      r.paketler.forEach(function (x) { m[x.id] = x; });
      S.veri.paketler.forEach(function (p) { if (m[p.id]) { p.lat = m[p.id].lat; p.lng = m[p.id].lng; p.hassas = m[p.id].hassas || p.hassas; } });
      var R = rotaHesapla();
      var cizgi = (R.basladi && KON.son ? [[KON.son.lat, KON.son.lng]] : []).concat((R.liste || []).map(function (p) { return [p.lat, p.lng]; }));
      if (cizgi.length > 1) L.polyline(cizgi, { color: '#0F766E', weight: 3, opacity: 0.7, dashArray: '6 8' }).addTo(H.katman);
    }
    var yerler = pinYay(r.paketler.slice().sort(function (a, b) { return (ROTA.sira[a.id] || 9999) - (ROTA.sira[b.id] || 9999); }));
    r.paketler.forEach(function (p, i) {
      var yak = yaklasikMi(p), ll = yerler[p.id] || [p.lat, p.lng];
      var renk = p.durum === 'Dağıtımda' ? '#D97706' : (p.durum === 'Teslim edilemedi' ? '#B91C1C' : '#3730A3');
      var no = ROTA.sira[p.id] || (p.durum === 'Teslim edilemedi' ? '!' : '•');
      var ikon = L.divIcon({ className: '', html: '<div class="paket-pin' + (yak ? ' yaklasik' : '') + '" style="background:' + renk + '"><i>' + no + '</i></div>', iconSize: [26, 26], iconAnchor: [4, 26], popupAnchor: [9, -24] });
      L.marker(ll, { icon: ikon }).addTo(H.katman).bindPopup('<b>' + esc(p.ad || 'İsimsiz paket') + '</b><br><span style="color:#5B5B57">' + esc(semt(p)) + '</span><br>' +
        (yak ? '<span style="color:#B45309;font-size:12px">Konum yaklaşık (' + yaklasikMetin(p) + ')</span><br>' : '') +
        '<button class="btn kucuk mt8" data-is="pDetay" data-id="' + esc(p.id) + '">Paketi aç</button>');
      sinir.push(ll);
    });
    var toplam = S.veri ? S.veri.paketler.length : r.paketler.length;
    var eksik = Math.max(0, toplam - r.paketler.length);
    var t = r.paketler.length + ' paket haritada';
    if (r.kalan > 0 && !r.dolu && H.sayac < 6) { t += ' · ' + r.kalan + ' adres konumlanıyor…'; H.sayac++; setTimeout(function () { haritaVeri(true); }, 800); }
    else if (eksik) t += ' · ' + eksik + ' paketin adresi haritada bulunamadı';
    if (!toplam) t = 'Üzerinde paket yok';
    bilgi.textContent = t;
    if (KON.son) sinir.push([KON.son.lat, KON.son.lng]);
    if (H.ilk && sinir.length) { H.ilk = false; H.harita.invalidateSize(); H.harita.fitBounds(sinir, { padding: [50, 50], maxZoom: 15 }); }
  }).catch(function (e) { if (!hataIsle(e, false)) bilgi.textContent = hataMetni(e); });
}
function haritaBenim() {
  if (!H.harita || !KON.son || typeof L === 'undefined') return;
  var ll = [KON.son.lat, KON.son.lng];
  if (!H.ben) H.ben = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="ben-pin"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), zIndexOffset: 1000 }).addTo(H.harita).bindPopup('Buradasın');
  else H.ben.setLatLng(ll);
}

/* ================================================================= */
/* Teslim edilenler sekmesi                                           */
/* ================================================================= */
function teslimlerYukle() {
  var ar = hazirAralik(S.td.aralik);
  var no = ++S.td.istek;
  S.td.veri = null; S.td.hata = ''; S.td.yukleniyor = true;
  api('kuryeTeslimler', token(), ar.bas, ar.bit).then(function (d) {
    if (no !== S.td.istek) return;
    S.td.veri = d; S.td.yukleniyor = false;
    if (S.sekme === 'teslimler') icerikCiz();
  }).catch(function (e) {
    if (no !== S.td.istek) return;
    S.td.yukleniyor = false;
    if (hataIsle(e, false)) return;
    S.td.hata = hataMetni(e);
    if (S.sekme === 'teslimler') icerikCiz();
  });
}
function teslimlerHtml() {
  var on = [['bugun', 'Bugün'], ['dun', 'Dün'], ['buhafta', 'Bu hafta'], ['buay', 'Bu ay']];
  var ar = hazirAralik(S.td.aralik);
  var h = '<div class="bolum-bas"><h1>Teslim edilenler</h1></div>' +
    '<div class="filtre kaydir">' + on.map(function (x) {
      return '<button class="on ' + (S.td.aralik === x[0] ? 'aktif' : '') + '" data-is="tdAralik" data-a="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>' +
    '<div class="donem">' + esc(tarihGoster(ar.bas)) + (ar.bas !== ar.bit ? ' – ' + esc(tarihGoster(ar.bit)) : '') + '</div><div id="tdSonuc">';
  var d = S.td.veri;
  if (S.td.hata) return h + '<div class="hata-mesaj">' + esc(S.td.hata) + '</div><button class="btn mt" data-is="tdYenile">Tekrar dene</button></div>';
  if (!d) {
    if (!S.td.yukleniyor) setTimeout(teslimlerYukle, 0);
    return h + '<div class="yukleniyor"><span class="donuyor"></span></div></div>';
  }
  h += '<div class="istat uc"><div class="kutu"><div class="e">TESLİM</div><div class="d">' + sayiF(d.ozet.teslim) + '</div></div>' +
    '<div class="kutu ana"><div class="e">KAZANÇ</div><div class="d">' + esc(tl(d.ozet.kazanc)) + '</div></div>' +
    '<div class="kutu"><div class="e">EDİLEMEYEN</div><div class="d">' + sayiF(d.ozet.olmadi) + '</div></div></div>';
  if (!d.liste.length) return h + '<div class="kart bos-mesaj">' + IK.paket + 'Bu dönemde teslimat yok.</div></div>';
  var gun = '';
  d.liste.forEach(function (p) {
    var g = p.teslim.slice(0, 10);
    if (S.td.aralik !== 'bugun' && S.td.aralik !== 'dun' && g !== gun) { gun = g; h += '<div class="grup-bas"><span>' + esc(g) + '</span></div>'; }
    var ok = p.durum === 'Teslim edildi';
    h += '<div class="pkart ' + (ok ? 'teslim' : 'olmadi') + '" style="cursor:default"><div class="govde">' +
      '<div class="ad' + (p.ad ? '' : ' bos') + '">' + esc(p.ad || 'İsimsiz paket · ' + p.takip) + '</div>' +
      '<div class="semt">' + esc(semt(p) || p.adres) + '</div>' +
      '<div class="alt">' + (ok ? '<span class="chip c-onay">' + esc(p.teslimSaat) + ' · ' + esc(p.alan || 'Teslim edildi') + '</span>' :
        '<span class="chip c-red">' + esc(p.teslimSaat) + ' · Edilemedi</span> <span>' + esc(p.sebep) + '</span>') + '</div></div>' +
      (ok ? '<div style="text-align:right;font-weight:700;font-size:14px">' + esc(tl(p.ucret)) +
        (p.geriAlinabilir ? '<br><button class="metin-btn" data-is="geriAl" data-id="' + esc(p.id) + '">Geri al</button>' : '') + '</div>' : '') + '</div>';
  });
  if (d.kesik) h += '<p class="not-kucuk">En yeni 500 kayıt gösteriliyor.</p>';
  return h + '</div>';
}

/* ================================================================= */
/* Hesabım                                                            */
/* ================================================================= */
function hesapHtml() {
  if (S.ekran === 'kazanc') return kazancHtml();
  if (S.ekran === 'gecmis') return gecmisHtml();
  if (S.ekran === 'ayarlar') return ayarlarHtml();
  if (S.ekran === 'destek') return destekHtml();
  if (S.ekran === 'yardim') return yardimHtml();
  var d = S.veri, k = d.kurye;
  var h = '<div class="profil"><div class="avatar">' + esc(basHarfler(k.ad)) + '</div><div><b>' + esc(k.ad) + '</b><span>' + esc(telGoster(k.tel)) + ' · ' + esc(k.arac) + ' kurye' + (k.depo ? ' · ' + esc(k.depo) : '') + '</span></div></div>';
  h += '<div class="kazanc-ozet" data-is="ekran" data-e="kazanc" role="button"><div><div class="e">BU HAFTA KAZANCIN</div><div class="d">' + esc(tl(d.hafta.kazanc)) + '</div>' +
    '<div class="a">Bugün ' + esc(tl(d.bugun.kazanc)) + ' · ' + sayiF(d.bugun.paket) + ' paket</div></div>' + IK.ok + '</div>';
  h += '<div class="menu">' +
    menuOge('kazanc', IK.cuzdan, 'Kazançlarım', 'Günlük, haftalık ve aylık kazanç') +
    menuOge('gecmis', IK.saat, 'Hakediş ve geçmiş', 'Gün gün hakediş, geçmiş tarihler') +
    menuOge('ayarlar', IK.ayar, 'Ayarlar', 'Şifre, konum, tarama sesi') +
    menuOge('destek', IK.destek, 'Müşteri hizmetleri', d.destek ? telGoster(d.destek) : 'İletişim') +
    menuOge('yardim', IK.soru, 'Nasıl kullanılır?', 'Kısa kullanım rehberi') + '</div>';
  h += '<div class="menu"><button data-is="cikis" class="kirmizi"><span class="mi">' + IK.cikis + '</span><span class="mt-yazi">Çıkış yap</span></button></div>';
  h += '<p class="surum">BZG Kurye · sürüm ' + esc(BZG.SURUM) + '</p>';
  return h;
}
function menuOge(e, ikon, baslik, alt) {
  return '<button data-is="ekran" data-e="' + e + '"><span class="mi">' + ikon + '</span><span class="mt-yazi">' + esc(baslik) +
    (alt ? '<small>' + esc(alt) + '</small>' : '') + '</span><span class="ok">' + IK.ok + '</span></button>';
}
function altEkranBas(baslik, geri) {
  return '<div class="alt-ekran-bas"><button class="ikon-btn" data-is="ekran" data-e="' + (geri || '') + '" aria-label="Geri">' + IK.geri + '</button><h1>' + esc(baslik) + '</h1></div>';
}

function kazancHtml() {
  var d = S.veri, hb = d.hafta, a = d.acik;
  var altH = [];
  if (d.onay && hb.bekleyen > 0) altH.push(tl(hb.bekleyen) + ' onay bekliyor');
  if (hb.odenen > 0) altH.push(tl(hb.odenen) + ' ödendi');
  var h = altEkranBas('Kazançlarım');
  if (a) h += '<div class="bilgi-bant">Açık mesaide: ' + sayiF(a.paket) + ' paket · ' + esc(tl(a.kazanc)) + '</div>';
  h += '<div class="istat">' +
    '<div class="kutu"><div class="e">BUGÜN PAKET</div><div class="d">' + sayiF(d.bugun.paket) + '</div>' + (d.bugun.iade ? '<div class="a">' + sayiF(d.bugun.iade) + ' iade</div>' : '') + '</div>' +
    '<div class="kutu"><div class="e">BUGÜN KAZANÇ</div><div class="d">' + esc(tl(d.bugun.kazanc)) + '</div></div>' +
    '<div class="kutu"><div class="e">BU HAFTA PAKET</div><div class="d">' + sayiF(hb.paket) + '</div>' + (hb.iade ? '<div class="a">' + sayiF(hb.iade) + ' iade</div>' : '') + '</div>' +
    '<div class="kutu ana"><div class="e">BU HAFTA KAZANÇ</div><div class="d">' + esc(tl(hb.kazanc)) + '</div>' +
    (altH.length ? '<div class="a">' + esc(altH.join(' · ')) + '</div>' : '') + '</div></div>';
  h += '<p class="not-kucuk" style="margin:-4px 0 14px">Paket başı ' + esc(tl(d.ucret)) + '. Hakedişin mesai sonunda yazdığın teslim paket sayısından hesaplanır.</p>';
  h += '<button class="btn ikincil" data-is="ekran" data-e="gecmis" style="margin-bottom:14px">' + IK.saat + ' Gün gün hakedişim ve geçmiş tarihler</button>';
  h += '<div class="kart"><div class="kart-bas"><h2>Son mesailerim</h2>' + (d.son.length ? '<button class="metin-btn" data-is="ekran" data-e="gecmis">Tümü →</button>' : '') + '</div>';
  if (!d.son.length) h += '<div class="bos-mesaj">Henüz mesai kaydın yok.</div>';
  d.son.forEach(function (m) { h += mesaiSatir(m); });
  return h + '</div>';
}
function mesaiChip(durum, odeme) {
  var c = { 'Mesaide': 'c-acik', 'Onay bekliyor': 'c-bekliyor', 'Onaylandı': 'c-onay', 'Reddedildi': 'c-red' }[durum] || 'c-pasif';
  return '<span class="chip ' + c + '">' + esc(durum) + '</span>' + (odeme === 'Ödendi' ? ' <span class="chip c-odendi">Ödendi</span>' : '');
}
function mesaiSatir(m) {
  var acik = m.durum === 'Mesaide';
  var paket = acik && S.veri.acik && S.veri.acik.id === m.id ? S.veri.acik.paket : m.paket;
  var kazanc = acik && S.veri.acik && S.veri.acik.id === m.id ? S.veri.acik.kazanc : m.kazanc;
  return '<div class="satir"><div class="sol"><b>' + esc(m.tarihGoster) + '</b><span>' + esc(m.giris) + ' – ' + esc(m.cikis || '…') + ' · ' + sayiF(paket) + ' paket' +
    (m.iade ? ' · ' + sayiF(m.iade) + ' iade' : '') + (m.depo ? ' · ' + esc(m.depo) : '') + '</span></div>' +
    '<div class="sag">' + esc(tl(kazanc)) + '<br>' + mesaiChip(m.durum, m.odeme) + '</div></div>';
}

/* ---------- Mesai geçmişi ---------- */
function kgAralik(tur, bas, bit) {
  S.kg.aralik = tur;
  if (tur === 'ozel') {
    S.kg.bas = bas || S.kg.bas || bugunStr(); S.kg.bit = bit || S.kg.bit || bugunStr();
    if (S.kg.bas > S.kg.bit) { var x = S.kg.bas; S.kg.bas = S.kg.bit; S.kg.bit = x; }
  } else { var a = hazirAralik(tur); S.kg.bas = a.bas; S.kg.bit = a.bit; }
}
function gecmisYukle() {
  var no = ++S.kg.istek;
  S.kg.veri = null; S.kg.hata = ''; S.kg.yukleniyor = true;
  icerikCiz();
  api('kuryeGecmis', token(), S.kg.bas, S.kg.bit).then(function (d) {
    if (no !== S.kg.istek) return;
    S.kg.veri = d; S.kg.yukleniyor = false;
    if (S.ekran === 'gecmis') icerikCiz();
  }).catch(function (e) {
    if (no !== S.kg.istek) return;
    S.kg.yukleniyor = false;
    if (hataIsle(e, false)) return;
    S.kg.hata = hataMetni(e);
    if (S.ekran === 'gecmis') icerikCiz();
  });
}
function gecmisHtml() {
  if (!S.kg.bas) kgAralik('buay');
  var on = [['buhafta', 'Bu hafta'], ['gecenhafta', 'Geçen hafta'], ['buay', 'Bu ay'], ['gecenay', 'Geçen ay'], ['buyil', 'Bu yıl'], ['gecenyil', 'Geçen yıl'], ['ozel', 'Tarih seç']];
  var h = altEkranBas('Hakediş ve geçmiş') + '<div class="filtre">' + on.map(function (x) {
    return '<button class="on ' + (S.kg.aralik === x[0] ? 'aktif' : '') + '" data-is="kgAralik" data-a="' + x[0] + '">' + x[1] + '</button>';
  }).join('') + '</div>';
  if (S.kg.aralik === 'ozel') {
    h += '<div class="kart tarih-sec"><div class="iki"><div><label for="kgBas">Başlangıç</label><input type="date" id="kgBas" value="' + esc(S.kg.bas) + '"></div>' +
      '<div><label for="kgBit">Bitiş</label><input type="date" id="kgBit" value="' + esc(S.kg.bit) + '"></div></div>' +
      '<button class="btn mt" data-is="kgOzelUygula">Göster</button></div>';
  }
  h += '<div class="donem">' + esc(tarihGoster(S.kg.bas)) + (S.kg.bas !== S.kg.bit ? ' – ' + esc(tarihGoster(S.kg.bit)) : '') + '</div>';
  if (S.kg.hata) return h + '<div class="hata-mesaj">' + esc(S.kg.hata) + '</div><button class="btn mt" data-is="kgYenile">Tekrar dene</button>';
  if (!S.kg.veri && !S.kg.yukleniyor) setTimeout(gecmisYukle, 0);
  return h + '<div id="kgSonuc">' + (S.kg.veri ? kgSonucHtml(S.kg.veri) : '<div class="yukleniyor"><span class="donuyor"></span></div>') + '</div>';
}
function gunAdiF(t) {
  var p = String(t).split('-'); if (p.length !== 3) return t;
  var g = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'][g.getDay()] + ', ' + p[2] + '.' + p[1] + '.' + p[0];
}
function kgSonucHtml(d) {
  var o = d.ozet, h = '';
  var odenecekAlt = (o.onayBekleyen > 0 && S.veri.onay) ? tl(o.onayBekleyen) + ' onay bekliyor' : 'henüz ödenmedi';
  h += '<div class="istat">' +
    '<div class="kutu"><div class="e">MESAİ</div><div class="d">' + sayiF(o.mesai) + '</div><div class="a">' + esc(sureF(o.dk)) + '</div></div>' +
    '<div class="kutu"><div class="e">PAKET</div><div class="d">' + sayiF(o.paket) + '</div>' + (o.iade ? '<div class="a">' + sayiF(o.iade) + ' iade</div>' : '') + '</div>' +
    '<div class="kutu ana"><div class="e">TOPLAM KAZANÇ</div><div class="d">' + esc(tl(o.kazanc)) + '</div></div>' +
    '<div class="kutu"><div class="e">ÖDENDİ</div><div class="d">' + esc(tl(o.odenen)) + '</div></div>' +
    (o.odenecek > 0 ? '<div class="kutu vurgu tam"><div class="e">ÖDENECEK</div><div class="d">' + esc(tl(o.odenecek)) + '</div><div class="a">' + esc(odenecekAlt) + '</div></div>' : '') +
    '</div>';
  if (d.gunler && d.gunler.length) {
    h += '<div class="kart"><h2>Gün gün hakediş</h2>';
    d.gunler.forEach(function (g) {
      var ek = [sayiF(g.paket) + ' paket'];
      if (g.iade) ek.push(sayiF(g.iade) + ' iade');
      if (g.mesai > 1) ek.push(g.mesai + ' mesai');
      if (g.depolar && g.depolar.length) ek.push(g.depolar.join(', '));
      var chip = g.odendi && g.odendi === g.mesai ? '<span class="chip c-odendi">Ödendi</span>' : (g.bekleyen && S.veri.onay ? '<span class="chip c-bekliyor">Onay bekliyor</span>' : '<span class="chip c-onay">Onaylandı</span>');
      h += '<div class="satir"><div class="sol"><b>' + esc(gunAdiF(g.tarih)) + '</b><span>' + esc(ek.join(' · ')) + '</span></div><div class="sag"><b>' + esc(tl(g.kazanc)) + '</b><br>' + chip + '</div></div>';
    });
    h += '</div>';
  }
  if (d.aylar.length > 1) {
    h += '<div class="kart"><h2>Ay ay</h2>';
    d.aylar.forEach(function (a) {
      h += '<div class="satir"><div class="sol"><b>' + esc(ayGoster(a.ay)) + '</b><span>' + sayiF(a.mesai) + ' mesai · ' + sayiF(a.paket) + ' paket</span></div><div class="sag">' + esc(tl(a.kazanc)) + '</div></div>';
    });
    h += '</div>';
  }
  h += '<div class="kart"><h2>Mesailer' + (d.mesailer.length ? ' (' + sayiF(d.mesailer.length) + ')' : '') + '</h2>';
  if (!d.mesailer.length) h += '<div class="bos-mesaj">Bu dönemde mesai kaydın yok.</div>';
  d.mesailer.forEach(function (m) { h += mesaiSatir(m); });
  if (o.reddedilen) h += '<p class="not-kucuk">' + o.reddedilen + ' reddedilen mesai toplamlara dahil edilmedi.</p>';
  if (d.kesik) h += '<p class="not-kucuk">En yeni 500 mesai gösteriliyor; toplamlar dönemin tamamını kapsar.</p>';
  return h + '</div>';
}

/* ---------- Ayarlar ---------- */
function ayarlarHtml() {
  var ses = depo.al('bzg_ses') !== 'kapali';
  var kd = { acik: 'Açık', 'izin-yok': 'Kapalı (izin verilmedi)', desteklenmiyor: 'Bu cihazda desteklenmiyor', bilinmiyor: S.veri.acik ? 'Bekleniyor' : 'Mesaide değilken paylaşılmaz' }[KON.durum];
  return altEkranBas('Ayarlar') +
    '<div class="kart"><h2>Şifre değiştir</h2><form id="fSifre"><label for="sEski">Mevcut şifre</label><input id="sEski" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" required>' +
    '<div class="iki"><div><label for="sYeni">Yeni şifre</label><input id="sYeni" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="4-6 rakam" required></div>' +
    '<div><label for="sYeni2">Yeni şifre tekrar</label><input id="sYeni2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" required></div></div>' +
    '<button class="btn mt" type="submit">Şifreyi değiştir</button><div id="sHata"></div></form></div>' +
    '<div class="menu">' +
    '<button data-is="konumYardim"><span class="mi">' + IK.konum + '</span><span class="mt-yazi">Konum paylaşımı<small>' + esc(kd) + '</small></span><span class="ok">' + IK.ok + '</span></button>' +
    '<button data-is="sesDegistir"><span class="mi">' + IK.barkod + '</span><span class="mt-yazi">Barkod okununca ses<small>' + (ses ? 'Açık' : 'Kapalı') + '</small></span>' +
    '<input type="checkbox" tabindex="-1" aria-hidden="true" style="pointer-events:none"' + (ses ? ' checked' : '') + '></button>' +
    '<button data-is="uygYenile"><span class="mi">' + IK.yenile + '</span><span class="mt-yazi">Uygulamayı güncelle<small>En son sürümü yükler</small></span><span class="ok">' + IK.ok + '</span></button>' +
    '</div><p class="not-kucuk">Konumun yalnızca mesaideyken ve uygulama açıkken yöneticiyle ve teslimat yaptığın müşteriyle paylaşılır.</p>';
}

/* ---------- Destek / Yardım ---------- */
function destekHtml() {
  var no = S.veri.destek || '';
  var wa = waLink(no, 'Merhaba, ben BZG kuryesi ' + S.veri.kurye.ad + '. ');
  return altEkranBas('Müşteri hizmetleri') +
    '<div class="kart" style="text-align:center"><div class="avatar" style="margin:0 auto 10px;width:64px;height:64px">' + IK.destek.replace('<svg', '<svg style="width:30px;height:30px"') + '</div>' +
    '<h2 style="margin-bottom:4px">BZG İnsan Kaynakları</h2><p class="soluk">Paket, ödeme ya da uygulamayla ilgili her konuda bize ulaşabilirsin.</p>' +
    (no ? '<div class="destek-no">' + esc(telGoster(no)) + '</div>' +
      '<button class="btn" data-is="destekAra">' + IK.tel + ' Ara</button>' +
      (wa ? '<a class="btn ikincil mt8" href="' + esc(wa) + '" target="_blank" rel="noopener">' + IK.whatsapp + ' WhatsApp\'tan yaz</a>' : '') :
      '<p class="mt">Numara henüz eklenmemiş. Yöneticine sor.</p>') + '</div>';
}
function yardimHtml() {
  return altEkranBas('Nasıl kullanılır?') +
    '<div class="kart"><ol class="adimlar">' +
    '<li><b>Mesaiye başla:</b> Üstteki "Mesaiye başla" düğmesine dokun. Konum izni isterse <b>İzin ver</b>.</li>' +
    '<li><b>Paketlerini al:</b> Yöneticin sana paket atar ya da depoda <b>Barkod okut</b> ile paketleri üzerine alırsın.</li>' +
    '<li><b>Adrese git:</b> Pakete dokun, <b>konum</b> simgesiyle haritayı aç. Müşteriyi aramak için <b>telefon</b> simgesine dokun, onay verince arama başlar.</li>' +
    '<li><b>Yola çıktım:</b> Pakete giderken dokunursan müşteri seni takip linkinden canlı görür.</li>' +
    '<li><b>Teslim et:</b> Kime teslim ettiğini seç, istersen fotoğraf çek, "Teslim edildi"ye bas. Yanlış bastıysan 15 dakika içinde geri alabilirsin.</li>' +
    '<li><b>Teslim edilemedi:</b> Sebebini seç. Paket "Teslim edilemeyenler" altında kalır, tekrar deneyebilirsin.</li>' +
    '<li><b>Mesaiyi bitir:</b> Gün sonunda "Bitir"e bas; çalıştığın depoyu, teslim ettiğin paketi ve iade paketi yaz. Hakedişin teslim ettiğin paketten hesaplanır.</li>' +
    '<li><b>Hakediş:</b> Hesabım → "Hakediş ve geçmiş" ekranında gün gün hakedişini ve geçmiş tarihleri görürsün.</li>' +
    '</ol></div><p class="not-kucuk">Uygulamayı telefonuna yüklemek için Chrome menüsünden <b>Ana ekrana ekle / Uygulamayı yükle</b>\'yi seç.</p>';
}

/* ================================================================= */
/* Barkod okuyucu                                                     */
/* ================================================================= */
var TR = { acik: false, akis: null, dedektor: null, zx: null, son: {}, liste: [], duraklat: false, zaman: null, fener: false, mod: 'liste' };
var FORMATLAR = ['code_128', 'code_39', 'code_93', 'codabar', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'qr_code', 'data_matrix', 'pdf417', 'aztec'];

function tarayiciAc() {
  if (TR.acik) return;
  TR.acik = true; TR.liste = []; TR.son = {}; TR.duraklat = false; TR.mod = 'liste'; TR.fener = false;
  katmanEkle();
  var d = document.createElement('div');
  d.className = 'tarayici'; d.id = 'tarayici';
  d.innerHTML = '<div class="t-ust"><b>Barkod okut</b><button class="ikon-btn" data-is="tarayiciKapat" aria-label="Kapat">' + IK.x + '</button></div>' +
    '<div class="t-video"><video id="tVideo" playsinline muted autoplay></video><div class="cerceve" id="tCerceve"></div><div class="lazer"></div>' +
    '<div class="t-ipucu" id="tIpucu">Kamera açılıyor…</div></div>' +
    '<div class="t-alt" id="tAlt"></div>';
  document.body.appendChild(d);
  tAltCiz();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { kameraYok('Bu cihazda kamera kullanılamıyor.'); return; }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
    .then(function (akis) {
      if (!TR.acik) { akis.getTracks().forEach(function (t) { t.stop(); }); return; }
      TR.akis = akis;
      var v = document.getElementById('tVideo');
      v.srcObject = akis;
      var p = v.play(); if (p && p.catch) p.catch(function () {});
      ipucu('Barkodu çerçevenin içine getir');
      try {
        var tr = akis.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {};
        if (cap.torch) { TR.fenerVar = true; tAltCiz(); }
      } catch (e) { /* yoksay */ }
      okuyucuBaslat();
    }).catch(function () { kameraYok('Kamera açılamadı. Kamera izni verdiğinden emin ol ya da barkodu elle yaz.'); });
}
function kameraYok(m) {
  var v = document.querySelector('#tarayici .t-video');
  if (v) v.innerHTML = '<div class="kamera-yok">' + IK.kamera.replace('<svg', '<svg style="width:44px;height:44px;opacity:.7"') + '<div>' + esc(m) + '</div></div>';
  TR.mod = 'elle'; tAltCiz();
}
function ipucu(m) { var e = document.getElementById('tIpucu'); if (e) e.textContent = m; }
function okuyucuBaslat() {
  if ('BarcodeDetector' in window) {
    var BD = window.BarcodeDetector;
    (BD.getSupportedFormats ? BD.getSupportedFormats() : Promise.resolve(FORMATLAR)).then(function (fs) {
      var f = fs.filter(function (x) { return FORMATLAR.indexOf(x) >= 0; });
      TR.dedektor = new BD(f.length ? { formats: f } : undefined);
      dongu();
    }).catch(zxBaslat);
  } else zxBaslat();
}
function dongu() {
  if (!TR.acik || !TR.dedektor) return;
  var v = document.getElementById('tVideo');
  if (TR.duraklat || !v || v.readyState < 2) { TR.zaman = setTimeout(dongu, 250); return; }
  TR.dedektor.detect(v).then(function (k) {
    if (k && k.length) okundu(k[0].rawValue);
  }).catch(function () {}).then(function () { if (TR.acik) TR.zaman = setTimeout(dongu, 160); });
}
function zxBaslat() {
  betikYukle('https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js').then(function () {
    if (!TR.acik) return;
    TR.zx = new ZXing.BrowserMultiFormatReader();
    TR.zx.decodeFromVideoElementContinuously(document.getElementById('tVideo'), function (sonuc) {
      if (sonuc && !TR.duraklat) okundu(sonuc.getText());
    });
  }).catch(function () { ipucu('Okuyucu yüklenemedi. Barkodu elle yazabilirsin.'); });
}
function tarayiciKapat(sessiz) {
  if (!TR.acik) return;
  TR.acik = false;
  clearTimeout(TR.zaman);
  if (TR.zx) { try { TR.zx.reset(); } catch (e) { /* yoksay */ } TR.zx = null; }
  if (TR.akis) { TR.akis.getTracks().forEach(function (t) { t.stop(); }); TR.akis = null; }
  TR.dedektor = null;
  var d = document.getElementById('tarayici'); if (d) d.remove();
  katmanCikar();
  if (!sessiz && token()) {
    var n = TR.liste.filter(function (x) { return x.durum === 'ok'; }).length;
    if (n) bildir(n + ' paket üzerine alındı');
    yukle();
  }
}
function bip() {
  if (depo.al('bzg_ses') === 'kapali') return;
  try {
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    var c = bip.c || (bip.c = new C()), o = c.createOscillator(), g = c.createGain();
    o.frequency.value = 1250; o.type = 'square'; g.gain.value = 0.06;
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.09);
  } catch (e) { /* yoksay */ }
}
function titret(x) { try { if (navigator.vibrate) navigator.vibrate(x); } catch (e) { /* yoksay */ } }

function okundu(kod) {
  kod = String(kod || '').trim();
  if (!kod || !TR.acik) return;
  var simdi = Date.now();
  if (TR.son[kod] && simdi - TR.son[kod] < 4000) return;
  TR.son[kod] = simdi;
  bip(); titret(60);
  var c = document.getElementById('tCerceve');
  if (c) { c.classList.add('okundu'); setTimeout(function () { c.classList.remove('okundu'); }, 500); }
  var s = { kod: kod, durum: 'bekliyor', mesaj: 'Kontrol ediliyor…' };
  TR.liste.unshift(s); tAltCiz();
  api('kuryePaketOkut', token(), kod).then(function (r) {
    if (r.sonuc === 'yeni') {
      s.durum = 'yeni'; s.mesaj = 'Sistemde kayıtlı değil';
      TR.duraklat = true; TR.yeni = s; TR.mod = 'yeni'; tAltCiz();
      return;
    }
    s.durum = r.sonuc === 'zaten' ? 'zaten' : 'ok';
    s.ad = r.paket.ad; s.semt = semt(r.paket);
    s.mesaj = r.sonuc === 'zaten' ? 'Zaten sende' : 'Üzerine alındı';
    paketGuncelleYerel(r.paket);
    tAltCiz();
  }).catch(function (e) {
    if (hataIsle(e, false)) return;
    s.durum = 'hata'; s.mesaj = hataMetni(e); TR.son[kod] = simdi - 2000; tAltCiz();
    titret([60, 60, 60]);
  });
}

function tAltCiz() {
  var el = document.getElementById('tAlt'); if (!el) return;
  var dug = '<div class="dugmeler"><button class="btn ikincil" data-is="elleAc">' + IK.klavye + ' Elle yaz</button>' +
    (TR.fenerVar ? '<button class="btn ikincil" data-is="fener" style="flex:0 0 auto;width:auto">' + IK.fener + '</button>' : '') +
    '<button class="btn" data-is="tarayiciKapat">Bitti</button></div>';
  if (TR.mod === 'elle') {
    el.innerHTML = '<h3>Barkodu elle yaz</h3><form id="fElle"><input id="elleKod" autocomplete="off" autocapitalize="characters" placeholder="Takip / barkod numarası">' +
      '<div class="iki mt8"><button class="btn ikincil" type="button" data-is="elleVazgec">Vazgeç</button><button class="btn" type="submit">Ekle</button></div></form>' + listeHtml();
    var f = document.getElementById('fElle');
    f.addEventListener('submit', function (e) { e.preventDefault(); var v = document.getElementById('elleKod').value; if (v.trim()) { TR.son[v.trim()] = 0; okundu(v); document.getElementById('elleKod').value = ''; } });
    setTimeout(function () { var i = document.getElementById('elleKod'); if (i) i.focus(); }, 50);
    return;
  }
  if (TR.mod === 'yeni' && TR.yeni) {
    el.innerHTML = '<h3>Yeni paket: ' + esc(TR.yeni.kod) + '</h3><p class="soluk">Bu barkod sistemde kayıtlı değil. Müşteri bilgilerini gir ya da sadece barkodla ekle (bilgileri yönetici tamamlar).</p>' +
      '<form id="fYeni"><label for="yAd">Müşteri adı</label><input id="yAd" autocomplete="off">' +
      '<label for="yTel">Telefon</label><input id="yTel" type="tel" inputmode="numeric" autocomplete="off" placeholder="05XX XXX XX XX">' +
      '<label for="yAdres">Adres</label><textarea id="yAdres" rows="2"></textarea>' +
      '<div class="iki"><div><label for="yMah">Mahalle</label><input id="yMah" autocomplete="off"></div><div><label for="yIlce">İlçe</label><input id="yIlce" autocomplete="off"></div></div>' +
      '<button class="btn mt" type="submit">Kaydet ve üzerime al</button>' +
      '<div class="iki mt8"><button class="btn ikincil" type="button" data-is="yeniVazgec">Vazgeç</button><button class="btn ikincil" type="button" data-is="yeniBarkodla">Sadece barkodla</button></div><div id="yHata"></div></form>';
    document.getElementById('fYeni').addEventListener('submit', function (e) { e.preventDefault(); yeniKaydet(false, e.target.querySelector('button[type=submit]')); });
    return;
  }
  el.innerHTML = dug + listeHtml();
}
function listeHtml() {
  if (!TR.liste.length) return '<p class="soluk" style="margin:6px 0 0">Okuttuğun paketler burada görünür. Arka arkaya okutabilirsin.</p>';
  return '<div>' + TR.liste.slice(0, 50).map(function (s) {
    var ik = { ok: ['ok-i', IK.tik], zaten: ['bilgi-i', IK.tik], hata: ['hata-i', IK.x], yeni: ['bilgi-i', IK.arti], bekliyor: ['bilgi-i', '<span class="donuyor" style="width:14px;height:14px;border-width:2px"></span>'] }[s.durum];
    return '<div class="tarama-satir"><div class="durum-i ' + ik[0] + '">' + ik[1] + '</div><div style="min-width:0"><b>' + esc(s.ad || s.kod) + '</b><span>' +
      esc(s.mesaj) + (s.semt ? ' · ' + esc(s.semt) : '') + (s.ad ? ' · ' + esc(s.kod) : '') + '</span></div></div>';
  }).join('') + '</div>';
}
function yeniKaydet(sadeceBarkod, btn) {
  var s = TR.yeni; if (!s) return;
  var f = { takip: s.kod };
  if (!sadeceBarkod) {
    f.ad = document.getElementById('yAd').value; f.tel = document.getElementById('yTel').value; f.adres = document.getElementById('yAdres').value;
    f.mah = document.getElementById('yMah').value; f.ilce = document.getElementById('yIlce').value;
  }
  var bitti = mesgul(btn, 'Kaydediliyor…');
  api('kuryePaketEkle', token(), f).then(function (r) {
    s.durum = 'ok'; s.ad = r.paket.ad; s.semt = semt(r.paket); s.mesaj = 'Eklendi ve üzerine alındı';
    paketGuncelleYerel(r.paket);
    TR.yeni = null; TR.duraklat = false; TR.mod = 'liste'; tAltCiz();
  }).catch(function (e) { bitti(); if (!hataIsle(e, false)) hataGoster(document.getElementById('yHata'), e); });
}

/* ================================================================= */
/* Geri tuşu (Android): açık katmanı kapatır                          */
/* ================================================================= */
var katmanSayi = 0, yoksay = 0, geriIleKapaniyor = false;
function katmanEkle() { katmanSayi++; try { history.pushState({ bzg: katmanSayi }, ''); } catch (e) { /* yoksay */ } }
function katmanCikar() {
  if (katmanSayi <= 0) return;
  katmanSayi--;
  if (!geriIleKapaniyor) { yoksay++; try { history.back(); } catch (e) { yoksay--; } }
}
var _modalAc = modalAc;
modalAc = function (html, secenek) { if (!modalAcik()) katmanEkle(); _modalAc(html, secenek); };
function modalKapandi() { katmanCikar(); }
window.addEventListener('popstate', function () {
  if (yoksay > 0) { yoksay--; return; }
  if (katmanSayi <= 0) return;
  geriIleKapaniyor = true;
  try {
    if (TR.acik) tarayiciKapat();
    else if (modalAcik()) modalKapat();
    else if (S.ekran) ekranAc(null);
    else katmanSayi--;
  } finally { geriIleKapaniyor = false; }
});
function ekranAc(ek) {
  if (!S.ekran && ek) katmanEkle();
  if (S.ekran && !ek) katmanCikar();
  S.ekran = ek;
  if (ek === 'gecmis') { S.kg.veri = null; S.kg.hata = ''; }
  icerikCiz(true);
}

/* ================================================================= */
/* Olaylar                                                            */
/* ================================================================= */
var fotoInput = document.getElementById('fotoInput');
fotoInput.addEventListener('change', function () {
  var file = fotoInput.files && fotoInput.files[0];
  fotoInput.value = '';
  if (!file || !S.teslim) return;
  var kap = document.getElementById('tFoto');
  if (kap) kap.innerHTML = '<div class="yukleniyor" style="padding:10px 0"><span class="donuyor"></span> Fotoğraf hazırlanıyor…</div>';
  fotoKucult(file, 1100, 0.72).then(function (u) {
    if (!S.teslim) return; S.teslim.foto = u;
    var k = document.getElementById('tFoto'); if (k) k.innerHTML = teslimFotoHtml();
  }).catch(function (e) { var k = document.getElementById('tFoto'); if (k) { k.innerHTML = teslimFotoHtml(); hataGoster(document.getElementById('tHata'), e); } });
});

document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-is]');
  if (!b) return;
  var is = b.getAttribute('data-is'), id = b.getAttribute('data-id');
  switch (is) {
    case 'kapat': modalKapat(); break;
    case 'gSekme': girisEkrani(b.getAttribute('data-s')); break;
    case 'yenile': yukle(true); break;
    case 'sekme': sekmeAc(b.getAttribute('data-s')); break;
    case 'pFiltre': S.filtre = b.getAttribute('data-f'); icerikCiz(); break;
    case 'sirala': S.siralama = b.getAttribute('data-s'); depo.koy('bzg_siralama', S.siralama); icerikCiz(); break;
    case 'rotaKonum':
      anlikKonum(10000).then(function (k) { if (k) listeyiTazele(); else konumYardim(); });
      break;
    case 'pDetay': if (H.harita) H.harita.closePopup(); detayAc(id); break;
    case 'ara': { e.stopPropagation(); var p = paketBul(id); if (p) aramaSor(p.ad, p.tel); break; }
    case 'konumAc': break; // bağlantı harita uygulamasını açar, paket detayı açılmasın
    case 'aramaYap': setTimeout(modalKapat, 300); break;
    case 'destekAra': aramaSor('BZG müşteri hizmetleri', S.veri.destek); break;
    case 'yolda': yoldaYap(id, b); break;
    case 'teslimAc': teslimAc(id); break;
    case 'teslimGonder': teslimGonder(b); break;
    case 'fotoCek': fotoInput.click(); break;
    case 'tFotoSil': if (S.teslim) { S.teslim.foto = ''; document.getElementById('tFoto').innerHTML = teslimFotoHtml(); } break;
    case 'olmadiAc': olmadiAc(id); break;
    case 'olmadiGonder': olmadiGonder(id, b); break;
    case 'geriAl': geriAl(id, b); break;
    case 'mesaiBasla': mesaiBasla(b); break;
    case 'mesaiBaslaTeslim': mesaiBasla(b, function () { teslimAc(id); }); break;
    case 'mesaiBitir': mesaiBitirModal(); break;
    case 'mesaiBitirGonder': mesaiBitirGonder(b); break;
    case 'konumYardim': konumYardim(); break;
    case 'konumTekrar': modalKapat(); KON.durum = 'bilinmiyor'; konumDurdur(); konumBaslat(); anlikKonum(8000); break;
    case 'hKonumum':
      if (KON.son && H.harita) H.harita.setView([KON.son.lat, KON.son.lng], 15);
      else anlikKonum(8000).then(function (k) { if (k && H.harita) { haritaBenim(); H.harita.setView([k.lat, k.lng], 15); } else bildir('Konumun alınamadı. Konum izni açık mı?'); });
      break;
    case 'hYenile': H.ilk = true; haritaVeri(); break;
    case 'tdAralik': S.td.aralik = b.getAttribute('data-a'); teslimlerYukle(); icerikCiz(); break;
    case 'tdYenile': teslimlerYukle(); icerikCiz(); break;
    case 'ekran': ekranAc(b.getAttribute('data-e') || null); break;
    case 'kgAralik': kgAralik(b.getAttribute('data-a')); if (S.kg.aralik === 'ozel') icerikCiz(); else gecmisYukle(); break;
    case 'kgOzelUygula': kgAralik('ozel', document.getElementById('kgBas').value, document.getElementById('kgBit').value); gecmisYukle(); break;
    case 'kgYenile': gecmisYukle(); break;
    case 'sesDegistir': depo.koy('bzg_ses', depo.al('bzg_ses') === 'kapali' ? 'acik' : 'kapali'); icerikCiz(); break;
    case 'uygYenile': location.reload(); break;
    case 'cikis':
      if (S.veri && S.veri.acik) { bildir('Önce mesaini bitir.'); break; }
      oturumKapat(); break;
    /* tarayıcı */
    case 'tara': tarayiciAc(); break;
    case 'tarayiciKapat': tarayiciKapat(); break;
    case 'elleAc': TR.mod = 'elle'; tAltCiz(); break;
    case 'elleVazgec': TR.mod = 'liste'; tAltCiz(); break;
    case 'yeniVazgec': if (TR.yeni) { TR.yeni.durum = 'hata'; TR.yeni.mesaj = 'Eklenmedi'; } TR.yeni = null; TR.duraklat = false; TR.mod = 'liste'; tAltCiz(); break;
    case 'yeniBarkodla': yeniKaydet(true, b); break;
    case 'fener': {
      try { TR.fener = !TR.fener; TR.akis.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: TR.fener }] }); } catch (er) { /* yoksay */ }
      break;
    }
  }
});
document.addEventListener('keydown', function (e) {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('pkart')) { e.preventDefault(); detayAc(e.target.getAttribute('data-id')); }
});
document.addEventListener('input', function (e) {
  if (e.target.id === 'pAra') { S.ara = e.target.value; var l = document.getElementById('pListe'); if (l) l.innerHTML = paketListeHtml(); }
});
document.addEventListener('change', function (e) {
  if (e.target.name === 'tAlan') { var k = document.getElementById('tAdKap'); if (k) k.classList.toggle('gizli', e.target.value === 'Kendisi'); }
});
document.addEventListener('submit', function (e) {
  if (e.target.id !== 'fSifre') return;
  e.preventDefault();
  var y = document.getElementById('sYeni').value, y2 = document.getElementById('sYeni2').value, hEl = document.getElementById('sHata');
  if (y !== y2) { hataGoster(hEl, 'Yeni şifreler aynı değil.'); return; }
  var bitti = mesgul(e.target.querySelector('button[type=submit]'), 'Kaydediliyor…');
  api('kuryeSifreDegistir', token(), document.getElementById('sEski').value, y).then(function () {
    bildir('Şifren değiştirildi'); ekranAc(null);
  }).catch(function (er) { bitti(); hataIsle(er, hEl); });
});
window.addEventListener('resize', function () { if (S.sekme === 'harita') { haritaKonumla(); if (H.harita) H.harita.invalidateSize(); } });
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState !== 'visible' || !S.veri) return;
  konumGonderBelki(true);
  if (!modalAcik() && !TR.acik) yukle();
});
// Yeni atanan paketler için arada bir yenile
setInterval(function () {
  if (document.visibilityState === 'visible' && S.veri && !modalAcik() && !TR.acik && !S.yukleniyor) yukle();
}, 60000);

/* Başlat */
if (token()) yukle(true); else girisEkrani('giris');
