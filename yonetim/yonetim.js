/* BZG Yönetim paneli (sürüm 3: iş ilanları ve başvurular) */
var $app = document.getElementById('app');
var YT = 'bzg_yonetici_token';
var Y = {
  veri: null, sekme: 'harita', aralik: 'bugun', bas: '', bit: '', fKurye: '', fDurum: '', ara: '',
  p: { veri: null, aralik: 'bugun', bas: '', bit: '', durum: 'aktif', kurye: '', ilce: '', ara: '', secili: {}, goster: 200, yukleniyor: false, hata: '',
    gorunum: depo.al('bzg_p_gorunum') || 'liste', acik: {}, plan: {} },
  b: { veri: null, yukleniyor: false, hata: '', ara: '', ilce: '' }, kGorunum: 'liste',
  bv: { veri: null, yukleniyor: false, hata: '', durum: 'Yeni', ilan: '', ara: '', gorunum: 'basvuru', goster: 150 },
  il: { veri: null, yukleniyor: false, hata: '' },
  h: { veri: null, katman: { kurye: true, teslim: true, paket: false }, odak: null, zaman: null, konumlaniyor: false }
};
function token() { return depo.al(YT); }

/* ================================================================= */
/* Giriş                                                              */
/* ================================================================= */
function girisEkrani() {
  durdurHarita();
  $app.innerHTML = '<div class="kap"><div class="ust">' + logoHtml('YÖNETİM PANELİ') + '</div><div class="kart">' +
    '<h2>Yönetici girişi</h2><form id="fYon"><label for="ySifre">Şifre</label>' +
    '<input id="ySifre" type="password" autocomplete="current-password" required>' +
    '<button class="btn mt" type="submit">Giriş yap</button><div id="yHata"></div></form></div></div>';
  var f = document.getElementById('fYon');
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var bitti = mesgul(f.querySelector('button'), 'Giriş yapılıyor…');
    api('yoneticiGiris', document.getElementById('ySifre').value).then(function (r) {
      depo.koy(YT, r.token); aralikAyarla('bugun'); yukle();
    }).catch(function (e) { bitti(); hataGoster(document.getElementById('yHata'), e); });
  });
}
function oturumBitti() { depo.sil(YT); Y.veri = null; Y.p.veri = null; Y.bv.veri = null; Y.il.veri = null; modalKapat(); girisEkrani(); }
function hataIsle(e, el) {
  if (oturumHatasi(e)) { oturumBitti(); return true; }
  if (el !== false) hataGoster(el, e);
  return false;
}

/* ================================================================= */
/* Genel veri ve çizim                                                */
/* ================================================================= */
function aralikAyarla(tur, bas, bit) {
  Y.aralik = tur;
  if (tur === 'ozel') {
    Y.bas = bas || Y.bas; Y.bit = bit || Y.bit;
    if (Y.bas > Y.bit) { var t = Y.bas; Y.bas = Y.bit; Y.bit = t; }
  } else { var a = hazirAralik(tur); Y.bas = a.bas; Y.bit = a.bit; }
}

function yukle(sessiz) {
  if (!token()) { girisEkrani(); return Promise.resolve(); }
  if (!Y.bas) aralikAyarla('bugun');
  if (!Y.veri) $app.innerHTML = '<div class="yukleniyor" style="padding-top:30vh"><span class="donuyor"></span></div>';
  return api('yoneticiVeri', token(), Y.bas, Y.bit).then(function (d) {
    Y.veri = d;
    if (sessiz && Y.sekme === 'harita') return;
    ciz();
  }).catch(function (e) {
    if (hataIsle(e, false)) return;
    if (!Y.veri) $app.innerHTML = '<div class="kap"><div class="hata-mesaj">' + esc(hataMetni(e)) + '</div><button class="btn mt" data-is="yYenile">Tekrar dene</button></div>';
    else bildir(hataMetni(e));
  });
}

function ciz() {
  var d = Y.veri; if (!d) return;
  var y = window.scrollY;
  haritaDepola();
  var h = '<div class="kap genis"><div class="y-ust">' + logoHtml('YÖNETİM PANELİ') +
    '<div class="ust-sag"><button class="ikon-btn" data-is="yYenile" aria-label="Yenile" title="Yenile">' + IK.yenile + '</button>' +
    '<button class="ikon-btn' + (Y.sekme === 'ayarlar' ? ' ana' : '') + '" data-is="ySekme" data-s="ayarlar" aria-label="Ayarlar" title="Ayarlar">' + IK.ayar + '</button>' +
    '<button class="ikon-btn" data-is="yCikis" aria-label="Çıkış" title="Çıkış">' + IK.cikis + '</button></div></div>';
  if (d.ayar.varsayilanSifre) h += '<div class="uyari-bant" data-is="ySekme" data-s="ayarlar" style="cursor:pointer">Yönetici şifresi hâlâ varsayılan (1234). Değiştirmek için dokun.</div>';
  var po = d.paketOzet || {};
  var aktifPaket = (po.depoda || 0) + (po.kuryede || 0) + (po.dagitimda || 0) + (po.olmadi || 0);
  var sekmeler = [['harita', 'Harita', IK.harita, d.sahada.length, 'Canlı harita'], ['paketler', 'Paketler', IK.paket, aktifPaket],
    ['mesailer', 'Mesailer', IK.saat, d.ozet.bekleyen], ['kuryeler', 'Kuryeler', IK.kurye, 0], ['odemeler', 'Ödemeler', IK.cuzdan, 0],
    ['basvurular', 'Başvuru', IK.form, d.basvuruYeni || 0, 'Başvurular']];
  // Geniş ekranda üstte sekmeler, telefonda altta simgeli menü
  h += '<div class="sekme ust-sekme">' + sekmeler.map(function (s) {
    return '<button data-is="ySekme" data-s="' + s[0] + '" class="' + (Y.sekme === s[0] ? 'aktif' : '') + '">' + esc(s[4] || s[1]) + (s[3] ? ' (' + s[3] + ')' : '') + '</button>';
  }).join('') + '</div>';
  h += '<nav class="y-alt"><div class="ic">' + sekmeler.map(function (s) {
    return '<button data-is="ySekme" data-s="' + s[0] + '" class="' + (Y.sekme === s[0] ? 'aktif' : '') + '"' + (Y.sekme === s[0] ? ' aria-current="page"' : '') + '>' + s[2] +
      '<span>' + esc(s[1]) + '</span>' + (s[3] ? '<span class="rozet' + (s[0] === 'harita' ? ' yesil' : '') + '">' + (s[3] > 99 ? '99+' : s[3]) + '</span>' : '') + '</button>';
  }).join('') + '</div></nav>';
  if (Y.sekme === 'kuryeler') h += kuryeToggleHtml();
  if (Y.sekme === 'mesailer' || (Y.sekme === 'kuryeler' && Y.kGorunum !== 'bolge') || Y.sekme === 'odemeler') h += donemHtml();
  h += ({ harita: yHarita, paketler: yPaketler, mesailer: yMesailer, kuryeler: yKuryeler, odemeler: yOdemeler, ayarlar: yAyarlar, basvurular: yBasvurular }[Y.sekme] || yHarita)();
  h += '</div>';
  $app.innerHTML = h;
  window.scrollTo(0, y);
  if (Y.sekme === 'harita') haritaYerlestir(); else durdurHarita();
  yariSecimler();
  topluBarGuncelle();
}

function donemHtml() {
  var d = Y.veri, o = d.ozet;
  var on = [['bugun', 'Bugün'], ['dun', 'Dün'], ['buhafta', 'Bu hafta'], ['gecenhafta', 'Geçen hafta'], ['buay', 'Bu ay'], ['ozel', 'Tarih seç']];
  var h = '<div class="filtre">' + on.map(function (x) {
    return '<button class="on ' + (Y.aralik === x[0] ? 'aktif' : '') + '" data-is="yAralik" data-a="' + x[0] + '">' + x[1] + '</button>';
  }).join('');
  if (Y.aralik === 'ozel') h += '<input type="date" id="yBas" value="' + Y.bas + '" aria-label="Başlangıç"> – <input type="date" id="yBit" value="' + Y.bit + '" aria-label="Bitiş"><button class="btn kucuk" data-is="yOzelUygula">Göster</button>';
  h += '</div>';
  var c = canliToplam();
  var canliNot = c.paket ? '<div class="a">açık mesaideki ' + sayiF(c.paket) + ' paket dahil</div>' : '';
  h += '<div class="istat genis">' +
    '<div class="kutu"><div class="e">SAHADA ŞU AN</div><div class="d">' + d.sahada.length + '</div><div class="a">kurye mesaide</div></div>' +
    '<div class="kutu"><div class="e">TESLİM EDİLEN PAKET</div><div class="d">' + sayiF(o.paket + c.paket) + '</div><div class="a">' + o.mesai + ' kapanan mesai' + (c.paket ? ' + ' + sayiF(c.paket) + ' canlı' : '') + '</div></div>' +
    '<div class="kutu"><div class="e">MÜŞTERİDEN ALINACAK</div><div class="d">' + esc(tl(o.ciro + c.kurye + c.sirket)) + '</div>' + canliNot + '</div>' +
    '<div class="kutu"><div class="e">KURYELERE ÖDENECEK</div><div class="d">' + esc(tl(o.kazanc + c.kurye)) + '</div>' + canliNot + '</div>' +
    '<div class="kutu ana"><div class="e">ŞİRKET KAZANCI</div><div class="d">' + esc(tl(o.sirket + c.sirket)) + '</div>' + canliNot + '</div>' +
    '<div class="kutu' + (o.bekleyen ? ' vurgu' : '') + '"><div class="e">ONAY BEKLEYEN</div><div class="d">' + o.bekleyen + '</div><div class="a">kayıt</div></div></div>';
  return h;
}

/** Henüz kapanmamış mesailerde teslim edilen paketler (seçili tarih aralığında başlayan mesailer). */
function canliToplam(kuryeId) {
  var d = Y.veri, a = d.ayar, n = 0;
  d.mesailer.forEach(function (m) {
    if (m.durum === 'Mesaide' && (!kuryeId || m.kuryeId === kuryeId)) n += m.canliPaket || 0;
  });
  return { paket: n, kurye: Math.round(n * a.kuryeUcret * 100) / 100, sirket: Math.round(n * a.sirketPay * 100) / 100 };
}
function kuryeAdi(id) { var k = (Y.veri ? Y.veri.kuryeler : []).filter(function (x) { return x.id === id; })[0]; return k ? k.ad : ''; }
function mesaiChip(durum, odeme) {
  var c = { 'Mesaide': 'c-acik', 'Onay bekliyor': 'c-bekliyor', 'Onaylandı': 'c-onay', 'Reddedildi': 'c-red' }[durum] || 'c-pasif';
  return '<span class="chip ' + c + '">' + esc(durum) + '</span>' + (odeme === 'Ödendi' ? ' <span class="chip c-odendi">Ödendi</span>' : '');
}

/* ================================================================= */
/* Canlı harita                                                       */
/* ================================================================= */
var HM = { harita: null, kurye: null, teslim: null, paket: null, isaret: {}, ilk: true };
function yHarita() {
  var d = Y.veri, po = d.paketOzet || {};
  return '<div class="istat genis">' +
    '<div class="kutu"><div class="e">SAHADA</div><div class="d">' + d.sahada.length + '</div><div class="a">kurye mesaide</div></div>' +
    '<div class="kutu"><div class="e">DAĞITIMDA</div><div class="d">' + sayiF((po.kuryede || 0) + (po.dagitimda || 0)) + '</div><div class="a">paket kuryelerde</div></div>' +
    '<div class="kutu"><div class="e">DEPODA</div><div class="d">' + sayiF(po.depoda) + '</div><div class="a">atanmamış paket</div></div>' +
    '<div class="kutu ana"><div class="e">BUGÜN TESLİM</div><div class="d">' + sayiF(po.bugunTeslim) + '</div><div class="a">' + sayiF(po.olmadi) + ' teslim edilemedi</div></div></div>' +
    '<div class="harita-duzen"><div class="harita-kutu" id="haritaYer">' +
    '<div class="harita-katmanlar">' + [['kurye', 'Kuryeler'], ['teslim', 'Bugünkü teslimler'], ['paket', 'Paketler']].map(function (x) {
      return '<button data-is="hKatman" data-k="' + x[0] + '" class="' + (Y.h.katman[x[0]] ? 'aktif' : '') + '">' + x[1] + '</button>';
    }).join('') + '</div><div class="harita-durum" id="hDurum">Yükleniyor…</div></div>' +
    '<div class="kurye-liste"><h3>Sahadaki kuryeler</h3><div id="hListe">' + haritaListeHtml() + '</div></div></div>' +
    '<p class="not-kucuk">Konumlar her 30 saniyede bir yenilenir. Kurye konumu, kurye uygulaması telefonda açıkken güncellenir.</p>';
}
function haritaDepola() {
  var el = document.getElementById('yHarita');
  if (el && el.parentNode && el.parentNode.id !== 'haritaDepo') document.getElementById('haritaDepo').appendChild(el);
}
function haritaYerlestir() {
  var yer = document.getElementById('haritaYer'), el = document.getElementById('yHarita');
  if (!yer || !el) return;
  yer.insertBefore(el, yer.firstChild);
  leafletYukle().then(function () {
    if (!HM.harita) {
      HM.harita = haritaHazirla(L.map('yHarita', { zoomControl: false }).setView([41.02, 28.95], 10));
      L.control.zoom({ position: 'bottomright' }).addTo(HM.harita);
      haritaKatman(L).addTo(HM.harita);
      HM.paket = L.layerGroup(); HM.teslim = L.layerGroup(); HM.kurye = L.layerGroup();
    }
    [['paket', HM.paket], ['teslim', HM.teslim], ['kurye', HM.kurye]].forEach(function (x) {
      if (Y.h.katman[x[0]]) x[1].addTo(HM.harita); else HM.harita.removeLayer(x[1]);
    });
    setTimeout(function () { HM.harita.invalidateSize(); }, 30);
    if (Y.h.veri) haritaCiz();
    haritaYenile();
  }).catch(function (e) { var s = document.getElementById('hDurum'); if (s) s.textContent = hataMetni(e); });
  clearInterval(Y.h.zaman);
  Y.h.zaman = setInterval(function () { if (document.visibilityState === 'visible' && Y.sekme === 'harita') haritaYenile(); }, 30000);
}
function durdurHarita() { clearInterval(Y.h.zaman); Y.h.zaman = null; }
function haritaYenile() {
  return api('yoneticiHarita', token()).then(function (r) {
    Y.h.veri = r;
    if (Y.sekme !== 'harita') return;
    haritaCiz();
    var l = document.getElementById('hListe'); if (l) l.innerHTML = haritaListeHtml();
    if (Y.h.katman.paket) paketleriKonumla();
  }).catch(function (e) { if (!hataIsle(e, false)) { var s = document.getElementById('hDurum'); if (s) s.textContent = hataMetni(e); } });
}
function konumRengi(k) {
  if (!k.konum) return '#8A8A84';
  var dk = (Date.now() - k.konum.t) / 60000;
  return dk > 15 ? '#8A8A84' : kuryeRengi(k.id);
}
function haritaCiz() {
  var r = Y.h.veri; if (!r || !HM.harita) return;
  HM.kurye.clearLayers(); HM.teslim.clearLayers(); HM.paket.clearLayers(); HM.isaret = {};
  var sinir = [], yer = pinYay(r.paketler);
  r.paketler.forEach(function (p) {
    var renk = p.kid ? kuryeRengi(p.kid) : '#57534E', ll = yer[p.id] || [p.lat, p.lng];
    var ik = L.divIcon({ className: '', html: '<div class="paket-pin' + (yaklasikMi(p) ? ' yaklasik' : '') + '" style="background:' + renk + ';width:20px;height:20px"><i style="line-height:16px;font-size:9px">' + (p.durum === 'Depoda' ? 'D' : '') + '</i></div>', iconSize: [20, 20], iconAnchor: [3, 20], popupAnchor: [7, -18] });
    L.marker(ll, { icon: ik }).addTo(HM.paket).bindPopup('<b>' + esc(p.ad || 'İsimsiz') + '</b><br>' + esc(semt(p)) + '<br>' +
      (yaklasikMi(p) ? '<span style="color:#B45309;font-size:12px">Konum yaklaşık (' + yaklasikMetin(p) + ')</span><br>' : '') + paketChip(p.durum) + (p.kurye ? ' ' + esc(p.kurye) : '') +
      '<br><button class="btn kucuk mt8" data-is="pDetay" data-id="' + esc(p.id) + '">Paketi aç</button>');
    if (Y.h.katman.paket) sinir.push(ll);
  });
  r.teslimler.forEach(function (t) {
    L.marker([t.lat, t.lng], { icon: L.divIcon({ className: '', html: '<div class="teslim-pin" style="background:' + kuryeRengi(t.kid) + '"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }) })
      .addTo(HM.teslim).bindPopup('<b>' + esc(t.ad || 'Teslimat') + '</b><br>' + esc(t.saat) + ' · ' + esc(t.kurye));
    if (Y.h.katman.teslim) sinir.push([t.lat, t.lng]);
  });
  var konumlu = 0;
  r.kuryeler.forEach(function (k) {
    if (!k.konum) return;
    konumlu++;
    var m = L.marker([k.konum.lat, k.konum.lng], { icon: L.divIcon({ className: '', html: '<div class="kurye-pin" style="background:' + konumRengi(k) + '">' + esc(basHarfler(k.ad)) + '</div>', iconSize: [36, 36], iconAnchor: [18, 18], popupAnchor: [0, -16] }), zIndexOffset: 1000 })
      .addTo(HM.kurye).bindPopup(kuryePopup(k));
    HM.isaret[k.id] = m;
    sinir.push([k.konum.lat, k.konum.lng]);
  });
  var s = document.getElementById('hDurum');
  if (s) s.textContent = r.kuryeler.length ? konumlu + ' / ' + r.kuryeler.length + ' kuryenin konumu görünüyor · ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : 'Şu an mesaide kurye yok';
  if (HM.ilk && sinir.length) { HM.ilk = false; HM.harita.fitBounds(sinir, { padding: [40, 40], maxZoom: 14 }); }
  if (Y.h.odak && HM.isaret[Y.h.odak]) HM.isaret[Y.h.odak].openPopup();
}
function kuryePopup(k) {
  return '<b>' + esc(k.ad) + '</b><br><span style="color:#5B5B57">' + esc(k.arac || '') + ' · son konum ' + esc(once(k.konum && k.konum.t)) + '</span>' +
    '<br>Elinde ' + k.elde + ' paket · bugün ' + k.teslim + ' teslim' +
    (telLink(k.tel) ? '<br><a class="btn kucuk mt8" href="' + esc(telLink(k.tel)) + '">' + IK.tel + ' Ara</a>' : '');
}
function haritaListeHtml() {
  var r = Y.h.veri;
  if (!r) return '<div class="bos-mesaj"><span class="donuyor"></span></div>';
  if (!r.kuryeler.length) return '<div class="bos-mesaj">Şu an mesaide olan kurye yok.</div>';
  return r.kuryeler.slice().sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); }).map(function (k) {
    var kon = k.konum ? 'Konum ' + once(k.konum.t) : 'Konum yok';
    return '<div class="k-satir" data-is="hOdak" data-id="' + esc(k.id) + '"><div class="k-av" style="background:' + konumRengi(k) + '">' + esc(basHarfler(k.ad)) + '</div>' +
      '<div class="govde"><b>' + esc(k.ad) + '</b><div class="alt">' + esc(k.giris) + '\'den beri · ' + esc(gecen(k.girisMs)) + ' · ' + esc(kon) + '</div>' +
      '<div class="chipler"><span class="chip c-acik">Elinde ' + k.elde + '</span><span class="chip c-onay">Bugün ' + k.teslim + ' teslim</span>' +
      (k.olmadi ? '<span class="chip c-red">' + k.olmadi + ' edilemedi</span>' : '') + '</div>' +
      '<div class="islem">' + (telLink(k.tel) ? '<a class="btn ikincil kucuk" href="' + esc(telLink(k.tel)) + '">' + IK.tel + ' Ara</a>' : '') +
      '<button class="btn ikincil kucuk" data-is="yKapat" data-id="' + esc(k.mesaiId) + '">Mesaiyi kapat</button></div></div></div>';
  }).join('');
}
function paketleriKonumla(sayac) {
  if (Y.h.konumlaniyor) return;
  Y.h.konumlaniyor = true;
  sayac = sayac || 0;
  api('paketKonumla', token()).then(function (r) {
    Y.h.konumlaniyor = false;
    var s = document.getElementById('hDurum');
    if (r.islenen > 0) {
      if (s) s.textContent = 'Adresler haritaya yerleştiriliyor… ' + (r.kalan ? r.kalan + ' kaldı' : '');
      if (r.kalan > 0 && !r.dolu && sayac < 20) setTimeout(function () { paketleriKonumla(sayac + 1); }, 300);
      else haritaYenile();
    } else if (r.dolu && s) s.textContent = 'Bugünlük adres konumlama kotası doldu, kalan adresler yarın haritaya eklenir.';
  }).catch(function () { Y.h.konumlaniyor = false; });
}

/* ================================================================= */
/* Paketler                                                           */
/* ================================================================= */
var P_AKTIF = ['Depoda', 'Kuryede', 'Dağıtımda', 'Teslim edilemedi'];
function paketlerYukle() {
  if (!Y.p.bas) { var a = hazirAralik(Y.p.aralik); Y.p.bas = a.bas; Y.p.bit = a.bit; }
  Y.p.yukleniyor = true; Y.p.hata = '';
  return api('yoneticiPaketler', token(), Y.p.bas, Y.p.bit).then(function (r) {
    Y.p.veri = r; Y.p.yukleniyor = false;
    var var_ = {}; r.paketler.forEach(function (p) { var_[p.id] = true; });
    Object.keys(Y.p.secili).forEach(function (id) { if (!var_[id]) delete Y.p.secili[id]; });
    if (Y.sekme === 'paketler') ciz();
  }).catch(function (e) {
    Y.p.yukleniyor = false;
    if (hataIsle(e, false)) return;
    Y.p.hata = hataMetni(e);
    if (Y.sekme === 'paketler') ciz();
  });
}
function paketBul(id) { return Y.p.veri ? Y.p.veri.paketler.filter(function (p) { return p.id === id; })[0] : null; }
function filtreliPaketler() {
  if (!Y.p.veri) return [];
  var q = Y.p.ara.trim().toLocaleLowerCase('tr');
  return Y.p.veri.paketler.filter(function (p) {
    if (Y.p.durum === 'aktif' && P_AKTIF.indexOf(p.durum) < 0) return false;
    if (Y.p.durum !== 'aktif' && Y.p.durum !== 'hepsi' && p.durum !== Y.p.durum) return false;
    if (Y.p.kurye === '-' && p.kuryeId) return false;
    if (Y.p.kurye && Y.p.kurye !== '-' && p.kuryeId !== Y.p.kurye) return false;
    if (Y.p.ilce && p.ilce !== Y.p.ilce) return false;
    if (q && [p.ad, p.takip, p.tel, p.adres, p.mah, p.ilce, p.kurye].join(' ').toLocaleLowerCase('tr').indexOf(q) < 0) return false;
    return true;
  });
}
function yPaketler() {
  var h = '<div class="p-ust"><h1>Paketler</h1><div class="dugmeler">' +
    '<button class="btn kucuk" data-is="pOlustur">' + IK.arti + ' Paket oluştur</button>' +
    '<button class="btn ikincil kucuk" data-is="pExcel">' + IK.dosya + ' Excel yükle</button>' +
    (Y.veri && Y.veri.surum >= 6 ? '<button class="btn kirmizi-cizgi kucuk" data-is="pTopluSil">' + IK.cop + ' Toplu sil</button>' : '') + '</div></div>';
  if (Y.p.hata) return h + '<div class="hata-mesaj">' + esc(Y.p.hata) + '</div><button class="btn mt" data-is="pYenile" style="max-width:300px">Tekrar dene</button>';
  if (!Y.p.veri) {
    if (!Y.p.yukleniyor) setTimeout(paketlerYukle, 0);
    return h + '<div class="yukleniyor"><span class="donuyor"></span></div>';
  }
  var hepsi = Y.p.veri.paketler;
  var say = function (d) { return hepsi.filter(function (p) { return p.durum === d; }).length; };
  var aktifN = hepsi.filter(function (p) { return P_AKTIF.indexOf(p.durum) >= 0; }).length;
  var on = [['aktif', 'Aktif', aktifN], ['Depoda', 'Depoda', say('Depoda')], ['Kuryede', 'Kuryede', say('Kuryede')], ['Dağıtımda', 'Dağıtımda', say('Dağıtımda')],
    ['Teslim edilemedi', 'Teslim edilemedi', say('Teslim edilemedi')], ['Teslim edildi', 'Teslim edildi', say('Teslim edildi')], ['İptal', 'İptal', say('İptal')], ['hepsi', 'Tümü', hepsi.length]];
  h += '<div class="filtre">' + on.map(function (x) {
    return '<button class="on ' + (Y.p.durum === x[0] ? 'aktif' : '') + '" data-is="pDurum" data-d="' + esc(x[0]) + '">' + esc(x[1]) + '<small>' + x[2] + '</small></button>';
  }).join('') + '</div>';
  var kur = Y.veri.kuryeler.slice().sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); });
  var ilceler = {}; hepsi.forEach(function (p) { if (p.ilce) ilceler[p.ilce] = true; });
  var donem = [['bugun', 'Bugün'], ['dun', 'Dün'], ['buhafta', 'Bu hafta'], ['gecenhafta', 'Geçen hafta'], ['buay', 'Bu ay'], ['gecenay', 'Geçen ay']];
  h += '<div class="p-filtre">' +
    '<input id="pAra" type="search" placeholder="Ad, takip no, telefon, adres ara" value="' + esc(Y.p.ara) + '" autocomplete="off">' +
    '<select id="pKurye" aria-label="Kurye"><option value="">Tüm kuryeler</option><option value="-"' + (Y.p.kurye === '-' ? ' selected' : '') + '>Atanmamış</option>' +
    kur.map(function (k) { return '<option value="' + esc(k.id) + '"' + (Y.p.kurye === k.id ? ' selected' : '') + '>' + esc(k.ad) + (k.sahada ? ' (mesaide)' : '') + '</option>'; }).join('') + '</select>' +
    '<select id="pIlce" aria-label="İlçe"><option value="">Tüm ilçeler</option>' + Object.keys(ilceler).sort(function (a, b) { return a.localeCompare(b, 'tr'); }).map(function (x) {
      return '<option' + (Y.p.ilce === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>' +
    '<select id="pDonem" aria-label="Teslim edilen ve iptaller için dönem">' + donem.map(function (x) {
      return '<option value="' + x[0] + '"' + (Y.p.aralik === x[0] ? ' selected' : '') + '>Teslim / iptal: ' + x[1] + '</option>'; }).join('') + '</select></div>';
  h += '<div class="gorunum-sec"><button class="' + (Y.p.gorunum === 'liste' ? 'aktif' : '') + '" data-is="pGorunum" data-g="liste">' + IK.liste + ' Liste</button>' +
    '<button class="' + (Y.p.gorunum === 'mahalle' ? 'aktif' : '') + '" data-is="pGorunum" data-g="mahalle">' + IK.konum + ' Mahalle mahalle ata</button></div>';
  h += '<div id="pListe">' + paketListeHtml() + '</div>';
  return h;
}
function paketListeHtml() {
  if (Y.p.gorunum === 'mahalle') return mahalleHtml();
  var list = filtreliPaketler();
  if (!list.length) {
    var bos = !Y.p.veri.paketler.length;
    return '<div class="kart bos-mesaj">' + IK.paket + (bos ? '<b style="color:var(--yazi)">Henüz paket yok</b><p class="mt8">"Paket oluştur" ile tek tek ya da "Excel yükle" ile toplu ekleyebilirsin.</p>' : 'Bu filtrelere uyan paket yok.') + '</div>';
  }
  var secN = list.filter(function (p) { return Y.p.secili[p.id]; }).length;
  var h = '<div class="tumu-sec"><label><input type="checkbox" id="pTumu"' + (secN && secN === list.length ? ' checked' : '') + '> Listedeki ' + list.length + ' paketin tümünü seç</label></div>';
  list.slice(0, Y.p.goster).forEach(function (p) {
    var sec = !!Y.p.secili[p.id];
    h += '<div class="yp' + (sec ? ' secili' : '') + '" data-is="pDetay" data-id="' + esc(p.id) + '">' +
      '<label class="cb" data-is="pSecKap"><input type="checkbox" data-sec="' + esc(p.id) + '"' + (sec ? ' checked' : '') + ' aria-label="Seç"></label>' +
      '<div style="min-width:0"><div class="ad' + (p.ad ? '' : ' bos') + '">' + esc(p.ad || 'İsimsiz paket') + '</div>' +
      '<div class="s">' + esc([semt(p), p.adres].filter(function (x) { return x; }).join(' — ')) + '</div>' +
      '<div class="m"><span>' + esc(p.takip) + '</span><span>' + (p.kurye ? '<b>' + esc(p.kurye) + '</b>' : 'Atanmadı') + '</span><span>' +
      esc(p.durum === 'Teslim edildi' || p.durum === 'Teslim edilemedi' ? p.teslim : p.eklenme) + '</span></div></div>' +
      '<div class="sag">' + paketChip(p.durum) + '</div></div>';
  });
  if (list.length > Y.p.goster) h += '<button class="btn ikincil mt" data-is="pDahaFazla" style="max-width:320px">Daha fazla göster (' + (list.length - Y.p.goster) + ')</button>';
  return h;
}
function listeYenile() {
  var l = document.getElementById('pListe');
  if (l) { l.innerHTML = paketListeHtml(); yariSecimler(); }
  topluBarGuncelle();
}

/* ---------- Mahalle mahalle toplu atama ---------- */
/** Sunucudaki mahAnahtar_ ile birebir aynı: "YAKUPLU MAHALLESİ" = "Yakuplu Mah." */
function sade(s) {
  return String(s == null ? '' : s).replace(/İ/g, 'i').replace(/I/g, 'i').toLowerCase()
    .replace(/\u0307/g, '').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
function mahAnahtar(mah, ilce) { return sade(mah).replace(/\s*(mahallesi|mah)$/, '').trim() + '|' + sade(ilce); }
function mahalleAnahtar(p) { var k = mahAnahtar(p.mah, p.ilce); return k.charAt(0) === '|' ? '-' + k : k; }
function bolgeVar() { return Y.veri && Y.veri.surum >= 3; }
function bolgeKuryesi(k) {
  if (!Y.b.veri) return '';
  var x = Y.b.veri.mahalleler.filter(function (m) { return m.anahtar === k && m.kuryeId && !m.pasif; })[0];
  return x ? x.kuryeId : '';
}
function bolgelerYukle() {
  if (!bolgeVar() || Y.b.yukleniyor) return Promise.resolve();
  Y.b.yukleniyor = true; Y.b.hata = '';
  return api('bolgeler', token()).then(function (r) {
    Y.b.veri = r; Y.b.yukleniyor = false;
    if (Y.sekme === 'kuryeler' || (Y.sekme === 'paketler' && Y.p.gorunum === 'mahalle')) {
      var a = document.activeElement;
      if (a && a.closest && a.closest('#bListe, .b-ekle') && /INPUT|SELECT/.test(a.tagName)) return;
      ciz();
    }
  }).catch(function (e) { Y.b.yukleniyor = false; if (!hataIsle(e, false)) { Y.b.hata = hataMetni(e); if (Y.sekme === 'kuryeler') ciz(); } });
}
function mahalleGruplari() {
  var g = {}, sira = [];
  filtreliPaketler().forEach(function (p) {
    var k = mahalleAnahtar(p);
    if (!g[k]) {
      var ad = String(p.mah || '').trim().replace(/\s*(mahallesi|mah\.?)$/i, '');
      g[k] = { anahtar: k, ad: ad ? ad + ' Mah.' : 'Mahalle bilgisi yok', ilce: p.ilce || '', paketler: [] };
      sira.push(k);
    }
    g[k].paketler.push(p);
  });
  return sira.map(function (k) { return g[k]; }).sort(function (a, b) {
    return (a.ilce + a.ad).localeCompare(b.ilce + b.ad, 'tr');
  });
}
function planHafiza() { try { return JSON.parse(depo.al('bzg_mahalle_plan') || '{}'); } catch (e) { return {}; } }
function grupPlani(k) {
  if (Y.p.plan[k] !== undefined) return Y.p.plan[k];
  var bk = bolgeKuryesi(k);
  if (bk) return bk;
  var id = planHafiza()[k] || '';
  var kur = Y.veri.kuryeler.filter(function (x) { return x.id === id && x.durum !== 'Pasif'; })[0];
  return kur ? id : '';
}
function grupSecili(gr) { return gr.paketler.filter(function (p) { return Y.p.secili[p.id]; }); }
function gonderilecek(gr) {
  var sec = grupSecili(gr);
  return (sec.length ? sec : gr.paketler).filter(function (p) { return P_AKTIF.indexOf(p.durum) >= 0; });
}
function mahalleHtml() {
  if (bolgeVar() && !Y.b.veri && !Y.b.yukleniyor) setTimeout(bolgelerYukle, 0);
  var gruplar = mahalleGruplari();
  if (!gruplar.length) return '<div class="kart bos-mesaj">' + IK.paket + 'Bu filtrelere uyan paket yok.</div>';
  var toplam = 0, planli = 0, planliPaket = 0;
  gruplar.forEach(function (g) { toplam += g.paketler.length; if (grupPlani(g.anahtar)) { planli++; planliPaket += gonderilecek(g).length; } });
  var tumSecili = gruplar.every(function (g) { return grupSecili(g).length === g.paketler.length; });
  var h = '<div class="mahalle-ust"><label><input type="checkbox" id="mTumu"' + (tumSecili ? ' checked' : '') + '> Tümünü seç (' + gruplar.length + ' mahalle, ' + toplam + ' paket)</label>' +
    '<button class="btn kucuk" data-is="mTumunuGonder"' + (planli ? '' : ' disabled') + '>' + IK.kurye + ' Tümünü gönder' + (planli ? ' (' + planli + ' mahalle, ' + planliPaket + ' paket)' : '') + '</button></div>' +
    '<p class="not-kucuk" style="margin:0 0 12px">Her mahalle için kuryeyi seç, tek tek <b>Gönder</b>\'e bas ya da en üstten <b>Tümünü gönder</b>. Mahallenin içinden sadece bazı paketleri seçersen sadece onlar gönderilir. Seçtiğin kuryeler bir sonraki sefer için hatırlanır.</p>';
  var kurSec = Y.veri.kuryeler.filter(function (k) { return k.durum !== 'Pasif'; })
    .sort(function (a, b) { return (b.sahada - a.sahada) || a.ad.localeCompare(b.ad, 'tr'); });
  gruplar.forEach(function (g) {
    var sec = grupSecili(g).length, n = g.paketler.length;
    var depoda = g.paketler.filter(function (p) { return p.durum === 'Depoda'; }).length;
    var kuryeler = {};
    g.paketler.forEach(function (p) { if (p.kurye) kuryeler[p.kurye] = (kuryeler[p.kurye] || 0) + 1; });
    var ozet = [depoda ? depoda + ' depoda' : ''].concat(Object.keys(kuryeler).map(function (a) { return a.split(' ')[0] + ': ' + kuryeler[a]; })).filter(function (x) { return x; }).join(' · ');
    var plan = grupPlani(g.anahtar), acik = !!Y.p.acik[g.anahtar];
    var gon = gonderilecek(g).length;
    h += '<div class="mahalle-grup' + (sec ? ' secili' : '') + '">' +
      '<div class="mg-bas"><label class="cb"><input type="checkbox" data-grup="' + esc(g.anahtar) + '"' + (sec && sec === n ? ' checked' : '') + (sec && sec < n ? ' data-yari="1"' : '') + ' aria-label="Mahalleyi seç"></label>' +
      '<div class="mg-ad" data-is="mGrupAc" data-g="' + esc(g.anahtar) + '"><b>' + esc(g.ad) + (bolgeKuryesi(g.anahtar) ? ' <span class="chip c-onay" style="display:inline-block;vertical-align:2px">Bölge: ' + esc(kuryeAdi(bolgeKuryesi(g.anahtar)).split(' ')[0]) + '</span>' : '') + '</b><span>' + esc(g.ilce || 'İlçe yok') + ' · ' + n + ' paket' + (sec ? ' · ' + sec + ' seçili' : '') + '</span>' +
      (ozet ? '<small>' + esc(ozet) + '</small>' : '') + '</div>' +
      '<button class="ikon-btn" data-is="mGrupAc" data-g="' + esc(g.anahtar) + '" aria-label="Paketleri göster" style="transform:rotate(' + (acik ? '-90' : '90') + 'deg)">' + IK.ok + '</button></div>' +
      '<div class="mg-ata"><select data-plan="' + esc(g.anahtar) + '" aria-label="' + esc(g.ad) + ' için kurye"><option value="">Kurye seç…</option>' +
      kurSec.map(function (k) { return '<option value="' + esc(k.id) + '"' + (plan === k.id ? ' selected' : '') + '>' + esc(k.ad) + (k.sahada ? ' · mesaide' : '') + ' · elinde ' + (k.elde || 0) + '</option>'; }).join('') +
      '</select><button class="btn kucuk" data-is="mGonder" data-g="' + esc(g.anahtar) + '"' + (plan && gon ? '' : ' disabled') + '>' + gon + ' paketi gönder</button></div>';
    if (acik) {
      h += '<div class="mg-liste">' + g.paketler.map(function (p) {
        var s2 = !!Y.p.secili[p.id];
        return '<div class="yp' + (s2 ? ' secili' : '') + '" data-is="pDetay" data-id="' + esc(p.id) + '">' +
          '<label class="cb" data-is="pSecKap"><input type="checkbox" data-sec="' + esc(p.id) + '"' + (s2 ? ' checked' : '') + ' aria-label="Seç"></label>' +
          '<div style="min-width:0"><div class="ad' + (p.ad ? '' : ' bos') + '">' + esc(p.ad || 'İsimsiz paket') + '</div><div class="s">' + esc(p.adres) + '</div>' +
          '<div class="m"><span>' + esc(p.takip) + '</span><span>' + (p.kurye ? '<b>' + esc(p.kurye) + '</b>' : 'Atanmadı') + '</span></div></div>' +
          '<div class="sag">' + paketChip(p.durum) + '</div></div>';
      }).join('') + '</div>';
    }
    h += '</div>';
  });
  return h;
}
function yariSecimler() {
  document.querySelectorAll('input[data-yari="1"]').forEach(function (c) { c.indeterminate = true; });
}
function grupBul(k) { return mahalleGruplari().filter(function (g) { return g.anahtar === k; })[0]; }
function planKaydet(k, id) {
  Y.p.plan[k] = id;
  var h = planHafiza();
  if (id) h[k] = id; else delete h[k];
  depo.koy('bzg_mahalle_plan', JSON.stringify(h));
}
function grupGonder(k, btn) {
  var g = grupBul(k), kid = grupPlani(k);
  if (!g || !kid) return;
  var idler = gonderilecek(g).map(function (p) { return p.id; });
  if (!idler.length) { bildir('Gönderilecek paket yok.'); return; }
  var bitti = mesgul(btn, 'Gönderiliyor…');
  api('paketAta', token(), idler, kid).then(function (r) {
    idler.forEach(function (id) { delete Y.p.secili[id]; });
    bildir(g.ad + ': ' + r.adet + ' paket gönderildi → ' + kuryeAdi(kid) + (r.atlanan ? ' (' + r.atlanan + ' paket zaten bu kuryedeydi)' : ''));
    paketlerYukle(); yukle(true);
  }).catch(function (e) { bitti(); if (!hataIsle(e, false)) bildir(hataMetni(e)); });
}
function tumunuGonderModal() {
  var plan = {}, satirlar = [];
  mahalleGruplari().forEach(function (g) {
    var kid = grupPlani(g.anahtar); if (!kid) return;
    var ids = gonderilecek(g).map(function (p) { return p.id; }); if (!ids.length) return;
    (plan[kid] = plan[kid] || []).push.apply(plan[kid], ids);
    satirlar.push('<div class="satir"><div class="sol"><b>' + esc(g.ad) + '</b><span>' + esc(g.ilce) + '</span></div><div class="sag">' + ids.length + ' paket → ' + esc(kuryeAdi(kid)) + '</div></div>');
  });
  var kids = Object.keys(plan);
  if (!kids.length) { bildir('Önce mahallelere kurye seç.'); return; }
  var top = kids.reduce(function (t, k) { return t + plan[k].length; }, 0);
  modalAc('<h2 style="padding-right:44px">Tümünü gönder</h2><p class="soluk">' + satirlar.length + ' mahalle, ' + top + ' paket, ' + kids.length + ' kurye</p>' +
    '<div class="kart" style="padding:4px 14px;max-height:44vh;overflow:auto">' + satirlar.join('') + '</div>' +
    '<button class="btn mt" id="mTumGonder">' + top + ' paketi gönder</button><button class="btn ikincil mt8" data-is="kapat">Vazgeç</button><div id="mHata"></div>', { odak: false });
  document.getElementById('mTumGonder').addEventListener('click', function () {
    var b = this, bitti = mesgul(b, 'Gönderiliyor…'), i = 0, adet = 0, atlanan = 0;
    function sonraki() {
      if (i >= kids.length) return Promise.resolve();
      var k = kids[i++];
      b.innerHTML = '<span class="donuyor"></span> ' + esc(kuryeAdi(k)) + ' (' + i + '/' + kids.length + ')';
      return api('paketAta', token(), plan[k], k).then(function (r) { adet += r.adet; atlanan += r.atlanan; return sonraki(); });
    }
    sonraki().then(function () {
      modalKapat(); Y.p.secili = {};
      bildir(adet + ' paket ' + kids.length + ' kuryeye gönderildi' + (atlanan ? ' (' + atlanan + ' paket zaten ilgili kuryedeydi)' : ''));
      paketlerYukle(); yukle(true);
    }).catch(function (e) { bitti(); hataIsle(e, document.getElementById('mHata')); paketlerYukle(); });
  });
}

function secilenler() { return Object.keys(Y.p.secili).filter(function (id) { return Y.p.secili[id]; }); }
function topluBarGuncelle() {
  var eski = document.getElementById('topluBar');
  var n = Y.sekme === 'paketler' ? secilenler().length : 0;
  document.body.classList.toggle('secim-var', n > 0);
  if (!n) { if (eski) eski.remove(); return; }
  var h = '<b>' + n + ' paket seçildi</b><button class="btn kucuk" data-is="tAta">Kuryeye ata</button>' +
    '<button class="btn ikincil kucuk" data-is="tDepo">Depoya al</button><button class="btn ikincil kucuk" data-is="tSil">Sil</button>' +
    '<button class="btn ikincil kucuk" data-is="tTemizle" aria-label="Seçimi kaldır">' + IK.x + '</button>';
  if (eski) { eski.innerHTML = h; return; }
  var d = document.createElement('div'); d.id = 'topluBar'; d.className = 'toplu-bar'; d.innerHTML = h;
  document.body.appendChild(d);
}

function kuryeSecOtoHtml(secili, bosEtiket) {
  var oto = bolgeVar() ? '<option value="__oto"' + (secili === '__oto' ? ' selected' : '') + '>Otomatik: mahalle bölgesine göre</option>' : '';
  return oto + kuryeSecHtml(secili === '__oto' ? null : secili, bosEtiket);
}
function kuryeSecHtml(seciliId, bosEtiket) {
  var kur = Y.veri.kuryeler.filter(function (k) { return k.durum !== 'Pasif'; })
    .sort(function (a, b) { return (b.sahada - a.sahada) || a.ad.localeCompare(b.ad, 'tr'); });
  return (bosEtiket ? '<option value=""' + (seciliId === '' ? ' selected' : '') + '>' + esc(bosEtiket) + '</option>' : '') + kur.map(function (k) {
    return '<option value="' + esc(k.id) + '"' + (seciliId === k.id ? ' selected' : '') + '>' + esc(k.ad) + (k.sahada ? ' · mesaide' : '') + ' · elinde ' + (k.elde || 0) + '</option>';
  }).join('');
}
function ataModal(idler) {
  var kur = Y.veri.kuryeler.filter(function (k) { return k.durum !== 'Pasif'; })
    .sort(function (a, b) { return (b.sahada - a.sahada) || a.ad.localeCompare(b.ad, 'tr'); });
  if (!kur.length) { modalAc('<h2>Kurye yok</h2><p class="soluk">Henüz kayıtlı aktif kurye yok. Kuryeler kendi telefonlarından kayıt olur.</p>'); return; }
  modalAc('<h2 style="padding-right:44px">' + idler.length + ' paketi kuryeye ata</h2><p class="soluk">Teslim edilmiş ve iptal paketler atlanır.</p>' +
    '<div class="liste-secenek mt">' + kur.map(function (k) {
      return '<label><input type="radio" name="ataK" value="' + esc(k.id) + '"><span style="flex:1">' + esc(k.ad) + '<br><small class="soluk" style="font-weight:500">' + esc(k.arac) + ' · elinde ' + (k.elde || 0) + ' paket</small></span>' +
        (k.sahada ? '<span class="chip c-acik">Mesaide</span>' : '') + '</label>';
    }).join('') + '</div><button class="btn mt" id="mAta">Ata</button><div id="mHata"></div>', { alt: true });
  document.getElementById('mAta').addEventListener('click', function () {
    var s = document.querySelector('input[name=ataK]:checked');
    if (!s) { hataGoster(document.getElementById('mHata'), 'Bir kurye seçin.'); return; }
    var bitti = mesgul(this, 'Atanıyor…');
    api('paketAta', token(), idler, s.value).then(function (r) {
      modalKapat(); Y.p.secili = {};
      bildir(r.adet + ' paket ' + kuryeAdi(s.value) + ' adlı kuryeye atandı' + (r.atlanan ? ' (' + r.atlanan + ' atlandı)' : ''));
      paketlerYukle(); yukle(true);
    }).catch(function (e) { bitti(); hataIsle(e, document.getElementById('mHata')); });
  });
}

/* ---------- Paket formu (oluştur / düzenle) ---------- */
function paketFormHtml(p, olustur) {
  p = p || {};
  function al(id, et, deger, tip, ek) {
    return '<div class="' + (ek || '') + '"><label for="' + id + '">' + et + '</label>' +
      (tip === 'textarea' ? '<textarea id="' + id + '" rows="2">' + esc(deger) + '</textarea>' : '<input id="' + id + '" ' + (tip || '') + ' value="' + esc(deger) + '" autocomplete="off">') + '</div>';
  }
  return '<div class="form-izgara">' +
    al('fAd', 'Müşteri adı soyadı *', p.ad || '', '', 'tam') +
    al('fTel', 'Telefon', p.tel || '', 'type="tel" inputmode="tel" placeholder="05XX XXX XX XX"') +
    al('fTakip', 'Takip / barkod no' + (olustur ? ' <span class="soluk">(boşsa otomatik)</span>' : ''), p.takip || '', '') +
    al('fAdres', 'Açık adres *', p.adres || '', 'textarea', 'tam') +
    al('fMah', 'Mahalle', p.mah || '', '') +
    al('fIlce', 'İlçe', p.ilce || '', '') +
    al('fIl', 'İl', p.il === undefined ? 'İstanbul' : p.il, '') +
    al('fNot', 'Not <span class="soluk">(kuryeye görünür)</span>', p.not || '', '') +
    '</div>';
}
function formOku() {
  function v(id) { var e = document.getElementById(id); return e ? e.value : ''; }
  return { ad: v('fAd'), tel: v('fTel'), takip: v('fTakip'), adres: v('fAdres'), mah: v('fMah'), ilce: v('fIlce'), il: v('fIl'), not: v('fNot') };
}
function olusturModal(mesaj) {
  var sonKurye = depo.al('bzg_son_kurye');
  if (sonKurye === null) sonKurye = bolgeVar() ? '__oto' : '';
  if (sonKurye === '__oto' && !bolgeVar()) sonKurye = '';
  var sonIl = depo.al('bzg_son_il');
  modalAc('<h2 style="padding-right:44px">Paket oluştur</h2>' + (mesaj ? '<div class="bilgi-bant">' + esc(mesaj) + '</div>' : '') +
    '<form id="fOlustur">' + paketFormHtml({ il: sonIl === null ? undefined : sonIl }, true) +
    '<label for="fAtaKurye">Kuryeye ata</label><select id="fAtaKurye">' + kuryeSecOtoHtml(sonKurye, 'Atama yapma (depoda kalsın)') + '</select>' +
    '<button class="btn mt" type="submit">Paketi oluştur</button><div id="mHata"></div></form>', { genis: true });
  document.getElementById('fOlustur').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = formOku(), secim = document.getElementById('fAtaKurye').value;
    var kid = secim === '__oto' ? '' : secim;
    var bitti = mesgul(e.target.querySelector('button[type=submit]'), 'Oluşturuluyor…');
    api('paketOlustur', token(), f, kid, secim === '__oto').then(function (r) {
      depo.koy('bzg_son_kurye', secim); depo.koy('bzg_son_il', f.il);
      Y.p.veri = null; paketlerYukle(); yukle(true);
      var kime = kid ? ' → ' + kuryeAdi(kid) : (r.otomatik ? ' → ' + r.otomatik + ' (bölgeden otomatik)' : (secim === '__oto' ? ' (bu mahallenin bölgesi yok, depoda)' : ''));
      olusturModal('Paket oluşturuldu: ' + (r.paket.ad || r.paket.takip) + kime + '. Yenisini girebilirsin.');
      var ilk = document.getElementById('fAd'); if (ilk) ilk.focus();
    }).catch(function (er) { bitti(); hataIsle(er, document.getElementById('mHata')); });
  });
}

function detayAc(id) {
  var p = paketBul(id);
  if (!p) {
    if (!Y.p.veri) { paketlerYukle().then(function () { if (paketBul(id)) detayAc(id); }); return; }
    bildir('Paket bulunamadı.'); return;
  }
  var link = p.kod ? takipLinki(p.kod) : '';
  var wa = link && p.tel ? waLink(p.tel, 'Merhaba ' + String(p.ad || '').split(' ')[0] + ', BZG ile gelen paketinizi buradan takip edebilirsiniz: ' + link) : '';
  var aktif = P_AKTIF.indexOf(p.durum) >= 0;
  var h = '<div style="padding-right:44px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px">' + paketChip(p.durum) +
    '<span class="soluk">' + esc(p.takip) + '</span></div><h2 style="font-size:21px;margin:0">' + esc(p.ad || 'İsimsiz paket') + '</h2></div>';
  h += '<div class="bilgi-izgara">' +
    '<div><span>KURYE</span>' + (p.kurye ? esc(p.kurye) : 'Atanmadı') + '</div>' +
    '<div><span>EKLENME</span>' + esc(p.eklenme) + '<br><small class="soluk">' + esc(p.ekleyen) + '</small></div>' +
    (p.durum === 'Teslim edildi' ? '<div><span>TESLİM</span>' + esc(p.teslim) + '<br><small class="soluk">' + esc(p.alan) + '</small></div>' : '') +
    (p.durum === 'Teslim edilemedi' ? '<div><span>TESLİM EDİLEMEDİ</span>' + esc(p.teslim) + '<br><small class="soluk">' + esc(p.sebep) + '</small></div>' : '') +
    (p.durum === 'Teslim edildi' && p.sebep ? '<div><span>KURYE NOTU</span>' + esc(p.sebep.replace(/^Not: /, '')) + '</div>' : '') +
    '</div>';
  var ekDug = [];
  if (p.foto) ekDug.push('<button class="btn ikincil kucuk" data-is="fotoGoster" data-u="' + esc(p.foto) + '" data-ad="' + esc(p.ad) + '">' + IK.kamera + ' Teslim fotoğrafı</button>');
  if (p.konum) ekDug.push('<a class="btn ikincil kucuk" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.konum) + '">' + IK.konum + ' Teslim konumu</a>');
  if (p.adres) ekDug.push('<a class="btn ikincil kucuk" target="_blank" rel="noopener" href="' + esc(haritaLink(p)) + '">' + IK.harita + ' Adres haritada</a>');
  if (telLink(p.tel)) ekDug.push('<a class="btn ikincil kucuk" href="' + esc(telLink(p.tel)) + '">' + IK.tel + ' Müşteriyi ara</a>');
  if (ekDug.length) h += '<div class="filtre">' + ekDug.join('') + '</div>';
  if (link) {
    h += '<label for="dLink">Müşteri takip linki</label><div class="link-kutu"><input id="dLink" readonly value="' + esc(link) + '">' +
      '<button class="btn ikincil kucuk" data-is="kopyala" data-hedef="dLink">' + IK.kopya + '</button>' +
      (wa ? '<a class="btn ikincil kucuk" target="_blank" rel="noopener" href="' + esc(wa) + '">' + IK.whatsapp + '</a>' : '') + '</div>';
  }
  if (aktif) {
    h += '<div class="filtre mt"><button class="btn kucuk" data-is="dAta" data-id="' + esc(p.id) + '">' + (p.kuryeId ? 'Kuryeyi değiştir' : 'Kuryeye ata') + '</button>' +
      (p.durum !== 'Depoda' ? '<button class="btn ikincil kucuk" data-is="dDepo" data-id="' + esc(p.id) + '">Depoya al</button>' : '') +
      '<button class="btn ikincil kucuk" data-is="dIptal" data-id="' + esc(p.id) + '">İptal et</button>' +
      '<button class="btn kirmizi-cizgi kucuk" data-is="dSil" data-id="' + esc(p.id) + '">' + IK.cop + ' Sil</button></div>';
  } else if (p.durum === 'İptal') {
    h += '<div class="filtre mt"><button class="btn ikincil kucuk" data-is="dDepo" data-id="' + esc(p.id) + '">İptali geri al (depoya)</button>' +
      '<button class="btn kirmizi-cizgi kucuk" data-is="dSil" data-id="' + esc(p.id) + '">' + IK.cop + ' Sil</button></div>';
  } else if (p.durum === 'Teslim edildi' && Y.veri && Y.veri.surum >= 6) {
    h += '<div class="filtre mt"><button class="btn kirmizi-cizgi kucuk" data-is="dSil" data-id="' + esc(p.id) + '" data-teslim="1">' + IK.cop + ' Sil</button></div>';
  }
  h += '<details class="kart mt" style="padding:14px 16px"' + (p.durum === 'Depoda' && !p.adres ? ' open' : '') + '><summary style="font-weight:700;cursor:pointer">' + IK.kalem.replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-2px"') + ' Bilgileri düzenle</summary>' +
    '<form id="fDuzenle">' + paketFormHtml(p) + '<button class="btn mt" type="submit">Kaydet</button><div id="dHata"></div></form></details>';
  if (p.gecmis && p.gecmis.length) {
    h += '<h3 class="mt">Geçmiş</h3><ul class="zaman-cizgisi">' + p.gecmis.slice().reverse().map(function (g) {
      return '<li>' + esc(g.metin) + '<small>' + esc(g.zaman) + '</small></li>';
    }).join('') + '</ul>';
  }
  modalAc(h, { genis: true, odak: false });
  document.getElementById('fDuzenle').addEventListener('submit', function (e) {
    e.preventDefault();
    var bitti = mesgul(e.target.querySelector('button[type=submit]'), 'Kaydediliyor…');
    api('paketGuncelle', token(), p.id, formOku()).then(function (r) {
      paketDegisti(r.paket); bildir('Paket güncellendi'); detayAc(p.id);
    }).catch(function (er) { bitti(); hataIsle(er, document.getElementById('dHata')); });
  });
}
function paketDegisti(p) {
  if (!Y.p.veri) return;
  Y.p.veri.paketler = Y.p.veri.paketler.map(function (x) { return x.id === p.id ? p : x; });
  if (Y.sekme === 'paketler') listeYenile();
}
/* ---------- Silme ---------- */
function silNotu() {
  return Y.veri && Y.veri.surum >= 6 ? '<br><span class="soluk" style="font-size:14px;font-weight:400">Mesaisi hâlâ açık kuryelerin bugünkü teslimleri silinmez (ücretleri onlardan hesaplanıyor). Kapanmış mesailerin kazancı değişmez.</span>' : '';
}
function silSonuc(r) {
  if (!r.adet && r.atlanan) return 'Silinmedi: kuryenin mesaisi hâlâ açık. Mesai bitince silebilirsin.';
  return r.adet + ' paket silindi' + (r.atlanan ? ' · ' + r.atlanan + ' teslim, mesai açık olduğu için atlandı' : '');
}
var TS = { secim: '', sayilar: null };
function topluSilModal() {
  TS = { secim: '', sayilar: null };
  modalAc('<h2 style="padding-right:44px">Toplu sil</h2><div id="tsIc"><p class="soluk">Paketler sayılıyor…</p></div>', {});
  api('paketTopluSil', token(), '', true).then(function (r) { TS.sayilar = r.sayilar; topluSilCiz(); })
    .catch(function (e) { var el = document.getElementById('tsIc'); if (el) hataIsle(e, el); });
}
function topluSilCiz() {
  var el = document.getElementById('tsIc'); if (!el || !TS.sayilar) return;
  var n = TS.sayilar, sec = [['teslim', 'Teslim edilenler'], ['iptal', 'İptal edilenler'], ['depo', 'Depodakiler'], ['hepsi', 'Tüm paketler']];
  var h = '<p class="soluk" style="margin-top:0">Hangi paketler silinsin? Bu işlem geri alınamaz.</p><div class="liste-secenek">' + sec.map(function (x) {
    return '<label' + (n[x[0]] ? '' : ' class="pasif"') + '><input type="radio" name="tsTur" value="' + x[0] + '"' + (TS.secim === x[0] ? ' checked' : '') + (n[x[0]] ? '' : ' disabled') + '>' +
      '<span style="flex:1">' + x[1] + '</span><b>' + n[x[0]] + '</b></label>';
  }).join('') + '</div>';
  if (n.korunan) h += '<p class="not-kucuk">Mesaisi hâlâ açık kuryelerin bugünkü <b>' + n.korunan + '</b> teslimi korunuyor (ücretleri onlardan hesaplanıyor). Mesai bitince silinebilir.</p>';
  h += '<p class="not-kucuk">Kapanmış mesailerin kazanç ve ödeme kayıtları değişmez. Mahalle bölgeleri silinmez.</p>';
  if (TS.secim === 'hepsi') h += '<label for="tsOnay">Onaylamak için <b>SİL</b> yaz</label><input id="tsOnay" autocomplete="off" autocapitalize="characters" placeholder="SİL">';
  var adet = TS.secim ? n[TS.secim] : 0;
  h += '<button class="btn kirmizi mt" data-is="tsSil"' + (adet ? '' : ' disabled') + '>' + IK.cop + ' ' + (adet ? adet + ' paketi sil' : 'Sil') + '</button>' +
    '<button class="btn ikincil mt8" data-is="kapat">Vazgeç</button><div id="tsHata"></div>';
  el.innerHTML = h;
}
function topluSilGonder(btn) {
  var tur = TS.secim; if (!tur) return;
  if (tur === 'hepsi') {
    var v = (document.getElementById('tsOnay') || {}).value || '';
    if (!/^s[iıİI]l$/i.test(v.trim())) { var e = document.getElementById('tsHata'); e.innerHTML = '<div class="hata-mesaj">Onaylamak için kutuya SİL yaz.</div>'; return; }
  }
  var bitti = mesgul(btn, 'Siliniyor…');
  api('paketTopluSil', token(), tur).then(function (r) {
    modalKapat(); Y.p.secili = {};
    bildir(r.adet + ' paket silindi' + (r.korunan ? ' · ' + r.korunan + ' teslim, mesai açık olduğu için kaldı' : ''));
    paketlerYukle(); yukle(true);
  }).catch(function (e) { bitti(); hataIsle(e, document.getElementById('tsHata')); });
}

function paketIslem(onayMetni, dugme, fn, mesaj) {
  modalAc('<p style="font-size:16px;font-weight:600;padding-right:44px">' + onayMetni + '</p><button class="btn mt" id="mEvet">' + esc(dugme) + '</button>' +
    '<button class="btn ikincil mt8" data-is="kapat">Vazgeç</button><div id="mHata"></div>', { alt: false });
  document.getElementById('mEvet').addEventListener('click', function () {
    var bitti = mesgul(this, 'İşleniyor…');
    fn().then(function (r) {
      modalKapat(); Y.p.secili = {}; bildir(typeof mesaj === 'function' ? mesaj(r) : mesaj);
      paketlerYukle(); yukle(true);
    }).catch(function (e) { bitti(); hataIsle(e, document.getElementById('mHata')); });
  });
}

/* ---------- Excel yükleme ---------- */
var EX = { dosya: '', satirlar: [], baslik: [], basSatir: 0, eslesme: {} };
var ALANLAR = [['takip', 'Takip / barkod no'], ['ad', 'Müşteri adı *'], ['tel', 'Telefon'], ['adres', 'Adres *'], ['mah', 'Mahalle'], ['ilce', 'İlçe'], ['il', 'İl'], ['not', 'Not']];
var ANAHTAR = {
  takip: ['takip no', 'takip numarasi', 'takip kodu', 'takip', 'barkod no', 'barkod', 'barcode', 'gonderi no', 'gonderi kodu', 'gonderi', 'kargo no', 'kargo takip no', 'siparis no', 'siparis numarasi', 'tracking', 'awb', 'irsaliye no', 'referans no'],
  ad: ['alici adi soyadi', 'alici ad soyad', 'alici adi', 'alici', 'musteri adi soyadi', 'musteri adi', 'musteri', 'ad soyad', 'adi soyadi', 'isim soyisim', 'isim', 'ad', 'name', 'receiver'],
  tel: ['alici telefon', 'alici tel', 'telefon no', 'telefon numarasi', 'telefon', 'tel', 'gsm', 'cep telefonu', 'cep', 'phone', 'mobile'],
  adres: ['alici adresi', 'alici adres', 'teslimat adresi', 'acik adres', 'adres', 'address'],
  mah: ['mahalle', 'mah', 'semt'],
  ilce: ['ilce', 'district', 'bolge'],
  il: ['il', 'sehir', 'city', 'province'],
  not: ['teslimat notu', 'not', 'aciklama', 'note']
};
function normal(s) {
  return String(s == null ? '' : s).toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
function hucre(v) {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isInteger(v) ? v.toLocaleString('fullwide', { useGrouping: false }) : String(v);
  return String(v).trim();
}
function sutunTahmin(baslik) {
  var es = {}, kullanilan = {};
  var nb = baslik.map(normal);
  ['adres', 'tel', 'mah', 'ilce', 'il', 'takip', 'ad', 'not'].forEach(function (alan) {
    var en = -1, puan = 0;
    nb.forEach(function (b, i) {
      if (kullanilan[i] || !b) return;
      ANAHTAR[alan].forEach(function (k, sira) {
        var p = 0;
        if (b === k) p = 100 - sira;
        else if (k.length >= 4 && (b.indexOf(k) === 0 || b.indexOf(' ' + k) >= 0)) p = 50 - sira;
        if (p > puan) { puan = p; en = i; }
      });
    });
    if (en >= 0) { es[alan] = en; kullanilan[en] = true; }
  });
  return es;
}
function basliksatiriBul(rows) {
  var en = 0, puan = -1;
  rows.slice(0, 10).forEach(function (r, i) {
    var p = Object.keys(sutunTahmin(r.map(hucre))).length;
    if (p > puan) { puan = p; en = i; }
  });
  return en;
}
function mahCikar(adres) {
  var m = String(adres || '').match(/((?:[^\s,.\/]+\s){0,2}[^\s,.\/]+)\s+(?:mahallesi|mah)(?=[\s.,\/]|$)/i);
  return m ? m[1].trim() : '';
}
function ilceIlCikar(adres) {
  var m = String(adres || '').match(/([^\s,\/]+)\s*\/\s*([^\s,\/]+)\s*$/);
  return m ? { ilce: m[1], il: m[2] } : null;
}
function exSatirlar() {
  var es = EX.eslesme, cik = document.getElementById('exCikar');
  var otomatik = cik ? cik.checked : true;
  return EX.satirlar.slice(EX.basSatir + 1).map(function (r) {
    var o = {};
    ALANLAR.forEach(function (a) { var i = es[a[0]]; o[a[0]] = (i === undefined || i === '' || i === null) ? '' : hucre(r[i]); });
    if (otomatik) {
      if (!o.mah && o.adres) o.mah = mahCikar(o.adres);
      if ((!o.ilce || !o.il) && o.adres) { var x = ilceIlCikar(o.adres); if (x) { if (!o.ilce) o.ilce = x.ilce; if (!o.il) o.il = x.il; } }
    }
    return o;
  }).filter(function (o) { return o.takip || o.ad || o.adres; });
}
function excelModal() {
  modalAc('<h2 style="padding-right:44px">Excel\'den paket yükle</h2>' +
    '<p class="soluk">Müşteri adı, telefon, adres, mahalle, ilçe ve takip / barkod numarası sütunları olan bir Excel (.xlsx, .xls) ya da CSV dosyası seç. Sütunları otomatik tanırım, istersen sen düzeltirsin.</p>' +
    '<div class="dosya-sec mt" data-is="exSec" role="button">' + IK.dosya + '<b>Dosya seç</b><span class="soluk">.xlsx · .xls · .csv</span></div>' +
    '<p class="not-kucuk">Aynı takip numarasıyla daha önce eklenmiş (ya da kuryenin barkodla okuttuğu) paketler tekrar eklenmez, eksik bilgileri tamamlanır.</p>' +
    '<button class="metin-btn" data-is="exOrnek">Örnek Excel dosyasını indir</button><div id="exHata"></div>', { genis: true, odak: false });
}
function xlsxYukle() { return betikYukle('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'); }
function excelOku(file) {
  var el = document.getElementById('modalIc');
  if (el) el.querySelector('.dosya-sec').innerHTML = '<span class="donuyor"></span><b>Okunuyor…</b>';
  Promise.all([xlsxYukle(), file.arrayBuffer()]).then(function (x) {
    var wb = XLSX.read(x[1], { type: 'array' });
    var ws = wb.Sheets[wb.SheetNames[0]];
    var rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
    if (!rows.length) throw new Error('Dosyada satır bulunamadı.');
    EX.dosya = file.name; EX.satirlar = rows; EX.basSatir = basliksatiriBul(rows);
    EX.baslik = rows[EX.basSatir].map(hucre);
    EX.eslesme = sutunTahmin(EX.baslik);
    eslestirmeCiz();
  }).catch(function (e) { excelModal(); hataGoster(document.getElementById('exHata'), e.message ? e : 'Dosya okunamadı.'); });
}
function eslestirmeCiz() {
  var secenek = function (alan) {
    var s = EX.eslesme[alan];
    return '<option value="">— yok —</option>' + EX.baslik.map(function (b, i) {
      return '<option value="' + i + '"' + (s === i ? ' selected' : '') + '>' + esc(b || ('Sütun ' + (i + 1))) + '</option>';
    }).join('');
  };
  var satirlar = exSatirlar();
  var eksik = !(EX.eslesme.ad !== undefined || EX.eslesme.takip !== undefined) || EX.eslesme.adres === undefined;
  var h = '<h2 style="padding-right:44px">Sütunları kontrol et</h2><p class="soluk">' + esc(EX.dosya) + ' · ' + sayiF(satirlar.length) + ' paket bulundu (' + (EX.basSatir + 1) + '. satır başlık)</p>' +
    '<div class="eslestir mt">' + ALANLAR.map(function (a) {
      return '<div><label for="es_' + a[0] + '">' + esc(a[1]) + '</label><select id="es_' + a[0] + '" data-es="' + a[0] + '">' + secenek(a[0]) + '</select></div>';
    }).join('') + '</div>' +
    '<label style="display:flex;gap:10px;align-items:center;font-weight:600;margin-top:14px"><input type="checkbox" id="exCikar" checked> Mahalle / ilçe sütunu yoksa adresten çıkar</label>';
  if (eksik) h += '<div class="uyari-bant mt">Adres ve müşteri adı (ya da takip no) sütunlarını seçmelisin.</div>';
  h += '<div class="onizleme"><table><thead><tr>' + ALANLAR.map(function (a) { return '<th>' + esc(a[1].replace(' *', '')) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    satirlar.slice(0, 5).map(function (o) { return '<tr>' + ALANLAR.map(function (a) { return '<td>' + esc(String(o[a[0]]).slice(0, 40)) + '</td>'; }).join('') + '</tr>'; }).join('') +
    '</tbody></table></div><p class="not-kucuk">İlk 5 satır gösteriliyor.</p>' +
    '<label for="exKurye">Yükledikten sonra kuryeye ata</label><select id="exKurye">' + kuryeSecOtoHtml(bolgeVar() ? '__oto' : '', 'Atama yapma (depoda kalsın)') + '</select>' +
    '<button class="btn mt" data-is="exYukle"' + (eksik || !satirlar.length ? ' disabled' : '') + '>' + sayiF(satirlar.length) + ' paketi yükle</button>' +
    '<button class="btn ikincil mt8" data-is="pExcel">Başka dosya seç</button><div id="exHata"></div>';
  modalAc(h, { genis: true, odak: false });
}
function excelGonder(btn) {
  var satirlar = exSatirlar(), secim = document.getElementById('exKurye').value;
  var kid = secim === '__oto' ? '' : secim, oto = secim === '__oto';
  var parca = 300, toplam = { eklenen: 0, guncellenen: 0, atlanan: 0, tekrar: 0, otomatik: 0 }, dagilim = {};
  btn.disabled = true;
  var ic = document.getElementById('modalIc');
  ic.innerHTML = '<h2>Yükleniyor…</h2><div class="ilerleme"><i id="exBar"></i></div><p class="soluk" id="exDurum">0 / ' + sayiF(satirlar.length) + '</p>';
  var i = 0;
  function sonraki() {
    if (i >= satirlar.length) return Promise.resolve();
    var dilim = satirlar.slice(i, i + parca);
    return api('paketEkleToplu', token(), dilim, kid, oto).then(function (r) {
      Object.keys(toplam).forEach(function (k) { toplam[k] += r[k] || 0; });
      Object.keys(r.dagilim || {}).forEach(function (a) { dagilim[a] = (dagilim[a] || 0) + r.dagilim[a]; });
      i += dilim.length;
      var bar = document.getElementById('exBar'), d = document.getElementById('exDurum');
      if (bar) bar.style.width = Math.round(i / satirlar.length * 100) + '%';
      if (d) d.textContent = sayiF(i) + ' / ' + sayiF(satirlar.length);
      return sonraki();
    });
  }
  sonraki().then(function () {
    Y.p.veri = null; paketlerYukle(); yukle(true);
    modalAc('<h2>Yükleme tamamlandı</h2><div class="istat mt"><div class="kutu ana"><div class="e">YENİ PAKET</div><div class="d">' + sayiF(toplam.eklenen) + '</div></div>' +
      '<div class="kutu"><div class="e">BİLGİSİ TAMAMLANAN</div><div class="d">' + sayiF(toplam.guncellenen) + '</div></div></div>' +
      (toplam.tekrar ? '<p class="soluk">' + toplam.tekrar + ' satır zaten kayıtlı olduğu için atlandı.</p>' : '') +
      (kid ? '<p class="soluk">Yeni paketler ' + esc(kuryeAdi(kid)) + ' adlı kuryeye atandı.</p>' :
        oto ? '<div class="kart mt" style="padding:6px 14px"><h3 style="margin:8px 0">Bölgeye göre otomatik atanan: ' + sayiF(toplam.otomatik) + '</h3>' +
          Object.keys(dagilim).map(function (a) { return '<div class="satir"><div class="sol"><b>' + esc(a) + '</b></div><div class="sag">' + dagilim[a] + ' paket</div></div>'; }).join('') + '</div>' +
          ((toplam.eklenen + toplam.guncellenen) > toplam.otomatik ? '<p class="soluk">Bölgesi tanımlı olmayan mahallelerin paketleri depoda. Kuryeler → Bölgeler\'den mahallelere kurye seçebilirsin.</p>' : '') :
        '<p class="soluk">Paketler depoda. Listeden seçip kuryelere atayabilirsin.</p>') +
      '<button class="btn mt" data-is="kapat">Tamam</button>', { odak: false });
  }).catch(function (e) {
    if (hataIsle(e, false)) return;
    modalAc('<h2>Yükleme yarıda kaldı</h2><p>' + sayiF(i) + ' / ' + sayiF(satirlar.length) + ' satır yüklendi.</p><div class="hata-mesaj">' + esc(hataMetni(e)) + '</div>' +
      '<p class="not-kucuk">Aynı dosyayı tekrar yüklersen yüklenmiş olanlar tekrar eklenmez.</p><button class="btn mt" data-is="kapat">Kapat</button>', { odak: false });
    Y.p.veri = null; paketlerYukle();
  });
}
function ornekExcel() {
  xlsxYukle().then(function () {
    var ws = XLSX.utils.aoa_to_sheet([
      ['Takip No', 'Alıcı Adı Soyadı', 'Telefon', 'Adres', 'Mahalle', 'İlçe', 'İl', 'Not'],
      ['TR100001', 'Ayşe Yılmaz', '05321234567', 'Atatürk Cad. No:12 D:3', 'Yakuplu', 'Beylikdüzü', 'İstanbul', 'Kapıcıya bırakılabilir'],
      ['TR100002', 'Mehmet Demir', '05331234567', 'Gül Sok. No:5', 'Merkez', 'Esenyurt', 'İstanbul', '']
    ]);
    ws['!cols'] = [{ wch: 12 }, { wch: 20 }, { wch: 14 }, { wch: 32 }, { wch: 14 }, { wch: 14 }, { wch: 10 }, { wch: 24 }];
    var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Paketler');
    XLSX.writeFile(wb, 'BZG-paket-ornek.xlsx');
  }).catch(function (e) { bildir(hataMetni(e)); });
}

/* ================================================================= */
/* Mesailer / Kuryeler / Ödemeler / Ayarlar                           */
/* ================================================================= */
function yMesailer() {
  var d = Y.veri;
  var liste = d.mesailer.filter(function (m) {
    return (!Y.fKurye || m.kuryeId === Y.fKurye) && (!Y.fDurum || m.durum === Y.fDurum);
  });
  var bekleyen = liste.filter(function (m) { return m.durum === 'Onay bekliyor'; });
  var kur = d.kuryeler.slice().sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); });
  var h = '<div class="filtre"><select id="fKurye" aria-label="Kurye"><option value="">Tüm kuryeler</option>' +
    kur.map(function (k) { return '<option value="' + esc(k.id) + '"' + (Y.fKurye === k.id ? ' selected' : '') + '>' + esc(k.ad) + '</option>'; }).join('') + '</select>' +
    '<select id="fDurum" aria-label="Durum"><option value="">Tüm durumlar</option>' +
    ['Mesaide', 'Onay bekliyor', 'Onaylandı', 'Reddedildi'].map(function (s) { return '<option' + (Y.fDurum === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
    (bekleyen.length ? '<button class="btn kucuk" data-is="yTopluOnay">Bekleyenlerin tümünü onayla (' + bekleyen.length + ')</button>' : '') + '</div>';
  if (!liste.length) return h + '<div class="kart bos-mesaj">Bu tarih aralığında kayıt yok.</div>';
  h += '<div class="tablo-kap"><table><thead><tr><th>Tarih</th><th>Kurye</th><th>Giriş</th><th>Çıkış</th><th>Süre</th><th class="sayi">Paket</th><th class="sayi">İade</th><th class="sayi">Kurye kazancı</th><th class="sayi">Şirket kazancı</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>';
  liste.forEach(function (m) {
    var acik = m.durum === 'Mesaide';
    h += '<tr><td>' + esc(m.tarihGoster) + '</td><td><b>' + esc(m.kurye) + '</b>' + (m.depo ? '<br><span class="soluk">Depo: ' + esc(m.depo) + '</span>' : '') + (m.not ? '<br><span class="soluk">' + esc(m.not) + '</span>' : '') + '</td>' +
      '<td>' + esc(m.giris) + '</td><td>' + esc(m.cikis || '–') + (m.cikisTarih && m.cikisTarih !== m.tarihGoster ? ' <span class="soluk">(' + esc(m.cikisTarih) + ')</span>' : '') + '</td>' +
      '<td>' + (acik ? gecen(m.girisMs) : sureF(m.sure)) + '</td>' +
      '<td class="sayi">' + (acik ? sayiF(m.canliPaket || 0) + ' <span class="soluk">(sürüyor)</span>' : sayiF(m.paket) +
        (m.uyg !== null && m.uyg !== undefined && m.uyg > 0 && m.uyg !== m.paket ? '<br><span class="soluk" title="Uygulamada okutularak teslim edilen">uygulamada ' + sayiF(m.uyg) + '</span>' : '')) + '</td>' +
      '<td class="sayi">' + (acik ? '–' : sayiF(m.iade || 0)) + '</td>' +
      '<td class="sayi">' + esc(tl(acik ? (m.canliPaket || 0) * d.ayar.kuryeUcret : m.kazanc)) + '</td>' +
      '<td class="sayi">' + esc(tl(acik ? (m.canliPaket || 0) * d.ayar.sirketPay : m.sirket)) + '</td>' +
      '<td>' + mesaiChip(m.durum, m.odeme) + '</td><td><div class="islem">' +
      (m.foto ? '<button class="btn ikincil kucuk" data-is="fotoGoster" data-u="' + esc(m.foto) + '" data-ad="' + esc(m.kurye) + '">Fotoğraf</button>' : '') +
      (acik ? '<button class="btn kucuk" data-is="yKapat" data-id="' + esc(m.id) + '">Kapat</button>' :
        (m.durum === 'Onay bekliyor' ? '<button class="btn kucuk" data-is="yOnay" data-id="' + esc(m.id) + '">Onayla</button>' : '') +
        '<button class="btn ikincil kucuk" data-is="yDuzenle" data-id="' + esc(m.id) + '">Düzenle</button>') +
      '</div></td></tr>';
  });
  return h + '</tbody></table></div>';
}

function kuryeToggleHtml() {
  return '<div class="gorunum-sec"><button class="' + (Y.kGorunum === 'liste' ? 'aktif' : '') + '" data-is="kGorunum" data-g="liste">' + IK.kurye + ' Kuryeler</button>' +
    '<button class="' + (Y.kGorunum === 'bolge' ? 'aktif' : '') + '" data-is="kGorunum" data-g="bolge">' + IK.konum + ' Bölgeler (otomatik atama)</button></div>';
}
function yKuryeler() { return Y.kGorunum === 'bolge' ? yBolgeler() : yKuryeListe(); }
function yBolgeler() {
  if (!bolgeVar()) return '<div class="uyari-bant">Bölgeler ve otomatik atama için sunucu kodunun güncellenmesi gerekiyor (sürüm 3). Kod dosyasını yapıştırıp yeni sürümü dağıttığında burası açılır.</div>';
  if (Y.b.hata) return '<div class="hata-mesaj">' + esc(Y.b.hata) + '</div><button class="btn mt" data-is="bYenile" style="max-width:300px">Tekrar dene</button>';
  if (!Y.b.veri) { if (!Y.b.yukleniyor) setTimeout(bolgelerYukle, 0); return '<div class="yukleniyor"><span class="donuyor"></span></div>'; }
  var ml = Y.b.veri.mahalleler;
  var kur = Y.veri.kuryeler.filter(function (k) { return k.durum !== 'Pasif'; }).sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); });
  var sayac = {}, dagitilacak = 0;
  ml.forEach(function (m) { if (m.kuryeId && !m.pasif) { sayac[m.kuryeId] = (sayac[m.kuryeId] || 0) + 1; dagitilacak += m.depoda; } });
  var ilceler = {}; ml.forEach(function (m) { if (m.ilce) ilceler[m.ilce] = true; });
  var h = '<p class="soluk" style="margin-top:-2px">Her mahalleye bir kurye seç. Excel\'den ya da "Paket oluştur" ile eklenen yeni paketler <b>otomatik olarak o kuryeye atanır</b>. Seçim hemen kaydedilir.</p>';
  h += '<div class="filtre">' + kur.map(function (k) {
    return '<span class="chip ' + (sayac[k.id] ? 'c-onay' : 'c-pasif') + '" style="font-size:13px;padding:6px 11px">' + esc(k.ad) + ': ' + (sayac[k.id] || 0) + ' mahalle</span>';
  }).join('') + '</div>';
  if (dagitilacak) h += '<button class="btn mt8" data-is="bDagit" style="max-width:520px">' + IK.kurye + ' Depodaki ' + dagitilacak + ' paketi bölgelere göre dağıt</button>';
  h += '<div class="kart b-ekle mt"><h3>Mahalle ekle</h3><div class="b-ekle-satir">' +
    '<input id="bMah" placeholder="Mahalle (örn. Yakuplu)" autocomplete="off">' +
    '<input id="bIlce" placeholder="İlçe" list="bIlceListe" autocomplete="off"><datalist id="bIlceListe">' + Object.keys(ilceler).sort().map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
    '<select id="bKurye"><option value="">Kurye seç…</option>' + kur.map(function (k) { return '<option value="' + esc(k.id) + '">' + esc(k.ad) + '</option>'; }).join('') + '</select>' +
    '<button class="btn kucuk" data-is="bEkle">' + IK.arti + ' Ekle</button></div></div>';
  h += '<div class="filtre mt"><input id="bAra" type="search" placeholder="Mahalle ara" value="' + esc(Y.b.ara) + '" style="max-width:260px">' +
    '<select id="bIlceF"><option value="">Tüm ilçeler</option>' + Object.keys(ilceler).sort(function (a, b) { return a.localeCompare(b, 'tr'); }).map(function (x) {
      return '<option' + (Y.b.ilce === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>';
  return h + '<div id="bListe">' + bolgeListeHtml() + '</div>';
}
function bolgeListeHtml() {
  var q = sade(Y.b.ara);
  var kur = Y.veri.kuryeler.filter(function (k) { return k.durum !== 'Pasif'; }).sort(function (a, b) { return a.ad.localeCompare(b.ad, 'tr'); });
  var ml = Y.b.veri.mahalleler.filter(function (m) { return (!q || sade(m.mah).indexOf(q) >= 0) && (!Y.b.ilce || m.ilce === Y.b.ilce); });
  if (!ml.length) return '<div class="kart bos-mesaj">' + (Y.b.veri.mahalleler.length ? 'Aramana uyan mahalle yok.' : 'Henüz mahalle yok. Yukarıdan ekleyebilir ya da paket yükledikçe mahalleler burada otomatik listelenir.') + '</div>';
  var h = '', ilce = null;
  ml.forEach(function (m) {
    if (m.ilce !== ilce) { ilce = m.ilce; h += '<div class="grup-bas" style="font-size:12px;font-weight:700;color:var(--gri);letter-spacing:.04em;text-transform:uppercase;margin:16px 2px 8px">' + esc(ilce || 'İlçe belirtilmemiş') + '</div>'; }
    h += '<div class="b-satir"><div class="b-ad"><b>' + esc(m.mah) + ' Mah.</b><span>' + (m.paket ? m.paket + ' paket' + (m.depoda ? ' · ' + m.depoda + ' depoda' : '') : 'henüz paket yok') +
      (m.pasif && m.kuryeId ? ' · <span style="color:var(--hata)">' + esc(m.kurye) + ' pasif</span>' : '') + '</span></div>' +
      '<select data-bolge="' + esc(m.anahtar) + '" data-mah="' + esc(m.mah) + '" data-ilce="' + esc(m.ilce) + '" aria-label="' + esc(m.mah) + ' kuryesi" class="' + (m.kuryeId && !m.pasif ? 'secili' : '') + '">' +
      '<option value="">— Bölge yok —</option>' + kur.map(function (k) { return '<option value="' + esc(k.id) + '"' + (m.kuryeId === k.id ? ' selected' : '') + '>' + esc(k.ad) + '</option>'; }).join('') + '</select></div>';
  });
  return h;
}
function bolgeKaydet(liste, mesaj) {
  return api('bolgeKaydet', token(), liste).then(function (r) {
    Y.b.veri = r; bildir(mesaj);
    var l = document.getElementById('bListe');
    if (Y.sekme === 'kuryeler' && Y.kGorunum === 'bolge') ciz(); else if (l) l.innerHTML = bolgeListeHtml();
  }).catch(function (e) { if (!hataIsle(e, false)) bildir(hataMetni(e)); });
}
function bolgeSayisi(id) {
  if (!bolgeVar()) return '–';
  if (!Y.b.veri) { if (!Y.b.yukleniyor) setTimeout(bolgelerYukle, 0); return '…'; }
  var n = Y.b.veri.mahalleler.filter(function (m) { return m.kuryeId === id; }).length;
  return '<button class="metin-btn" data-is="bKuryeye" data-ad="' + esc(kuryeAdi(id)) + '">' + n + ' mahalle</button>';
}
function yKuryeListe() {
  var d = Y.veri;
  var q = Y.ara.toLocaleLowerCase('tr');
  var liste = d.kuryeler.filter(function (k) { return !q || k.ad.toLocaleLowerCase('tr').indexOf(q) >= 0 || k.tel.indexOf(q) >= 0; })
    .sort(function (a, b) { return b.paket - a.paket || a.ad.localeCompare(b.ad, 'tr'); });
  var h = '<div class="filtre"><input id="kAra" type="search" placeholder="Kurye ara (ad veya telefon)" value="' + esc(Y.ara) + '" style="max-width:340px"></div>';
  if (!liste.length) return h + '<div class="kart bos-mesaj">Kayıtlı kurye yok. Kuryeler ' + esc(d.kuryeLink) + ' adresinden kayıt olur.</div>';
  h += '<div class="tablo-kap"><table><thead><tr><th>Kurye</th><th>Telefon</th><th>Araç</th><th>Durum</th><th class="sayi">Elindeki paket</th><th class="sayi">Bölge</th><th class="sayi">Mesai</th><th class="sayi">Süre</th><th class="sayi">Paket</th><th class="sayi">Kurye kazancı</th><th class="sayi">Şirket kazancı</th><th>İşlem</th></tr></thead><tbody>';
  liste.forEach(function (k) {
    var c = canliToplam(k.id);
    k = Object.assign({}, k, { paket: k.paket + c.paket, kazanc: k.kazanc + c.kurye, sirket: k.sirket + c.sirket });
    h += '<tr><td><b>' + esc(k.ad) + '</b><br><span class="soluk">' + (k.depo ? 'Depo: ' + esc(k.depo) + ' · ' : '') + 'Kayıt: ' + esc(k.kayit) + '</span></td><td>' + (telLink(k.tel) ? '<a href="' + esc(telLink(k.tel)) + '" style="color:inherit">' + esc(telGoster(k.tel)) + '</a>' : '') + '</td><td>' + esc(k.arac) + '</td>' +
      '<td>' + (k.durum === 'Pasif' ? '<span class="chip c-pasif">Pasif</span>' : '<span class="chip c-onay">Aktif</span>') + (k.sahada ? ' <span class="chip c-acik">Mesaide</span>' : '') + '</td>' +
      '<td class="sayi">' + sayiF(k.elde || 0) + '</td><td class="sayi">' + bolgeSayisi(k.id) + '</td><td class="sayi">' + k.mesai + '</td><td class="sayi">' + sureF(k.dk) + '</td><td class="sayi">' + sayiF(k.paket) + '</td><td class="sayi">' + esc(tl(k.kazanc)) + '</td><td class="sayi">' + esc(tl(k.sirket)) + '</td>' +
      '<td><div class="islem">' + (k.elde ? '<button class="btn ikincil kucuk" data-is="kPaketler" data-id="' + esc(k.id) + '">Paketleri</button>' : '') +
      '<button class="btn ikincil kucuk" data-is="ySifre" data-id="' + esc(k.id) + '" data-ad="' + esc(k.ad) + '">Şifre sıfırla</button>' +
      '<button class="btn ikincil kucuk" data-is="yKuryeDurum" data-id="' + esc(k.id) + '" data-ad="' + esc(k.ad) + '" data-d="' + (k.durum === 'Pasif' ? 'Aktif' : 'Pasif') + '">' + (k.durum === 'Pasif' ? 'Aktif yap' : 'Pasif yap') + '</button></div></td></tr>';
  });
  return h + '</tbody></table></div>';
}

function odemeGruplari() {
  var d = Y.veri, g = {};
  d.mesailer.forEach(function (m) {
    if (m.durum !== 'Onaylandı' || m.odeme === 'Ödendi') return;
    if (!g[m.kuryeId]) g[m.kuryeId] = { id: m.kuryeId, ad: m.kurye, mesai: 0, paket: 0, tutar: 0, idler: [] };
    var x = g[m.kuryeId]; x.mesai++; x.paket += m.paket; x.tutar += m.kazanc; x.idler.push(m.id);
  });
  var tel = {}; d.kuryeler.forEach(function (k) { tel[k.id] = k.tel; });
  return Object.keys(g).map(function (k) { g[k].tel = tel[k] || ''; return g[k]; }).sort(function (a, b) { return b.tutar - a.tutar; });
}
function yOdemeler() {
  var d = Y.veri, gr = odemeGruplari();
  var bekleyen = d.mesailer.filter(function (m) { return m.durum === 'Onay bekliyor'; }).length;
  var odenen = d.mesailer.filter(function (m) { return m.odeme === 'Ödendi'; }).reduce(function (t, m) { return t + m.kazanc; }, 0);
  var toplam = gr.reduce(function (t, x) { return t + x.tutar; }, 0);
  var h = '<p class="soluk">Seçili tarih aralığında onaylanmış ve henüz ödenmemiş mesailer. Haftalık ödeme için yukarıdan "Bu hafta" ya da "Geçen hafta"yı seçin.</p>';
  if (bekleyen) h += '<div class="uyari-bant">' + bekleyen + ' kayıt onay bekliyor, ödemeye dahil değil. Önce Mesailer sekmesinden onaylayın.</div>';
  h += '<div class="istat"><div class="kutu ana"><div class="e">ÖDENECEK TOPLAM</div><div class="d">' + esc(tl(toplam)) + '</div><div class="a">' + gr.length + ' kurye</div></div>' +
    '<div class="kutu"><div class="e">BU ARALIKTA ÖDENEN</div><div class="d">' + esc(tl(odenen)) + '</div></div></div>';
  if (!gr.length) return h + '<div class="kart bos-mesaj">Ödenecek kayıt yok.</div>';
  h += '<div class="tablo-kap"><table><thead><tr><th>Kurye</th><th>Telefon</th><th class="sayi">Mesai</th><th class="sayi">Paket</th><th class="sayi">Ödenecek</th><th>İşlem</th></tr></thead><tbody>';
  gr.forEach(function (x) {
    h += '<tr><td><b>' + esc(x.ad) + '</b></td><td>' + esc(telGoster(x.tel)) + '</td><td class="sayi">' + x.mesai + '</td><td class="sayi">' + sayiF(x.paket) + '</td><td class="sayi"><b>' + esc(tl(x.tutar)) + '</b></td>' +
      '<td><button class="btn kucuk" data-is="yOde" data-k="' + esc(x.id) + '">Ödendi işaretle</button></td></tr>';
  });
  h += '</tbody></table></div>';
  if (gr.length > 1) h += '<button class="btn koyu mt" data-is="yOdeHepsi" style="max-width:360px">Tümünü ödendi işaretle (' + esc(tl(toplam)) + ')</button>';
  return h;
}

function yAyarlar() {
  var d = Y.veri, a = d.ayar;
  return '<div class="kart" style="max-width:640px"><h2>Ücretler</h2><form id="fAyar">' +
    '<div class="iki"><div><label for="aKu">Kurye paket ücreti (TL)</label><input id="aKu" type="number" step="0.01" min="0" value="' + a.kuryeUcret + '"></div>' +
    '<div><label for="aSp">Şirket paket payı (TL)</label><input id="aSp" type="number" step="0.01" min="0" value="' + a.sirketPay + '"></div></div>' +
    '<div class="hesap" id="aMusteri">Müşteriden paket başı: ' + esc(tl(a.kuryeUcret + a.sirketPay)) + '</div>' +
    '<p class="not-kucuk">Değişiklik yeni teslimlere ve yeni kapanan mesailere uygulanır; eski kayıtlar o günkü ücretle kalır.</p>' +
    '<label style="display:flex;gap:10px;align-items:center;font-weight:600;margin-top:18px"><input id="aOnay" type="checkbox"' + (a.onay ? ' checked' : '') + '> Mesailer yönetici onayından sonra ödemeye geçsin</label>' +
    '<label style="display:flex;gap:10px;align-items:center;font-weight:600;margin-top:12px"><input id="aTFoto" type="checkbox"' + (a.teslimFoto ? ' checked' : '') + '> Teslimde fotoğraf zorunlu olsun</label>' +
    '<h2 style="margin-top:24px">Müşteri hizmetleri</h2><label for="aDestek">Kuryelerin ve müşterilerin göreceği numara</label><input id="aDestek" type="tel" value="' + esc(a.destek || '') + '" placeholder="0541 172 96 15">' +
    '<h2 style="margin-top:24px">Yönetici şifresi</h2><label for="aSifre">Yeni şifre (değiştirmeyecekseniz boş bırakın)</label><input id="aSifre" type="password" autocomplete="new-password" placeholder="En az 4 karakter">' +
    '<button class="btn mt" type="submit">Kaydet</button><div id="aHata"></div></form></div>' +
    '<div class="kart" style="max-width:640px"><h2>Bağlantılar</h2>' +
    '<label for="lKurye">Kurye uygulaması (kuryelere gönderin)</label><div class="link-kutu"><input id="lKurye" readonly value="' + esc(d.kuryeLink) + '"><button class="btn ikincil kucuk" data-is="kopyala" data-hedef="lKurye">Kopyala</button></div>' +
    '<label for="lYon">Yönetim paneli</label><div class="link-kutu"><input id="lYon" readonly value="' + esc(d.yonetimLink) + '"><button class="btn ikincil kucuk" data-is="kopyala" data-hedef="lYon">Kopyala</button></div>' +
    '<p class="not-kucuk">Müşteri takip linki her paketin detayında ayrı olarak bulunur.</p>' +
    '<a class="btn ikincil mt" href="' + esc(d.tabloUrl) + '" target="_blank" rel="noopener">Google Tablosunu aç (Excel olarak indirme)</a></div>';
}

/* ---------- Mesai işlemleri ---------- */
function mesaiBul(id) { return Y.veri.mesailer.concat(Y.veri.sahada).filter(function (m) { return m.id === id; })[0]; }
function yIslem(p, mesaj) {
  return p.then(function () { modalKapat(); bildir(mesaj); yukle(); if (Y.sekme === 'harita') haritaYenile(); })
    .catch(function (er) {
      if (hataIsle(er, false)) throw er;
      var hEl = document.getElementById('mHata');
      if (hEl) hataGoster(hEl, er); else bildir(hataMetni(er));
      throw er;
    });
}
function onayModal(metin, btnYazi, fn, mesaj) {
  modalAc('<p style="font-size:16px;font-weight:600;padding-right:44px">' + metin + '</p><button class="btn mt" id="mEvet">' + esc(btnYazi) + '</button>' +
    '<button class="btn ikincil mt8" data-is="kapat">Vazgeç</button><div id="mHata"></div>', { alt: false });
  document.getElementById('mEvet').addEventListener('click', function () {
    var bitti = mesgul(this, 'İşleniyor…'); yIslem(fn(), mesaj).catch(bitti);
  });
}
function fotoGoster(url, ad) {
  if (!url) return;
  modalAc('<h2 style="padding-right:44px">' + esc(ad) + ' – fotoğraf</h2><div id="fotoAlan" class="yukleniyor"><span class="donuyor"></span></div>' +
    '<a class="btn ikincil mt" href="' + esc(url) + '" target="_blank" rel="noopener">Drive\'da aç</a>', { alt: false, odak: false });
  api('fotoGetir', token(), url).then(function (src) {
    var a = document.getElementById('fotoAlan'); if (a) { a.className = ''; a.innerHTML = '<img src="' + src + '" alt="' + esc(ad) + ' fotoğrafı">'; }
  }).catch(function (er) { var a = document.getElementById('fotoAlan'); if (a) hataGoster(a, er); });
}
function kapatModal(id) {
  var m = mesaiBul(id);
  var ad = m ? m.kurye : ((Y.h.veri && Y.h.veri.kuryeler.filter(function (k) { return k.mesaiId === id; })[0]) || {}).ad || '';
  modalAc('<h2 style="padding-right:44px">Mesaiyi kapat</h2><p class="soluk">' + esc(ad) + (m ? ' · giriş ' + esc(m.tarihGoster) + ' ' + esc(m.giris) : '') + '</p>' +
    '<p>Paket sayısı bu mesaide teslim edilen paketlerden otomatik hesaplanır' + (m && m.canliPaket !== undefined ? ' (şu an <b>' + m.canliPaket + '</b>)' : '') + '.</p>' +
    '<label for="kpPaket">Elle farklı bir sayı girmek istersen <span class="soluk">(isteğe bağlı)</span></label><input id="kpPaket" type="number" inputmode="numeric" min="0" placeholder="Boş bırak">' +
    '<p class="not-kucuk">Çıkış saati şu an olarak kaydedilir ve kayıt onaylanmış sayılır.</p>' +
    '<button class="btn mt" id="mKapat">Mesaiyi kapat</button><button class="btn ikincil mt8" data-is="kapat">Vazgeç</button><div id="mHata"></div>', { alt: false });
  document.getElementById('mKapat').addEventListener('click', function () {
    var bitti = mesgul(this, 'Kaydediliyor…');
    yIslem(api('mesaiGuncelle', token(), id, { paket: document.getElementById('kpPaket').value }), 'Mesai kapatıldı').catch(bitti);
  });
}
function duzenleModal(id) {
  var m = mesaiBul(id); if (!m) return;
  modalAc('<h2 style="padding-right:44px">Kaydı düzenle</h2><p class="soluk">' + esc(m.kurye) + ' · ' + esc(m.tarihGoster) + ' ' + esc(m.giris) + '–' + esc(m.cikis) + '</p>' +
    '<div class="iki"><div><label for="dPaket">Teslim paket</label><input id="dPaket" type="number" inputmode="numeric" min="0" value="' + m.paket + '"></div>' +
    '<div><label for="dIade">İade paket</label><input id="dIade" type="number" inputmode="numeric" min="0" value="' + (m.iade || 0) + '"></div></div>' +
    (m.uyg !== null && m.uyg !== undefined ? '<p class="not-kucuk">Uygulamada okutularak teslim edilen: ' + sayiF(m.uyg) + ' paket.</p>' : '') +
    '<label for="dDepo">Depo</label><input id="dDepo" maxlength="60" value="' + esc(m.depo || '') + '">' +
    '<label for="dDurum">Durum</label><select id="dDurum">' + ['Onay bekliyor', 'Onaylandı', 'Reddedildi'].map(function (s) {
      return '<option' + (m.durum === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
    '<label for="dNot">Not</label><textarea id="dNot" placeholder="İsteğe bağlı">' + esc(m.not) + '</textarea>' +
    (m.odeme === 'Ödendi' ? '<p class="not-kucuk">Bu kayıt ödendi olarak işaretli.</p>' : '') +
    '<button class="btn mt" id="mKaydet">Kaydet</button><button class="btn ikincil mt8" data-is="kapat">Vazgeç</button><div id="mHata"></div>', { alt: false });
  document.getElementById('mKaydet').addEventListener('click', function () {
    var bitti = mesgul(this, 'Kaydediliyor…');
    var g = { paket: document.getElementById('dPaket').value, durum: document.getElementById('dDurum').value, not: document.getElementById('dNot').value };
    if (Y.veri.surum >= 9) { g.iade = document.getElementById('dIade').value; g.depo = document.getElementById('dDepo').value; }
    yIslem(api('mesaiGuncelle', token(), id, g), 'Kayıt güncellendi').catch(bitti);
  });
}
function sifreModal(id, ad) {
  modalAc('<h2 style="padding-right:44px">Şifre sıfırla</h2><p class="soluk">' + esc(ad) + ' için yeni giriş şifresi belirleyin ve kuryeye iletin.</p>' +
    '<label for="sPin">Yeni şifre (4-6 rakam)</label><input id="sPin" inputmode="numeric" maxlength="6">' +
    '<button class="btn mt" id="mSifre">Şifreyi değiştir</button><button class="btn ikincil mt8" data-is="kapat">Vazgeç</button><div id="mHata"></div>', { alt: false });
  document.getElementById('mSifre').addEventListener('click', function () {
    var bitti = mesgul(this, 'Kaydediliyor…');
    yIslem(api('kuryeSifreSifirla', token(), id, document.getElementById('sPin').value), 'Şifre değiştirildi').catch(bitti);
  });
}

/* ================================================================= */
/* İş ilanları ve başvurular (sunucu sürüm 8)                         */
/* ================================================================= */
var BV_SIRA = ['Yeni', 'Arandı', 'Olumlu', 'Olumsuz', 'İşe başladı'];
var BV_RENK = { 'Yeni': 'c-acik', 'Arandı': 'c-bekliyor', 'Olumlu': 'c-onay', 'Olumsuz': 'c-red', 'İşe başladı': 'c-odendi' };
var ARAC_TIPLERI = ['Binek', 'Doblo', 'Panelvan', 'Kamyonet', 'Motosiklet'];
function basvuruVar() { return Y.veri && Y.veri.surum >= 8; }
function basvurularYukle() {
  if (!basvuruVar()) return Promise.resolve();
  Y.bv.yukleniyor = true; Y.bv.hata = '';
  return api('basvurular', token()).then(function (r) {
    Y.bv.veri = r; Y.bv.yukleniyor = false; yeniSayGuncelle();
    if (Y.sekme === 'basvurular') ciz();
  }).catch(function (e) {
    Y.bv.yukleniyor = false;
    if (!hataIsle(e, false)) { Y.bv.hata = hataMetni(e); if (Y.sekme === 'basvurular') ciz(); }
  });
}
function ilanlarYukle() {
  if (!basvuruVar()) return Promise.resolve();
  Y.il.yukleniyor = true; Y.il.hata = '';
  return api('ilanYonetim', token()).then(function (r) {
    Y.il.veri = r; Y.il.yukleniyor = false;
    if (Y.sekme === 'basvurular') ciz();
  }).catch(function (e) {
    Y.il.yukleniyor = false;
    if (!hataIsle(e, false)) { Y.il.hata = hataMetni(e); if (Y.sekme === 'basvurular') ciz(); }
  });
}
function yeniSayGuncelle() {
  if (!Y.bv.veri || !Y.veri) return;
  Y.veri.basvuruYeni = Y.bv.veri.basvurular.filter(function (b) { return b.durum === 'Yeni'; }).length;
}
function basvuruToggleHtml() {
  return '<div class="gorunum-sec"><button class="' + (Y.bv.gorunum === 'basvuru' ? 'aktif' : '') + '" data-is="bvGorunum" data-g="basvuru">' + IK.form + ' Başvurular</button>' +
    '<button class="' + (Y.bv.gorunum === 'ilan' ? 'aktif' : '') + '" data-is="bvGorunum" data-g="ilan">' + IK.dosya + ' İlanlar</button></div>';
}
function yBasvurular() {
  if (!basvuruVar()) return '<div class="uyari-bant">İş ilanları ve başvurular için sunucu kodunun güncellenmesi gerekiyor (sürüm 8). Kod dosyasını yapıştırıp yeni sürümü dağıttığında burası açılır.</div>';
  return basvuruToggleHtml() + (Y.bv.gorunum === 'ilan' ? yIlanlar() : yBasvuruListe());
}
function linkSatiri(link, tablo) {
  return '<div class="kart bv-link"><label for="lBasvuru" style="margin-top:0">Başvuru sayfası (ilanlarda, Instagram biyografisinde, WhatsApp\'ta paylaşın)</label>' +
    '<div class="link-kutu"><input id="lBasvuru" readonly value="' + esc(link) + '"><button class="btn ikincil kucuk" data-is="kopyala" data-hedef="lBasvuru">Kopyala</button>' +
    '<a class="btn ikincil kucuk" href="' + esc(link) + '" target="_blank" rel="noopener">Aç</a></div>' +
    (tablo ? '<a class="metin-btn" href="' + esc(tablo) + '" target="_blank" rel="noopener" style="display:inline-block;margin-top:10px">Başvurular Drive\'da: "BZG İş Başvuruları" tablosunu aç</a>' : '') + '</div>';
}
function filtreliBasvurular() {
  var q = sade(Y.bv.ara);
  return Y.bv.veri.basvurular.filter(function (b) {
    if (Y.bv.durum !== 'hepsi' && b.durum !== Y.bv.durum) return false;
    if (Y.bv.ilan && b.ilanId !== Y.bv.ilan) return false;
    if (q && sade([b.ad, b.tel, b.model, b.arac, b.bolgeler.join(' '), b.ilan].join(' ')).indexOf(q) < 0 && telDuz(b.tel).indexOf(q.replace(/\D/g, '') || '§') < 0) return false;
    return true;
  });
}
function yBasvuruListe() {
  if (Y.bv.hata) return '<div class="hata-mesaj">' + esc(Y.bv.hata) + '</div><button class="btn mt" data-is="bvYenile" style="max-width:300px">Tekrar dene</button>';
  if (!Y.bv.veri) { if (!Y.bv.yukleniyor) setTimeout(basvurularYukle, 0); return '<div class="yukleniyor"><span class="donuyor"></span></div>'; }
  var hepsi = Y.bv.veri.basvurular;
  var h = linkSatiri(Y.bv.veri.basvuruLink, Y.bv.veri.tabloUrl);
  var say = function (d) { return hepsi.filter(function (b) { return b.durum === d; }).length; };
  h += '<div class="filtre kaydir">' + BV_SIRA.map(function (d) { return [d, d, say(d)]; }).concat([['hepsi', 'Tümü', hepsi.length]]).map(function (x) {
    return '<button class="on ' + (Y.bv.durum === x[0] ? 'aktif' : '') + '" data-is="bvDurum" data-d="' + esc(x[0]) + '">' + esc(x[1]) + '<small>' + x[2] + '</small></button>';
  }).join('') + '</div>';
  var ilanlar = {}; hepsi.forEach(function (b) { if (b.ilanId) ilanlar[b.ilanId] = b.ilan; });
  h += '<div class="filtre"><input id="bvAra" type="search" placeholder="Ad, telefon, araç veya bölge ara" value="' + esc(Y.bv.ara) + '" style="max-width:340px">' +
    '<select id="bvIlan" aria-label="İlan" style="width:auto;max-width:100%;min-height:40px;font-size:14px;padding:6px 10px"><option value="">Tüm ilanlar</option>' + Object.keys(ilanlar).map(function (id) {
      return '<option value="' + esc(id) + '"' + (Y.bv.ilan === id ? ' selected' : '') + '>' + esc(ilanlar[id]) + '</option>';
    }).join('') + '</select></div>';
  return h + '<div id="bvListe">' + basvuruListeHtml() + '</div>';
}
function basvuruListeHtml() {
  var l = filtreliBasvurular();
  if (!l.length) return '<div class="kart bos-mesaj">' + (Y.bv.veri.basvurular.length ? 'Bu filtrede başvuru yok.' : 'Henüz başvuru yok. Başvuru sayfası linkini ilanlarınızda paylaştığınızda gelen başvurular burada ve Drive\'daki tabloda görünür.') + '</div>';
  var h = l.slice(0, Y.bv.goster).map(function (b) {
    var tarih = b.tarih ? new Date(b.tarih) : null;
    var tStr = tarih ? (once(b.tarih) + ' · ' + tarihGoster(bugunStr(tarih)) + ' ' + ('0' + tarih.getHours()).slice(-2) + ':' + ('0' + tarih.getMinutes()).slice(-2)) : '';
    var ilkAd = b.ad.split(' ')[0];
    var wa = waLink(b.tel, 'Merhaba ' + ilkAd + ', BZG İnsan Kaynakları\'ndan yazıyorum. "' + b.ilan + '" ilanı için yaptığınız başvuruyu aldık. Uygun olduğunuz bir saatte görüşebilir miyiz?');
    var waUyg = (b.durum === 'Olumlu' || b.durum === 'İşe başladı') && Y.veri.kuryeLink ? waLink(b.tel, 'Merhaba ' + ilkAd + ', BZG kurye uygulamasına buradan kayıt olabilirsiniz: ' + Y.veri.kuryeLink) : '';
    return '<div class="kart bv-kart' + (b.durum === 'Yeni' ? ' yeni' : '') + '">' +
      '<div class="bv-ust"><div class="bv-ad"><b>' + esc(b.ad) + '</b><span>' + esc(b.ilan) + (tStr ? ' · ' + esc(tStr) : '') + '</span></div>' +
      '<select data-bvdurum="' + esc(b.id) + '" class="bv-durum ' + (BV_RENK[b.durum] || '') + '" aria-label="' + esc(b.ad) + ' başvuru durumu">' + BV_SIRA.map(function (d) {
        return '<option' + (b.durum === d ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select></div>' +
      '<dl class="bv-bilgi">' +
      '<dt>Telefon</dt><dd>' + (telLink(b.tel) ? '<a href="' + esc(telLink(b.tel)) + '">' + esc(telGoster(b.tel)) + '</a>' : esc(b.tel)) + '</dd>' +
      '<dt>Araç</dt><dd>' + esc([b.arac, b.model, b.yil].filter(function (x) { return x; }).join(' · ')) + '</dd>' +
      (b.bolgeler.length ? '<dt>Bölgeler</dt><dd>' + esc(bolgeOzet(b.bolgeler)) + '</dd>' : '') +
      (b.deneyim ? '<dt>Deneyim</dt><dd>' + esc(b.deneyim) + '</dd>' : '') +
      (b.basla ? '<dt>Başlama</dt><dd>' + esc(b.basla) + '</dd>' : '') +
      (b.not ? '<dt>Adayın notu</dt><dd>' + esc(b.not) + '</dd>' : '') +
      (b.ynot ? '<dt>Notunuz</dt><dd class="bv-ynot">' + esc(b.ynot) + '</dd>' : '') + '</dl>' +
      '<div class="islem">' + (telLink(b.tel) ? '<a class="btn kucuk" href="' + esc(telLink(b.tel)) + '">' + IK.tel + ' Ara</a>' : '') +
      (wa ? '<a class="btn ikincil kucuk" href="' + esc(wa) + '" target="_blank" rel="noopener">' + IK.whatsapp + ' WhatsApp</a>' : '') +
      (waUyg ? '<a class="btn ikincil kucuk" href="' + esc(waUyg) + '" target="_blank" rel="noopener">Uygulama linki gönder</a>' : '') +
      '<button class="btn ikincil kucuk" data-is="bvNot" data-id="' + esc(b.id) + '">' + IK.kalem + ' Not</button>' +
      '<button class="btn kirmizi-cizgi kucuk" data-is="bvSil" data-id="' + esc(b.id) + '" aria-label="Başvuruyu sil">' + IK.cop + '</button></div></div>';
  }).join('');
  if (l.length > Y.bv.goster) h += '<button class="btn ikincil" data-is="bvDaha">' + (l.length - Y.bv.goster) + ' başvuru daha göster</button>';
  return h;
}
function basvuruBul(id) { return Y.bv.veri ? Y.bv.veri.basvurular.filter(function (b) { return b.id === id; })[0] : null; }
function bvListeYenile() { var l = document.getElementById('bvListe'); if (l) l.innerHTML = basvuruListeHtml(); }
function basvuruDurumKaydet(id, durum, el) {
  var b = basvuruBul(id); if (!b) return;
  var eski = b.durum; b.durum = durum;
  if (el) el.className = 'bv-durum ' + (BV_RENK[durum] || '');
  yeniSayGuncelle();
  api('basvuruGuncelle', token(), id, { durum: durum }).then(function () {
    bildir(b.ad + ': ' + durum);
    ciz();
  }).catch(function (e) { b.durum = eski; yeniSayGuncelle(); if (!hataIsle(e, false)) bildir(hataMetni(e)); ciz(); });
}
function basvuruNotModal(id) {
  var b = basvuruBul(id); if (!b) return;
  modalAc('<h2 style="padding-right:44px">Not – ' + esc(b.ad) + '</h2><p class="soluk">Sadece yönetim görür; Drive\'daki tabloda "Yönetici Notu" sütununa yazılır.</p>' +
    '<label for="bvNotAlan">Not</label><textarea id="bvNotAlan" maxlength="500" placeholder="Örn. Pazartesi depoya gelecek, aracı 2019 Doblo">' + esc(b.ynot) + '</textarea>' +
    '<button class="btn mt" id="mBvNot">Kaydet</button><button class="btn ikincil mt8" data-is="kapat">Vazgeç</button><div id="mHata"></div>', { alt: false });
  document.getElementById('mBvNot').addEventListener('click', function () {
    var bitti = mesgul(this, 'Kaydediliyor…'), not = document.getElementById('bvNotAlan').value.trim();
    api('basvuruGuncelle', token(), id, { not: not }).then(function () { b.ynot = not; modalKapat(); bildir('Not kaydedildi'); bvListeYenile(); })
      .catch(function (e) { bitti(); if (!hataIsle(e, false)) hataGoster(document.getElementById('mHata'), e); });
  });
}

/* ---------- İlanlar ---------- */
function yIlanlar() {
  if (Y.il.hata) return '<div class="hata-mesaj">' + esc(Y.il.hata) + '</div><button class="btn mt" data-is="ilYenile" style="max-width:300px">Tekrar dene</button>';
  if (!Y.il.veri) { if (!Y.il.yukleniyor) setTimeout(ilanlarYukle, 0); return '<div class="yukleniyor"><span class="donuyor"></span></div>'; }
  var l = Y.il.veri.ilanlar;
  var h = linkSatiri(Y.il.veri.basvuruLink, Y.il.veri.tabloUrl);
  h += '<div class="filtre"><button class="btn kucuk" data-is="ilYeni">' + IK.arti + ' Yeni ilan</button>' +
    '<span class="soluk">' + l.filter(function (x) { return x.durum === 'Yayında'; }).length + ' ilan yayında, ' + l.filter(function (x) { return x.durum !== 'Yayında'; }).length + ' kapalı</span></div>';
  if (!l.length) return h + '<div class="kart bos-mesaj">Henüz ilan yok. "Yeni ilan" ile ekleyin.</div>';
  return h + l.map(function (x) {
    var yay = x.durum === 'Yayında';
    return '<div class="kart il-kart' + (yay ? '' : ' kapali') + '"><div class="bv-ust"><div class="bv-ad">' + (x.firma ? '<span style="font-weight:700;color:var(--ana-koyu)">' + esc(x.firma) + '</span>' : '') +
      '<b>' + esc(x.baslik) + '</b><span>' + esc([x.konum, x.ucret, x.araclar.join(' · ')].filter(function (s) { return s; }).join(' · ')) + '</span></div>' +
      '<span class="chip ' + (yay ? 'c-onay' : 'c-pasif') + '">' + (yay ? 'Yayında' : 'Kapalı') + '</span></div>' +
      (x.ozet ? '<p class="soluk" style="margin:8px 0 0">' + esc(x.ozet) + '</p>' : '') +
      '<div class="islem" style="margin-top:12px"><button class="btn kucuk" data-is="ilBasvurular" data-id="' + esc(x.id) + '">' + x.basvuru + ' başvuru' + (x.yeni ? ' · ' + x.yeni + ' yeni' : '') + '</button>' +
      '<button class="btn ikincil kucuk" data-is="ilDuzenle" data-id="' + esc(x.id) + '">' + IK.kalem + ' Düzenle</button>' +
      '<button class="btn ikincil kucuk" data-is="ilKopya" data-u="' + esc(Y.il.veri.basvuruLink + '?i=' + encodeURIComponent(x.id)) + '">' + IK.kopya + ' İlan linki</button>' +
      '<button class="btn ikincil kucuk" data-is="ilDurum" data-id="' + esc(x.id) + '" data-d="' + (yay ? 'Kapalı' : 'Yayında') + '">' + (yay ? 'Yayından kaldır' : 'Yayınla') + '</button>' +
      '<button class="btn kirmizi-cizgi kucuk" data-is="ilSil" data-id="' + esc(x.id) + '" aria-label="İlanı sil">' + IK.cop + '</button></div></div>';
  }).join('');
}
function ilanBulY(id) { return Y.il.veri ? Y.il.veri.ilanlar.filter(function (x) { return x.id === id; })[0] : null; }
function ilanModal(id) {
  var x = id ? ilanBulY(id) : null;
  x = x || { baslik: '', firma: '', konum: 'İstanbul', ucret: '', ozet: '', detay: 'İş detayı ve şartlar:\n', bolgeler: [], araclar: ['Binek', 'Doblo', 'Panelvan'], durum: 'Yayında', sira: (Y.il.veri ? Y.il.veri.ilanlar.length + 1 : 1) };
  var diger = x.araclar.filter(function (a) { return ARAC_TIPLERI.indexOf(a) < 0; });
  modalAc('<h2 style="padding-right:44px">' + (id ? 'İlanı düzenle' : 'Yeni ilan') + '</h2><form id="fIlan">' +
    '<label for="iBaslik">İlan başlığı *</label><input id="iBaslik" maxlength="100" value="' + esc(x.baslik) + '" placeholder="Örn. Araçlı Kurye – Birgünde Kargo">' +
    '<div class="iki"><div><label for="iFirma">Firma</label><input id="iFirma" maxlength="80" value="' + esc(x.firma) + '"></div>' +
    '<div><label for="iKonum">Konum</label><input id="iKonum" maxlength="80" value="' + esc(x.konum) + '"></div></div>' +
    '<div class="iki"><div><label for="iUcret">Ücret</label><input id="iUcret" maxlength="60" value="' + esc(x.ucret) + '" placeholder="Örn. Paket başı 40 TL"></div>' +
    '<div><label for="iSira">Sıra</label><input id="iSira" type="number" min="0" max="999" value="' + esc(x.sira) + '"></div></div>' +
    '<label for="iOzet">Kısa açıklama (listede görünür)</label><input id="iOzet" maxlength="300" value="' + esc(x.ozet) + '">' +
    '<label for="iDetay">İş detayı ve şartlar</label><textarea id="iDetay" rows="9" style="min-height:190px">' + esc(x.detay) + '</textarea>' +
    '<p class="not-kucuk">Her satır ayrı bir madde olur. Sonu iki nokta (:) ile biten satır başlık olur, ör. "Aranan şartlar:".</p>' +
    '<label for="iBolge">Çalışma bölgeleri (adaylar bunlardan seçer)</label><textarea id="iBolge" rows="3" placeholder="Virgülle ayırın: Bahçelievler, Bakırköy">' + esc(x.bolgeler.join(', ')) + '</textarea>' +
    '<div class="filtre" style="margin:8px 0 0"><button type="button" class="btn ikincil kucuk" data-is="ilBolge" data-b="hepsi">Tüm İstanbul (39 ilçe)</button>' +
    '<button type="button" class="btn ikincil kucuk" data-is="ilBolge" data-b="avrupa">Avrupa Yakası</button><button type="button" class="btn ikincil kucuk" data-is="ilBolge" data-b="anadolu">Anadolu Yakası</button></div>' +
    '<label>Araç tipleri *</label><div class="liste-secenek il-arac">' + ARAC_TIPLERI.map(function (a) {
      return '<label style="display:inline-flex;gap:8px;align-items:center;margin:0 14px 8px 0;font-weight:600"><input type="checkbox" name="iArac" value="' + esc(a) + '"' + (x.araclar.indexOf(a) >= 0 ? ' checked' : '') + '> ' + esc(a) + '</label>';
    }).join('') + '</div><input id="iAracDiger" maxlength="80" value="' + esc(diger.join(', ')) + '" placeholder="Diğer araç tipleri (virgülle)" style="margin-top:4px">' +
    '<label style="display:flex;gap:10px;align-items:center;font-weight:600;margin-top:16px"><input id="iYayin" type="checkbox"' + (x.durum === 'Yayında' ? ' checked' : '') + '> Yayında (başvuru sayfasında görünsün)</label>' +
    '<button class="btn mt" type="submit" id="mIlan">' + (id ? 'Kaydet' : 'İlanı ekle') + '</button><button class="btn ikincil mt8" type="button" data-is="kapat">Vazgeç</button><div id="mHata"></div></form>', { alt: false, genis: true });
  document.getElementById('fIlan').addEventListener('submit', function (e) {
    e.preventDefault();
    var araclar = Array.prototype.map.call(document.querySelectorAll('input[name="iArac"]:checked'), function (c) { return c.value; })
      .concat(document.getElementById('iAracDiger').value.split(',').map(function (s) { return s.trim(); }).filter(function (s) { return s; }));
    var bitti = mesgul(document.getElementById('mIlan'), 'Kaydediliyor…');
    api('ilanKaydet', token(), {
      id: id || '', baslik: document.getElementById('iBaslik').value, firma: document.getElementById('iFirma').value,
      konum: document.getElementById('iKonum').value, ucret: document.getElementById('iUcret').value, sira: document.getElementById('iSira').value,
      ozet: document.getElementById('iOzet').value, detay: document.getElementById('iDetay').value,
      bolgeler: document.getElementById('iBolge').value, araclar: araclar,
      durum: document.getElementById('iYayin').checked ? 'Yayında' : 'Kapalı'
    }).then(function (r) { Y.il.veri = r; modalKapat(); bildir(id ? 'İlan güncellendi' : 'İlan eklendi'); ciz(); })
      .catch(function (er) { bitti(); if (!hataIsle(er, false)) hataGoster(document.getElementById('mHata'), er); });
  });
}
function ilanIslem(soru, btn, fn, mesaj) {
  onayModalOzel(soru, btn, function () { return fn().then(function (r) { Y.il.veri = r; modalKapat(); bildir(mesaj); ciz(); }); });
}
function onayModalOzel(metin, btnYazi, fn) {
  modalAc('<p style="font-size:16px;font-weight:600;padding-right:44px">' + metin + '</p><button class="btn mt" id="mEvet">' + esc(btnYazi) + '</button>' +
    '<button class="btn ikincil mt8" data-is="kapat">Vazgeç</button><div id="mHata"></div>', { alt: false });
  document.getElementById('mEvet').addEventListener('click', function () {
    var bitti = mesgul(this, 'İşleniyor…');
    fn().catch(function (er) { bitti(); if (!hataIsle(er, false)) hataGoster(document.getElementById('mHata'), er); });
  });
}

/* ================================================================= */
/* Olaylar                                                            */
/* ================================================================= */
document.getElementById('excelInput').addEventListener('change', function () {
  var f = this.files && this.files[0]; this.value = '';
  if (f) excelOku(f);
});

document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-is]');
  if (!b) return;
  var is = b.getAttribute('data-is'), id = b.getAttribute('data-id');
  switch (is) {
    case 'kapat': modalKapat(); break;
    case 'yYenile': yukle(); if (Y.sekme === 'paketler') paketlerYukle(); if (Y.sekme === 'harita') haritaYenile(); if (Y.sekme === 'basvurular') { basvurularYukle(); ilanlarYukle(); } bildir('Güncellendi'); break;
    case 'yCikis': oturumBitti(); break;
    case 'ySekme':
      Y.sekme = b.getAttribute('data-s');
      if (Y.sekme === 'paketler' && !Y.p.yukleniyor) paketlerYukle();
      if (Y.sekme === 'basvurular') { if (!Y.bv.yukleniyor) basvurularYukle(); if (!Y.il.yukleniyor) ilanlarYukle(); }
      ciz(); window.scrollTo(0, 0);
      if (Y.sekme !== 'paketler' && Y.sekme !== 'ayarlar') yukle(true); // güncel veriyle yeniden çiz
      break;
    case 'yAralik': aralikAyarla(b.getAttribute('data-a')); if (Y.aralik === 'ozel') ciz(); else yukle(); break;
    case 'yOzelUygula': aralikAyarla('ozel', document.getElementById('yBas').value, document.getElementById('yBit').value); yukle(); break;
    /* harita */
    case 'hKatman': {
      var k = b.getAttribute('data-k'); Y.h.katman[k] = !Y.h.katman[k];
      b.classList.toggle('aktif', Y.h.katman[k]);
      var lay = { kurye: HM.kurye, teslim: HM.teslim, paket: HM.paket }[k];
      if (HM.harita && lay) { if (Y.h.katman[k]) lay.addTo(HM.harita); else HM.harita.removeLayer(lay); }
      if (k === 'paket' && Y.h.katman.paket) paketleriKonumla();
      break;
    }
    case 'hOdak': {
      if (e.target.closest('a,button')) break;
      Y.h.odak = id;
      var m = HM.isaret[id];
      if (m && HM.harita) { HM.harita.setView(m.getLatLng(), 15); m.openPopup(); document.getElementById('haritaYer').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      else bildir('Bu kuryenin konumu henüz gelmedi.');
      break;
    }
    /* paketler */
    case 'pYenile': paketlerYukle(); ciz(); break;
    case 'pDurum': Y.p.durum = b.getAttribute('data-d'); Y.p.goster = 200; ciz(); break;
    case 'pGorunum':
      Y.p.gorunum = b.getAttribute('data-g'); depo.koy('bzg_p_gorunum', Y.p.gorunum);
      if (Y.p.gorunum === 'mahalle' && Y.p.durum === 'aktif' && Y.p.veri && Y.p.veri.paketler.some(function (p) { return p.durum === 'Depoda'; })) Y.p.durum = 'Depoda';
      ciz(); break;
    case 'mGrupAc': { var gk = b.getAttribute('data-g'); Y.p.acik[gk] = !Y.p.acik[gk]; listeYenile(); break; }
    case 'mGonder': grupGonder(b.getAttribute('data-g'), b); break;
    case 'mTumunuGonder': tumunuGonderModal(); break;
    case 'kGorunum': Y.kGorunum = b.getAttribute('data-g'); if (Y.kGorunum === 'bolge' && !Y.b.yukleniyor) bolgelerYukle(); ciz(); break;
    case 'bYenile': bolgelerYukle(); ciz(); break;
    case 'bKuryeye': Y.kGorunum = 'bolge'; Y.b.ara = ''; ciz(); window.scrollTo(0, 0); break;
    case 'bEkle': {
      var mah = document.getElementById('bMah').value.trim(), ilc = document.getElementById('bIlce').value.trim(), kk = document.getElementById('bKurye').value;
      if (!mah) { bildir('Mahalle adını yaz.'); break; }
      if (!kk) { bildir('Bir kurye seç.'); break; }
      var bitti = mesgul(b, 'Ekleniyor…');
      bolgeKaydet([{ mah: mah, ilce: ilc, kuryeId: kk }], mah + ' → ' + kuryeAdi(kk) + ' kaydedildi').then(bitti);
      break;
    }
    case 'bDagit': {
      onayModal('Depodaki paketler, mahallelerinin bölge kuryesine atansın mı? Bölgesi olmayanlar depoda kalır.', 'Dağıt', function () {
        return api('bolgeyeGoreDagit', token()).then(function (r) {
          var dag = Object.keys(r.dagilim).map(function (a) { return a + ': ' + r.dagilim[a]; }).join(', ');
          setTimeout(function () { bildir(r.adet + ' paket dağıtıldı' + (dag ? ' (' + dag + ')' : ''), null, null, 6000); }, 400);
          Y.b.veri = null; Y.p.veri = null;
        });
      }, 'Paketler dağıtıldı');
      break;
    }
    case 'pDahaFazla': Y.p.goster += 300; listeYenile(); break;
    case 'pSecKap': e.stopPropagation(); break;
    case 'pDetay': {
      if (e.target.closest('.cb')) break;
      if (HM.harita) HM.harita.closePopup();
      detayAc(id); break;
    }
    case 'pOlustur': olusturModal(); break;
    case 'pExcel': excelModal(); break;
    case 'exSec': document.getElementById('excelInput').click(); break;
    case 'exOrnek': ornekExcel(); break;
    case 'exYukle': excelGonder(b); break;
    case 'tAta': ataModal(secilenler()); break;
    case 'tDepo': {
      var s1 = secilenler();
      paketIslem(s1.length + ' paket depoya alınsın mı? Kurye atamaları kaldırılır.', 'Depoya al', function () { return api('paketAta', token(), s1, ''); },
        function (r) { return r.adet + ' paket depoya alındı'; });
      break;
    }
    case 'tSil': {
      var s2 = secilenler();
      paketIslem(s2.length + ' paket silinsin mi? Bu işlem geri alınamaz.' + silNotu(), 'Sil', function () { return api('paketSil', token(), s2); }, silSonuc);
      break;
    }
    case 'tTemizle': Y.p.secili = {}; listeYenile(); break;
    case 'dAta': ataModal([id]); break;
    case 'dDepo': paketIslem('Paket depoya alınsın mı?', 'Depoya al', function () { return api('paketGuncelle', token(), id, { durum: 'Depoda' }); }, 'Paket depoya alındı'); break;
    case 'dIptal': paketIslem('Paket iptal edilsin mi? Kuryenin listesinden kalkar.', 'İptal et', function () { return api('paketGuncelle', token(), id, { durum: 'İptal' }); }, 'Paket iptal edildi'); break;
    case 'dSil': paketIslem('Paket silinsin mi? Bu işlem geri alınamaz.' + (b.getAttribute('data-teslim') ? '<br><span class="soluk" style="font-size:14px;font-weight:400">Kapanmış mesailerin kazancı değişmez.</span>' : ''), 'Sil', function () { return api('paketSil', token(), [id]); }, silSonuc); break;
    case 'pTopluSil': topluSilModal(); break;
    case 'tsSil': topluSilGonder(b); break;
    case 'kPaketler': Y.sekme = 'paketler'; Y.p.kurye = id; Y.p.durum = 'aktif'; if (!Y.p.veri) paketlerYukle(); ciz(); window.scrollTo(0, 0); break;
    /* mesai, kurye, ödeme */
    case 'fotoGoster': fotoGoster(b.getAttribute('data-u'), b.getAttribute('data-ad')); break;
    case 'yKapat': kapatModal(id); break;
    case 'yDuzenle': duzenleModal(id); break;
    case 'yOnay': yIslem(api('mesaiGuncelle', token(), id, { durum: 'Onaylandı' }), 'Onaylandı').catch(function () {}); break;
    case 'yTopluOnay': {
      var ids = Y.veri.mesailer.filter(function (m) { return m.durum === 'Onay bekliyor' && (!Y.fKurye || m.kuryeId === Y.fKurye); }).map(function (m) { return m.id; });
      onayModal(ids.length + ' kaydı onaylamak istiyor musunuz?', 'Onayla', function () { return api('topluOnayla', token(), ids); }, 'Kayıtlar onaylandı');
      break;
    }
    case 'yOde': {
      var g = odemeGruplari().filter(function (x) { return x.id === b.getAttribute('data-k'); })[0];
      if (g) onayModal(esc(g.ad) + ' için ' + esc(tl(g.tutar)) + ' ödendi olarak işaretlensin mi?', 'Ödendi işaretle', function () { return api('odemeIsaretle', token(), g.idler); }, 'Ödeme işaretlendi');
      break;
    }
    case 'yOdeHepsi': {
      var gr = odemeGruplari(), tum = [], top = 0;
      gr.forEach(function (x) { tum = tum.concat(x.idler); top += x.tutar; });
      onayModal(gr.length + ' kuryenin toplam ' + esc(tl(top)) + ' ödemesi ödendi olarak işaretlensin mi?', 'Tümünü işaretle', function () { return api('odemeIsaretle', token(), tum); }, 'Ödemeler işaretlendi');
      break;
    }
    case 'yKuryeDurum': {
      var yeni = b.getAttribute('data-d');
      onayModal(esc(b.getAttribute('data-ad')) + ' ' + (yeni === 'Pasif' ? 'pasif yapılsın mı? Pasif kurye giriş yapamaz.' : 'tekrar aktif yapılsın mı?'), yeni === 'Pasif' ? 'Pasif yap' : 'Aktif yap',
        function () { return api('kuryeDurumDegistir', token(), id, yeni); }, 'Kurye güncellendi');
      break;
    }
    case 'ySifre': sifreModal(id, b.getAttribute('data-ad')); break;
    /* başvurular ve ilanlar */
    case 'bvGorunum': Y.bv.gorunum = b.getAttribute('data-g'); if (Y.bv.gorunum === 'ilan' && Y.il.veri && !Y.il.yukleniyor) ilanlarYukle(); else if (Y.bv.gorunum === 'basvuru' && Y.bv.veri && !Y.bv.yukleniyor) basvurularYukle(); ciz(); break;
    case 'bvYenile': basvurularYukle(); ciz(); break;
    case 'ilYenile': ilanlarYukle(); ciz(); break;
    case 'bvDurum': Y.bv.durum = b.getAttribute('data-d'); Y.bv.goster = 150; ciz(); break;
    case 'bvDaha': Y.bv.goster += 300; bvListeYenile(); break;
    case 'bvNot': basvuruNotModal(id); break;
    case 'bvSil': {
      var bs = basvuruBul(id);
      if (bs) onayModalOzel(esc(bs.ad) + ' başvurusu silinsin mi? Drive\'daki tablodan da silinir.', 'Sil', function () {
        return api('basvuruSil', token(), [id]).then(function () {
          Y.bv.veri.basvurular = Y.bv.veri.basvurular.filter(function (x) { return x.id !== id; });
          yeniSayGuncelle(); modalKapat(); bildir('Başvuru silindi'); ciz(); Y.il.veri = null;
        });
      });
      break;
    }
    case 'ilYeni': ilanModal(''); break;
    case 'ilBolge': {
      var tb = b.getAttribute('data-b'), alan = document.getElementById('iBolge');
      var ek = tb === 'avrupa' ? ISTANBUL.avrupa : tb === 'anadolu' ? ISTANBUL.anadolu : ISTANBUL.avrupa.concat(ISTANBUL.anadolu);
      var mevcut = alan.value.split(/[,;\n]/).map(function (s) { return s.trim(); }).filter(function (s) { return s; });
      ek.forEach(function (x) { if (mevcut.indexOf(x) < 0) mevcut.push(x); });
      alan.value = mevcut.join(', ');
      break;
    }
    case 'ilDuzenle': ilanModal(id); break;
    case 'ilBasvurular': Y.bv.gorunum = 'basvuru'; Y.bv.ilan = id; Y.bv.durum = 'hepsi'; ciz(); window.scrollTo(0, 0); break;
    case 'ilDurum': {
      var yd = b.getAttribute('data-d'), ix = ilanBulY(id);
      if (ix) ilanIslem('"' + esc(ix.baslik) + '" ' + (yd === 'Kapalı' ? 'yayından kaldırılsın mı? Başvuru sayfasında görünmez, gelen başvurular durur.' : 'yayınlansın mı?'),
        yd === 'Kapalı' ? 'Yayından kaldır' : 'Yayınla', function () { return api('ilanDurum', token(), id, yd); }, yd === 'Kapalı' ? 'İlan yayından kaldırıldı' : 'İlan yayında');
      break;
    }
    case 'ilSil': {
      var iy = ilanBulY(id);
      if (iy) ilanIslem('"' + esc(iy.baslik) + '" ilanı silinsin mi? Gelen başvurular silinmez.', 'Sil', function () { return api('ilanSil', token(), id); }, 'İlan silindi');
      break;
    }
    case 'ilKopya': {
      var u = b.getAttribute('data-u');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { bildir('İlan linki kopyalandı'); }, function () { bildir(u, null, null, 9000); });
      else bildir(u, null, null, 9000);
      break;
    }
    case 'kopyala': {
      var inp = document.getElementById(b.getAttribute('data-hedef'));
      var ok = false;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(inp.value).then(function () { bildir('Kopyalandı'); }, function () { inp.select(); bildir('Link seçildi, basılı tutup kopyalayın'); });
        break;
      }
      inp.select(); inp.setSelectionRange(0, 99999);
      try { ok = document.execCommand('copy'); } catch (er) { ok = false; }
      bildir(ok ? 'Kopyalandı' : 'Link seçildi, basılı tutup kopyalayın');
      break;
    }
  }
});

document.addEventListener('change', function (e) {
  var t = e.target;
  if (t.id === 'fKurye') { Y.fKurye = t.value; ciz(); }
  if (t.id === 'bvIlan') { Y.bv.ilan = t.value; bvListeYenile(); }
  if (t.getAttribute && t.getAttribute('data-bvdurum')) { basvuruDurumKaydet(t.getAttribute('data-bvdurum'), t.value, t); return; }
  if (t.id === 'fDurum') { Y.fDurum = t.value; ciz(); }
  if (t.id === 'pKurye') { Y.p.kurye = t.value; listeYenile(); }
  if (t.id === 'pIlce') { Y.p.ilce = t.value; listeYenile(); }
  if (t.id === 'pDonem') { Y.p.aralik = t.value; var a = hazirAralik(t.value); Y.p.bas = a.bas; Y.p.bit = a.bit; Y.p.veri = null; paketlerYukle(); ciz(); }
  if (t.getAttribute && t.getAttribute('data-bolge') !== null && t.tagName === 'SELECT') {
    var ad = t.getAttribute('data-mah');
    bolgeKaydet([{ mah: ad, ilce: t.getAttribute('data-ilce'), kuryeId: t.value }], t.value ? ad + ' → ' + kuryeAdi(t.value) + ' kaydedildi' : ad + ' bölgesi kaldırıldı');
  }
  if (t.id === 'bIlceF') { Y.b.ilce = t.value; var bl = document.getElementById('bListe'); if (bl) bl.innerHTML = bolgeListeHtml(); }
  if (t.id === 'mTumu') { mahalleGruplari().forEach(function (g) { g.paketler.forEach(function (p) { if (t.checked) Y.p.secili[p.id] = true; else delete Y.p.secili[p.id]; }); }); listeYenile(); }
  if (t.getAttribute && t.getAttribute('data-grup')) {
    var gr = grupBul(t.getAttribute('data-grup'));
    if (gr) gr.paketler.forEach(function (p) { if (t.checked) Y.p.secili[p.id] = true; else delete Y.p.secili[p.id]; });
    listeYenile();
  }
  if (t.getAttribute && t.getAttribute('data-plan') !== null && t.getAttribute('data-plan') !== undefined && t.tagName === 'SELECT') { planKaydet(t.getAttribute('data-plan'), t.value); listeYenile(); }
  if (t.name === 'tsTur') { TS.secim = t.value; topluSilCiz(); return; }
  if (t.id === 'pTumu') { filtreliPaketler().forEach(function (p) { if (t.checked) Y.p.secili[p.id] = true; else delete Y.p.secili[p.id]; }); listeYenile(); }
  if (t.getAttribute && t.getAttribute('data-sec')) {
    var id = t.getAttribute('data-sec');
    if (t.checked) Y.p.secili[id] = true; else delete Y.p.secili[id];
    var kart = t.closest('.yp'); if (kart) kart.classList.toggle('secili', t.checked);
    if (Y.p.gorunum === 'mahalle') { listeYenile(); return; }
    topluBarGuncelle();
    var tumu = document.getElementById('pTumu');
    if (tumu) { var l = filtreliPaketler(); tumu.checked = l.length > 0 && l.every(function (p) { return Y.p.secili[p.id]; }); }
  }
  if (t.getAttribute && t.getAttribute('data-es')) {
    EX.eslesme[t.getAttribute('data-es')] = t.value === '' ? undefined : Number(t.value);
    eslestirmeCiz();
  }
  if (t.id === 'exCikar') { var ch = t.checked; eslestirmeCiz(); var c2 = document.getElementById('exCikar'); if (c2) c2.checked = ch; }
});
document.addEventListener('input', function (e) {
  var t = e.target;
  if (t.id === 'kAra') {
    Y.ara = t.value; var pos = t.selectionStart; ciz();
    var el = document.getElementById('kAra'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (er) { /* yoksay */ } }
  }
  if (t.id === 'pAra') { Y.p.ara = t.value; Y.p.goster = 200; listeYenile(); }
  if (t.id === 'bvAra') { Y.bv.ara = t.value; Y.bv.goster = 150; bvListeYenile(); }
  if (t.id === 'bAra') { Y.b.ara = t.value; var bl2 = document.getElementById('bListe'); if (bl2) bl2.innerHTML = bolgeListeHtml(); }
  if (t.id === 'aKu' || t.id === 'aSp') {
    var ku = parseFloat(document.getElementById('aKu').value) || 0, sp = parseFloat(document.getElementById('aSp').value) || 0;
    document.getElementById('aMusteri').textContent = 'Müşteriden paket başı: ' + tl(ku + sp);
  }
});
document.addEventListener('submit', function (e) {
  if (e.target.id !== 'fAyar') return;
  e.preventDefault();
  var bitti = mesgul(e.target.querySelector('button[type=submit]'), 'Kaydediliyor…');
  api('ayarKaydet', token(), {
    kuryeUcret: document.getElementById('aKu').value, sirketPay: document.getElementById('aSp').value,
    onay: document.getElementById('aOnay').checked, teslimFoto: document.getElementById('aTFoto').checked,
    destek: document.getElementById('aDestek').value, yeniSifre: document.getElementById('aSifre').value
  }).then(function () { bildir('Ayarlar kaydedildi'); yukle(); })
    .catch(function (er) { bitti(); hataIsle(er, document.getElementById('aHata')); });
});
window.addEventListener('resize', function () { if (HM.harita && Y.sekme === 'harita') HM.harita.invalidateSize(); });
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible' && Y.veri && Y.sekme === 'harita') haritaYenile();
});

/* Başlat */
if (token()) { aralikAyarla('bugun'); yukle(); } else girisEkrani();
