/* MemurOl Tercih Raporu sayfası. Mobil uygulamadan bağımsızdır; Supabase'ten yalnızca herkese açık atama verisini okur. */
(() => {
  // ------------------------------------------------------------------ AYARLAR (ödeme bilgileri buradan değişir)
  const CONFIG = {
    iban: '', // ör. 'TR00 0000 0000 0000 0000 0000 00'
    ibanName: '', // hesap sahibi
    whatsapp: '', // ülke koduyla, boşluksuz: 905xxxxxxxxx
    supabaseUrl: 'https://rhddiohcsjpcmqgrtoky.supabase.co',
    supabaseKey: 'sb_publishable_ZOhHIu2uqjKmIssxjJQNCA_A5905xdU', // herkese açık anahtar (uygulamada da gömülü)
    opens: '2026-12-17T00:00:00+03:00',
    closes: '2026-12-24T23:59:00+03:00',
  };

  const PLANS = [
    { id: 'rapor', name: 'Tercih Raporu', price: 149, for: 'Listesini kendisi kurmak isteyene', items: ['Bölümüne ve puan türüne uyan kadrolar', 'Geçmiş taban puanıyla şans: güçlü, sınırda, zor', 'Seçtiğin şehirlere göre filtre', 'Kadro kodlarıyla PDF rapor'] },
    { id: 'premium', name: 'Premium', price: 249, badge: 'En çok tercih edilen', best: true, for: 'Hazır ve doğru sıralı liste isteyene', items: ['Tercih Raporu\'ndaki her şey', 'Akıllı sıralama: 30 tercihlik hazır liste', 'Güvenli sıralama: en az 3 güvence tercihi', 'Özel şartlı kadrolar ayrıca işaretlenir', 'Son güne kadar 1 kez liste güncelleme'] },
    { id: 'pro', name: 'Profesyonel', price: 399, for: 'Her adımda yanında biri olsun isteyene', items: ['Premium\'daki her şey', 'Tercih dönemi boyunca WhatsApp\'tan soru-cevap', 'Sınırsız liste güncelleme', 'AİS\'e girmeden önce son kontrol', 'Öncelikli hazırlama'] },
    { id: 'soru', name: 'Soru-Cevap', price: 79, for: 'Sadece aklındaki soruları sormak isteyene', items: ['3 soruya yazılı yanıt', 'WhatsApp\'tan, 24 saat içinde', 'Nitelik kodu, sıralama, AİS adımları'] },
  ];

  const IL = 'Adana,Adıyaman,Afyonkarahisar,Ağrı,Aksaray,Amasya,Ankara,Antalya,Ardahan,Artvin,Aydın,Balıkesir,Bartın,Batman,Bayburt,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Düzce,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep,Giresun,Gümüşhane,Hakkari,Hatay,Iğdır,Isparta,İstanbul,İzmir,Kahramanmaraş,Karabük,Karaman,Kars,Kastamonu,Kayseri,Kırıkkale,Kırklareli,Kırşehir,Kilis,Kocaeli,Konya,Kütahya,Malatya,Manisa,Mardin,Mersin,Muğla,Muş,Nevşehir,Niğde,Ordu,Osmaniye,Rize,Sakarya,Samsun,Siirt,Sinop,Sivas,Şanlıurfa,Şırnak,Tekirdağ,Tokat,Trabzon,Tunceli,Uşak,Van,Yalova,Yozgat,Zonguldak'.split(',');
  const SCORE = { 'Ortaöğretim': 'P94', 'Ön lisans': 'P93', 'Lisans': 'P3', 'Yüksek lisans': 'P3' };
  const D = window.MO_DATA;

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const tl = (n) => `${n.toLocaleString('tr-TR')} TL`;

  // ------------------------------------------------------------------ durum
  const KEY = 'mo_tercih_v1';
  const st = Object.assign({ step: 0, edu: '', program: '', score: '', cities: [], priority: '', name: '', plan: 'premium', code: '' }, JSON.parse(localStorage.getItem(KEY) || '{}'));
  if (!st.code) st.code = 'MO-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));

  // ------------------------------------------------------------------ dönem / geri sayım
  (function phase() {
    const now = Date.now(), o = Date.parse(CONFIG.opens), c = Date.parse(CONFIG.closes);
    const pill = $('#phasePill'), cd = $('#countdown');
    if (now >= o && now <= c) {
      pill.textContent = 'KPSS 2026/2 tercih dönemi açık';
      pill.classList.add('live');
      const days = Math.floor((c - now) / 864e5), hrs = Math.floor(((c - now) % 864e5) / 36e5);
      cd.textContent = `Son tercih gününe ${days} gün ${hrs} saat kaldı · 24 Aralık 23.59`;
      cd.hidden = false;
    } else if (now < o) {
      cd.textContent = `Tercihler ${Math.ceil((o - now) / 864e5)} gün sonra başlıyor`;
      cd.hidden = false;
    }
  })();

  // ------------------------------------------------------------------ sihirbaz
  const steps = [
    {
      q: 'Hangi öğrenim düzeyiyle tercih yapacaksın?', hint: 'Merkezi atamada kendi öğrenim düzeyinin tablosundan tercih yaparsın.',
      render: () => `<div class="t-opts">${Object.keys(SCORE).map((e) => opt(e, st.edu === e, `KPSS ${SCORE[e]} puanı`)).join('')}</div>`,
      bind: (el) => el.querySelectorAll('.t-opt').forEach((b) => (b.onclick = () => { st.edu = b.dataset.v; if (!D.programs[st.edu].includes(st.program)) st.program = ''; save(); go(1); })),
      ok: () => !!st.edu || 'Öğrenim düzeyini seç.',
    },
    {
      q: 'Hangi bölümden mezunsun?', hint: 'Yazmaya başla, listeden seç. Listede yoksa kendin yaz.',
      render: () => `<input class="t-field" id="prog" list="progs" autocomplete="off" placeholder="ör. İşletme" value="${esc(st.program)}"><datalist id="progs">${(D.programs[st.edu] || []).map((p) => `<option value="${esc(p)}">`).join('')}</datalist>`,
      bind: (el) => { const i = $('#prog', el); i.oninput = () => { st.program = i.value.trim(); save(); }; setTimeout(() => i.focus(), 50); },
      ok: () => st.program.length > 1 || 'Bölümünü yaz.',
    },
    {
      q: () => `KPSS ${SCORE[st.edu] || 'P3'} puanın kaç?`, hint: 'Sonuç belgendeki puanı yaz. Virgüllü yazabilirsin.',
      render: () => `<input class="t-field" id="score" inputmode="decimal" placeholder="ör. 78,45" value="${esc(st.score)}">`,
      bind: (el) => { const i = $('#score', el); i.oninput = () => { st.score = i.value.trim(); save(); }; setTimeout(() => i.focus(), 50); },
      ok: () => { const v = num(st.score); return (v >= 40 && v <= 100) || 'Puanını 40 ile 100 arasında yaz.'; },
    },
    {
      q: 'Hangi şehirlerde çalışmak istersin?', hint: 'Birden fazla seçebilirsin. Fark etmiyorsa "Tüm Türkiye"yi seç.',
      render: () => `<div class="t-chips"><button type="button" class="t-chip" data-v="*" aria-pressed="${st.cities.includes('*')}">Tüm Türkiye</button>${IL.map((c) => `<button type="button" class="t-chip" data-v="${c}" aria-pressed="${st.cities.includes(c)}">${c}</button>`).join('')}</div>`,
      bind: (el) => el.querySelectorAll('.t-chip').forEach((b) => (b.onclick = () => {
        const v = b.dataset.v;
        if (v === '*') st.cities = st.cities.includes('*') ? [] : ['*'];
        else { st.cities = st.cities.filter((x) => x !== '*'); st.cities = st.cities.includes(v) ? st.cities.filter((x) => x !== v) : [...st.cities, v]; }
        save(); el.querySelectorAll('.t-chip').forEach((x) => x.setAttribute('aria-pressed', st.cities.includes(x.dataset.v)));
      })),
      ok: () => st.cities.length > 0 || 'En az bir şehir seç.',
    },
    {
      q: 'Senin için hangisi daha önemli?', hint: 'Listeni buna göre sıralarız.',
      render: () => `<div class="t-opts">${[
        ['yerles', 'Bir yere yerleşmek', 'Şehir ikinci planda, yeter ki atanayım'],
        ['denge', 'Dengeli', 'İstediğim yerleri denerim ama güvencem de olsun'],
        ['yer', 'İstediğim şehir', 'Sadece seçtiğim yerlere gitmek isterim'],
      ].map(([v, t, s]) => opt(t, st.priority === v, s, v)).join('')}</div>
      <label class="t-label" for="nm">Adın (raporda kullanılır)</label><input class="t-field" id="nm" autocomplete="given-name" placeholder="ör. Ayşe" value="${esc(st.name)}">`,
      bind: (el) => {
        el.querySelectorAll('.t-opt').forEach((b) => (b.onclick = () => { st.priority = b.dataset.v; save(); el.querySelectorAll('.t-opt').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
        const n = $('#nm', el); n.oninput = () => { st.name = n.value.trim(); save(); };
      },
      ok: () => (!st.priority ? 'Bir seçenek işaretle.' : st.name.length < 2 ? 'Adını yaz.' : true),
    },
  ];

  function opt(label, on, sub, v = label) {
    return `<button type="button" class="t-opt" data-v="${esc(v)}" aria-pressed="${on}"><span class="dot"></span><span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
  }
  const num = (s) => parseFloat(String(s).replace(',', '.')) || 0;

  function render() {
    const s = steps[st.step];
    $('#progBar').style.width = `${((st.step + 1) / steps.length) * 100}%`;
    $('#stepHost').innerHTML = `<p class="t-q">${typeof s.q === 'function' ? s.q() : s.q}</p><p class="t-hint">${s.hint}</p>${s.render()}<p class="t-err" id="err"></p>`;
    s.bind($('#stepHost'));
    $('#backBtn').style.visibility = st.step ? 'visible' : 'hidden';
    $('#nextBtn').textContent = st.step === steps.length - 1 ? 'Ön analizimi göster' : 'Devam';
  }
  function go(d) {
    if (d > 0) { const ok = steps[st.step].ok(); if (ok !== true) { $('#err').textContent = ok; return; } }
    if (d > 0 && st.step === steps.length - 1) return finish();
    st.step = Math.max(0, Math.min(steps.length - 1, st.step + d)); save(); render();
  }
  $('#nextBtn').onclick = () => go(1);
  $('#backBtn').onclick = () => go(-1);

  // ------------------------------------------------------------------ ön analiz (atama.ts mantığı)
  const words = (s) => ` ${String(s).toLocaleLowerCase('tr').replace(/[^a-zçğıöşüâîû0-9]+/g, ' ').trim()} `;
  const programFits = (codes, program, dict) => {
    const edu = codes.filter((x) => /^[234]\d{3}$/.test(x));
    if (!edu.length || edu.some((x) => /^[234]001$/.test(x))) return true;
    const mine = words(program);
    return mine.trim() !== '' && edu.some((x) => words(dict[x] ?? '').includes(mine));
  };
  const chance = (mine, base) => {
    if (base == null) return { label: 'Veri yok', tone: '' };
    const d = mine - base;
    if (d >= 1.5) return { label: 'Güvence', tone: 'ok' };
    if (d >= -1.5) return { label: 'Gerçekçi', tone: 'check' };
    return { label: 'Hedef', tone: 'danger' };
  };

  async function sb(path) {
    const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/${path}`, { headers: { apikey: CONFIG.supabaseKey } });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  async function analyze() {
    const per = (await sb('atama_periods?select=id&order=opens_at.desc.nullslast&limit=1'))[0];
    if (!per) return null;
    const type = SCORE[st.edu];
    let rows = [];
    for (let from = 0; ; from += 1000) {
      const page = await sb(`atama_positions?select=code,title,city,quota,qualification_codes,institutions(name)&period_id=eq.${encodeURIComponent(per.id)}&score_type=eq.${type}&order=code&offset=${from}&limit=1000`);
      rows.push(...page);
      if (page.length < 1000) break;
    }
    const all = !st.cities.length || st.cities.includes('*');
    const cityKey = new Set(st.cities.map((c) => c.toLocaleLowerCase('tr')));
    rows = rows.filter((r) => all || cityKey.has(String(r.city).toLocaleLowerCase('tr')));
    const quals = [...new Set(rows.flatMap((r) => r.qualification_codes || []).filter((x) => /^[234]\d{3}$/.test(x)))];
    const dict = {};
    for (let i = 0; i < quals.length; i += 300) (await sb(`qualification_codes?select=code,description&code=in.(${quals.slice(i, i + 300).join(',')})`)).forEach((q) => (dict[q.code] = q.description));
    const fit = rows.filter((r) => programFits(r.qualification_codes || [], st.program, dict));
    const base = {};
    const codes = fit.map((r) => r.code);
    for (let i = 0; i < codes.length; i += 150) (await sb(`atama_history?select=code,term,base_score&code=in.(${codes.slice(i, i + 150).join(',')})&order=term.desc`)).forEach((h) => { if (!(h.code in base)) base[h.code] = h.base_score == null ? null : Number(h.base_score); });
    const me = num(st.score);
    const list = fit.map((r) => ({ ...r, base: base[r.code] ?? null, ch: chance(me, base[r.code] ?? null) }));
    const count = (t) => list.filter((x) => x.ch.tone === t).length;
    list.sort((a, b) => (b.base ?? 101) - (a.base ?? 101));
    return { total: list.length, ok: count('ok'), check: count('check'), danger: count('danger'), sample: list };
  }

  async function finish() {
    $('#wizard').hidden = true;
    const box = $('#result');
    box.hidden = false;
    box.innerHTML = `<div class="card t-result"><h3>Ön analizin hazırlanıyor…</h3><p class="t-hint">Kadrolar taranıyor.</p></div>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    let a = null, failed = false;
    try { a = await analyze(); } catch { failed = true; }
    const cityTxt = st.cities.includes('*') ? 'Tüm Türkiye' : st.cities.slice(0, 6).join(', ') + (st.cities.length > 6 ? ` +${st.cities.length - 6}` : '');
    const summary = `<dl class="t-summary"><dt>Öğrenim</dt><dd>${esc(st.edu)} · KPSS ${SCORE[st.edu]} ${esc(st.score)}</dd><dt>Bölüm</dt><dd>${esc(st.program)}</dd><dt>Şehir</dt><dd>${esc(cityTxt)}</dd></dl>`;
    let body;
    if (a && a.total) {
      const show = a.sample.slice(0, 3), lock = a.sample.slice(3, 8);
      const row = (r, l) => `<li class="${l ? 'locked' : ''}"><span><b>${esc(r.title)}</b><br><span class="t-hint">${esc(r.institutions?.name || '')} · ${esc(r.city)}</span></span><span class="t-tag ${r.ch.tone}">${r.ch.label}</span></li>`;
      body = `<h3>${esc(st.name)}, sana uygun ${a.total} kadro bulduk</h3>${summary}
        <div class="t-tiers"><div class="t-tier danger"><b>${a.danger}</b><span>Hedef</span></div><div class="t-tier check"><b>${a.check}</b><span>Gerçekçi</span></div><div class="t-tier ok"><b>${a.ok}</b><span>Güvence</span></div></div>
        ${a.ok === 0 ? '<p class="note"><b>Dikkat:</b> Seçtiğin şehirlerde güvence kadron görünmüyor. Premium raporda şehir aralığını genişleterek sana güvence tercihleri ekleriz.</p>' : ''}
        <ul class="t-rows">${show.map((r) => row(r, false)).join('')}${lock.map((r) => row(r, true)).join('')}</ul>
        <p class="t-hint">Tam liste, akıllı sıralama ve kadro kodları raporda.</p>`;
    } else if (a && !a.total) {
      body = `<h3>${esc(st.name)}, seçimlerinde uygun kadro çıkmadı</h3>${summary}<p>Bölümün ya da şehirlerin çok dar olabilir. Raporda sana yakın alternatifleri ve şehir önerilerini çıkarırız.</p>`;
    } else {
      body = `<h3>${esc(st.name)}, ön kaydın hazır</h3>${summary}
        <p>${failed ? 'Kadro verisine şu an ulaşılamadı.' : "ÖSYM kadro tablolarını henüz yayımlamadı."} Tablolar yayımlandığı anda kadrolar sistemimize otomatik yüklenir; <b>ön kayıt yaptıranların raporu ilk hazırlanır.</b></p>`;
    }
    box.innerHTML = `<div class="card t-result">${body}
      <button class="btn btn-primary btn-block" type="button" data-pick="premium">Raporumu al</button>
      <p style="text-align:center;margin:12px 0 0"><a href="#paketler">Tüm paketleri gör</a> · <a href="#" id="redo">Bilgilerimi düzenle</a></p></div>`;
    $('#redo').onclick = (e) => { e.preventDefault(); st.step = 0; save(); box.hidden = true; $('#wizard').hidden = false; render(); };
    st.done = true; save();
  }

  // ------------------------------------------------------------------ paketler + ödeme
  $('#plans').innerHTML = PLANS.map((p) => `<div class="t-plan${p.best ? ' best' : ''}">${p.badge ? `<span class="badge">${p.badge}</span>` : ''}
    <h3>${p.name}</h3><p class="price">${tl(p.price)} <small>tek sefer</small></p><p class="for">${p.for}</p>
    <ul>${p.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
    <button class="btn ${p.best ? 'btn-primary' : 'btn-ghost'} btn-block" type="button" data-pick="${p.id}">${p.id === 'soru' ? 'Soru sor' : 'Seç'}</button></div>`).join('');

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    st.plan = b.dataset.pick; save();
    if (st.plan !== 'soru' && !st.done) { $('#basla').scrollIntoView({ behavior: 'smooth' }); $('#err') && ($('#err').textContent = 'Önce ön analizi tamamla, raporun bu bilgilerle hazırlanır.'); return; }
    openPay();
  });

  function waText() {
    const p = PLANS.find((x) => x.id === st.plan);
    const lines = [`Merhaba, MemurOl ${p.name} (${tl(p.price)}) için ödeme yaptım.`, `Sipariş kodu: ${st.code}`];
    if (st.done) lines.push('', `Ad: ${st.name}`, `Öğrenim: ${st.edu}`, `Bölüm: ${st.program}`, `Puan: KPSS ${SCORE[st.edu]} ${st.score}`, `Şehirler: ${st.cities.includes('*') ? 'Tüm Türkiye' : st.cities.join(', ')}`, `Öncelik: ${{ yerles: 'Bir yere yerleşmek', denge: 'Dengeli', yer: 'İstediğim şehir' }[st.priority] || '-'}`);
    if (st.plan === 'soru') lines.push('', 'Sorularım:', '1) ', '2) ', '3) ');
    lines.push('', 'Dekontu ekliyorum.');
    return lines.join('\n');
  }

  function openPay() {
    const p = PLANS.find((x) => x.id === st.plan);
    const ready = CONFIG.iban && CONFIG.whatsapp;
    $('#payBody').innerHTML = `<p class="t-hint" style="margin:0">Seçtiğin paket</p><h3 style="margin:2px 0 0;font-size:22px">${p.name} · ${tl(p.price)}</h3>
      <p style="margin:14px 0 0">Sipariş kodun: <span class="t-code">${st.code}</span></p>
      ${ready ? `<ol class="t-paysteps"><li><b>${tl(p.price)}</b> tutarını aşağıdaki IBAN'a gönder.</li><li>Açıklamaya sipariş kodunu (<b>${st.code}</b>) yaz.</li><li>Aşağıdaki butonla dekontu WhatsApp'tan gönder.</li></ol>
      <div class="t-iban"><span class="t-hint">Alıcı: ${esc(CONFIG.ibanName)}</span><code id="ibanTxt">${esc(CONFIG.iban)}</code><button type="button" class="t-copy" id="copyIban">IBAN'ı kopyala</button></div>
      <a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(waText())}">Dekontu WhatsApp'tan gönder</a>
      <p class="t-small">Ödemen onaylanınca raporun ${st.plan === 'soru' ? 'sorularının yanıtı' : ''} 24 saat içinde WhatsApp'tan gönderilir. Kılavuz henüz yayımlanmadıysa yayımlandığı gün hazırlanır.</p>`
      : `<p class="note">Ödeme kanalı çok yakında açılıyor. Bilgilerin bu cihazda kayıtlı; birazdan tekrar dene.</p>`}`;
    const c = $('#copyIban');
    if (c) c.onclick = (e) => { e.preventDefault(); navigator.clipboard?.writeText(CONFIG.iban.replace(/\s/g, '')); c.textContent = 'Kopyalandı'; };
    $('#pay').showModal();
  }

  // ------------------------------------------------------------------ rehber + sss
  $('#guideSteps').innerHTML = D.steps.map((s) => `<li><b>${esc(s.title)}</b> <span class="t-hint">(${esc(s.where)})</span><br>${esc(s.body.replace(/Tercih Robotu/g, 'Tercih raporu'))}</li>`).join('');
  $('#guideRules').innerHTML = D.rules.map((r) => `<div class="card rule-${r.tone}"><h3>${esc(r.title)}</h3><p>${esc(r.body)}</p></div>`).join('');
  const clean = (s) => s.replace(/Tercih Robotu'ndaki Akıllı sıralama bunu tek dokunuşla yapar\./, 'Premium rapordaki akıllı sıralama bunu senin için yapar.').replace(/Tercih Robotu profilindeki öğrenim düzeyine göre doğru puanı kendisi seçer\./, 'Raporun öğrenim düzeyine göre doğru puanla hazırlanır.').replace(/ Tercih Robotu'nda Haber ver'e dokunursan açıldığında bildirim göndeririz\./, ' Ön kayıt yaptırırsan raporun ilk hazırlananlardan olur.').replace(/MemurOl'da listeni hazırlar, kodları AİS'e girersin\./, 'Raporundaki kodları AİS\'e girersin.');
  $('#faq').innerHTML = D.faq.map((f) => `<details class="t-faq"><summary>${esc(f.q)}</summary><p>${esc(clean(f.a))}</p></details>`).join('');

  // mobilde sabit buton: sihirbaz görünmüyorken
  const fab = $('#fab');
  new IntersectionObserver(([e]) => fab.classList.toggle('show', !e.isIntersecting && !st.done)).observe($('#basla'));

  if (st.done) finish(); else render();
})();
