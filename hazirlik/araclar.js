/* Sekmeler, klavye denemesi, sözlü denemesi ve uygulama ekranları. Yazılan hiçbir şey sunucuya gitmez. */
(() => {
  const CONFIG = window.MO_CONFIG, V = window.MO_DENE;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---- uygulama ekranları: seçili sekmenin konusu başta, herkesin kullandıkları sonda
  const E = {
    risk: ['Tercih Risk Analizi', 'Hangi tercihin güçlü, hangisi riskli?', 1],
    taban: ['Taban puanlar', 'Puanın kaç kadroya yetiyordu?'],
    klavye: ['Klavye testi', '3 dakikalık kâtiplik denemesi', 1],
    sinav: ['Sözlü hazırlık', '5 konudan 100 soru, süreli deneme'],
    kartlar: ['Hap bilgiler', 'Günde 5 kartla tekrar', 1],
    ilan: ['Şartların tek tek', 'Uygun musun, hemen gör'],
    ilanlar: ['İlan haritası', 'Belediye, üniversite, hastane, İŞKUR'],
    takibim: ['Son gün takibi', 'Kapanmadan hatırlatır'],
    maas: ['Maaş ve kira', 'Hangi ilde elinde ne kalır?', 1],
  };
  const SIRA = { tercih: ['risk', 'taban', 'ilan', 'ilanlar', 'takibim', 'maas'], klavye: ['klavye', 'sinav', 'ilan', 'ilanlar', 'takibim'], mulakat: ['sinav', 'kartlar', 'klavye', 'ilan', 'takibim'] };
  const ekranlar = (ad) => {
    const g = $('#ekranlar');
    g.innerHTML = SIRA[ad].map((f) => { const [t, s, y] = E[f]; return '<figure><div class="tel"><img src="/assets/hazirlik/' + f + '.webp?v=2" width="440" height="956" loading="lazy" alt="' + t + ' ekranı"></div><figcaption>' + (y && !CONFIG.yeniSurum ? '<i>Yeni sürümde</i>' : '') + '<b>' + t + '</b>' + s + '</figcaption></figure>'; }).join('');
    g.scrollLeft = 0;
  };

  // ---- sekmeler
  const tabs = [...document.querySelectorAll('[data-tab]')];
  const ac = (ad, odak) => tabs.forEach((t) => {
    const on = t.dataset.tab === ad;
    t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
    $('#p-' + t.dataset.tab).hidden = !on;
    if (on) ekranlar(ad);
    if (on && odak) t.focus();
  });
  tabs.forEach((t, i) => {
    t.onclick = () => { ac(t.dataset.tab); history.replaceState(null, '', '#' + t.dataset.tab); };
    t.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) ac(tabs[(i + d + tabs.length) % tabs.length].dataset.tab, true); };
  });
  const hash = () => { const h = location.hash.slice(1); ac(tabs.some((t) => t.dataset.tab === h) ? h : 'tercih'); };
  addEventListener('hashchange', hash); hash();

  // ---- klavye: uygulamadaki gibi büyük/küçük harf ve noktalama sayılmaz
  const SURE = 60, SAYFA = 24;
  const sade = (s) => s.toLocaleLowerCase('tr').replace(/[.,;:!?'’"()—–-]/g, '').trim();
  const hedef = V.metin.split(/\s+/);
  const yaz = $('#k-yaz'), metin = $('#k-metin'), ks = $('#k-sonuc');
  let kalan = SURE, saat = null, bitis = 0;
  const puanla = (bitti) => {
    const p = yaz.value.split(/\s+/).filter(Boolean), tam = bitti || /\s$/.test(yaz.value) ? p.length : Math.max(0, p.length - 1);
    let d = 0, y = 0; const dogru = [];
    for (let i = 0; i < tam && i < hedef.length; i++) { dogru[i] = sade(p[i]) === sade(hedef[i]); dogru[i] ? d++ : y++; }
    return { tam, d, y, dogru };
  };
  const ciz = (bitti) => {
    const s = puanla(bitti), bas = Math.floor(s.tam / SAYFA) * SAYFA;
    metin.innerHTML = hedef.slice(bas, bas + SAYFA).map((w, j) => { const i = bas + j; return '<span class="' + (i < s.tam ? (s.dogru[i] ? 'ok' : 'no') : i === s.tam ? 'simdi' : '') + '">' + esc(w) + '</span>'; }).join(' ');
    $('#k-dogru').textContent = s.d; $('#k-yanlis').textContent = s.y; $('#k-sure').textContent = kalan;
    return s;
  };
  const bitir = () => {
    clearInterval(saat); saat = null; yaz.disabled = true;
    const s = ciz(true), uc = s.d * 3, oran = s.d + s.y ? s.y / (s.d + s.y) : 0, tamam = uc >= 90 && oran <= 0.4;
    ks.hidden = false;
    ks.innerHTML = '<h2>1 dakikada <em>' + s.d + ' doğru kelime.</em></h2><p>Bu hızla 3 dakikada yaklaşık <b>' + uc + '</b> doğru kelime yazarsın. Zabıt kâtipliği uygulama sınavında en az 90 doğru kelime istenir' + (tamam ? '; bu tempoyu koru.' : s.d ? (oran > 0.4 ? '. Yanlış oranın yüksek: önce doğruluğa çalış.' : '. Günde birkaç deneme farkı kapatır.') : '.') + '</p>'
      + '<a class="btn btn-gold btn-lg btn-block" href="/indir/">' + (CONFIG.yeniSurum ? '3 dakikalık denemeyi uygulamada yap' : 'Uygulamayı indir, 3 dakikalık deneme yeni sürümde') + '</a><button class="btn btn-ghost btn-block" type="button" id="k-tekrar">Yeniden dene</button>';
    $('#k-tekrar').onclick = () => { kalan = SURE; yaz.value = ''; yaz.disabled = false; ks.hidden = true; ciz(); yaz.focus(); };
  };
  yaz.addEventListener('input', () => {
    if (!saat && yaz.value.trim()) {
      bitis = Date.now() + SURE * 1000;
      saat = setInterval(() => { kalan = Math.max(0, Math.ceil((bitis - Date.now()) / 1000)); $('#k-sure').textContent = kalan; if (!kalan) bitir(); }, 250);
    }
    ciz();
  });
  yaz.addEventListener('paste', (e) => e.preventDefault());
  ciz();

  // ---- sözlü: cevabı aç, söylediklerini işaretle
  const kutu = $('#m-kutu'); let no = 0, soylenen = 0, toplam = 0;
  const soru = () => {
    const q = V.sorular[no];
    kutu.innerHTML = '<div class="ilerleme" aria-hidden="true">' + V.sorular.map((_, i) => '<i class="' + (i < no ? 'ok' : i === no ? 'simdi' : '') + '"></i>').join('') + '</div><p class="donem">' + esc(q.konu) + ' · ' + (no + 1) + '/' + V.sorular.length + '</p><h2>' + esc(q.soru) + '</h2><p id="m-ip">Cevabını sesli söyle, sonra aç.</p><button class="btn btn-primary btn-block" type="button" id="m-ac">Cevabı aç</button>';
    $('#m-ac').onclick = () => {
      $('#m-ip').textContent = 'Hangilerini söyledin? İşaretle.';
      $('#m-ac').outerHTML = '<div class="maddeler">' + q.points.map((p) => '<label><input type="checkbox"><span>' + esc(p) + '</span></label>').join('') + '</div><p class="kucuk">Kaynak: ' + esc(q.kaynak) + ' (' + esc(V.tarih) + ' tarihli metin)</p><button class="btn btn-primary btn-block" type="button" id="m-ileri">' + (no + 1 < V.sorular.length ? 'Sonraki soru' : 'Sonucu gör') + '</button>';
      $('#m-ileri').onclick = () => { soylenen += kutu.querySelectorAll('input:checked').length; toplam += q.points.length; no++; no < V.sorular.length ? soru() : son(); };
    };
  };
  const son = () => {
    const o = Math.round((soylenen / toplam) * 100);
    kutu.innerHTML = '<div class="halka" style="--o:' + o + '"><b>%' + o + '</b></div><h2 class="orta">' + toplam + ' maddenin <em>' + soylenen + ' tanesini</em> söyledin.</h2><p class="orta">Uygulamada 5 konudan ' + V.toplam + ' soru ve süreli deneme var.</p><a class="btn btn-gold btn-lg btn-block" href="/indir/">Uygulamada devam et</a><button class="btn btn-ghost btn-block" type="button" id="m-bas">Baştan başla</button>';
    $('#m-bas').onclick = () => { no = soylenen = toplam = 0; soru(); };
  };
  soru();

  if (/^https:\/\/t\.me\//.test(CONFIG.telegram || '')) { $('#telegram').hidden = false; $('#telegram').innerHTML = '<a href="' + esc(CONFIG.telegram) + '" rel="noopener">Telegram kanalımıza katıl</a>'; }
})();
