/* MemurOl web tercih robotu: uygulamadaki eşleşme ve motorla aynı hesap. Yalnızca herkese açık kadro verisini okur; girilen bilgiler cihazda kalır. */
(() => {
  const CONFIG = window.MO_CONFIG, D = window.MO_DATA, KEY = 'mo_robot_v1';
  const SCORE = { 'Ortaöğretim': 'P94', 'Ön lisans': 'P93', 'Lisans': 'P3', 'Yüksek lisans': 'P3' };
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const num = (s) => parseFloat(String(s).replace(',', '.')) || 0;
  const puan = (n) => n.toFixed(2).replace('.', ',');
  const low = (s) => String(s).toLocaleLowerCase('tr').trim();
  const sayi = (n) => n.toLocaleString('tr-TR');

  // ---- özel şartlar ve bölüm uyumu (uygulamadaki specialCodes.ts ve atama.ts ile aynı)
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

  async function sb(path) {
    const r = await fetch(CONFIG.supabaseUrl + '/rest/v1/' + path, { headers: { apikey: CONFIG.supabaseKey } });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  async function kadrolar(per, type) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const page = await sb('atama_positions?select=code,title,city,quota,qualification_codes,institutions(name)&period_id=eq.' + encodeURIComponent(per) + '&score_type=eq.' + type + '&order=code&offset=' + from + '&limit=1000');
      rows.push(...page);
      if (page.length < 1000) return rows;
    }
  }
  const cache = {};
  /** Dönemin kadroları, nitelik sözlüğü ve geçmiş tabanları: aynı puan türü için bir kez indirilir */
  const load = (per, type) => (cache[per + type] ??= (async () => {
    const rows = await kadrolar(per, type);
    const quals = [...new Set(rows.flatMap((r) => r.qualification_codes || []).filter((x) => /^[23457]\d{3}$/.test(x)))];
    const cut = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
    const [dicts, hist] = await Promise.all([
      Promise.all(cut(quals, 300).map((c) => sb('qualification_codes?select=code,description&code=in.(' + c.join(',') + ')'))),
      Promise.all(cut(rows.map((r) => r.code), 150).map((c) => sb('atama_history?select=code,term,base_score&code=in.(' + c.join(',') + ')&order=term.desc'))),
    ]);
    const dict = {}, base = {}, term = {};
    dicts.flat().forEach((q) => (dict[q.code] = q.description));
    hist.flat().forEach((h) => { if (!(h.code in base)) { base[h.code] = h.base_score == null ? null : Number(h.base_score); term[h.code] = h.term; } });
    const view = (r) => ({ code: r.code, title: r.title, city: r.city, quota: r.quota, scoreType: type, base: base[r.code] ?? null, term: term[r.code] || '' });
    return { rows, dict, base, view, stats: window.MO_MOTOR.buildStats(rows.map(view)) };
  })().catch((e) => { delete cache[per + type]; throw e; }));

  const DUZEY = { guvence: 'ys', gercekci: 'sr', hedef: 'kr', uzak: 'kr' };
  const AD = { ys: 'Güçlü', sr: 'Sınırda', kr: 'Riskli' };
  async function analiz(per, st) {
    const d = await load(per, SCORE[st.edu]), me = num(st.score), il = low(st.city);
    const uygun = d.rows.filter((r) => (!il || low(r.city) === il) && programFits(r.qualification_codes || [], st.program, d.dict, st.edu) && OZEL.verdict(r.qualification_codes, {}).v !== 'no');
    const list = uygun.map((r) => { const e = window.MO_MOTOR.estimate(d.view(r), me, d.stats); return { r, base: d.base[r.code] ?? null, d: e.source === 'yok' ? null : DUZEY[e.band], p: e.p }; });
    const n = (k) => list.filter((x) => x.d === k).length;
    // Örnekler: her düzeyden, geçmiş tabanı belli ve puana en yakın bir kadro
    const yakin = (a, b) => Math.abs(me - (a.base ?? 0)) - Math.abs(me - (b.base ?? 0));
    const ornek = ['kr', 'sr', 'ys'].map((k) => list.filter((x) => x.d === k).sort(yakin)[0]).filter(Boolean);
    return { total: list.length, ys: n('ys'), sr: n('sr'), kr: n('kr'), ornek };
  }

  // ---- ekran
  $('#iller').innerHTML = 'Adana,Adıyaman,Afyonkarahisar,Ağrı,Aksaray,Amasya,Ankara,Antalya,Ardahan,Artvin,Aydın,Balıkesir,Bartın,Batman,Bayburt,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Düzce,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep,Giresun,Gümüşhane,Hakkari,Hatay,Iğdır,Isparta,İstanbul,İzmir,Kahramanmaraş,Karabük,Karaman,Kars,Kastamonu,Kayseri,Kırıkkale,Kırklareli,Kırşehir,Kilis,Kocaeli,Konya,Kütahya,Malatya,Manisa,Mardin,Mersin,Muğla,Muş,Nevşehir,Niğde,Ordu,Osmaniye,Rize,Sakarya,Samsun,Siirt,Sinop,Sivas,Şanlıurfa,Şırnak,Tekirdağ,Tokat,Trabzon,Tunceli,Uşak,Van,Yalova,Yozgat,Zonguldak'.split(',').map((i) => '<option value="' + i + '">').join('');
  let st = { edu: 'Ön lisans', program: '', score: '', city: '' };
  try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
  const f = $('#robot'), out = $('#sonuc');
  const fill = () => {
    $('#progs').innerHTML = (D.programs[st.edu === 'Yüksek lisans' ? 'Lisans' : st.edu] || []).map((p) => '<option value="' + esc(p) + '">').join('');
    f.querySelectorAll('[name=edu]').forEach((i) => (i.checked = i.value === st.edu));
    $('#puanTuru').textContent = 'KPSS ' + SCORE[st.edu];
  };
  for (const k of ['program', 'score', 'city']) f.elements[k].value = st[k];
  fill();
  f.addEventListener('change', (e) => { if (e.target.name === 'edu') { st.edu = e.target.value; f.elements.program.value = ''; fill(); } });

  const kisaAd = (s) => String(s || '').replace(/^T\.\s?C\.\s*/, '').replace(/^Sağlık Bakanlığı\s+(?=\S)/, '');
  const DONEM = CONFIG.donemler;
  const acik = (d) => Date.now() < Date.parse(d.kapanis);
  function kutu(x, me) {
    const fark = x.base == null ? null : me - x.base;
    return '<li class="kadro ' + x.d + '"><span class="etiket">' + AD[x.d] + '</span><div><b>' + esc(kisaAd(x.r.institutions?.name)) + '</b><small>' + esc(x.r.title) + ' · ' + esc(x.r.city) + '</small></div><div class="fark">' + (fark == null ? '<small>benzer<br>kadroya göre</small>' : '<b>' + (fark >= 0 ? '+' : '−') + puan(Math.abs(fark)) + '</b><small>taban ' + puan(x.base) + '</small>') + '</div></li>';
  }
  function yaz(a, d) {
    const me = num(st.score), diger = DONEM.find((x) => x.id !== d.id), kalan = a.total - a.ornek.length;
    const nerede = st.city ? esc(st.city) + ' için ' : '', bas = (s) => (nerede ? nerede + s : s[0].toLocaleUpperCase('tr') + s.slice(1));
    out.innerHTML = '<p class="donem">' + esc(d.ad) + (acik(d) ? ' · <b>tercihler açık</b>' : ' · tercihler kapandı, sonuçlar fikir verir') + '</p>'
      + (a.total
        ? '<h2>' + bas('bölümüne uyan ') + '<em>' + sayi(a.total) + ' kadro</em> var.</h2><div class="sayac">' + ['ys', 'sr', 'kr'].map((k) => '<div class="' + k + '"><b>' + sayi(a[k]) + '</b>' + AD[k] + '</div>').join('') + '</div>'
          + (a.ornek.length ? '<ul class="kadrolar">' + a.ornek.map((x) => kutu(x, me)).join('') + '</ul>' : '<p>Bu kadroların geçmiş taban puanı yok.</p>')
          + (kalan > 0 ? '<div class="devam"><div class="perde" aria-hidden="true"><i></i><i></i></div><p><b>' + sayi(kalan) + ' kadro daha var.</b> Hepsini uygulamada gör, listeni kur, sıralat, kodları kopyala.</p><a class="btn btn-gold btn-lg" href="/indir/">Kalanını uygulamada aç</a></div>' : '<div class="devam"><p>Listeni uygulamada kur ve sıralat.</p><a class="btn btn-gold btn-lg" href="/indir/">Uygulamada aç</a></div>')
        : '<h2>' + bas('bölümüne uyan kadro çıkmadı.') + '</h2><p>' + (st.city ? 'İl alanını boş bırakıp tüm Türkiye’ye bak. ' : '') + 'Belediye, üniversite ve İŞKUR ilanları yıl boyunca sürüyor; sana uyanlar uygulamada.</p><p><a class="btn btn-gold btn-lg" href="/indir/">Açık ilanlara bak</a></p>')
      + (diger ? '<button class="btn btn-ghost btn-block" type="button" id="diger">' + esc(diger.soru) + '</button>' : '')
      + '<p class="kucuk">Geçmiş taban puanlara dayanan tahmindir, yerleşme garantisi vermez. Cinsiyet, belge ve benzeri özel şartlar burada sorulmaz; kadronun şartını ÖSYM kılavuzundan kontrol et.</p>';
    const b = $('#diger'); if (b) b.onclick = () => calistir(diger);
  }
  async function calistir(d, ilk) {
    const btn = $('#hesapla'); btn.disabled = true; btn.textContent = 'Kadrolar taranıyor…';
    out.hidden = false; out.innerHTML = '<p class="bekle">Kadrolar taranıyor…</p>';
    out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    try {
      let a = await analiz(d.id, st);
      // Açık dönemde bölümüne uyan kadro yoksa (ör. yalnız sağlık alımı) diğer dönem kendiliğinden denenir
      const diger = DONEM.find((x) => x.id !== d.id);
      if (ilk && !a.total && diger) { const b = await analiz(diger.id, st); if (b.total) { a = b; d = diger; } }
      yaz(a, d);
    } catch { out.innerHTML = '<p>Kadrolar şu an yüklenemedi. Bağlantını kontrol edip yeniden dene.</p>'; }
    btn.disabled = false; btn.textContent = 'Yeniden hesapla';
  }
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const hata = $('#hata'), E = f.elements;
    st.program = E.program.value.trim(); st.score = E.score.value.trim(); st.city = E.city.value.trim();
    const progs = D.programs[st.edu === 'Yüksek lisans' ? 'Lisans' : st.edu] || [];
    const tam = progs.find((p) => low(p) === low(st.program));
    hata.textContent = !tam ? 'Bölümünü yazmaya başla, çıkan listeden seç.' : !(num(st.score) >= 40 && num(st.score) <= 100) ? 'Puanını 40 ile 100 arasında yaz.' : st.city && ![...$('#iller').options].some((o) => low(o.value) === low(st.city)) ? 'İli listeden seç ya da boş bırak.' : '';
    if (hata.textContent) return;
    st.program = tam;
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {}
    calistir(DONEM.find(acik) || DONEM[DONEM.length - 1], true);
  });
})();
