/* MemurOl rapor hazırlama aracı: sipariş mesajından kişiye özel tercih raporu (PDF) üretir.
 * Atama mantığı uygulamadaki src/lib/atama.ts ile aynıdır: bölüm uyumu (nitelik kodu), şans (geçmiş taban ±1,5), akıllı sıralama.
 * Müşteri verisi hiçbir yere gönderilmez; Supabase'ten yalnızca herkese açık kadro verisi okunur. */
(() => {
  const C = window.MO_CONFIG;
  const SCORE = { 'Ortaöğretim': 'P94', 'Ön lisans': 'P93', 'Lisans': 'P3', 'Yüksek lisans': 'P3' };
  const PLAN_NAME = { rapor: 'Tercih Raporu', premium: 'Premium', pro: 'Profesyonel' };
  const PRIO = { yerles: 'Bir yere yerleşmek', denge: 'Dengeli', yer: 'İstediğim şehir' };
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const num = (s) => parseFloat(String(s).replace(',', '.')) || 0;
  const low = (s) => String(s).toLocaleLowerCase('tr').trim();
  const fmt = (n) => (n == null ? '—' : n.toFixed(2).replace('.', ','));

  // ---------------------------------------------------------------- mesajdan doldur
  const fillFromMessage = () => {
    const t = $('#paste').value;
    const get = (k) => (t.match(new RegExp(`^\\s*${k}\\s*:\\s*(.+)$`, 'mi')) || [])[1]?.trim() || '';
    const plan = /Profesyonel/i.test(t) ? 'pro' : /Premium/i.test(t) ? 'premium' : /Tercih Raporu/i.test(t) ? 'rapor' : '';
    if (plan) $('#f_plan').value = plan;
    $('#f_code').value = get('Sipariş kodu');
    $('#f_name').value = get('Ad');
    const edu = get('Öğrenim'); if (SCORE[edu]) $('#f_edu').value = edu;
    $('#f_prog').value = get('Bölüm');
    const sc = get('Puan').match(/(\d+[.,]?\d*)\s*$/); $('#f_score').value = sc ? sc[1] : '';
    const ci = get('Şehirler'); $('#f_cities').value = /tüm türkiye/i.test(ci) ? '' : ci;
    const pr = get('Öncelik'); const pk = Object.keys(PRIO).find((k) => PRIO[k] === pr); if (pk) $('#f_prio').value = pk;
    $('#status').textContent = plan ? '' : 'Mesajda paket bulunamadı; elle seç.';
    return !!$('#f_prog').value && !!$('#f_score').value;
  };
  // Tek dokunuş: mesajdan doldur + raporu oluştur + rapora kaydır
  const auto = async () => { if (!fillFromMessage()) { $('#status').textContent = 'Mesajda bölüm/puan bulunamadı; bunun bir MemurOl sipariş mesajı olduğundan emin ol.'; return; } removed = new Set(); await build(); if (!$('#report').hidden) $('#report').scrollIntoView({ behavior: 'smooth' }); };
  $('#parseBtn').onclick = auto;
  $('#paste').addEventListener('paste', () => setTimeout(auto, 50));
  $('#clipBtn').onclick = async () => {
    try { $('#paste').value = await navigator.clipboard.readText(); auto(); }
    catch { $('#status').textContent = 'Panoya erişilemedi; mesajı aşağıdaki kutuya yapıştır.'; $('#paste').focus(); }
  };

  // ---------------------------------------------------------------- veri
  async function sb(path) {
    const r = await fetch(`${C.supabaseUrl}/rest/v1/${path}`, { headers: { apikey: C.supabaseKey } });
    if (!r.ok) throw new Error(`Supabase ${r.status}`);
    return r.json();
  }
  const cache = {};
  let demo = false;
  /** Örnek mod: kılavuz yokken akışı denemek ve tanıtım için uydurma kadrolar (raporda ÖRNEK damgası) */
  function demoData() {
    const inst = ['Adalet Bakanlığı', 'Sağlık Bakanlığı', 'Sosyal Güvenlik Kurumu', 'Tapu ve Kadastro Genel Müdürlüğü', 'Gelir İdaresi Başkanlığı', 'Karayolları Genel Müdürlüğü', 'Devlet Su İşleri', 'Milli Eğitim Bakanlığı'];
    const title = ['Memur', 'Veri Hazırlama ve Kontrol İşletmeni', 'Şef', 'Uzman Yardımcısı', 'Sosyal Güvenlik Denetmen Yardımcısı', 'Gelir Uzman Yardımcısı'];
    const city = ['Ankara', 'İzmir', 'İstanbul', 'Bursa', 'Antalya', 'Konya', 'Van', 'Erzurum', 'Diyarbakır', 'Samsun', 'Trabzon', 'Kayseri'];
    const rows = [], base = {}, term = {};
    for (let i = 0; i < 360; i++) {
      const code = String(3100 + i * 7);
      const q = [i % 4 === 0 ? '4001' : i % 4 === 1 ? '4521' : i % 4 === 2 ? '4041' : '4601'];
      if (i % 13 === 0) q.push('7212');
      rows.push({ code, title: title[i % 6], city: city[(i * 5) % 12], quota: 1 + (i % 3), qualification_codes: q, institutions: { name: inst[i % 8] } });
      base[code] = i % 19 === 0 ? null : Math.round((68 + ((i * 53) % 290) / 10) * 100) / 100; term[code] = '2026/1';
    }
    const dict = { '4001': 'Herhangi bir lisans programından mezun olmak', '4521': 'İktisat lisans programından mezun olmak', '4041': 'Hukuk lisans programından mezun olmak', '4601': 'İşletme lisans programından mezun olmak', '7212': 'En az B sınıfı sürücü belgesine sahip olmak' };
    return { period: 'ÖRNEK', max: 30, rows, dict, base, term };
  }
  async function load(type) {
    if (demo) return demoData();
    if (cache[type]) return cache[type];
    const per = (await sb('atama_periods?select=id,max_choices&order=opens_at.desc.nullslast&limit=1'))[0];
    if (!per) throw new Error('Kadro verisi yok: ÖSYM kılavuzu henüz yüklenmedi.');
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const page = await sb(`atama_positions?select=code,title,city,quota,qualification_codes,institutions(name)&period_id=eq.${encodeURIComponent(per.id)}&score_type=eq.${type}&order=code&offset=${from}&limit=1000`);
      rows.push(...page);
      if (page.length < 1000) break;
    }
    const quals = [...new Set(rows.flatMap((r) => r.qualification_codes || []))];
    const dict = {};
    for (let i = 0; i < quals.length; i += 300) (await sb(`qualification_codes?select=code,description&code=in.(${quals.slice(i, i + 300).join(',')})`)).forEach((q) => (dict[q.code] = q.description));
    const base = {}, term = {};
    const codes = rows.map((r) => r.code);
    for (let i = 0; i < codes.length; i += 150) (await sb(`atama_history?select=code,term,base_score&code=in.(${codes.slice(i, i + 150).join(',')})&order=term.desc`)).forEach((h) => { if (!(h.code in base)) { base[h.code] = h.base_score == null ? null : Number(h.base_score); term[h.code] = h.term; } });
    return (cache[type] = { period: per.id, max: per.max_choices || 30, rows, dict, base, term });
  }

  // ---------------------------------------------------------------- atama mantığı (atama.ts)
  const words = (s) => ` ${low(s).replace(/[^a-zçğıöşüâîû0-9]+/g, ' ').trim()} `;
  const programFits = (codes, program, dict) => {
    const edu = codes.filter((x) => /^[234]\d{3}$/.test(x));
    if (!edu.length || edu.some((x) => /^[234]001$/.test(x))) return true;
    const mine = words(program);
    return mine.trim() !== '' && edu.some((x) => words(dict[x] ?? '').includes(mine));
  };
  const tierOf = (me, b) => (b == null ? 'veri' : me - b >= 1.5 ? 'guvence' : me - b >= -1.5 ? 'gercekci' : 'hedef');
  const TIER = { hedef: ['Hedef', 'danger'], gercekci: ['Gerçekçi', 'check'], guvence: ['Güvence', 'ok'], veri: ['Yeni kadro', ''] };

  let removed = new Set(), last = null;

  function select(D, f) {
    const me = num(f.score);
    const wantAll = f.cities.length === 0;
    const inCity = (r) => wantAll || f.cities.includes(low(r.city));
    const all = D.rows
      .filter((r) => !removed.has(r.code) && programFits(r.qualification_codes || [], f.program, D.dict))
      .map((r) => ({ ...r, base: D.base[r.code] ?? null, term: D.term[r.code] || '', tier: tierOf(me, D.base[r.code] ?? null), special: (r.qualification_codes || []).filter((x) => !/^[234]\d{3}$/.test(x)) }));
    const local = all.filter(inCity);
    if (f.plan === 'rapor') {
      // Temel rapor: uygun kadroların tamamı (en çok 80), şansa göre
      const order = { hedef: 0, gercekci: 1, guvence: 2, veri: 3 };
      return { list: local.sort((a, b) => order[a.tier] - order[b.tier] || (b.base ?? 0) - (a.base ?? 0)).slice(0, 80), total: local.length, outside: 0, ranked: false };
    }
    const max = D.max;
    const by = (t) => local.filter((r) => r.tier === t);
    const q = f.prio === 'yerles' ? { hedef: 4, gercekci: 10, veri: 2 } : f.prio === 'yer' ? { hedef: 10, gercekci: 12, veri: 3 } : { hedef: 7, gercekci: 12, veri: 3 };
    const hedef = by('hedef').filter((r) => me - r.base >= -8).sort((a, b) => b.base - a.base).reverse(); // puana en yakın zorlar önce
    const pick = [];
    const take = (arr, n) => { for (const r of arr) { if (pick.length >= max || n <= 0) break; if (!pick.includes(r)) { pick.push(r); n--; } } };
    take(hedef, q.hedef);
    take(by('gercekci').sort((a, b) => b.base - a.base), q.gercekci);
    take(by('veri'), q.veri);
    take(by('guvence').sort((a, b) => b.base - a.base), max - pick.length); // kalan yer: puanına en yakın güvenceler
    take(by('gercekci').sort((a, b) => b.base - a.base), max - pick.length);
    take(hedef, max - pick.length);
    // Güvence yoksa (istediğim şehir öncelikli değilse) şehir dışından en yakın güvenceler eklenir
    let outside = 0;
    const safeNeed = (f.prio === 'yerles' ? 6 : 3) - pick.filter((r) => r.tier === 'guvence').length;
    if (safeNeed > 0 && f.prio !== 'yer') {
      const extra = all.filter((r) => !inCity(r) && r.tier === 'guvence').sort((a, b) => b.base - a.base).slice(0, safeNeed);
      for (const r of extra) { r.outside = true; if (pick.length >= max) pick.splice(pick.findIndex((x) => x.tier === 'hedef') >= 0 ? pick.map((x) => x.tier).lastIndexOf('hedef') : pick.length - 1, 1); pick.push(r); outside++; }
    }
    // Akıllı sıralama: taban yüksek (zor) üstte, güvence altta; verisi olmayan en üstte (atama.ts smartOrder)
    pick.sort((a, b) => (b.base ?? 101) - (a.base ?? 101));
    return { list: pick, total: local.length, outside, ranked: true };
  }

  // ---------------------------------------------------------------- rapor
  function form() {
    return {
      name: $('#f_name').value.trim() || 'Aday', code: $('#f_code').value.trim(), edu: $('#f_edu').value, program: $('#f_prog').value.trim(),
      score: $('#f_score').value.trim(), plan: $('#f_plan').value, prio: $('#f_prio').value,
      cities: $('#f_cities').value.split(',').map(low).filter(Boolean),
    };
  }

  async function build() {
    const f = form(); const st = $('#status');
    if (!f.program || !(num(f.score) >= 40)) { st.textContent = 'Bölüm ve puan gerekli.'; return; }
    st.textContent = 'Kadrolar yükleniyor…';
    let D;
    try { D = await load(SCORE[f.edu]); } catch (e) { st.textContent = e.message; return; }
    const S = select(D, f); last = { D, f };
    st.textContent = `${S.total} uygun kadro bulundu.`;
    render(D, f, S);
    $('#tools').hidden = false;
    const fn = `MemurOl-Tercih-${(f.name || 'Aday').replace(/\s+/g, '-')}-${f.code || ''}.pdf`.replace(/-\.pdf$/, '.pdf');
    $('#fname').textContent = fn; document.title = fn.replace(/\.pdf$/, '');
  }

  function render(D, f, S) {
    const me = num(f.score);
    const cnt = (t) => S.list.filter((r) => r.tier === t).length;
    const specials = [...new Set(S.list.flatMap((r) => r.special))].sort();
    const date = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    const cityTxt = f.cities.length ? f.cities.map((c) => c.replace(/^./, (x) => x.toLocaleUpperCase('tr'))).join(', ') : 'Tüm Türkiye';
    const rows = S.list.map((r, i) => {
      const [lab, tone] = TIER[r.tier];
      return `<tr>
        <td class="n">${S.ranked ? i + 1 : ''}</td>
        <td class="code">${esc(r.code)}</td>
        <td><b>${esc(r.title)}</b><br><span class="sub">${esc(r.institutions?.name || '')}</span>${r.special.length ? `<br><span class="sp">Özel şart: ${r.special.map(esc).join(', ')}</span>` : ''}</td>
        <td>${esc(r.city)}${r.outside ? '<br><span class="sp">şehir dışı güvence</span>' : ''}</td>
        <td class="c">${r.quota ?? ''}</td>
        <td class="c">${fmt(r.base)}${r.term && r.base != null ? `<br><span class="sub">${esc(r.term)}</span>` : ''}</td>
        <td><span class="t-tag ${tone}">${lab}</span></td>
        <td class="x no-print"><button type="button" data-rm="${esc(r.code)}" title="Çıkar">×</button></td>
      </tr>`;
    }).join('');
    const rep = $('#report');
    rep.hidden = false;
    rep.innerHTML = `
      <div class="no-print r-actions"><button type="button" class="btn btn-gold btn-block btn-lg" id="printTop">Kontrol ettim · PDF olarak kaydet</button></div>
      <header class="r-head">
        <div class="r-brand"><img src="/assets/mark.png" alt=""><span>Memur<b>Ol</b></span></div>
        <div class="r-meta">${esc(date)}${f.code ? `<br>Sipariş: ${esc(f.code)}` : ''}</div>
      </header>
      ${demo ? '<div class="r-demo">ÖRNEK RAPOR · Kadrolar temsilîdir, gerçek değildir</div>' : ''}<h1 class="r-title">Kişiye Özel Tercih Raporu</h1>
      <p class="r-sub">KPSS 2026/2 merkezi yerleştirme · ${esc(PLAN_NAME[f.plan])}</p>
      <table class="r-prof"><tr><td>Aday</td><td><b>${esc(f.name)}</b></td><td>Puan</td><td><b>KPSS ${SCORE[f.edu]} ${esc(f.score)}</b></td></tr>
        <tr><td>Öğrenim</td><td>${esc(f.edu)} · ${esc(f.program)}</td><td>Şehir</td><td>${esc(cityTxt)}</td></tr>
        <tr><td>Öncelik</td><td colspan="3">${esc(PRIO[f.prio])}</td></tr></table>
      <div class="r-sum">
        <div><b>${S.total}</b><span>bölümüne uygun kadro</span></div>
        <div class="danger"><b>${cnt('hedef')}</b><span>Hedef</span></div>
        <div class="check"><b>${cnt('gercekci')}</b><span>Gerçekçi</span></div>
        <div class="ok"><b>${cnt('guvence')}</b><span>Güvence</span></div>
      </div>
      ${S.ranked ? `<p class="r-note"><b>Bu liste AİS'e bu sırayla girilmek üzere hazırlandı.</b> Taban puanı yüksek (zor) kadrolar üstte, puanının rahat yettiği güvence kadroları altta. Yerleştirme, puanının yettiği ilk tercihte durur.${S.outside ? ` Seçtiğin şehirlerde yeterli güvence olmadığı için ${S.outside} şehir dışı güvence kadrosu eklendi; istemezsen AİS'e girmeden çıkarabilirsin.` : ''}</p>`
      : `<p class="r-note">Bölümüne ve puan türüne uyan kadrolar şansına göre gruplandı. Listeni kurarken zor kadroları üste, güvence kadrolarını alta koy.</p>`}
      <table class="r-list">
        <thead><tr><th>${S.ranked ? 'Sıra' : ''}</th><th>Kadro kodu</th><th>Kadro</th><th>İl</th><th>Kont.</th><th>Geçmiş taban</th><th>Şans</th><th class="no-print"></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8">Uygun kadro bulunamadı.</td></tr>'}</tbody>
      </table>
      ${specials.length ? `<h2 class="r-h2">Özel şart kodları</h2><p class="r-small">Bu kodlardaki şartı sağlamıyorsan o kadroyu AİS'e girme; yerleşirsen ataman yapılmaz.</p>
        <dl class="r-codes">${specials.map((c) => `<dt>${esc(c)}</dt><dd>${esc(D.dict[c] || 'Açıklama için ÖSYM kılavuzuna bak.')}</dd>`).join('')}</dl>` : ''}
      <h2 class="r-h2">AİS'e giriş</h2>
      <ol class="r-steps"><li>ais.osym.gov.tr adresine T.C. kimlik numaran ve ÖSYM şifrenle ya da e-Devlet ile gir.</li>
        <li>Tercih işlemleri bölümünde KPSS-2026/2 tercihini aç.</li>
        <li>Kadro kodlarını bu listedeki sırayla gir, <b>kaydet ve onayla</b>. Ekrandaki listeyi kontrol edip ekran görüntüsünü al.</li>
        <li>Son gün: 24 Aralık 2026, 23.59. Son saate bırakma.</li></ol>
      <footer class="r-foot">Geçmiş taban puanları ${esc(D.period)} kadrolarıyla eşleştirilen önceki dönem en küçük puanlarıdır; her dönem değişir ve yerleşme garantisi vermez. Bağlayıcı olan ÖSYM kılavuzudur. MemurOl bağımsız bir bilgilendirme hizmetidir, ÖSYM ile bağlantısı yoktur. · memurol.github.io/tercih · WhatsApp +${esc(C.whatsapp)}</footer>`;
    $('#printTop').onclick = () => window.print();
    rep.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { removed.add(b.dataset.rm); render(last.D, last.f, select(last.D, last.f)); }));
  }

  $('#demoBtn').onclick = () => {
    demo = true;
    $('#paste').value = 'Merhaba, MemurOl Premium (199 TL) için ödeme yaptım.\nSipariş kodu: MO-ORNK\n\nAd: Ayşe Yılmaz\nÖğrenim: Lisans\nBölüm: İktisat\nPuan: KPSS P3 82,35\nŞehirler: Ankara, İzmir, Bursa\nÖncelik: Dengeli\n\nDekontu ekliyorum.';
    auto();
  };
  $('#paste').addEventListener('input', () => (demo = false));
  $('#clipBtn').addEventListener('click', () => (demo = false), true);
  $('#buildBtn').onclick = () => { removed = new Set(); build(); };
  $('#printBtn').onclick = () => window.print();
})();
