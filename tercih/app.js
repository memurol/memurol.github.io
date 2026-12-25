/* MemurOl Tercih Raporu sayfası. Mobil uygulamadan bağımsızdır; Supabase'ten yalnızca herkese açık atama verisini okur. */
(() => {
  // ------------------------------------------------------------------ AYARLAR (ödeme bilgileri buradan değişir)
  const CONFIG = window.MO_CONFIG;
  if (CONFIG.ibanEnc && !CONFIG.iban) CONFIG.iban = atob(CONFIG.ibanEnc);
  const PLANS = window.MO_PLANS;
  const CLOSED = Date.now() > Date.parse(CONFIG.closes); // dönem bitti: satış ekranı gizli (index.html başındaki kural ile aynı)

  const IL = 'Adana,Adıyaman,Afyonkarahisar,Ağrı,Aksaray,Amasya,Ankara,Antalya,Ardahan,Artvin,Aydın,Balıkesir,Bartın,Batman,Bayburt,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Düzce,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep,Giresun,Gümüşhane,Hakkari,Hatay,Iğdır,Isparta,İstanbul,İzmir,Kahramanmaraş,Karabük,Karaman,Kars,Kastamonu,Kayseri,Kırıkkale,Kırklareli,Kırşehir,Kilis,Kocaeli,Konya,Kütahya,Malatya,Manisa,Mardin,Mersin,Muğla,Muş,Nevşehir,Niğde,Ordu,Osmaniye,Rize,Sakarya,Samsun,Siirt,Sinop,Sivas,Şanlıurfa,Şırnak,Tekirdağ,Tokat,Trabzon,Tunceli,Uşak,Van,Yalova,Yozgat,Zonguldak'.split(',');
  const SCORE = { 'Ortaöğretim': 'P94', 'Ön lisans': 'P93', 'Lisans': 'P3', 'Yüksek lisans': 'P3' };
  const D = window.MO_DATA;

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const tl = (n) => `${n.toLocaleString('tr-TR')} TL`;

  // ------------------------------------------------------------------ durum
  const KEY = 'mo_tercih_v1';
  const st = Object.assign({ step: 0, edu: '', program: '', score: '', cities: [], priority: '', name: '', plan: 'premium', code: '', gender: '', lic: [], noLic: false, yds: '', docs: [], docsSet: false, by: '', x94: '', x94prog: '', x93: '', x93prog: '' }, JSON.parse(localStorage.getItem(KEY) || '{}'));
  if (!st.code) st.code = 'MO-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));

  // ------------------------------------------------------------------ kılavuz durumu: veri yoksa ön sipariş modu
  let HAS_DATA = null;
  const dataCheck = fetch(`${CONFIG.supabaseUrl}/rest/v1/atama_periods?select=id&limit=1`, { headers: { apikey: CONFIG.supabaseKey } })
    .then((r) => r.json()).then((j) => (HAS_DATA = Array.isArray(j) && j.length > 0)).catch(() => (HAS_DATA = false))
    .then(() => {
      $('#presale').hidden = HAS_DATA;
      if (HAS_DATA) return;
      $('#topbar').hidden = false; $('#waitBox').hidden = false;
      $('#baslaSub').textContent = '6 kısa soru: bilgilerini kaydet, kılavuz çıktığı gün raporun hazır olsun.';
      const pill = $('#phasePill'); pill.textContent = 'KPSS 2026/2 · ÖSYM kılavuzu bekleniyor'; pill.classList.remove('live');
    });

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

  // ---------------------------------------------------------------- özel şartlar (uygulamadaki specialCodes.ts ile aynı)
  // auto: cinsiyet, ehliyet, YDS · belge: kullanıcının işaretledikleri · bilgi (vardiya, arazi): elemez · kurum özel şartı: "kontrol et"
  const OZEL = (() => {
    const INFO = new Set(['7300', '7257', '7247', '7248']);
    const LIC = { 6506: 'B', 6510: 'C', 6514: 'D', 6516: 'G' };
    const UP = { B: ['B', 'C', 'D', 'E'], C: ['C', 'E'], D: ['D', 'E'], G: ['G'] };
    const YDS = { 7107: 90, 7113: 60, 7115: 50 };
    const DOCS = [['avukat', 'Avukatlık ruhsatı', ['7205', '7207']], ['guvenlik', 'Özel güvenlik kimlik kartı', ['6551']], ['bilgisayar', 'MEB bilgisayar işletmenliği sertifikası', ['6225']], ['ates', 'Kalorifer/doğalgaz ateşçiliği sertifikası', ['6251', '6297']]];
    const DOC_OF = {};
    DOCS.forEach(([k, , cs]) => cs.forEach((c) => (DOC_OF[c] = k)));
    const isEdu = (c) => /^[2345]\d{3}$/.test(c);
    // Kılavuz "Başvurma Özel Şartları" (KPSS 2026/2): i = bilgi (elemez) · a = doğum yılı şartı · d = belge · k = kontrol et (+ doğum yılı üst sınırı)
    const KURUM = {"6262":["i","Temizlik: kurumda öncelikle temizlik hizmetlerinde çalıştırılırsın."],"7348":["i","Destek personeli: kurumun ihtiyacına göre temizlik, taşıma, bakım, bahçe gibi işlerde çalıştırılırsın."],"7322":["i","DHMİ: atandığın yerde en az 4 yıl çalışma zorunluluğu var; bazı pozisyonlar vardiyalı."],"7324":["i","TMO: atandığın yerde en az 3 yıl çalışma zorunluluğu; geçici görev, vardiya ve fazla mesai olabilir."],"7325":["i","Gelir İdaresi: atandığın yerde fiilen 2 yıl (avukatlar 3 yıl) çalışma zorunluluğu var."],"7326":["i","Hazine ve Maliye: atandığın il sınırlarında fiilen 2 yıl çalışma zorunluluğu var."],"7364":["i","DMO: atandığın ilde (sağlık ve eş durumu dışında) en az 3 yıl çalışma zorunluluğu var."],"7374":["i","Türkşeker: atandığın yerde en az 3 yıl çalışma zorunluluğu; geçici görev, vardiya ve fazla mesai olabilir."],"7377":["i","TEİAŞ: atandığın işyerinde en az 2 yıl yer değiştirme talep edemezsin."],"7315":["a","İcra memuru: 17 Aralık 1996 ve sonrasında doğmuş olmak (30 yaşını bitirmemiş olmak) gerekir.",1997],"7328":["a","TCDD Hareket Memuru / Hat Bakım Onarım Memuru / Sürveyan: 17 Aralık 1996 ve sonrasında doğmuş olmak (30 yaşını doldurmamış olmak) gerekir.",1997],"7304":["k","Silahlı güvenlik: 21 yaşını doldurmuş olmak (25 Aralık 2005 ve sonrası doğanlar tercih edemez), silahlı özel güvenlik eğitimi ve 'silahlı özel güvenlik görevlisi olur' ibareli sağlık kurulu raporu gerekir.",0,2005],"7303":["k","Koruma ve güvenlik: özel güvenlik temel eğitimi, görevine engel sağlık sorunu olmaması ve olumlu güvenlik soruşturması gerekir."],"7302":["i","Şoför: istenen ehliyet ya da onu kapsayan üst sınıf ehliyet gerekir (ör. B istenen kadroya BE de olur)."],"7321":["k","Apron memuru: renk körlüğü, ileri işitme/görme kaybı, epilepsi, kekemelik ya da psikolojik rahatsızlık olmamalı; sağlık kurulu raporu gerekir."],"7323":["k","Köprü operatörü (DHMİ): en az 1,70 m boy, belirtilen sağlık sorunlarının olmaması ve sağlık kurulu raporu gerekir."],"7327":["k","TCDD İşletmesi: atandığın yerde 5 yıl çalışma zorunluluğu; Hareket Memuru ve mühendisler için psikoteknik ve sağlık şartı, 7/24 ve uzak istasyonlarda çalışma."],"7368":["k","TCDD Taşımacılık: atandığın yerde 5 yıl çalışma zorunluluğu; 7/24 vardiyalı çalışma, psikoteknik ve sağlık yeterliliği gerekir."],"7376":["k","TTK: ağır ve çok tehlikeli işlerde çalışmaya engel sağlık durumu olmadığını gösteren sağlık kurulu raporu gerekir."],"7337":["k","Denizcilik sörvey mühendisi: denizcilikte en az 1 yıl iş deneyimi (ya da Bakanlıkta 3 yıl hizmet ve eğitim) ve renk körlüğü / %40 üzeri engel olmadığına dair sağlık raporu gerekir."],"7347":["d","Kaloriferci: MEB onaylı ateşçilik sertifikası, ustalık/kalfalık belgesi ya da okulda ilgili dersi aldığını gösteren belge gerekir.","ates"],"7361":["d","Avukat: tercihlerin son günü itibarıyla avukatlık ruhsatnamesine sahip olmak gerekir.","avukat"],"7332":["k","Dil ve konuşma terapisti: bu bölümün lisansı ya da başka lisans üzerine bu alanda yüksek lisans/doktora gerekir."],"7333":["k","Odyolog: bu bölümün lisansı ya da başka lisans üzerine bu alanda yüksek lisans/doktora gerekir."],"7334":["k","Perfüzyonist: bu bölümün lisansı ya da başka lisans üzerine bu alanda yüksek lisans/doktora gerekir."],"7335":["k","Sağlık fizikçisi: belirtilen lisans bölümleri üzerine ilgili alanda yüksek lisans gerekir."]};
    const kurum = (c, p) => {
      const [t, , x, y] = KURUM[c], by = parseInt(p.by, 10) || 0;
      if (t === 'i') return 'ok';
      if (t === 'a') return !by ? 'unknown' : by >= x ? 'ok' : by === x - 1 ? 'unknown' : 'no';
      if (t === 'd') return !p.docsSet ? 'unknown' : (p.docs || []).includes(x) ? 'ok' : x === 'avukat' ? 'no' : 'unknown';
      return y && by > y ? 'no' : 'unknown';
    };
    const one = (c, p) => {
      if (isEdu(c) || INFO.has(c)) return 'ok';
      if (KURUM[c]) return kurum(c, p);
      if (c === '1101' || c === '1103') return !p.gender ? 'unknown' : (c === '1101') === (p.gender === 'Erkek') ? 'ok' : 'no';
      if (LIC[c]) {
        const own = p.lic || [];
        if (own.some((o) => UP[LIC[c]].includes(o))) return 'ok';
        return p.noLic || (own.length && LIC[c] !== 'G') ? 'no' : 'unknown';
      }
      if (YDS[c]) { const y = parseFloat(String(p.yds || '').replace(',', '.')); return isNaN(y) ? 'unknown' : y >= YDS[c] ? 'ok' : 'no'; }
      if (DOC_OF[c]) return !p.docsSet ? 'unknown' : (p.docs || []).includes(DOC_OF[c]) ? 'ok' : 'no';
      return 'unknown';
    };
    /** v: ok | no | unknown · u: kontrol edilmesi gereken kodlar */
    const verdict = (codes, p) => {
      const u = [];
      for (const c of codes || []) { const v = one(c, p); if (v === 'no') return { v: 'no', u: [] }; if (v === 'unknown') u.push(c); }
      return { v: u.length ? 'unknown' : 'ok', u };
    };
    return { verdict, DOCS, INFO, KURUM };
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
      q: () => (st.edu === 'Ortaöğretim' ? 'Hangi liseden / alandan mezunsun?' : 'Hangi bölümden mezunsun?'),
      hint: () => (st.edu === 'Ortaöğretim' ? 'Düz liseysen "Genel lise" seç. Meslek lisesiysen alanını ve dalını seç (ör. "Muhasebe ve finansman - Muhasebe"); bazı kadrolar belirli dal ister. Listede yoksa kendin yaz.' : 'Yazmaya başla, ÖSYM listesinden seç. Listede yoksa kendin yaz.'),
      render: () => `<input class="t-field" id="prog" list="progs" autocomplete="off" placeholder="ör. İşletme" value="${esc(st.program)}"><datalist id="progs">${(D.programs[st.edu] || []).map((p) => `<option value="${esc(p)}">`).join('')}</datalist>`,
      bind: (el) => { const i = $('#prog', el); i.oninput = () => { st.program = i.value.trim(); save(); }; setTimeout(() => i.focus(), 50); },
      ok: () => st.program.length > 1 || 'Bölümünü yaz.',
    },
    {
      q: () => `KPSS ${SCORE[st.edu] || 'P3'} puanın kaç?`, hint: 'Sonuç belgendeki puanı yaz. Virgüllü yazabilirsin.',
      render: () => `<input class="t-field" id="score" inputmode="decimal" placeholder="ör. 78,45" value="${esc(st.score)}">${extraScoreHtml()}`,
      bind: (el) => {
        const i = $('#score', el); i.oninput = () => { st.score = i.value.trim(); save(); }; setTimeout(() => i.focus(), 50);
        el.querySelectorAll('[data-x]').forEach((x) => (x.oninput = () => { st[x.dataset.x] = x.value.trim(); save(); }));
      },
      ok: () => {
        const v = num(st.score); if (!(v >= 40 && v <= 100)) return 'Puanını 40 ile 100 arasında yaz.';
        for (const [k, l] of [['x94', 'P94'], ['x93', 'P93']]) if (st[k] && !(num(st[k]) >= 40 && num(st[k]) <= 100)) return `${l} puanını 40 ile 100 arasında yaz ya da boş bırak.`;
        if (st.x93 && st.x93prog.length < 2) return 'P93 puanı için ön lisans bölümünü yaz.';
        return true;
      },
    },
    {
      q: 'Hangi şehirlerde çalışmak istersin?', hint: 'Birden fazla seçebilirsin; en çok istediğin şehri ilk seç, listeni bu sırayla kurarız. Fark etmiyorsa "Tüm Türkiye"yi seç.',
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
      q: 'Kadroların özel şartları', hint: 'Bazı kadrolar cinsiyet, ehliyet, YDS ya da belge ister. Sağlamadığın şartı isteyen kadroları listene koymayız. Emin değilsen boş bırak.',
      render: () => {
        const chip = (g, v, on, label = v) => `<button type="button" class="t-chip" data-g="${g}" data-v="${esc(v)}" aria-pressed="${on}">${esc(label)}</button>`;
        return `<p class="t-label">Cinsiyet</p><div class="t-chips">${['Kadın', 'Erkek'].map((v) => chip('gender', v, st.gender === v)).join('')}</div>
        <p class="t-label">Sürücü belgen</p><div class="t-chips">${['B', 'C', 'D'].map((v) => chip('lic', v, st.lic.includes(v), `${v} sınıfı`)).join('')}${chip('lic', 'yok', st.noLic, 'Yok')}</div>
        <label class="t-label" for="by">Doğum yılın</label><input class="t-field" id="by" inputmode="numeric" maxlength="4" placeholder="ör. 1998 · bazı kadrolarda yaş sınırı var" value="${esc(st.by)}">
        <label class="t-label" for="yds">YDS / YÖKDİL İngilizce puanın</label><input class="t-field" id="yds" inputmode="decimal" placeholder="Yoksa boş bırak" value="${esc(st.yds)}">
        <p class="t-label">Sende olan belgeler <small class="t-hint">(işaretlemediklerin yok sayılır)</small></p><div class="t-chips">${OZEL.DOCS.map(([k, l]) => chip('docs', k, st.docs.includes(k), l)).join('')}</div>`;
      },
      bind: (el) => {
        el.querySelectorAll('.t-chip').forEach((b) => (b.onclick = () => {
          const g = b.dataset.g, v = b.dataset.v;
          if (g === 'gender') st.gender = st.gender === v ? '' : v;
          if (g === 'lic') { if (v === 'yok') { st.noLic = !st.noLic; st.lic = []; } else { st.noLic = false; st.lic = st.lic.includes(v) ? st.lic.filter((x) => x !== v) : [...st.lic, v]; } }
          if (g === 'docs') st.docs = st.docs.includes(v) ? st.docs.filter((x) => x !== v) : [...st.docs, v];
          save();
          el.querySelectorAll('.t-chip').forEach((x) => {
            const gg = x.dataset.g, vv = x.dataset.v;
            x.setAttribute('aria-pressed', gg === 'gender' ? st.gender === vv : gg === 'lic' ? (vv === 'yok' ? st.noLic : st.lic.includes(vv)) : st.docs.includes(vv));
          });
        }));
        const y = $('#yds', el); y.oninput = () => { st.yds = y.value.trim(); save(); };
        const b = $('#by', el); b.oninput = () => { st.by = b.value.replace(/\D/g, '').slice(0, 4); save(); };
      },
      ok: () => { if (st.by && !(+st.by >= 1955 && +st.by <= 2010)) return 'Doğum yılını 4 haneli yaz (ör. 1998) ya da boş bırak.'; st.docsSet = true; save(); return true; },
    },
    {
      q: 'Senin için hangisi daha önemli?', hint: 'Listendeki 30 kadroyu buna göre seçer ve sıralarız.',
      render: () => `<div class="t-opts">${[
        ['yerles', 'Bir yere yerleşmek', 'Şehir fark etmez; yerleşme şansı en yüksek kadrolar'],
        ['denge', 'Dengeli', 'Önce seçtiğin şehirler; yetmezse şehir dışından güvenli kadro'],
        ['yer', 'İstediğim şehir', 'Sadece seçtiğim şehirler, seçtiğim sırayla'],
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

  // Sipariş verdikten sonra bilgilerini tamamlayan müşteri: ?guncelle bağlantısı yalnızca özel şart sorusunu açar, ödeme ekranı yok
  const UPDATE = /guncelle/i.test(location.search + location.hash);
  // Düzeltme modu: tüm sorular önceki cevaplarla dolu gelir, yanlış olan değiştirilir, tüm bilgiler tek mesajda gider
  const UPD = steps.map((_, i) => i);
  const ozelLines = () => [`Cinsiyet: ${st.gender || 'Belirtilmedi'}`, `Ehliyet: ${st.noLic ? 'Yok' : st.lic.length ? st.lic.join(', ') : 'Belirtilmedi'}`, `YDS: ${st.yds || 'Belirtilmedi'}`, `Doğum yılı: ${st.by || 'Belirtilmedi'}`,
    `Belgeler: ${!st.docsSet ? 'Belirtilmedi' : st.docs.length ? OZEL.DOCS.filter(([k]) => st.docs.includes(k)).map(([, l]) => l).join(', ') : 'Yok'}`];
  function sendUpdate() {
    st.docsSet = true; save();
    const full = UPD.length > 1;
    const plan = st.done && PLANS.find((x) => x.id === st.plan);
    const msg = full
      ? [`Merhaba, raporum için güncel bilgilerim:`, ...(plan ? [`Paket: ${plan.name}`] : []), ...(st.done ? [`Sipariş kodu: ${st.code}`] : []), '', ...orderLines(), ...ozelLines()].join('\n')
      : ['Merhaba, raporum için özel şart bilgilerim:', ...(st.name ? [`Ad: ${st.name}`] : []), ...(st.done ? [`Sipariş kodu: ${st.code}`] : []), ...ozelLines()].join('\n');
    location.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
  }
  function render() {
    if (UPDATE && !UPD.includes(st.step)) st.step = UPD[0];
    const s = steps[st.step];
    $('#progBar').style.width = `${((st.step + 1) / steps.length) * 100}%`;
    $('#stepHost').innerHTML = `<p class="t-q">${typeof s.q === 'function' ? s.q() : s.q}</p><p class="t-hint">${typeof s.hint === 'function' ? s.hint() : s.hint}</p>${s.render()}<p class="t-err" id="err"></p>`;
    s.bind($('#stepHost'));
    $('#backBtn').style.visibility = (UPDATE ? st.step !== UPD[0] : st.step) ? 'visible' : 'hidden';
    if (UPDATE) { $('#nextBtn').textContent = st.step === UPD[UPD.length - 1] ? "Bilgilerimi WhatsApp'tan gönder" : 'Devam'; return; }
    $('#nextBtn').textContent = st.step === steps.length - 1 ? (HAS_DATA === false ? 'Bilgilerimi kaydet' : 'Ön analizimi göster') : 'Devam';
  }
  function go(d) {
    if (UPDATE) {
      const i = UPD.indexOf(st.step);
      if (d > 0) { const ok = steps[st.step].ok(); if (ok !== true) { $('#err').textContent = ok; return; } if (i === UPD.length - 1) return sendUpdate(); }
      st.step = UPD[Math.max(0, Math.min(UPD.length - 1, i + d))]; save(); render(); return;
    }
    if (d > 0) { const ok = steps[st.step].ok(); if (ok !== true) { $('#err').textContent = ok; return; } }
    if (d > 0 && st.step === steps.length - 1) return finish();
    st.step = Math.max(0, Math.min(steps.length - 1, st.step + d)); save(); render();
  }
  $('#nextBtn').onclick = () => go(1);
  $('#backBtn').onclick = () => go(-1);

  // ------------------------------------------------------------------ ön analiz (atama.ts mantığı)
  const ALIAS = { 'veteriner hekimliği': ['veteriner', 'veterinerlik'], veteriner: ['veteriner hekimliği'], paramedik: ['ilk ve acil yardım'], 'ilk ve acil yardım': ['paramedik'], 'iş makineleri operatörlüğü': ['iş makineleri'], 'siyaset bilimi ve kamu yönetimi': ['kamu yönetimi ve siyaset bilimi'], 'kamu yönetimi ve siyaset bilimi': ['siyaset bilimi ve kamu yönetimi'], veterinerlik: ['veteriner sağlık'], 'anadolu imam hatip lisesi': ['imam hatip', 'anadolu imam hatip lisesi programı', 'imam hatip lisesi programı'], 'raylı sistemler elektrik ve elektronik': ['raylı sistemler elektrik ve elektronik teknolojisi', 'raylı sistemler elektrik elektronik teknolojisi'], 'bilgisayarlı muhasebe ve vergi uygulama': ['bilgisayarlı muhasebe ve vergi uygulamaları'], 'ingiliz dili ve amerikan külltürü': ['ingiliz dili ve amerikan kültürü'], 'fotoğraf ve grafik sanatlar': ['fotograf ve grafik sanatlar'], 'ekonomi yönetim bilimleri programları': ['ekonomi yönetim bilimleri'], 'adalet meslek yüksekokulu': ['adalet meslek yüksekokulundan'], 'patoloji laboratuvar': ['pataloji laboratuar'] };
  const cleanClause = (s) =>
    String(s || '')
      .toLocaleLowerCase('tr').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/ortaöğretim kurumlarının\s+/g, '')
      // Adında virgül olan resmî program adları (ör. "İşletme, Muhasebe ve Ticaret Öğretmenliği") virgülden bölünmesin
      .replace(/petrol\-gaz boru hatlarının ve depolarının projelendirilmesi\s*,\s*inşaası ve işletilmesi|şehir mühendisliği\s*,\s*şehir geliştirme ve yönetimi|moleküler biyoloji\s*,\s*genetik ve biyomühendislik|uluslararası ticaret\s*,\s*lojistik ve işletmecilik|doğalgaz\s*,\s*ısıtma ve sıhhi tesisat teknolojisi|elektrik enerjisi üretim\s*,\s*iletim ve dağıtımı|ingilizce\s*,\s*fransızca mütercim ve tercümanlık|antep fıstığı\s*,\s*tarımı ve işleme teknolojisi|binicilik\s*,\s*at bakıcılığı ve yetiştiriciliği|dezenfeksiyon\s*,\s*sterilizasyon ve antisepsi|halı\s*,\s*kilim ve geleneksel kumaş desenleri|işletme\s*,\s*muhasebe ve ticaret öğretmenliği|opera\s*,\s*koro ve popüler müzik şarkıcılığı|otomasyon\s*,\s*bilgi ve kontrol mühendisliği|turizm\s*,\s*konaklama ve otel işletmeciliği|eğitim yönetimi\s*,\s*teftişi ve planlaması|ticaret\s*,\s*turizm ve hizmetler ekonomisi|halı\s*,\s*kilim ve eski kumaş desenleri|finans\s*,\s*bankacılık ve sigortacılık|çiçek\s*,\s*örgü ve dokuma öğretmenliği|çiçek\s*,\s*örgü\s*,\s*dokuma öğretmenliği|biyoloji\-ekoloji\s*,\s*çevre koruma|makine\s*,\s*resim ve konstrüksiyon|radyo\s*,\s*sinema ve televizyon|radyo\s*,\s*televizyon ve sinema|seramik\s*,\s*cam ve çinicilik|piyano\s*,\s*arp ve gitar|radyo\s*,\s*tv ve sinema|piyano\s*,\s*arp\s*,\s*gitar/g, (m) => m.replace(/\s*,\s*/g, ' '))
      .replace(/\s+(?:ön\s?lisans|lisans|yüksek\s?lisans)\s+programlar\S*\s+birinden(?:\s+mezun olmak)?\.?/g, '|')
      .replace(/\s+(?:ön\s?lisans|lisans|yüksek\s?lisans)\s*(?:programlarının birinden|programından|bölümlerinin birinden|bölümünden|alanında|dalında)?\s*(?:mezun olmak|yapmış olmak)?\.?/g, '|')
      .replace(/\s+alanı(?:nın)?(?:\s+ve\s+dalları(?:nın|ndan)?|\s+[^,;]+?\s+dalı(?:nın(?:\s+birinden)?|ndan))?(?:\s+mezun olmak)?\.?/g, '|')
      .replace(/\s+alanından(?:\s+ve\s+dallarından)?(?:\s+mezun olmak)?\.?/g, '|')
      .replace(/\s+(?:mezun olmak|yapmış olmak)\.?/g, '|')
      .replace(/,|;|\s+veya\s+|\s+ya da\s+/g, '|')
      .replace(/[^a-zçğıöşüâîû0-9|]+/g, ' ')
      .split('|')
      .map((p) => p.trim().replace(/^(?:veya|ya da)\s+/, ''))
      .filter(Boolean)
      .join('|');
  // Lise kodları alan/dal bazında (kılavuz 2026/2): [alan, dal?]; dal yoksa alanın bütün dalları; '@x' = adı x içeren okul türü
  const LISE = {"2009":[["Bahçecilik"],["Tarım Teknolojileri"],["Tarım"]],"2011":[["Bilişim Teknolojileri"]],"2013":[["Biyomedikal Cihaz Teknolojileri"]],"2023":[["Elektrik-Elektronik Teknolojisi"],["Endüstriyel Otomasyon Teknolojileri","Endüstriyel Elektronik"],["Endüstriyel Otomasyon Teknolojileri","Endüstriyel Kontrol"]],"2027":[["Endüstriyel Otomasyon Teknolojileri"],["Elektrik-Elektronik Teknolojisi","Otomatik Kumanda"],["Tekstil Teknolojisi","Tekstil Mekatroniği"]],"2043":[["Hasta ve Yaşlı Hizmetleri"]],"2047":[["Hayvan Sağlığı","Veteriner Sağlık"],["Hayvan Yetiştiriciliği ve Sağlığı","Veteriner Sağlık"],["Hayvan Yetiştiriciliği ve Sağlığı","Hayvan Yetiştiriciliği ve Sağlığı"]],"2049":[["İmam Hatip"],["@imam hatip"],["@hatip lisesi"],["@aihl"]],"2051":[["İnşaat Teknolojisi"],["Ahşap Teknolojisi","Ahşap Yapı (Doğramacılık)"]],"2053":[["Kimya Teknolojisi"]],"2055":[["Konaklama ve Seyahat Hizmetleri"],["Konaklama Hizmetleri","Konaklama Hizmetleri"],["Yiyecek İçecek Hizmetleri","Turizm Endüstrisi Servis Hizmetleri"]],"2061":[["Makine Teknolojisi"],["Makine ve Tasarım Teknolojisi"]],"2063":[["Matbaa Teknolojisi"],["Gazetecilik","Gazetecilik / Masaüstü Yayıncılık"]],"2065":[["Metal Teknolojisi"]],"2071":[["Ahşap Teknolojisi"],["Mobilya ve İç Mekan Tasarımı"],["Sanat ve Tasarım","İç Mekan Dekorasyon"]],"2086":[["Raylı Sistemler Teknolojisi","Raylı Sistemler Makine"],["Raylı Sistemler Teknolojisi","Raylı Sistemler Elektrik-Elektronik"],["Raylı Sistemler Teknolojisi","Raylı Sistemler Mekatronik"],["Raylı Sistemler Teknolojisi","Raylı Sistem Araçları"]],"2111":[["Tesisat Teknolojisi ve İklimlendirme"]],"2112":[["Tesisat Teknolojisi"]],"2117":[["Yiyecek İçecek Hizmetleri"],["Aile ve Tüketici Hizmetleri","Beslenme ve Ev Yönetimi"],["Aile ve Tüketici Hizmetleri","Ev Ekonomisi"],["Konaklama ve Seyahat Hizmetleri","Turizm / Otelcilik ve Turizm"]],"2119":[["Yenilenebilir Enerji Teknolojileri"]],"2125":[["Hemşirelik-Ebelik-Sağlık Memurluğu","Ebelik-Hemşirelik"],["Hemşirelik-Ebelik-Sağlık Memurluğu","Hemşirelik"],["Hemşirelik-Ebelik-Sağlık Memurluğu","Sağlık Memurluğu"]]};
  const LISE_ALIAS = { 'elektrik elektronik': 'elektrik elektronik teknolojisi', 'büro yönetimi': 'büro yönetimi ve yönetici asistanlığı' };
  const nk = (s) => String(s || '').toLocaleLowerCase('tr').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u').replace(/\([^)]*\)/g, ' ').replace(/[^a-zçğıöşü0-9]+/g, ' ').trim();
  const liseFits = (rule, program) => {
    const [a, d] = String(program).split(/\s+-\s+/);
    const pa = LISE_ALIAS[nk(a)] || nk(a), pd = d ? nk(d) : '', full = nk(program);
    return rule.some(([ra, rd]) => (ra[0] === '@' ? full.includes(ra.slice(1)) : nk(ra) === pa && (!rd || !pd || nk(rd) === pd)));
  };
  const programFits = (codes, program, dict, eduLevel) => {
    const grad = codes.filter((x) => /^5\d{3}$/.test(x));
    const edu = codes.filter((x) => /^[234]\d{3}$/.test(x));
    if (grad.length && eduLevel && eduLevel !== 'Yüksek lisans') return false;
    const base = cleanClause(String(program).split(/\s+-\s+/)[0]);
    if (!edu.length && !grad.length) {
      if (codes.some((c) => /sağlık fizikçisi/i.test(dict[c] ?? ''))) return /fizik/.test(base);
      return true;
    }
    if (edu.some((x) => /^[234]001$/.test(x))) return true;
    if (!base) return false;
    const names = String(program).split(/\s+\/\s+/).map((p) => cleanClause(p.split(/\s+-\s+/)[0])).filter(Boolean);
    const targets = [...new Set(names.flatMap((b) => [b, ...(ALIAS[b] || [])]))];
    const check = [...edu, ...(eduLevel === 'Yüksek lisans' ? grad : [])];
    return check.some((x) => {
      if (LISE[x]) return liseFits(LISE[x], program);
      const hay = `|${cleanClause(dict[x] ?? '')}|`;
      return targets.some((t) => hay.includes(`|${t}|`));
    });
  };
  // Rapor aracı ve uygulamayla AYNI tercih motoru (motor.js ← MemurOl/src/lib/tercihMotoru.ts):
  // beklenen taban (aynı kadro → benzer kadro → unvan ortancası) + kontenjan + verinin güvenilirliği → yerleşme olasılığı
  const BAND_UI = { guvence: ['Güvence', 'ok'], gercekci: ['Gerçekçi', 'check'], hedef: ['Hedef', 'danger'], uzak: ['Uzak', 'danger'] };
  const chance = (k, me, stats) => { const e = window.MO_MOTOR.estimate(k, me, stats); const [label, tone] = BAND_UI[e.band]; return { label, tone, p: e.p }; };

  async function sb(path) {
    const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/${path}`, { headers: { apikey: CONFIG.supabaseKey } });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  // Lisans mezunu P94/P93 kadrolarına, ön lisans mezunu P94 kadrolarına da o puanla tercih yapabilir (isteğe bağlı)
  const RANK = { 'Ortaöğretim': 1, 'Ön lisans': 2, 'Lisans': 3, 'Yüksek lisans': 3 };
  function extraScoreHtml() {
    const r = RANK[st.edu] || 0; if (r < 2) return '';
    const inp = (k, ph, mode) => `<input class="t-field" data-x="${k}" ${mode ? 'inputmode="decimal"' : ''} placeholder="${ph}" value="${esc(st[k])}">`;
    return `<div class="t-extra"><p class="t-label">Başka KPSS puanın var mı? <span class="t-hint">(isteğe bağlı)</span></p>
      <p class="t-hint">${r === 3 ? 'Lise (P94) ya da ön lisans (P93) puanın varsa yaz; o kadroları da tararız.' : 'Lise (P94) puanın varsa yaz; lise kadrolarını da tararız.'} Yoksa boş bırak.</p>
      <label class="t-hint">KPSS P94 (ortaöğretim) puanı</label>${inp('x94', 'yoksa boş bırak', 1)}
      <label class="t-hint">Lise alanın ve dalın (meslek lisesiyse, ör. Muhasebe ve finansman - Muhasebe)</label><input class="t-field" data-x="x94prog" list="progs94" autocomplete="off" placeholder="düz liseyse boş bırak" value="${esc(st.x94prog)}"><datalist id="progs94">${(D.programs['Ortaöğretim'] || []).map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
      ${r === 3 ? `<label class="t-hint">KPSS P93 (ön lisans) puanı</label>${inp('x93', 'yoksa boş bırak', 1)}<label class="t-hint">Ön lisans bölümün</label><input class="t-field" data-x="x93prog" list="progs93" autocomplete="off" placeholder="ör. Bilgisayar programcılığı" value="${esc(st.x93prog)}"><datalist id="progs93">${(D.programs['Ön lisans'] || []).map((p) => `<option value="${esc(p)}">`).join('')}</datalist>` : ''}</div>`;
  }
  const extraLines = () => {
    const r = RANK[st.edu] || 0, o = [];
    if (r >= 2 && num(st.x94) >= 40) { o.push(`Ek puan P94: ${st.x94}`); if (st.x94prog) o.push(`Lise alanı: ${st.x94prog}`); }
    if (r === 3 && num(st.x93) >= 40) o.push(`Ek puan P93: ${st.x93}`, `Ön lisans bölümü: ${st.x93prog}`);
    return o;
  };

  async function analyzeTrack(per, type, score, program, edu) {
    let rows = [];
    for (let from = 0; ; from += 1000) {
      const page = await sb(`atama_positions?select=code,title,city,quota,qualification_codes,institutions(name)&period_id=eq.${encodeURIComponent(per.id)}&score_type=eq.${type}&order=code&offset=${from}&limit=1000`);
      rows.push(...page);
      if (page.length < 1000) break;
    }
    const allRows = rows;
    const all = !st.cities.length || st.cities.includes('*');
    const cityKey = new Set(st.cities.map((c) => c.toLocaleLowerCase('tr')));
    rows = rows.filter((r) => all || cityKey.has(String(r.city).toLocaleLowerCase('tr')));
    const quals = [...new Set(rows.flatMap((r) => r.qualification_codes || []).filter((x) => /^[23457]\d{3}$/.test(x)))];
    const dict = {};
    for (let i = 0; i < quals.length; i += 300) (await sb(`qualification_codes?select=code,description&code=in.(${quals.slice(i, i + 300).join(',')})`)).forEach((q) => (dict[q.code] = q.description));
    const fitAll = rows.filter((r) => programFits(r.qualification_codes || [], program, dict, edu));
    const verd = fitAll.map((r) => ({ r, o: OZEL.verdict(r.qualification_codes, st) }));
    const fit = verd.filter((x) => x.o.v !== 'no').map((x) => x.r);
    const ozelRemoved = verd.length - fit.length;
    const kurum = verd.filter((x) => x.o.v === 'unknown').length;
    const base = {};
    const codes = allRows.map((r) => r.code);
    const term = {};
    const chunks = []; for (let i = 0; i < codes.length; i += 150) chunks.push(codes.slice(i, i + 150));
    (await Promise.all(chunks.map((c) => sb(`atama_history?select=code,term,base_score&code=in.(${c.join(',')})&order=term.desc`)))).flat().forEach((h) => { if (!(h.code in base)) { base[h.code] = h.base_score == null ? null : Number(h.base_score); term[h.code] = h.term; } });
    const me = num(score);
    const view = (r) => ({ code: r.code, title: r.title, city: r.city, quota: r.quota, scoreType: type, base: base[r.code] ?? null, term: term[r.code] || '' });
    const stats = window.MO_MOTOR.buildStats(allRows.map(view));
    return { list: fit.map((r) => ({ ...r, base: base[r.code] ?? null, ch: chance(view(r), me, stats) })), ozelRemoved, kurum };
  }

  async function analyze() {
    const per = (await sb('atama_periods?select=id&order=opens_at.desc.nullslast&limit=1'))[0];
    if (!per) return null;
    const r = RANK[st.edu] || 0;
    const tracks = [[SCORE[st.edu], st.score, st.program, st.edu]];
    if (r >= 2 && num(st.x94) >= 40) tracks.push(['P94', st.x94, st.x94prog || 'genel lise', 'Ortaöğretim']);
    if (r === 3 && num(st.x93) >= 40 && st.x93prog) tracks.push(['P93', st.x93, st.x93prog, 'Ön lisans']);
    const res = await Promise.all(tracks.map((t) => analyzeTrack(per, ...t)));
    const list = res.flatMap((x) => x.list), ozelRemoved = res.reduce((n, x) => n + x.ozelRemoved, 0), kurum = res.reduce((n, x) => n + x.kurum, 0);
    const count = (t) => list.filter((x) => x.ch.tone === t).length;
    list.sort((a, b) => a.ch.p - b.ch.p);
    return { total: list.length, ok: count('ok'), check: count('check'), danger: count('danger'), sample: list, ozelRemoved, kurum };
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
    const summary = `<dl class="t-summary"><dt>Öğrenim</dt><dd>${esc(st.edu)} · KPSS ${SCORE[st.edu]} ${esc(st.score)}${extraLines().filter((x) => x.startsWith('Ek')).map((x) => ' · ' + esc(x.replace('Ek puan ', 'KPSS '))).join('')}</dd><dt>Bölüm</dt><dd>${esc(st.program)}</dd><dt>Şehir</dt><dd>${esc(cityTxt)}</dd></dl>`;
    let body;
    if (a && a.total) {
      const show = a.sample.slice(0, 3), lock = a.sample.slice(3, 8);
      const row = (r, l) => `<li class="${l ? 'locked' : ''}"><span><b>${esc(r.title)}</b><br><span class="t-hint">${esc(r.institutions?.name || '')} · ${esc(r.city)}</span></span><span class="t-tag ${r.ch.tone}">${r.ch.label}</span></li>`;
      body = `<h3>${esc(st.name)}, sana uygun ${a.total} kadro bulduk</h3>${summary}
        <div class="t-tiers"><div class="t-tier danger"><b>${a.danger}</b><span>Hedef / uzak</span></div><div class="t-tier check"><b>${a.check}</b><span>Gerçekçi</span></div><div class="t-tier ok"><b>${a.ok}</b><span>Güvence</span></div></div>
        ${a.ok === 0 ? (st.cities.includes('*') ? '<p class="note"><b>Dikkat:</b> Puanın, uygun kadroların geçmiş taban puanlarının altında; güvence kadron görünmüyor. Premium raporda yerleşme şansı en yüksek kadroları (yeni kadrolar ve büyük kontenjanlar dahil) seçip sıralarız. Yerleşme garantisi kimse veremez.</p>' : '<p class="note"><b>Dikkat:</b> Seçtiğin şehirlerde güvence kadron görünmüyor. Premium raporda, varsa şehir dışından güvence tercihleri ekleriz.</p>') : ''}
        ${a.ozelRemoved || a.kurum ? `<p class="t-hint">${a.ozelRemoved ? `Özel şartını sağlamadığın <b>${a.ozelRemoved}</b> kadro elendi. ` : ''}${a.kurum ? `<b>${a.kurum}</b> kadronun ek özel şartı var (yaş, boy, belge vb.); raporda tek tek kontrol ederiz.` : ''}</p>` : ''}
        <ul class="t-rows">${show.map((r) => row(r, false)).join('')}${lock.map((r) => row(r, true)).join('')}</ul>
        <p class="t-hint">Tam liste, akıllı sıralama ve kadro kodları raporda.</p>`;
    } else if (a && !a.total) {
      body = `<h3>${esc(st.name)}, seçimlerinde uygun kadro çıkmadı</h3>${summary}<p>Bölümün ya da şehirlerin çok dar olabilir. Raporda sana yakın alternatifleri ve şehir önerilerini çıkarırız.</p>`;
    } else {
      body = `<h3>${esc(st.name)}, bilgilerin kaydedildi ✓</h3>${summary}
        <p>${failed ? 'Kadro verisine şu an ulaşılamadı.' : 'ÖSYM kadro tablolarını henüz yayımlamadı.'} Tablolar yayımlandığı anda kadrolar sistemimize otomatik yüklenir.</p>
        <ul class="t-checks"><li><b>Ön sipariş verenlerin raporu ilk hazırlanır</b>, tercih süresi kısa</li><li>Kılavuz yayımlanmazsa ya da teslimden önce vazgeçersen <b>ücretin tamamı iade</b></li><li>Raporun kılavuz günü WhatsApp'ına gelir</li></ul>
        <a class="btn btn-ghost btn-block" href="#" data-help="haber">Ödeme yapmadan sıraya gir: kılavuz çıkınca haber ver</a>`;
    }
    const rec = recommend(a);
    const tiers = ['rapor', 'premium', 'pro'].map((id) => PLANS.find((p) => p.id === id));
    if (!['rapor', 'premium', 'pro'].includes(st.plan)) st.plan = rec.id;
    box.innerHTML = `
      <ol class="t-track"><li class="done">Ön analiz</li><li class="now">Rapor seçimi</li><li>Ödeme</li><li>Raporun</li></ol>
      <div class="card t-result">${body}</div>
      <div class="t-rec" id="paketler">
        <h3 class="t-rec-title">Raporunu seç</h3>
        <p class="t-hint">Tercih dönemine özel fiyatlar · Tek seferlik ödeme</p>
        <div class="t-tiercards" role="radiogroup" aria-label="Paket">
          ${tiers.map((p) => `<button type="button" role="radio" class="t-tc${p.id === rec.id ? ' rec' : ''}" data-plan="${p.id}" aria-checked="${p.id === st.plan}">
            ${p.id === rec.id ? '<span class="badge">Sana önerilen</span>' : ''}
            <span class="t-tc-name">${esc(p.name)}</span>
            <span class="t-tc-price">${tl(p.price)}</span>
            <span class="t-tc-list">${p.short.map((x) => `<span>${esc(x)}</span>`).join('')}</span>
          </button>`).join('')}
        </div>
        <div class="card t-detail" id="planDetail"></div>
        <ul class="t-why">${rec.why.map((w) => `<li>${w}</li>`).join('')}</ul>
        <p class="t-hint" style="text-align:center">Birebir tercih danışmanlığı piyasada genelde 750 TL'den başlar. Aynı kontroller (bölüm, nitelik kodu, özel şart, sıralama) burada tek seferlik küçük bir ücretle.</p>
        <p class="t-small" style="text-align:center">⏳ Tercihler <b>24 Aralık 23.59</b>'da kapanıyor · Ödemen onaylanınca raporun 24 saat içinde gelir</p>
        <button class="btn btn-primary btn-block btn-lg" type="button" id="buyBtn"></button>
        <p class="t-small" style="text-align:center">Havale/EFT ile öde · Teslimden önce tam iade · <a href="sozlesme/#iade">İade koşulları</a></p>
        <p style="text-align:center;margin:10px 0 0"><a href="#" id="redo">Bilgilerimi düzenle</a></p>
      </div>`;
    const sync = () => {
      const P = PLANS.find((p) => p.id === st.plan);
      box.querySelectorAll('.t-tc').forEach((c) => c.setAttribute('aria-checked', c.dataset.plan === st.plan));
      $('#planDetail').innerHTML = `<b>${esc(P.name)} içinde neler var?</b><ul>${P.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
      const b = $('#buyBtn'); b.dataset.pick = P.id; b.textContent = a && a.total ? `${P.name} raporumu al · ${tl(P.price)}` : `${P.name} ön siparişi ver · ${tl(P.price)}`;
    };
    box.querySelectorAll('.t-tc').forEach((c) => (c.onclick = () => { st.plan = c.dataset.plan; save(); sync(); }));
    sync();
    $('#redo').onclick = (e) => { e.preventDefault(); st.step = 0; save(); box.hidden = true; $('#wizard').hidden = false; render(); };
    st.done = true; save();
  }

  // ------------------------------------------------------------------ öneri + ödeme
  /** Ön analiz sonucuna göre tek paket önerir; gerekçeler kullanıcının kendi durumundan gelir */
  function recommend(a) {
    const why = [];
    if (a && a.total) {
      why.push(`<b>${a.total}</b> uygun kadro içinden en doğru 30'unu seçip sıralarız`);
      if (a.ok === 0) why.push(st.cities.includes('*') ? 'Puanına göre <b>güvence kadrosu görünmüyor</b>; listeni yerleşme şansı en yüksek kadrolardan kurarız' : 'Şehirlerinde <b>güvence tercihi yok</b>; varsa şehir dışından güvence kadroları ekleriz');
      else why.push(`<b>${a.ok}</b> güvence kadrosunu listenin doğru yerine koyarız`);
    } else {
      why.push('Kılavuz çıktığı gün listen <b>ilk hazırlananlar</b> arasında olur');
      why.push('Bölümüne uymayan kadrolar baştan elenir');
    }
    if (st.priority === 'yer') why.push('Seçtiğin şehirler, senin sıranla; her şehirde zordan kolaya');
    else if (st.priority === 'yerles') why.push('Puan, kontenjan ve geçmiş veriye göre yerleşme şansı en yüksek 30 kadro');
    else why.push('Yerleşme şansı en yüksek 30 kadro; önce seçtiğin şehirler');
    why.push('Listenin dışında 5 yedek tercih');
    return { id: 'premium', badge: 'Sana en uygun', why };
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    st.plan = b.dataset.pick; save();
    if (st.plan !== 'soru' && !st.done) { $('#basla').scrollIntoView({ behavior: 'smooth' }); $('#err') && ($('#err').textContent = 'Önce ön analizi tamamla, raporun bu bilgilerle hazırlanır.'); return; }
    openPay();
  });

  function orderLines() {
    return [`Ad: ${st.name}`, `Öğrenim: ${st.edu}`, `Bölüm: ${st.program}`, `Puan: KPSS ${SCORE[st.edu]} ${st.score}`, ...extraLines(), `Şehirler: ${st.cities.includes('*') ? 'Tüm Türkiye' : st.cities.join(', ')}`, `Öncelik: ${{ yerles: 'Bir yere yerleşmek', denge: 'Dengeli', yer: 'İstediğim şehir' }[st.priority] || '-'}`];
  }
  function waText() {
    const p = PLANS.find((x) => x.id === st.plan);
    const pre = HAS_DATA === false && st.plan !== 'soru' ? ' ön sipariş' : '';
    const lines = [`Merhaba, MemurOl ${p.name} (${tl(p.price)})${pre} için ödeme yaptım.`, `Sipariş kodu: ${st.code}`];
    if (st.done) lines.push('', ...orderLines(), ...ozelLines());
    if (st.plan === 'soru') lines.push('', 'Sorularım:', '1) ', '2) ', '3) ');
    lines.push('', 'Dekontu bu mesajın ardından gönderiyorum.');
    return lines.join('\n');
  }

  function openPay() {
    const p = PLANS.find((x) => x.id === st.plan);
    const ready = CONFIG.iban && CONFIG.whatsapp;
    const cityTxt = st.cities.includes('*') ? 'Tüm Türkiye' : st.cities.join(', ');
    const copyRow = (label, value, shown = value) => `<div class="t-kv"><span>${label}</span><b>${esc(shown)}</b><button type="button" class="t-copy" data-copy="${esc(value)}">Kopyala</button></div>`;
    $('#payBody').innerHTML = `
      <p class="t-eyebrow">Sipariş özeti</p>
      <div class="t-order">
        <div><b>${esc(p.name)}</b><span class="t-hint">${esc(p.for)}</span></div>
        <div class="t-amount">${tl(p.price)}</div>
      </div>
      ${st.done && st.plan !== 'soru' ? `<p class="t-hint t-for">Rapor: ${esc(st.name)} · ${esc(st.edu)} · ${esc(st.program)} · KPSS ${SCORE[st.edu]} ${esc(st.score)} · ${esc(cityTxt)}</p>` : ''}
      ${ready ? `
      <p class="t-eyebrow">1 · Havale / EFT yap</p>
      <div class="t-bank">
        ${CONFIG.bank ? `<div class="t-kv"><span>Banka</span><b>${esc(CONFIG.bank)}</b><span></span></div>` : ''}
        ${copyRow('Alıcı', CONFIG.ibanName)}
        ${copyRow('IBAN', CONFIG.iban.replace(/\s/g, ''), CONFIG.iban)}
        ${copyRow('Tutar', String(p.price), tl(p.price))}
        ${copyRow('Açıklama', st.code)}
              </div>
      <p class="t-hint">Açıklamaya mutlaka sipariş kodunu (<b>${st.code}</b>) yaz; ödemen bu kodla eşleşir.</p>
      <p class="t-eyebrow">2 · WhatsApp'tan bize yaz</p>
      <ol class="t-steps-mini"><li>Aşağıdaki butona dokun: sipariş bilgilerin hazır mesaj olarak açılır, <b>Gönder</b>'e bas.</li><li>Aynı sohbete <b>dekontunu</b> at (📎 ile ekran görüntüsü ya da PDF).</li></ol>
      <label class="t-consent"><input type="checkbox" id="agree"> <span><a href="sozlesme/#on-bilgilendirme" target="_blank">Ön bilgilendirme formunu</a> ve <a href="sozlesme/#mesafeli-satis" target="_blank">mesafeli satış sözleşmesini</a> okudum, kabul ediyorum.</span></label>
      <a class="btn btn-wa" id="waBtn" aria-disabled="true" target="_blank" rel="noopener" href="https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(waText())}">${WA_ICON} WhatsApp'ta sipariş mesajımı aç</a>
      <ul class="t-assure">
        <li>Ödemen ${CONFIG.hours.toLocaleLowerCase('tr')} saatleri içinde kısa sürede onaylanır.</li>
        <li>${st.plan === 'soru' ? 'Sorularının yanıtı' : 'Raporun'} onaydan sonra 24 saat içinde WhatsApp'tan gelir${st.plan === 'soru' || HAS_DATA !== false ? '' : '; kılavuz yayımlanmadıysa yayımlandığı gün hazırlanır'}.</li>
        <li>Rapor teslim edilmeden önce vazgeçersen ücretin tamamı iade edilir. <a href="sozlesme/#iade" target="_blank">İade koşulları</a></li>
      </ul>`
      : `<p class="note">Ödeme kanalı çok yakında açılıyor. Bilgilerin bu cihazda kayıtlı; birazdan tekrar dene.</p>`}`;
    $('#payBody').querySelectorAll('[data-copy]').forEach((c) => (c.onclick = (e) => { e.preventDefault(); navigator.clipboard?.writeText(c.dataset.copy); c.textContent = 'Kopyalandı'; setTimeout(() => (c.textContent = 'Kopyala'), 1600); }));
    const agree = $('#agree'), wa = $('#waBtn');
    if (agree) {
      agree.onchange = () => wa.setAttribute('aria-disabled', !agree.checked);
      wa.onclick = (e) => { if (!agree.checked) { e.preventDefault(); agree.closest('label').classList.add('shake'); setTimeout(() => agree.closest('label').classList.remove('shake'), 500); } };
    }
    $('#pay').showModal();
  }

  const WA_ICON = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s1 2.5 1.1 2.7c.1.2 1.9 2.9 4.6 4 1.7.7 2.4.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>';

  // iletişim: WhatsApp balonu + iletişim kartı
  const contactWa = (msg) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
  const profileLines = () => (st.done ? ['', `Öğrenim: ${st.edu}`, `Bölüm: ${st.program}`, `Puan: KPSS ${SCORE[st.edu]} ${st.score}`, `Şehirler: ${st.cities.includes('*') ? 'Tüm Türkiye' : st.cities.join(', ')}`] : []);
  const HELP = {
    soru: () => contactWa(['Merhaba, tercih hakkında kısa bir sorum var:', '', ...(st.done ? ['(Ön analiz bilgilerim)', ...profileLines()] : [])].join('\n')),
    haber: () => contactWa(['Merhaba, KPSS 2026/2 kılavuzu yayımlanınca tercih raporu için bana haber verir misiniz?', ...profileLines()].join('\n')),
  };
  HELP.sonraki = () => contactWa('Merhaba, sonraki KPSS tercih dönemi açılınca bana haber verir misiniz?');
  HELP.musteri = () => contactWa('Merhaba, aldığım tercih raporuyla ilgili yazıyorum:');
  HELP.genel = () => contactWa('Merhaba, bir sorum var:');
  /** WhatsApp'a yönlendirmeden önce ne istediğini seçtirir: hızlı soru, haber ver, rapor */
  function openHelp() {
    const item = (href, ic, t, sub, attrs = '') => `<a class="t-help-opt" href="${href}" ${attrs}><span class="t-help-ic">${ic}</span><span><b>${t}</b><small>${sub}</small></span><span aria-hidden="true">›</span></a>`;
    $('#payBody').innerHTML = `
      <p class="t-eyebrow">WhatsApp destek</p>
      <h3 style="margin:0 0 4px">Nasıl yardımcı olalım?</h3>
      <p class="t-hint">${esc(CONFIG.hours)} · Mesajlara hızlı dönüyoruz.</p>
      <div class="t-help">
        ${item('#basla', '📋', 'Bana özel tercih listesi istiyorum', 'En hızlısı: 1 dakikalık ücretsiz ön analiz, sonra raporun 24 saatte hazır', 'data-go')}
        ${item(HELP.soru(), '💬', 'Kısa bir sorum var', 'Ücretsiz · WhatsApp\'tan yaz', 'target="_blank" rel="noopener"')}
        ${HAS_DATA === false ? item(HELP.haber(), '🔔', 'Kılavuz çıkınca haber ver', 'Ödeme yok · sıraya gir', 'target="_blank" rel="noopener"') : ''}
      </div>
      <p class="t-small">⏳ Tercihler <b>24 Aralık 23.59</b>'da kapanıyor; raporlar sıra ile hazırlanır, son güne bırakma.</p>
      <p class="t-small">Kendi durumuna özel ayrıntılı inceleme (nitelik kodu, sıralama, AİS kontrolü) Soru-Cevap paketiyle (${tl(PLANS.find((x) => x.id === 'soru').price)}) yapılır.</p>`;
    $('#payBody').querySelector('[data-go]').onclick = (e) => { e.preventDefault(); $('#pay').close(); $('#basla').scrollIntoView({ behavior: 'smooth' }); };
    $('#pay').showModal();
  }
  document.addEventListener('click', (e) => {
    const h = e.target.closest('[data-help]');
    if (!h) return;
    const k = h.dataset.help;
    if (k && HELP[k]) { h.href = HELP[k](); h.target = '_blank'; h.rel = 'noopener'; return; }
    e.preventDefault(); openHelp();
  });
  if (CONFIG.whatsapp) {
    const bub = document.createElement('a');
    bub.className = 't-wa-bubble'; bub.href = '#'; bub.dataset.help = CLOSED ? 'genel' : ''; bub.setAttribute('aria-label', "WhatsApp'tan yaz");
    bub.innerHTML = `${WA_ICON}<span>Soru sor</span>`;
    document.body.appendChild(bub);
  }
  $('#contact').innerHTML = `<h3>Bize ulaş</h3><p class="t-hint">${esc(CONFIG.hours)}. Tercih döneminde mesajlara hızlı dönüyoruz.</p>
    <div class="t-contact-row">${CONFIG.whatsapp ? `<a class="btn btn-wa" target="_blank" rel="noopener" href="${contactWa('Merhaba, bir sorum var:')}">${WA_ICON} WhatsApp</a>` : ''}
    <a class="btn btn-ghost" href="mailto:${CONFIG.email}?subject=${encodeURIComponent('MemurOl Tercih Raporu')}">E-posta gönder</a></div>`;

  // ------------------------------------------------------------------ rehber + sss
  $('#guideSteps').innerHTML = D.steps.map((s) => `<li><b>${esc(s.title)}</b> <span class="t-hint">(${esc(s.where)})</span><br>${esc(s.body.replace(/Tercih Robotu/g, 'Tercih raporu'))}</li>`).join('');
  $('#guideRules').innerHTML = D.rules.map((r) => `<div class="card rule-${r.tone}"><h3>${esc(r.title)}</h3><p>${esc(r.body)}</p></div>`).join('');
  const clean = (s) => s.replace(/Tercih Robotu'ndaki Akıllı sıralama bunu tek dokunuşla yapar\./, 'Premium rapordaki akıllı sıralama bunu senin için yapar.').replace(/Tercih Robotu profilindeki öğrenim düzeyine göre doğru puanı kendisi seçer\./, 'Raporun öğrenim düzeyine göre doğru puanla hazırlanır.').replace(/ Tercih Robotu'nda Haber ver'e dokunursan açıldığında bildirim göndeririz\./, ' Ön kayıt yaptırırsan raporun ilk hazırlananlardan olur.').replace(/MemurOl'da listeni hazırlar, kodları AİS'e girersin\./, 'Raporundaki kodları AİS\'e girersin.');
  $('#faq').innerHTML = D.faq.map((f) => `<details class="t-faq"><summary>${esc(f.q)}</summary><p>${esc(clean(f.a))}</p></details>`).join('');

  // mobilde sabit buton: sihirbaz görünmüyorken
  const fab = $('#fab');
  new IntersectionObserver(([e]) => fab.classList.toggle('show', !e.isIntersecting && !st.done)).observe($('#basla'));

  if (UPDATE) {
    st.step = 0;
    render();
    $('#baslaSub').textContent = st.program ? 'Bilgilerin dolu geliyor. Yanlış olanı düzelt, Devam\'a bas; sonda tek dokunuşla bize gönder. Ek ücret yok.' : 'Bilgilerini doldur, sonda tek dokunuşla bize gönder. Ek ücret yok.';
    setTimeout(() => $('#basla').scrollIntoView({ behavior: 'smooth' }), 300);
  } else if (st.done) dataCheck.then(finish); else render();
})();
