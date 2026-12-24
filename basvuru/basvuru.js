/* BZG – iş ilanları ve başvuru (herkese açık sayfa) */
var $app = document.getElementById('app');
var B = { veri: null, ilan: null, formAcik: false, gonderiliyor: false };
var TASLAK = 'bzg_basvuru_taslak';

function ilanBul(id) { return B.veri ? B.veri.ilanlar.filter(function (x) { return x.id === id; })[0] : null; }
function ilanLinki(id) { return BZG.SITE + '/basvuru/?i=' + encodeURIComponent(id); }
function urlIlan() { try { return new URLSearchParams(location.search).get('i') || ''; } catch (e) { return ''; } }

function yukle() {
  $app.innerHTML = '<div class="b-yukleniyor"><span class="donuyor"></span> İlanlar yükleniyor…</div>';
  api('ilanlar').then(function (d) {
    B.veri = d;
    if (d.iletisim) {
      var t = document.getElementById('altTel');
      t.textContent = telGoster(d.iletisim); t.href = telLink(d.iletisim) || t.href;
    }
    if (d.kanal) document.getElementById('altKanal').href = d.kanal;
    var id = urlIlan();
    B.ilan = id ? ilanBul(id) : null;
    goster();
  }).catch(function (e) {
    $app.innerHTML = '<div class="hata-mesaj">' + esc(hataMetni(e)) + '</div>' +
      '<button class="btn mt" data-is="yenile">Tekrar dene</button>' +
      '<p class="soluk mt">Sayfa açılmazsa bize WhatsApp\'tan yazabilirsiniz: <a href="' + esc(waLink('05411729615', 'Merhaba, kurye ilanınız için başvurmak istiyorum.')) + '" target="_blank" rel="noopener">0541 172 96 15</a></p>';
  });
}

function goster() {
  if (B.ilan) ilanDetay(); else ilanListesi();
}

/* ---------- İlan listesi ---------- */
function ilanListesi() {
  document.title = 'Kurye iş ilanları – BZG İnsan Kaynakları';
  var l = B.veri.ilanlar;
  var gelen = urlIlan();
  var h = '';
  if (gelen && !B.ilan) h += '<div class="uyari-bant">Aradığınız ilan yayından kalkmış. Aşağıdaki açık ilanlara göz atabilirsiniz.</div>';
  if (!l.length) {
    $app.innerHTML = h + '<div class="bos"><b>Şu an açık ilanımız yok.</b><br>Yeni ilanları kaçırmamak için WhatsApp kanalımızı takip edin.' +
      '<a class="btn mt" href="' + esc(B.veri.kanal) + '" target="_blank" rel="noopener">' + IK.whatsapp + ' Kanalı takip et</a></div>';
    return;
  }
  h += '<p class="b-say">' + l.length + ' açık ilan</p>';
  h += l.map(function (x) {
    return '<a class="ilan" href="?i=' + encodeURIComponent(x.id) + '" data-ilan="' + esc(x.id) + '">' +
      (x.firma ? '<div class="firma">' + esc(x.firma) + '</div>' : '') +
      '<h2>' + esc(x.baslik) + '</h2>' +
      (x.ozet ? '<p>' + esc(x.ozet) + '</p>' : '') +
      etiketler(x) +
      '<div class="incele"><span>İlanı incele ve başvur</span>' + IK.ok + '</div></a>';
  }).join('');
  $app.innerHTML = h;
}

function etiketler(x) {
  var e = [];
  if (x.konum) e.push('<span class="etiket">' + IK.konum + esc(x.konum) + '</span>');
  if (x.ucret) e.push('<span class="etiket ucret">' + esc(x.ucret) + '</span>');
  if (x.araclar && x.araclar.length) e.push('<span class="etiket">' + esc(x.araclar.join(' · ')) + '</span>');
  return e.length ? '<div class="etiketler">' + e.join('') + '</div>' : '';
}

/* ---------- İlan detayı ---------- */
function detayHtml(metin) {
  var satirlar = String(metin || '').split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s; });
  var h = '', acik = false;
  satirlar.forEach(function (s) {
    if (/:$/.test(s)) {
      if (acik) { h += '</ul>'; acik = false; }
      h += '<h3>' + esc(s.replace(/:$/, '')) + '</h3>';
    } else {
      if (!acik) { h += '<ul>'; acik = true; }
      h += '<li>' + esc(s) + '</li>';
    }
  });
  if (acik) h += '</ul>';
  return h;
}

function ilanDetay() {
  var x = B.ilan;
  document.title = x.baslik + ' – BZG İnsan Kaynakları';
  var h = '<button class="geri" data-is="liste">' + IK.geri + ' Tüm ilanlar</button>';
  h += '<article class="detay">' + (x.firma ? '<div class="firma">' + esc(x.firma) + '</div>' : '') +
    '<h2>' + esc(x.baslik) + '</h2>' + etiketler(x) +
    (x.ozet ? '<p class="ozet">' + esc(x.ozet) + '</p>' : '') +
    detayHtml(x.detay) +
    (x.bolgeler.length ? '<p class="bolge-satir"><b>Çalışma bölgeleri:</b> ' + esc(bolgeOzet(x.bolgeler)) + '</p>' : '') +
    '<div class="eylem">' + (B.formAcik ? '' : '<button class="btn" data-is="basvur">Başvur</button>') +
    '<button class="btn ikincil paylas" data-is="paylas" aria-label="İlanı paylaş">' + IK.kopya + ' Paylaş</button></div></article>';
  if (B.formAcik) h += formHtml(x);
  $app.innerHTML = h;
  if (B.formAcik) taslakYukle();
}

/* ---------- Başvuru formu ---------- */
function formHtml(x) {
  var yil = new Date().getFullYear() + 1, yillar = [];
  for (var y = yil; y >= 2000; y--) yillar.push(String(y));
  yillar.push('Daha eski');
  var sec = (B.veri.secenek || {});
  function radyo(ad, liste) {
    return '<div class="secenekler" role="radiogroup">' + liste.map(function (v) {
      return '<label class="secenek" style="margin:0"><input type="radio" name="' + ad + '" value="' + esc(v) + '"><span>' + esc(v) + '</span></label>';
    }).join('') + '</div>';
  }
  var h = '<form class="form" id="bForm" novalidate>' +
    '<h2>Başvuru formu</h2><p class="alt-yazi">' + esc(x.baslik) + '</p>' +
    '<div class="alan" data-alan="ad"><label for="fAd">Ad soyad <span class="zorunlu">*</span></label>' +
    '<input id="fAd" name="ad" autocomplete="name" maxlength="80" placeholder="Adınız ve soyadınız"><div class="alan-hata">Adını ve soyadını yaz.</div></div>' +
    '<div class="alan" data-alan="tel"><label for="fTel">Telefon <span class="zorunlu">*</span></label>' +
    '<input id="fTel" name="tel" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="05XX XXX XX XX"><div class="alan-hata">Telefon numaranı 05XX XXX XX XX şeklinde yaz.</div></div>' +
    '<div class="alan" data-alan="arac"><label>Araç tipi <span class="zorunlu">*</span></label>' + radyo('arac', x.araclar) + '<div class="alan-hata">Araç tipini seç.</div></div>' +
    '<div class="alan" data-alan="model"><label for="fModel">Araç marka ve modeli <span class="zorunlu">*</span></label>' +
    '<input id="fModel" name="model" maxlength="60" placeholder="Örn. Fiat Doblo" autocomplete="off"><div class="alan-hata">Aracının marka ve modelini yaz.</div></div>' +
    '<div class="alan" data-alan="yil"><label for="fYil">Model yılı <span class="zorunlu">*</span></label>' +
    '<select id="fYil" name="yil"><option value="">Seçin</option>' + yillar.map(function (v) { return '<option>' + v + '</option>'; }).join('') + '</select><div class="alan-hata">Aracının model yılını seç.</div></div>';
  if (x.bolgeler.length) {
    var gruplar = bolgeGruplari(x.bolgeler), cok = gruplar.length > 1;
    h += '<div class="alan" data-alan="bolge"><label>Çalışmak istediğin bölgeler <span class="zorunlu">*</span> <small>(birden fazla seçebilirsin)</small></label>' +
      gruplar.map(function (g, i) {
        return '<div class="bolge-grup" data-grup="' + i + '">' +
          (cok ? '<div class="grup-bas"><b>' + esc(g[0]) + '</b><button type="button" class="tumu" data-is="tumBolge" data-g="' + i + '">Tümünü seç</button></div>' : '') +
          '<div class="secenekler">' + g[1].map(function (v) {
            return '<label class="secenek" style="margin:0"><input type="checkbox" name="bolge" value="' + esc(v) + '"><span>' + esc(v) + '</span></label>';
          }).join('') + '</div></div>';
      }).join('') +
      (cok ? '' : '<button type="button" class="tumu" data-is="tumBolge" data-g="0">Tümünü seç</button>') +
      '<div class="alan-hata">Çalışmak istediğin en az bir bölge seç.</div></div>';
  }
  h += '<div class="alan"><label>Daha önce kurye veya dağıtım işi yaptın mı?</label>' + radyo('deneyim', sec.deneyim || ['Var', 'Yok']) + '</div>' +
    '<div class="alan"><label>Ne zaman başlayabilirsin?</label>' + radyo('basla', sec.basla || ['Hemen', '1 hafta içinde', '2 hafta veya sonra']) + '</div>' +
    '<div class="alan"><label for="fNot">Eklemek istediğin bir not <small>(isteğe bağlı)</small></label>' +
    '<textarea id="fNot" name="not" maxlength="500" placeholder="Örn. hangi saatlerde aranmak istersin"></textarea></div>' +
    '<div class="gizli-alan" aria-hidden="true"><label for="fWeb">Web sitesi</label><input id="fWeb" name="web" tabindex="-1" autocomplete="off"></div>' +
    '<div class="alan" data-alan="kvkk"><label class="onay"><input type="checkbox" id="fKvkk" name="kvkk"> <span>Kişisel verilerimin başvurumun değerlendirilmesi ve benimle iletişime geçilmesi amacıyla işlenmesini kabul ediyorum. <span class="zorunlu">*</span></span></label>' +
    '<details class="kvkk"><summary>Aydınlatma metnini oku</summary><p>BZG İnsan Kaynakları olarak; ad soyad, telefon, araç ve çalışma bölgesi bilgilerinizi yalnızca iş başvurunuzu değerlendirmek ve sizinle iletişime geçmek amacıyla işliyoruz. ' +
    'Bilgileriniz, başvurduğunuz işin yürütülmesi için gerektiğinde ilgili iş ortağımızla paylaşılabilir; başka bir amaçla kullanılmaz ve üçüncü kişilere satılmaz. ' +
    'Başvurunuzun silinmesini veya bilgilerinizin düzeltilmesini istediğinizde ' + esc(telGoster(B.veri.iletisim || '05411729615')) + ' numarasından bize ulaşabilirsiniz.</p></details>' +
    '<div class="alan-hata">Devam etmek için onay kutusunu işaretle.</div></div>' +
    '<div id="fHata"></div>' +
    '<button class="btn gonder" type="submit" id="fGonder">Başvuruyu gönder</button>' +
    '<p class="donus-notu">' + IK.saat + '<span>Başvuru formu doldurduktan sonra en kısa sürede dönüş sağlanacaktır.</span></p>' +
    '</form>';
  return h;
}

function formDegerleri() {
  var f = document.getElementById('bForm');
  var r = function (ad) { var e = f.querySelector('input[name="' + ad + '"]:checked'); return e ? e.value : ''; };
  return {
    ilanId: B.ilan.id,
    ad: document.getElementById('fAd').value.trim().replace(/\s+/g, ' '),
    tel: document.getElementById('fTel').value.trim(),
    arac: r('arac'),
    model: document.getElementById('fModel').value.trim(),
    yil: document.getElementById('fYil').value,
    bolgeler: Array.prototype.map.call(f.querySelectorAll('input[name="bolge"]:checked'), function (e) { return e.value; }),
    deneyim: r('deneyim'),
    basla: r('basla'),
    not: document.getElementById('fNot').value.trim(),
    kvkk: document.getElementById('fKvkk').checked,
    web: document.getElementById('fWeb').value
  };
}

function dogrula(v) {
  var hata = {};
  if (v.ad.length < 3 || v.ad.split(' ').length < 2) hata.ad = 1;
  if (!/^05\d{9}$/.test(telDuz(v.tel))) hata.tel = 1;
  if (!v.arac) hata.arac = 1;
  if (v.model.length < 2) hata.model = 1;
  if (!v.yil) hata.yil = 1;
  if (B.ilan.bolgeler.length && !v.bolgeler.length) hata.bolge = 1;
  if (!v.kvkk) hata.kvkk = 1;
  return hata;
}

function hatalariGoster(hata) {
  var ilk = null;
  document.querySelectorAll('#bForm .alan[data-alan]').forEach(function (el) {
    var var_ = !!hata[el.getAttribute('data-alan')];
    el.classList.toggle('hatali', var_);
    if (var_ && !ilk) ilk = el;
  });
  if (ilk) {
    ilk.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var g = ilk.querySelector('input:not([type=radio]):not([type=checkbox]), select');
    if (g) setTimeout(function () { g.focus({ preventScroll: true }); }, 300);
  }
  return !ilk;
}

function gonder() {
  if (B.gonderiliyor) return;
  var v = formDegerleri();
  if (!hatalariGoster(dogrula(v))) return;
  B.gonderiliyor = true;
  document.getElementById('fHata').innerHTML = '';
  var bitti = mesgul(document.getElementById('fGonder'), 'Gönderiliyor…');
  api('basvur', v).then(function () {
    B.gonderiliyor = false;
    depo.sil(TASLAK);
    tamamEkrani(v);
  }).catch(function (e) {
    B.gonderiliyor = false; bitti();
    document.getElementById('fHata').innerHTML = '<div class="hata-mesaj">' + esc(hataMetni(e)) + '</div>';
    document.getElementById('fHata').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

function tamamEkrani(v) {
  var ad = v.ad.split(' ')[0];
  $app.innerHTML = '<div class="tamam"><div class="daire">' + IK.tik + '</div>' +
    '<h2>Başvurun alındı' + (ad ? ', ' + esc(ad) : '') + '!</h2>' +
    '<p><b>' + esc(B.ilan.baslik) + '</b> ilanına başvurun bize ulaştı.</p>' +
    '<p>Başvuru formu doldurduktan sonra en kısa sürede dönüş sağlanacaktır. Seni ' + esc(telGoster(v.tel)) + ' numarasından arayacağız.</p>' +
    (B.veri.kanal ? '<a class="btn" href="' + esc(B.veri.kanal) + '" target="_blank" rel="noopener">' + IK.whatsapp + ' Yeni ilanlar için kanalımızı takip et</a>' : '') +
    '<button class="btn ikincil" data-is="liste">Diğer ilanlara bak</button></div>';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* Yarım kalan formu sakla (sayfa kapanırsa yeniden yazmasın) */
function taslakKaydet() {
  if (!document.getElementById('bForm')) return;
  var v = formDegerleri();
  depo.koy(TASLAK, JSON.stringify({ ad: v.ad, tel: v.tel, arac: v.arac, model: v.model, yil: v.yil, bolgeler: v.bolgeler, deneyim: v.deneyim, basla: v.basla, not: v.not }));
}
function taslakYukle() {
  var t; try { t = JSON.parse(depo.al(TASLAK) || 'null'); } catch (e) { t = null; }
  if (!t) return;
  var f = document.getElementById('bForm');
  if (t.ad) document.getElementById('fAd').value = t.ad;
  if (t.tel) document.getElementById('fTel').value = t.tel;
  if (t.model) document.getElementById('fModel').value = t.model;
  if (t.yil) document.getElementById('fYil').value = t.yil;
  if (t.not) document.getElementById('fNot').value = t.not;
  ['arac', 'deneyim', 'basla'].forEach(function (ad) {
    if (!t[ad]) return;
    f.querySelectorAll('input[name="' + ad + '"]').forEach(function (e) { if (e.value === t[ad]) e.checked = true; });
  });
  (t.bolgeler || []).forEach(function (b) {
    f.querySelectorAll('input[name="bolge"]').forEach(function (e) { if (e.value === b) e.checked = true; });
  });
}

function telBicim(el) {
  var d = el.value.replace(/\D/g, '');
  if (d.indexOf('90') === 0 && d.length > 10) d = d.slice(2);
  if (d && d.charAt(0) !== '0') d = '0' + d;
  d = d.slice(0, 11);
  var p = [d.slice(0, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)].filter(function (x) { return x; });
  el.value = p.join(' ');
}

function ilanAc(id, gecmis) {
  B.ilan = ilanBul(id); B.formAcik = false;
  if (!B.ilan) { ilanListesi(); return; }
  if (gecmis !== false) history.pushState({ i: id }, '', '?i=' + encodeURIComponent(id));
  ilanDetay();
  window.scrollTo(0, 0);
}
function listeyeDon() {
  B.ilan = null; B.formAcik = false;
  history.pushState({}, '', './');
  ilanListesi();
  window.scrollTo(0, 0);
}

document.addEventListener('click', function (e) {
  var a = e.target.closest('[data-ilan]');
  if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); ilanAc(a.getAttribute('data-ilan')); return; }
  var b = e.target.closest('[data-is]');
  if (!b) return;
  switch (b.getAttribute('data-is')) {
    case 'yenile': yukle(); break;
    case 'liste': listeyeDon(); break;
    case 'basvur':
      B.formAcik = true; ilanDetay();
      var f = document.getElementById('bForm');
      if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'start' }); if (window.innerWidth > 640) setTimeout(function () { document.getElementById('fAd').focus({ preventScroll: true }); }, 400); }
      break;
    case 'tumBolge': {
      var kutular = document.querySelectorAll('#bForm .bolge-grup[data-grup="' + b.getAttribute('data-g') + '"] input[name="bolge"]');
      var hepsi = Array.prototype.every.call(kutular, function (k) { return k.checked; });
      kutular.forEach(function (k) { k.checked = !hepsi; });
      b.textContent = hepsi ? 'Tümünü seç' : 'Seçimi temizle';
      taslakKaydet();
      break;
    }
    case 'paylas': {
      var url = ilanLinki(B.ilan.id), baslik = B.ilan.baslik;
      if (navigator.share) { navigator.share({ title: baslik, text: baslik + ' – BZG İnsan Kaynakları', url: url }).catch(function () {}); break; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { bildir('İlan linki kopyalandı'); }, function () { bildir(url, null, null, 8000); });
      else bildir(url, null, null, 8000);
      break;
    }
  }
});
document.addEventListener('submit', function (e) {
  if (e.target.id !== 'bForm') return;
  e.preventDefault(); gonder();
});
document.addEventListener('input', function (e) {
  var t = e.target;
  if (!t.closest || !t.closest('#bForm')) return;
  if (t.id === 'fTel') telBicim(t);
  var al = t.closest('.alan[data-alan]');
  if (al && al.classList.contains('hatali')) {
    var v = formDegerleri(), h = dogrula(v);
    if (!h[al.getAttribute('data-alan')]) al.classList.remove('hatali');
  }
  taslakKaydet();
});
document.addEventListener('change', function (e) {
  var t = e.target;
  if (!t.closest || !t.closest('#bForm')) return;
  var al = t.closest('.alan[data-alan]');
  if (al && al.classList.contains('hatali') && !dogrula(formDegerleri())[al.getAttribute('data-alan')]) al.classList.remove('hatali');
  taslakKaydet();
});
window.addEventListener('popstate', function () {
  if (!B.veri) return;
  var id = urlIlan();
  B.ilan = id ? ilanBul(id) : null; B.formAcik = false;
  goster();
});

yukle();
