/* BZG – ortak yardımcılar (kurye, yönetim, müşteri takip) */
var BZG = {
  API: 'https://script.google.com/macros/s/AKfycbzFpr7xUlj-qtS5ivLnsMg8tzy-jGUl7V-uIslMPbIy4vE9_saVD-lbCAk2Zaf278Mg/exec',
  SITE: 'https://bzgik.github.io',
  SURUM: '2.0'
};
(function () { try { var o = localStorage.getItem('bzg_api'); if (o) BZG.API = o; } catch (e) { /* yoksay */ } })();

var hafiza = {};
var depo = {
  al: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return hafiza[k] || null; } },
  koy: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { hafiza[k] = v; } },
  sil: function (k) { try { window.localStorage.removeItem(k); } catch (e) { delete hafiza[k]; } }
};

/** Sunucu çağrısı: Apps Script'e düz metin POST (tarayıcı ön kontrolü gerekmez). */
function api(fn) {
  var args = Array.prototype.slice.call(arguments, 1);
  return fetch(BZG.API, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ fn: fn, args: args }),
    redirect: 'follow'
  }).then(function (r) {
    if (!r.ok) throw new Error('Sunucuya ulaşılamadı (' + r.status + '). Biraz sonra tekrar dene.');
    return r.text();
  }).then(function (t) {
    var j;
    try { j = JSON.parse(t); } catch (e) { throw new Error('Sistem güncelleniyor, birkaç dakika sonra tekrar dene.'); }
    if (!j || !j.ok) throw new Error((j && j.hata) || 'Bir hata oluştu, tekrar dene.');
    return j.veri;
  }, function (e) {
    if (e && e.name === 'TypeError') throw new Error('İnternet bağlantını kontrol et.');
    throw e;
  });
}

function hataMetni(e) {
  var m = (e && e.message) ? e.message : String(e || '');
  m = m.replace(/^(Exception|Error|Hata):\s*/i, '');
  return m || 'Bir hata oluştu, tekrar deneyin.';
}
function oturumHatasi(e) { return hataMetni(e) === 'OTURUM'; }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function tl(n) {
  n = Math.round((Number(n) || 0) * 100) / 100;
  return n.toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' TL';
}
function sayiF(n) { return (Number(n) || 0).toLocaleString('tr-TR'); }
function sureF(dk) {
  dk = Math.max(0, Math.round(dk || 0));
  var s = Math.floor(dk / 60), d = dk % 60;
  return s ? (s + ' sa ' + d + ' dk') : (d + ' dk');
}
function gecen(ms) { return ms ? sureF((Date.now() - ms) / 60000) : ''; }
function once(ms) {
  if (!ms) return '';
  var dk = Math.round((Date.now() - ms) / 60000);
  if (dk < 1) return 'az önce';
  if (dk < 60) return dk + ' dk önce';
  var sa = Math.floor(dk / 60);
  return sa < 24 ? sa + ' sa önce' : Math.floor(sa / 24) + ' gün önce';
}
function bugunStr(t) {
  var d = t || new Date();
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}
var AY_ADLARI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
function tarihGoster(s) { var p = String(s || '').split('-'); return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : ''; }
function ayGoster(s) { var p = String(s || '').split('-'); return AY_ADLARI[Number(p[1]) - 1] + ' ' + p[0]; }
/** Hazır tarih aralıkları: bugun, dun, buhafta, gecenhafta, buay, gecenay, buyil, gecenyil */
function hazirAralik(tur) {
  var b = new Date(); b.setHours(12, 0, 0, 0);
  var y = b.getFullYear(), a = b.getMonth(), gun = (b.getDay() + 6) % 7; // 0 = Pazartesi
  function g(n) { var x = new Date(b); x.setDate(x.getDate() + n); return bugunStr(x); }
  function t(yy, aa, dd) { return bugunStr(new Date(yy, aa, dd, 12)); }
  switch (tur) {
    case 'dun': return { bas: g(-1), bit: g(-1) };
    case 'buhafta': return { bas: g(-gun), bit: g(0) };
    case 'gecenhafta': return { bas: g(-gun - 7), bit: g(-gun - 1) };
    case 'buay': return { bas: t(y, a, 1), bit: g(0) };
    case 'gecenay': return { bas: t(y, a - 1, 1), bit: t(y, a, 0) };
    case 'buyil': return { bas: t(y, 0, 1), bit: g(0) };
    case 'gecenyil': return { bas: t(y - 1, 0, 1), bit: t(y - 1, 11, 31) };
    default: return { bas: g(0), bit: g(0) };
  }
}

/* Telefon / harita bağlantıları */
function telDuz(t) {
  var d = String(t || '').replace(/\D/g, '');
  if (d.length === 12 && d.indexOf('90') === 0) d = d.slice(2);
  if (d.length === 10) d = '0' + d;
  return d;
}
function telGoster(t) {
  var d = telDuz(t);
  return /^0\d{10}$/.test(d) ? d.replace(/^(\d{4})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4') : String(t || '');
}
function telLink(t) { var d = telDuz(t); return d ? 'tel:' + (/^0\d{10}$/.test(d) ? '+90' + d.slice(1) : d) : ''; }
function waLink(t, metin) {
  var d = telDuz(t);
  if (!/^0\d{10}$/.test(d)) return '';
  return 'https://wa.me/90' + d.slice(1) + (metin ? '?text=' + encodeURIComponent(metin) : '');
}
function adresTam(p) {
  var parca = [String(p.adres || '').trim()];
  var low = parca[0].toLocaleLowerCase('tr');
  if (p.mah && low.indexOf(String(p.mah).toLocaleLowerCase('tr')) < 0) parca.push(p.mah + (/mah/i.test(p.mah) ? '' : ' Mah.'));
  [p.ilce, p.il].forEach(function (x) { if (x && low.indexOf(String(x).toLocaleLowerCase('tr')) < 0) parca.push(x); });
  return parca.filter(function (x) { return x; }).join(', ');
}
function haritaLink(p) {
  var q = adresTam(p);
  if (!q && p.lat != null) q = p.lat + ',' + p.lng;
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(q || '') + '&travelmode=driving';
}
function takipLinki(kod) { return BZG.SITE + '/takip/?k=' + encodeURIComponent(kod); }
function semt(p) { return [p.mah, p.ilce].filter(function (x) { return x; }).join(' · '); }
function basHarfler(ad) {
  var p = String(ad || '').trim().split(/\s+/);
  return ((p[0] || '').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toLocaleUpperCase('tr');
}

/* İstanbul ilçeleri (iş ilanı bölgeleri) */
var ISTANBUL = { avrupa: ['Arnavutköy', 'Avcılar', 'Bağcılar', 'Bahçelievler', 'Bakırköy', 'Başakşehir', 'Bayrampaşa', 'Beşiktaş', 'Beylikdüzü', 'Beyoğlu', 'Büyükçekmece', 'Çatalca', 'Esenler', 'Esenyurt', 'Eyüpsultan', 'Fatih', 'Gaziosmanpaşa', 'Güngören', 'Kağıthane', 'Küçükçekmece', 'Sarıyer', 'Silivri', 'Sultangazi', 'Şişli', 'Zeytinburnu'],
  anadolu: ['Adalar', 'Ataşehir', 'Beykoz', 'Çekmeköy', 'Kadıköy', 'Kartal', 'Maltepe', 'Pendik', 'Sancaktepe', 'Sultanbeyli', 'Şile', 'Tuzla', 'Ümraniye', 'Üsküdar'] };
function bolgeGruplari(liste) {
  var g = [['Avrupa Yakası', []], ['Anadolu Yakası', []], ['Diğer', []]];
  (liste || []).forEach(function (b) { (ISTANBUL.avrupa.indexOf(b) >= 0 ? g[0] : ISTANBUL.anadolu.indexOf(b) >= 0 ? g[1] : g[2])[1].push(b); });
  g.forEach(function (x) { x[1].sort(function (a, b) { return a.localeCompare(b, 'tr'); }); });
  return g.filter(function (x) { return x[1].length; });
}
/** Uzun bölge listesini kısaltır: "İstanbul'un tüm ilçeleri", "Avrupa Yakası'nın tamamı + Kadıköy" gibi. */
function bolgeOzet(liste) {
  liste = liste || [];
  var var_ = function (l) { return l.every(function (x) { return liste.indexOf(x) >= 0; }); };
  var av = var_(ISTANBUL.avrupa), an = var_(ISTANBUL.anadolu);
  if (av && an && liste.length === ISTANBUL.avrupa.length + ISTANBUL.anadolu.length) return 'İstanbul\'un tüm ilçeleri';
  var parca = [], kalan = liste.slice();
  if (av) { parca.push('Avrupa Yakası\'nın tamamı'); kalan = kalan.filter(function (x) { return ISTANBUL.avrupa.indexOf(x) < 0; }); }
  if (an) { parca.push('Anadolu Yakası\'nın tamamı'); kalan = kalan.filter(function (x) { return ISTANBUL.anadolu.indexOf(x) < 0; }); }
  return parca.concat(kalan).join(', ');
}

/* Bildirim (isteğe bağlı eylem düğmesiyle) */
function bildir(m, eylem, fn, sure) {
  var b = document.getElementById('bildirim');
  b.innerHTML = '<span>' + esc(m) + '</span>' + (eylem ? '<button type="button">' + esc(eylem) + '</button>' : '');
  b.classList.remove('gizli');
  if (eylem) b.querySelector('button').onclick = function () { b.classList.add('gizli'); fn(); };
  clearTimeout(bildir.t);
  bildir.t = setTimeout(function () { b.classList.add('gizli'); }, sure || (eylem ? 8000 : 3200));
}

/* Modal / alt sayfa */
function modalAc(html, secenek) {
  secenek = secenek || {};
  var m = document.getElementById('modal'), ic = document.getElementById('modalIc');
  ic.className = 'modal-kutu' + (secenek.genis ? ' genis' : '');
  ic.innerHTML = (secenek.kapat === false ? '' : '<button class="modal-kapat" data-is="kapat" aria-label="Kapat">' + IK.x + '</button>') + html;
  m.className = 'modal' + (secenek.alt === false ? '' : ' alt-sayfa');
  if (secenek.odak !== false) {
    var ilk = ic.querySelector('input:not([type=checkbox]):not([type=radio]), select, textarea');
    if (ilk && window.innerWidth > 640) setTimeout(function () { ilk.focus(); }, 60);
  }
  ic.scrollTop = 0;
}
function modalKapat() {
  var m = document.getElementById('modal');
  if (m.classList.contains('gizli')) return;
  m.className = 'modal gizli';
  document.getElementById('modalIc').innerHTML = '';
  if (typeof modalKapandi === 'function') modalKapandi();
}
function modalAcik() { return !document.getElementById('modal').classList.contains('gizli'); }
document.addEventListener('DOMContentLoaded', function () {
  document.getElementById('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') modalKapat(); });
});
function hataGoster(el, e) { if (el) el.innerHTML = '<div class="hata-mesaj">' + esc(hataMetni(e)) + '</div>'; else bildir(hataMetni(e)); }
function mesgul(btn, yazi) {
  if (!btn) return function () {};
  var eski = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="donuyor"></span> ' + esc(yazi || 'Lütfen bekleyin…');
  return function () { if (document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = eski; } };
}
function logoHtml(alt) { return '<div class="logo">bzg<span>.</span><small>' + esc(alt) + '</small></div>'; }

/* Fotoğraf küçült */
function fotoKucult(file, maks, kalite) {
  return new Promise(function (res, rej) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var o = Math.min(1, maks / Math.max(img.width, img.height));
      var c = document.createElement('canvas');
      c.width = Math.round(img.width * o); c.height = Math.round(img.height * o);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', kalite));
    };
    img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Fotoğraf okunamadı, tekrar dene.')); };
    img.src = url;
  });
}

/* Dış kütüphane yükleyici (harita, Excel, barkod) */
var yuklenen = {};
function betikYukle(url) {
  if (yuklenen[url]) return yuklenen[url];
  return (yuklenen[url] = new Promise(function (res, rej) {
    var s = document.createElement('script');
    s.src = url; s.async = true;
    s.onload = function () { res(); };
    s.onerror = function () { delete yuklenen[url]; rej(new Error('Bağlantı sorunu: bileşen yüklenemedi.')); };
    document.head.appendChild(s);
  }));
}
function stilYukle(url) {
  if (document.querySelector('link[href="' + url + '"]')) return;
  var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; document.head.appendChild(l);
}
function leafletYukle() {
  stilYukle('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css');
  return betikYukle('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js');
}
/** Aynı noktaya düşen paketleri (ör. mahalle merkezi) haritada üst üste binmesin diye etrafa dağıtır. Gerçek konumu değiştirmez. */
function pinYay(list) {
  var grup = {}, sonuc = {};
  list.forEach(function (p) { var k = p.lat.toFixed(5) + ',' + p.lng.toFixed(5); (grup[k] = grup[k] || []).push(p); });
  Object.keys(grup).forEach(function (k) {
    var g = grup[k];
    g.forEach(function (p, i) {
      if (g.length === 1) { sonuc[p.id] = [p.lat, p.lng]; return; }
      var r = 22 * Math.sqrt(i + 0.6), a = i * 2.39996; // ayçiçeği dizilimi, metre
      sonuc[p.id] = [p.lat + (r * Math.cos(a)) / 111320, p.lng + (r * Math.sin(a)) / (111320 * Math.cos(p.lat * Math.PI / 180))];
    });
  });
  return sonuc;
}
function yaklasikMi(p) { return p && (p.hassas === 'mahalle' || p.hassas === 'ilce'); }
function yaklasikMetin(p) { return p.hassas === 'ilce' ? 'ilçe merkezi' : 'mahalle merkezi'; }
function haritaHazirla(m) { try { m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>'); } catch (e) { /* yoksay */ } return m; }
function haritaKatman(L) {
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  });
}
var RENKLER = ['#0F766E', '#2563EB', '#C2410C', '#7C3AED', '#BE185D', '#15803D', '#B45309', '#0E7490', '#4338CA', '#A21CAF'];
function kuryeRengi(id) { var h = 0; String(id).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return RENKLER[h % RENKLER.length]; }

/* Paket durum çipi */
function paketChip(durum, sebep) {
  var c = { 'Depoda': 'c-pasif', 'Kuryede': 'c-acik', 'Dağıtımda': 'c-bekliyor', 'Teslim edildi': 'c-onay', 'Teslim edilemedi': 'c-red', 'İptal': 'c-pasif' }[durum] || 'c-pasif';
  return '<span class="chip ' + c + '">' + esc(durum) + '</span>';
}

/* Simgeler (Lucide tarzı, 24px çizgi) */
function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
var IK = {
  x: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  tel: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'),
  konum: svg('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'),
  yol: svg('<polygon points="3 11 22 2 13 21 11 13 3 11"/>'),
  paket: svg('<path d="m7.5 4.3 9 5.1"/><path d="M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7Z"/><path d="M3.3 7 12 12l8.7-5"/><path d="M12 22V12"/>'),
  harita: svg('<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><path d="M9 3v15M15 6v15"/>'),
  tik: svg('<path d="M20 6 9 17l-5-5"/>'),
  tikDaire: svg('<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>'),
  kullanici: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  barkod: svg('<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8v8M10 8v8M13 8v8M17 8v8"/>'),
  arti: svg('<path d="M12 5v14M5 12h14"/>'),
  yenile: svg('<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>'),
  ok: svg('<path d="m9 18 6-6-6-6"/>'),
  geri: svg('<path d="m15 18-6-6 6-6"/>'),
  ayar: svg('<path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.5a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
  cuzdan: svg('<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'),
  destek: svg('<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>'),
  soru: svg('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>'),
  cikis: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'),
  saat: svg('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
  kamera: svg('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>'),
  whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1a7.6 7.6 0 0 1-3.8-3.3c-.3-.5.3-.5.8-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5 1.9.8 2.6.9 3.6.7.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 1 1 12 21.8zm0-21.6A11.8 11.8 0 0 0 1.9 17.9L.2 24l6.3-1.6A11.8 11.8 0 1 0 12 .2z"/></svg>',
  uyari: svg('<path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>'),
  kilit: svg('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
  ara: svg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
  kalem: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  cop: svg('<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
  dosya: svg('<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6M8 13h2M8 17h2M14 13h2M14 17h2"/>'),
  kopya: svg('<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>'),
  hedef: svg('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
  fener: svg('<path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z"/><path d="M6 6h12M12 12v2"/>'),
  klavye: svg('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>'),
  depo: svg('<path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12M6 14h12"/>'),
  form: svg('<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>'),
  liste: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  kurye: svg('<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>')
};
