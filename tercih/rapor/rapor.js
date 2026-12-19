window.MO_VERIFY={"kty":"EC","x":"rrdXzIAjR39CumS51jMYBSTAROfleanrNi46HMRzglE","y":"QFnf9snoD24yjYawL8aA86GnGdpDAMJTrJzeaZvBUSk","crv":"P-256"};
/* Otomatik üretildi: MemurOl/src/lib/tercihMotoru.ts (elle düzenleme; kaynağı değiştirip scripts/motor-build.js çalıştır) */
(function () {
  var exports = {}; var module = { exports: exports };
"use strict";
/**
 * MemurOl tercih motoru: mobil uygulama, web sitesi ve rapor aracı AYNI kodu kullanır.
 * Bu dosya tek kaynaktır; web için `node scripts/motor-build.js` ile memurol.github.io/tercih/motor.js üretilir.
 * Dışarıdan hiçbir şey içe aktarmaz (web'e olduğu gibi derlenir).
 *
 * Yerleştirme kuralı (ÖSYM): adaylar puan üstünlüğüne göre, tercih sıralarına bakılarak yerleştirilir.
 * Yüksek puanlı aday önce yerleşir; aday, puanının yettiği İLK tercihine yerleşir. Bu yüzden:
 *  - Sıra, yerleşip yerleşmemeyi değiştirmez; hangi kadroya yerleşileceğini belirler → liste adayın gerçek tercih sırası olmalı.
 *  - 30 hak sınırlı olduğu için asıl iş, açıkta kalma olasılığını en aza indiren kadro KARMASINI seçmektir.
 *
 * Her kadro için yerleşme olasılığı (p) tahmin edilir:
 *  - Beklenen taban (mu): aynı kadronun geçmiş tabanı; yoksa aynı kurumun benzer kadrosu ("benzer");
 *    o da yoksa aynı puan türü ve unvandaki kadroların ortanca tabanı ("tahmin"); o da yoksa puan türünün ortancası.
 *  - Kontenjan: kalabalık kadrolarda son yerleşenin puanı düşme eğilimindedir → mu aşağı çekilir.
 *  - Belirsizlik (sigma): aynı kadro 1,6 · benzer kadro 2,4 · unvan tahmini 3,0 · puan türü tahmini 4,5 puan.
 *  - p = lojistik(1,7 · (puan − mu) / sigma)  (normal dağılıma yakın)
 * Bantlar: Güvence p ≥ %80 · Gerçekçi %45–80 · Hedef %12–45 · Uzak < %12
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildPortfolio = exports.placementProbability = exports.compareForList = exports.estimate = exports.bandOf = exports.buildStats = exports.SOURCE_LABEL = exports.BAND_LABEL = void 0;
exports.BAND_LABEL = { guvence: 'Güvence', gercekci: 'Gerçekçi', hedef: 'Hedef', uzak: 'Uzak' };
exports.SOURCE_LABEL = { ayni: 'aynı kadro', benzer: 'benzer kadro', tahmin: 'unvan tahmini', yok: 'veri yok' };
const normTitle = (t) => String(t || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
const median = (a) => {
    const s = [...a].sort((x, y) => x - y);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
/** Yeni (geçmişi olmayan) kadrolar için unvan ve puan türü ortancaları; dönemin bütün kadrolarından bir kez hesaplanır */
const buildStats = (all) => {
    var _a, _b;
    const byTitle = {};
    const byType = {};
    for (const k of all) {
        if (k.base == null)
            continue;
        (byTitle[_a = k.scoreType + '|' + normTitle(k.title)] || (byTitle[_a] = [])).push(k.base);
        (byType[_b = k.scoreType] || (byType[_b] = [])).push(k.base);
    }
    const title = {};
    const type = {};
    for (const [key, v] of Object.entries(byTitle))
        if (v.length >= 3)
            title[key] = median(v);
    for (const [key, v] of Object.entries(byType))
        if (v.length >= 5)
            type[key] = median(v);
    return { title, type };
};
exports.buildStats = buildStats;
const quotaShift = (q, strong) => Math.min(strong ? 2 : 1, (strong ? 0.6 : 0.25) * Math.log(Math.max(1, q || 1)));
const bandOf = (p) => (p >= 0.8 ? 'guvence' : p >= 0.45 ? 'gercekci' : p >= 0.12 ? 'hedef' : 'uzak');
exports.bandOf = bandOf;
const estimate = (k, meDefault, stats) => {
    var _a;
    const me = (_a = k.me) !== null && _a !== void 0 ? _a : meDefault;
    let mu = null;
    let sigma = 4.5;
    let source = 'yok';
    if (k.base != null) {
        const benzer = /benzer/.test(k.term || '');
        source = benzer ? 'benzer' : 'ayni';
        sigma = benzer ? 2.4 : 1.6;
        mu = k.base - quotaShift(k.quota, benzer);
    }
    else if (stats) {
        const t = stats.title[k.scoreType + '|' + normTitle(k.title)];
        const ty = stats.type[k.scoreType];
        if (t != null) {
            source = 'tahmin';
            sigma = 3.0;
            mu = t - quotaShift(k.quota, true);
        }
        else if (ty != null) {
            source = 'tahmin';
            sigma = 4.5;
            mu = ty - quotaShift(k.quota, true);
        }
    }
    if (!me || mu == null) {
        const p = !me ? 0 : 0.3;
        return { p, z: !me ? -99 : -0.5, mu, sigma, source, band: !me ? 'uzak' : 'hedef' };
    }
    const z = (me - mu) / sigma;
    const p = 1 / (1 + Math.exp(-1.7 * z));
    return { p, z, mu, sigma, source, band: (0, exports.bandOf)(p) };
};
exports.estimate = estimate;
/**
 * Listeden en az birine yerleşme olasılığı (yaklaşık). Kadroların tabanları birlikte hareket eder (aynı dönem, aynı aday havuzu,
 * çoğu aynı unvan) → bağımsız saymak aşırı iyimser olur. Ortak hareket katsayısı rho = 0,5 ile etkin bağımsız tercih sayısı
 * n / (1 + (n − 1)·rho) kadar kabul edilir; en güvenli tek tercihin olasılığının altına inmez.
 */
/**
 * Liste sırası: yerleşme olasılığı en düşük olan en üstte, en yüksek olan en altta (etiketler de sırayla tutarlı kalır).
 */
const BAND_RANK = { uzak: 0, hedef: 1, gercekci: 2, guvence: 3 };
// Olasılık yukarıdan aşağı artar (yüzde olarak); aynı yüzdede beklenen tabanı yüksek olan üstte.
const compareForList = (a, b) => { var _a, _b; return BAND_RANK[a.band] - BAND_RANK[b.band] || Math.round(a.p * 100) - Math.round(b.p * 100) || ((_a = b.mu) !== null && _a !== void 0 ? _a : -1) - ((_b = a.mu) !== null && _b !== void 0 ? _b : -1) || a.z - b.z; };
exports.compareForList = compareForList;
const placementProbability = (ps, rho = 0.5) => {
    if (!ps.length)
        return 0;
    const n = ps.length;
    const k = 1 / (1 + (n - 1) * rho);
    const none = ps.reduce((acc, p) => acc * Math.pow(1 - Math.min(p, 0.999), k), 1);
    return Math.max(1 - none, Math.max(...ps));
};
exports.placementProbability = placementProbability;
/**
 * 30 tercihlik liste kurar (uzman tercih danışmanı mantığı):
 *  - Üst sıralar: puanına yakın iddialı kadrolar (Hedef) — tutarsa daha iyi kadro.
 *  - Orta: Gerçekçi kadrolar.
 *  - Garanti: Güvence kadroları; en güvenli olanlar en altta (açıkta kalmamak için çapa).
 * Güvence yetmiyorsa: yerleşme olasılığını en çok artıran kadrolar seçilir ve risk açıkça bildirilir.
 * Öncelik: yerles = şehir ikinci planda (gerekirse şehir dışı eklenir) · denge = karma · yer = yalnız seçilen şehirler, şehir sırasıyla.
 */
const buildPortfolio = (pool, me, view, opts) => {
    var _a, _b, _c, _d;
    const max = (_a = opts.max) !== null && _a !== void 0 ? _a : 30;
    const prio = (_b = opts.prio) !== null && _b !== void 0 ? _b : 'denge';
    const cities = ((_c = opts.cities) !== null && _c !== void 0 ? _c : []).map((c) => c.toLocaleLowerCase('tr'));
    const wantAll = cities.length === 0;
    const inCity = (t) => wantAll || cities.includes(view(t).city.toLocaleLowerCase('tr'));
    const cityRank = (t) => { const i = cities.indexOf(view(t).city.toLocaleLowerCase('tr')); return i < 0 ? 99 : i; };
    const all = pool.map((item) => ({ item, est: (0, exports.estimate)(view(item), me, opts.stats), outside: !inCity(item) }));
    // Olasılık %1'in altındaysa belirsizlik (sigma) değil gerçek puan farkı önemli: tabanı adaya en yakın kadro önce.
    const closeness = (e) => (e.p >= 0.01 || e.mu == null ? e.z : -100 + e.z * e.sigma);
    const byP = (a, b) => closeness(b.est) - closeness(a.est);
    const local = all.filter((x) => !x.outside);
    const outside = all.filter((x) => x.outside).sort(byP);
    // Katman hedefleri (yeterli aday varsa): üst / orta / garanti
    // Üstte yalnız 2-3 iddialı tercih; listenin çoğu yerleşme olasılığı yüksek kadrolar (gerçekçi + güvence).
    const plan = prio === 'yerles' ? { ust: 2, orta: 10, minSafe: 10 } : prio === 'yer' ? { ust: 3, orta: 11, minSafe: 6 } : { ust: 3, orta: 10, minSafe: 8 };
    const pick = [];
    // Öncelik 30'luk liste: en kesin (puanı yetmiyorsa gelmeye en yakın) kadrolar önce listeye girer; yedekler listeden artanlardır.
    const nRes = (_d = opts.reserve) !== null && _d !== void 0 ? _d : 5;
    const resSrc = prio === 'yer' && !wantAll ? local : all;
    const has = (x) => pick.includes(x);
    const take = (arr, n) => { for (const x of arr) {
        if (pick.length >= max || n <= 0)
            break;
        if (!has(x)) {
            pick.push(x);
            n--;
        }
    } };
    const band = (arr, b) => arr.filter((x) => x.est.band === b);
    // Boş hak kalmaz: kalan haklar, listeye girmemiş en yüksek olasılıklı kadrolarla doldurulur
    const fill = (arr, n) => take([...arr].sort(byP), n);
    const build = (src) => {
        const safe = band(src, 'guvence').sort(byP);
        const safeAnchors = safe.slice(0, 3); // en güvenli 3: listenin en altı
        // Garanti katmanında, çapalardan sonra puanına en yakın (daha iyi, ama hâlâ güvenli) güvenceler tercih edilir
        const safeNear = safe.slice(3).sort((a, b) => a.est.z - b.est.z);
        const safeQuota = Math.max(plan.minSafe, max - plan.ust - plan.orta);
        take(band(src, 'hedef').sort(byP), plan.ust);
        take(band(src, 'gercekci').sort(byP), plan.orta);
        take(safeAnchors, 3);
        take(safeNear, safeQuota - 3);
        // Boş hak kalmasın: en yüksek olasılıklı kalanlarla tamamla
        fill(src, max - pick.length);
    };
    build(local);
    const warnings = [];
    // Şehir seçmiş ama önceliği yerleşmek/dengeli olan adaya şehir dışından güvence (ve yerleşmek ise kalan haklar)
    if (!wantAll && prio !== 'yer') {
        const need = plan.minSafe - pick.filter((x) => x.est.band === 'guvence').length;
        const extra = band(outside, 'guvence').filter((x) => !has(x)).slice(0, Math.max(0, need));
        if (extra.length) {
            // yer açmak için en düşük olasılıklı seçimler çıkarılır
            while (pick.length + extra.length > max) {
                pick.sort(byP);
                pick.pop();
            }
            pick.push(...extra);
            warnings.push('OUTSIDE_ADDED');
        }
        if (pick.length < max) {
            const before = pick.length;
            fill(outside, max - pick.length);
            if (pick.length > before && !warnings.includes('OUTSIDE_ADDED'))
                warnings.push('OUTSIDE_ADDED');
        }
    }
    // Sıralama: bir kadroya yerleşmek, puanının yettiği ilk tercihte durur → zor olan üstte, en güvenli en altta.
    // Şehir öncelikli: önce adayın şehir sırası, şehir içinde zordan kolaya.
    pick.sort(prio === 'yer' && !wantAll ? (a, b) => cityRank(a.item) - cityRank(b.item) || (0, exports.compareForList)(a.est, b.est) : (a, b) => (0, exports.compareForList)(a.est, b.est));
    const sectionOf = (b) => (b === 'guvence' ? 'garanti' : b === 'gercekci' ? 'orta' : 'ust');
    let list = pick.map((x) => ({ ...x, section: sectionOf(x.est.band) }));
    // Üst / orta / alt düzeni her listede olur. Puanına göre gerçek güvence yoksa bölümler adayın kendi seçenekleri içinde
    // görece kurulur: en altta yerleşme olasılığı en yüksek (beklenen tabanı puanına en yakın) kadrolar, ortada sonrakiler, üstte en zorlar.
    // Bölümler sıradaki yere göre: üstte plan.ust kadar iddialı tercih, en altta güvenceler (en az 3 güvence yoksa
    // adayın kendi seçenekleri içinde en olası %30), arada orta. Güvence yoksa bölümler görecedir (relative).
    const nSafe = list.filter((x) => x.est.band === 'guvence').length;
    const relative = list.length >= 3 && nSafe < 3;
    if (list.length >= 3) {
        const n = list.length;
        const nUst = Math.min(plan.ust, Math.max(1, n - 2));
        const nAlt = relative ? Math.max(1, Math.round(n * 0.3)) : nSafe;
        list = list.map((x, i) => ({ ...x, section: i < nUst && x.est.band !== 'guvence' ? 'ust' : i >= n - nAlt ? 'garanti' : 'orta' }));
    }
    // Gerçekçi ya da güvence hiç yoksa (puan hiçbir kadroya yetmiyor) liste puanına en yakın kadrodan başlar:
    // beklenen tabanı puanına en yakın olan 1. sırada, uzaklaştıkça aşağı. Bölümler: en yakın %30 / sonraki / en uzak.
    const nearFirst = list.length > 0 && !list.some((x) => x.est.band === 'guvence' || x.est.band === 'gercekci');
    if (nearFirst) {
        list.sort(prio === 'yer' && !wantAll ? (a, b) => cityRank(a.item) - cityRank(b.item) || byP(a, b) : byP);
        const n = list.length;
        const nNear = Math.max(1, Math.round(n * 0.3));
        list = list.map((x, i) => ({ ...x, section: i < nNear ? 'garanti' : i >= n - Math.min(plan.ust, Math.max(0, n - nNear)) ? 'ust' : 'orta' }));
    }
    // Yedek: listeye girmeyen, gelme olasılığı en yüksek kadrolar (şehir öncelikliyse yalnız seçilen şehirler)
    const rest = resSrc.filter((x) => !pick.includes(x)).sort(byP).slice(0, nRes);
    const reserve = rest.map((x) => ({ ...x, section: sectionOf(x.est.band) }));
    const placeProb = (0, exports.placementProbability)(list.map((x) => x.est.p));
    const counts = { guvence: 0, gercekci: 0, hedef: 0, uzak: 0 };
    list.forEach((x) => counts[x.est.band]++);
    if (counts.guvence < 3)
        warnings.push('NO_SAFE_ANCHOR');
    if (placeProb < 0.5)
        warnings.push('HIGH_UNPLACED_RISK');
    if (list.length < Math.min(10, max))
        warnings.push('FEW_CANDIDATES');
    return { list, reserve, placeProb, counts, warnings, relative, nearFirst };
};
exports.buildPortfolio = buildPortfolio;

  window.MO_MOTOR = module.exports;
})();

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
  $('#f_docs').innerHTML = OZEL.DOCS.map(([k, l]) => `<label style="display:inline-block;margin:4px 12px 4px 0"><input type="checkbox" data-doc="${k}"> ${esc(l)}</label>`).join('');

  // ---------------------------------------------------------------- mesajdan doldur
  // Özel şartlar (sitedeki 5. soru ya da ?guncelle mesajı)
  const fillOzel = (get) => {
    const g = get('Cinsiyet'); $('#f_gender').value = /kadın/i.test(g) ? 'Kadın' : /erkek/i.test(g) ? 'Erkek' : '';
    const li = get('Ehliyet'); $('#f_lic').value = /yok/i.test(li) ? 'Yok' : /belirtilmedi/i.test(li) ? '' : li;
    const y = get('YDS'); $('#f_yds').value = /\d/.test(y) ? y : '';
    const by = get('Doğum yılı').match(/(19|20)\d\d/); $('#f_by').value = by ? by[0] : '';
    const dl = get('Belgeler'); const answered = !!dl && !/belirtilmedi/i.test(dl);
    $('#f_docsSet').value = answered ? '1' : '';
    document.querySelectorAll('[data-doc]').forEach((cb) => { const l = OZEL.DOCS.find(([k]) => k === cb.dataset.doc)[1]; cb.checked = answered && dl.toLocaleLowerCase('tr').includes(l.toLocaleLowerCase('tr')); });
  };
  // WhatsApp'tan kopyalanan metin "[14:14, 18.12.2026] +90 5xx: ..." ön ekleri taşır; satır başlarından temizlenir
  const cleanMsg = (t) => t.replace(/\r/g, '').split('\n').map((x) => x.replace(/^\s*\[[^\]]{4,30}\]\s*[^:]{1,40}:\s*/, '').replace(/^[\s*•\-_]+/, '').replace(/[*_]+/g, '')).join('\n');
  const KEYS = { 'Ad': 'Ad(?:ı|ın)?(?:\\s*soyad(?:ı)?)?', 'Sipariş kodu': 'Sipari[şs]\\s*kodu', 'Öğrenim': '[ÖO][ğg]renim(?:\\s*d[üu]zeyi)?', 'Bölüm': 'B[öo]l[üu]m(?:[üu]n)?', 'Puan': 'Puan(?:ı|ın)?', 'Şehirler': '[ŞS]ehir(?:ler)?', 'Öncelik': '[ÖO]ncelik', 'Cinsiyet': 'Cinsiyet', 'Ehliyet': 'Ehliyet', 'YDS': 'YDS', 'Doğum yılı': 'Do[ğg]um\\s*y[ıi]l[ıi]?', 'Belgeler': 'Belge(?:ler)?', 'Ek puan P94': 'Ek\\s*puan\\s*\\(?\\s*P\\s?94\\s*\\)?', 'Ek puan P93': 'Ek\\s*puan\\s*\\(?\\s*P\\s?93\\s*\\)?', 'Lise alanı': 'Lise\\s*alan(?:ı)?', 'Ön lisans bölümü': '[ÖO]n\\s*lisans\\s*b[öo]l[üu]m(?:[üu])?' };
  const normEdu = (v) => { const x = v.toLocaleLowerCase('tr'); return /yüksek/.test(x) ? 'Yüksek lisans' : /ön\s*lisans|önlisans|meslek yüksek/.test(x) ? 'Ön lisans' : /lisans|fakülte|üniversite/.test(x) ? 'Lisans' : /orta|lise/.test(x) ? 'Ortaöğretim' : ''; };
  const normPrio = (v) => { const x = v.toLocaleLowerCase('tr'); return /yerleş/.test(x) ? 'yerles' : /istediğim|şehir/.test(x) ? 'yer' : /denge/.test(x) ? 'denge' : ''; };
  const markMissing = () => {
    const req = [['#f_prog', 'Bölüm'], ['#f_score', 'Puan'], ['#f_name', 'Ad']];
    const miss = req.filter(([id]) => !$(id).value.trim()).map(([, l]) => l);
    req.forEach(([id]) => $(id).classList.toggle('miss', !$(id).value.trim()));
    return miss;
  };
  const fillFromMessage = () => {
    const t = cleanMsg($('#paste').value);
    const get = (k) => (t.match(new RegExp(`^\\s*(?:${KEYS[k] || k})\\s*[:：]\\s*(.+)$`, 'mi')) || [])[1]?.trim() || '';
    // Müşterinin sonradan gönderdiği "özel şart bilgilerim" mesajı: yalnızca şart alanları güncellenir, mevcut sipariş bilgileri kalır
    if (!get('Bölüm') && get('Cinsiyet')) { fillOzel(get); $('#status').textContent = 'Özel şart bilgileri güncellendi.'; markMissing(); return !!$('#f_prog').value && !!$('#f_score').value; }
    // Tam mesaj: önceki müşteriden kalan her alan sıfırlanır, sonra mesajdakiler yazılır
    const plan = /Profesyonel/i.test(t) ? 'pro' : /Premium/i.test(t) ? 'premium' : /Tercih Raporu/i.test(t) ? 'rapor' : '';
    $('#f_plan').value = plan || 'premium';
    $('#f_code').value = get('Sipariş kodu') || (t.match(/\bMO-[A-Z0-9]{4}\b/i) || [''])[0].toUpperCase();
    $('#f_name').value = get('Ad');
    const edu = normEdu(get('Öğrenim')) || (/P94/i.test(t) ? 'Ortaöğretim' : /P93/i.test(t) ? 'Ön lisans' : /P3\b/i.test(t) ? 'Lisans' : '');
    $('#f_edu').value = edu || 'Lisans';
    $('#f_prog').value = get('Bölüm');
    const pv = get('Puan').replace(/\bP\s?\d{1,3}\b/gi, ' '); const sc = pv.match(/(\d{2,3}(?:[.,]\d+)?)\s*$/) || pv.match(/(\d{2,3}(?:[.,]\d+)?)/); $('#f_score').value = sc ? sc[1] : '';
    const ci = get('Şehirler'); $('#f_cities').value = /tüm türkiye|türkiye geneli|fark etmez|hepsi/i.test(ci) ? '' : ci;
    $('#f_prio').value = normPrio(get('Öncelik')) || 'denge';
    $('#f_skipKurum').checked = false;
    const x4 = get('Ek puan P94').match(/(\d{2,3}(?:[.,]\d+)?)/); $('#f_x94').value = x4 ? x4[1] : '';
    $('#f_x94prog').value = get('Lise alanı');
    const x3 = get('Ek puan P93').match(/(\d{2,3}(?:[.,]\d+)?)/); $('#f_x93').value = x3 ? x3[1] : '';
    $('#f_x93prog').value = get('Ön lisans bölümü');
    fillOzel(get);
    const miss = markMissing();
    const warn = [!plan && 'paket bulunamadı (Premium seçildi)', !edu && 'öğrenim bulunamadı (Lisans seçildi)', miss.length && `eksik: ${miss.join(', ')}`].filter(Boolean);
    $('#status').textContent = warn.length ? `Kontrol et: ${warn.join(' · ')}. Kutudan düzeltince rapor kendiliğinden yenilenir.` : '';
    return !!$('#f_prog').value && !!$('#f_score').value;
  };
  // Tek dokunuş: mesajdan doldur + raporu oluştur + rapora kaydır
  const auto = async (scroll = true) => { if (!fillFromMessage()) { $('#status').textContent = 'Mesajda bölüm/puan bulunamadı. Eksik kutuları elle doldur, rapor kendiliğinden oluşur.'; return; } removed = new Set(); await build(); if (scroll && !$('#report').hidden) $('#report').scrollIntoView({ behavior: 'smooth' }); };
  $('#parseBtn').onclick = () => auto();
  $('#paste').addEventListener('paste', () => setTimeout(() => auto(), 50));
  // Metni elle düzeltince yeniden okunur (kaydırmadan)
  let tPaste; $('#paste').addEventListener('input', () => { clearTimeout(tPaste); tPaste = setTimeout(() => auto(false), 700); });
  // Kutulardan biri değişince rapor kendiliğinden yenilenir
  let tForm; const rebuild = () => { clearTimeout(tForm); tForm = setTimeout(() => { markMissing(); build(); }, 600); };
  document.querySelectorAll('main.panel input, main.panel select').forEach((el) => { if (el.id === 'paste') return; el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', rebuild); });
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
  async function load(type) {
    if (cache[type]) return cache[type];
    const per = (await sb('atama_periods?select=id,max_choices&order=opens_at.desc.nullslast&limit=1'))[0];
    if (!per) throw new Error('Kadro verisi yok: ÖSYM kılavuzu henüz yüklenmedi.');
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const page = await sb(`atama_positions?select=code,title,city,quota,qualification_codes,institutions(name)&period_id=eq.${encodeURIComponent(per.id)}&score_type=eq.${type}&order=code&offset=${from}&limit=1000`);
      rows.push(...page.map((r) => ({ ...r, _st: type })));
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

  // Ana puan türü + ek puan türleri (ör. lisans mezununun P94/P93 puanı): her kadro kendi tablosunun puanı ve bölümüyle değerlendirilir
  const RANK = { 'Ortaöğretim': 1, 'Ön lisans': 2, 'Lisans': 3, 'Yüksek lisans': 3 };
  async function loadTracks(f) {
    const tracks = [{ type: SCORE[f.edu], score: f.score, prog: f.program, edu: f.edu }];
    if (num(f.x94) >= 40 && RANK[f.edu] > 1) tracks.push({ type: 'P94', score: f.x94, prog: f.x94prog || 'genel lise', edu: 'Ortaöğretim' });
    if (num(f.x93) >= 40 && f.x93prog && RANK[f.edu] > 2) tracks.push({ type: 'P93', score: f.x93, prog: f.x93prog, edu: 'Ön lisans' });
    const sets = await Promise.all(tracks.map((t) => load(t.type)));
    if (tracks.length === 1) return sets[0];
    const main = tracks[0].type;
    const rows = sets.flatMap((d, i) => d.rows.map((r) => (i === 0 ? r : { ...r, _me: num(tracks[i].score), _prog: tracks[i].prog, _edu: tracks[i].edu, _type: tracks[i].type })));
    const merge = (k) => Object.assign({}, ...sets.map((d) => d[k]));
    return { ...sets[0], rows, dict: merge('dict'), base: merge('base'), term: merge('term'), main, tracks };
  }

  // ---------------------------------------------------------------- atama mantığı (atama.ts)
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
  const tierOf = (me, b) => (b == null ? 'veri' : me - b >= 1.5 ? 'guvence' : me - b >= -1.5 ? 'gercekci' : 'hedef');
  const TIER = { uzak: ['Uzak', 'danger'], hedef: ['Hedef', 'danger'], gercekci: ['Gerçekçi', 'check'], guvence: ['Güvence', 'ok'], veri: ['Yeni kadro', ''] };
  const pct = (p) => (p == null ? '' : p < 0.01 ? '%1\'den az' : p > 0.99 ? '%99+' : '%' + Math.round(p * 100));
  const SECTION = { ust: 'Üst sıralar · iddialı tercihler (tutarsa daha iyi kadro)', orta: 'Orta · gerçekçi tercihler', garanti: 'Garanti · güvence tercihleri (açıkta kalmamak için)' };
  const SECTION_NEAR = { garanti: 'Başta · puanına en yakın kadrolar (gelme ihtimali en yüksek olanlar)', orta: 'Sonra · biraz daha uzak kadrolar', ust: 'Sonda · en uzak kadrolar' };
  const SECTION_REL = { ust: 'Üst · en zor tercihler (gelme ihtimali en düşük)', orta: 'Orta · ihtimali daha yüksek tercihler', garanti: 'Alt · sana en yakın, en olası tercihler (puanına göre yine de güvence değil)' };
  const baseCell = (r) => (r.base != null ? `${fmt(r.base)}${r.term ? `<br><span class="sub">${esc(r.term)}</span>` : ''}${r.est?.mu != null && Math.abs(r.est.mu - r.base) >= 0.3 ? `<br><span class="sub">beklenen ≈${fmt(r.est.mu)}</span>` : ''}` :r.est?.mu != null ? `≈${fmt(r.est.mu)}<br><span class="sub">unvan tahmini</span>` : '—');
  const chanceCell = (r) => { const [lab, tone] = TIER[r.tier] || TIER.veri; return `<span class="t-tag ${tone}">${lab}</span>${r.est ? `<br><span class="sub">${pct(r.est.p)}</span>` : ''}`; };

  let removed = new Set(), last = null;

  const PRIO_NOTE = {
    yerles: 'Önceliğin bir yere yerleşmek. Her kadronun yerleşme olasılığını puanın, beklenen taban, kontenjan ve verinin güvenilirliğiyle hesapladık. En üstte tutarsa daha iyi olan 2 iddialı kadro var; listenin geri kalanı yerleşme olasılığı yüksek kadrolar ve aşağı indikçe olasılık artıyor, en altta en güvenliler var. Yedekler de olasılığı en yüksek kadrolardan.',
    yer: 'Önceliğin istediğin şehirler olduğu için yalnızca o şehirlerdeki kadroları aldık ve senin şehir sıranla dizdik; her şehrin içinde zordan kolaya sıraladık.',
    denge: 'En üstte 3 iddialı kadro var; listenin geri kalanı yerleşme olasılığı yüksek kadrolar ve aşağı indikçe olasılık artıyor, en altta en güvenliler var.',
  };
  function select(D, f) {
    const me = num(f.score);
    const wantAll = f.cities.length === 0;
    const inCity = (r) => wantAll || f.cities.includes(low(r.city));
    const all = D.rows
      .filter((r) => !removed.has(r.code) && programFits(r.qualification_codes || [], r._prog ?? f.program, D.dict, r._edu ?? f.edu))
      .map((r) => ({ r, o: OZEL.verdict(r.qualification_codes, f) }))
      .filter(({ o }) => o.v !== 'no' && !(f.skipKurum && o.v === 'unknown'))
      // special: adayın kendisinin kontrol etmesi gereken şartlar (profilden çözülenler ve bilgi kodları gösterilmez)
      .map(({ r, o }) => ({ ...r, base: D.base[r.code] ?? null, term: D.term[r.code] || '', tier: tierOf(r._me ?? me, D.base[r.code] ?? null), special: o.u }));
    // Tercih motoru (MemurOl/src/lib/tercihMotoru.ts → motor.js): uygulama ve siteyle AYNI hesap.
    // Her kadro için yerleşme olasılığı: geçmiş taban (aynı kadro / benzer kadro / unvan tahmini) + kontenjan + belirsizlik.
    const M = window.MO_MOTOR;
    const view = (r) => ({ code: r.code, title: r.title, city: r.city, quota: r.quota, scoreType: r._st || SCORE[f.edu], base: r.base, term: r.term, me: r._me });
    if (!D.stats) D.stats = M.buildStats(D.rows.map((r) => view({ ...r, base: D.base[r.code] ?? null, term: D.term[r.code] || '' })));
    const TIERMAP = { guvence: 'guvence', gercekci: 'gercekci', hedef: 'hedef', uzak: 'uzak' };
    for (const r of all) { r.est = M.estimate(view(r), me, D.stats); r.tier = TIERMAP[r.est.band]; }
    const local = all.filter(inCity);
    if (f.plan === 'rapor') {
      // Temel rapor: uygun kadroların tamamı (en çok 80), olasılığa göre gruplu
      const order = { uzak: 0, hedef: 1, gercekci: 2, guvence: 3 };
      const L = local.sort((a, b) => order[a.tier] - order[b.tier] || a.est.z - b.est.z).slice(0, 80);
      return { list: L, total: local.length, outside: 0, ranked: false, placeProb: M.placementProbability(L.map((r) => r.est.p)), warnings: [] };
    }
    const P = M.buildPortfolio(all, me, view, { cities: f.cities, prio: f.prio, max: D.max, stats: D.stats, reserve: 5 });
    const tag = (x) => Object.assign(x.item, { outside: x.outside, section: x.section });
    const list = P.list.map(tag);
    const reserve = P.reserve.map((x) => ({ ...x.item, outside: x.outside, section: x.section }));
    return { me, list, reserve, total: local.length, outside: list.filter((r) => r.outside).length, ranked: true, placeProb: P.placeProb, warnings: P.warnings, counts: P.counts, relative: P.relative, nearFirst: P.nearFirst };
  }

  // ---------------------------------------------------------------- rapor
  function form() {
    return {
      name: $('#f_name').value.trim() || 'Aday', code: $('#f_code').value.trim(), edu: $('#f_edu').value, program: $('#f_prog').value.trim(),
      score: $('#f_score').value.trim(), plan: $('#f_plan').value, prio: $('#f_prio').value,
      cities: $('#f_cities').value.split(',').map(low).filter(Boolean),
      gender: $('#f_gender').value, yds: $('#f_yds').value.trim(), by: $('#f_by').value.trim(),
      noLic: /^yok$/i.test($('#f_lic').value.trim()), lic: /^yok$/i.test($('#f_lic').value.trim()) ? [] : $('#f_lic').value.toUpperCase().split(/[\s,]+/).filter(Boolean),
      docsSet: $('#f_docsSet').value === '1', docs: [...document.querySelectorAll('[data-doc]:checked')].map((x) => x.dataset.doc),
      skipKurum: $('#f_skipKurum').checked,
      x94: $('#f_x94').value.trim(), x94prog: $('#f_x94prog').value.trim(), x93: $('#f_x93').value.trim(), x93prog: $('#f_x93prog').value.trim(),
    };
  }

  async function build() {
    const f = form(); const st = $('#status');
    if (!f.program || !(num(f.score) >= 40)) { st.textContent = 'Bölüm ve puan gerekli.'; return; }
    st.textContent = 'Kadrolar yükleniyor…';
    let D;
    try { D = await loadTracks(f); } catch (e) { st.textContent = e.message; return; }
    const S = select(D, f); last = { D, f };
    st.textContent = `${S.total} uygun kadro bulundu.`;
    render(D, f, S);
    $('#tools').hidden = false;
    const fn = `MemurOl-Tercih-${(f.name || 'Aday').replace(/\s+/g, '-')}-${f.code || ''}.pdf`.replace(/-\.pdf$/, '.pdf');
    $('#fname').textContent = fn; document.title = fn.replace(/\.pdf$/, '');
  }

  const riskBlock = (S) => {
    const w = S.warnings || [];
    if (!S.ranked && !(S.placeProb < 0.5)) return '';
    const mus = (S.list || []).map((r) => r.est?.mu).filter((x) => x != null);
    const near = mus.length ? Math.min(...mus) : null;
    if (w.includes('HIGH_UNPLACED_RISK') || (!S.ranked && S.placeProb < 0.5)) return `<div class="r-risk"><b>Açıkta kalma riskin yüksek (yerleşme olasılığı yaklaşık ${pct(S.placeProb)}).</b> Puanın, sana uygun kadroların beklenen tabanlarının altında${near != null ? ` (sana uygun kadrolar içinde beklenen tabanı en düşük olan ≈${fmt(near)}, senin puanın ${fmt(S.me)})` : ''}; bu dönem puanının yettiği kesin bir kadro yok. ${S.nearFirst ? 'Liste yine de puanına en yakın kadrolarla kuruldu ve en yakın kadrodan başlıyor; yedekler listeye girmeyenlerin en yakınları.' : 'Liste yine de üst / orta / alt düzeninde kuruldu: en altta sana en yakın, en olası kadrolar var; yedekler de olasılığı en yüksek kadrolardan.'} Yapabileceklerin:<ol><li>Başka KPSS puan türün varsa (ör. lisans mezunuysan P94 ya da P93) bize yaz; o kadroları da ekleyelim.</li><li>Kurumların kendi sözleşmeli ve geçici personel ilanlarını takip et; bir kısmı daha düşük KPSS puanı ister ya da KPSS istemez (MemurOl uygulamasında İlanlar).</li><li>Şehir seçtiysen şehirlerini genişlet.</li><li>Bir sonraki KPSS'de puanını yükseltmek en kalıcı çözümdür.</li></ol></div>`;
    if (w.includes('NO_SAFE_ANCHOR')) return `<div class="r-risk warn"><b>Listende güvence kadrosu az.</b> Yerleşme olasılığın yaklaşık ${pct(S.placeProb)}. Puanına göre güvence sayılabilecek kadro sayısı sınırlı; liste olasılığı en yüksek kadrolarla tamamlandı.${w.includes('FEW_CANDIDATES') ? ' Seçtiğin şehirlerde az kadro var; şehirlerini genişletirsen olasılığın artar.' : ''}</div>`;
    if (w.includes('FEW_CANDIDATES')) return `<div class="r-risk warn"><b>Seçtiğin şehirlerde sana uygun az kadro var.</b> 30 tercih hakkının tamamını kullanamıyorsun; şehirlerini genişletirsen yerleşme olasılığın artar.</div>`;
    return '';
  };
  function render(D, f, S) {
    const me = num(f.score);
    const cnt = (t) => S.list.filter((r) => r.tier === t).length;
    const specials = [...new Set(S.list.flatMap((r) => r.special))].sort();
    // Eleme sebebi olmayan kurum bilgileri (zorunlu çalışma süresi, görev türü): satırlarda tekrar etmez, bir kez açıklanır
    const infos = [...new Set(S.list.flatMap((r) => (r.qualification_codes || []).filter((c) => OZEL.KURUM[c]?.[0] === 'i')))].sort();
    const date = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    const cityTxt = f.cities.length ? f.cities.map((c) => c.replace(/^./, (x) => x.toLocaleUpperCase('tr'))).join(', ') : 'Tüm Türkiye';
    const groupSections = S.ranked && !(f.prio === 'yer' && f.cities.length);
    let lastSec = '';
    const rows = S.list.map((r, i) => {
      const head = groupSections && r.section && r.section !== lastSec ? `<tr class="r-sec"><td colspan="8">${(S.nearFirst ? SECTION_NEAR : S.relative ? SECTION_REL : SECTION)[r.section]}</td></tr>` : '';
      lastSec = r.section || lastSec;
      return `${head}<tr>
        <td class="n">${S.ranked ? i + 1 : ''}</td>
        <td class="code"><button type="button" class="cp" data-cp="${esc(r.code)}" title="Kodu kopyala">${esc(r.code)}</button></td>
        <td><b>${esc(r.title)}</b>${r._type ? ` <span class="sp">KPSS ${esc(r._type)} ile</span>` : ''}<br><span class="sub">${esc(r.institutions?.name || '')}</span>${r.special.length ? `<br><span class="sp">Kontrol et: ${r.special.map(esc).join(', ')}</span>` : ''}</td>
        <td>${esc(r.city)}${r.outside ? '<br><span class="sp">şehir dışı</span>' : ''}</td>
        <td class="c">${r.quota ?? ''}</td>
        <td class="c">${baseCell(r)}</td>
        <td>${chanceCell(r)}</td>
        <td class="x no-print"><button type="button" data-rm="${esc(r.code)}" title="Çıkar">×</button></td>
      </tr>`;
    }).join('');
    const rep = $('#report');
    rep.hidden = false;
    rep.innerHTML = `
      <div class="no-print r-actions">${window.MO_VERIFY ? `<button type="button" class="btn btn-primary btn-block btn-lg" id="codesTop">📋 AİS kodlarını sırayla kopyala</button><button type="button" class="btn btn-gold btn-block" id="printTop" style="margin-top:8px">PDF olarak kaydet</button><p class="t-small" style="margin-top:8px">Şartını sağlamadığın ya da gitmek istemediğin kadroyu × ile çıkar; boşalan yer uygun kadroyla dolar.</p>` : `<button type="button" class="btn btn-gold btn-block btn-lg" id="printTop">Kontrol ettim · PDF olarak kaydet</button>`}</div>
      <header class="r-head">
        <div class="r-brand"><img src="/assets/mark.png" alt=""><span>Memur<b>Ol</b></span></div>
        <div class="r-meta">${esc(date)}${f.code ? `<br>Sipariş: ${esc(f.code)}` : ''}</div>
      </header>
      <h1 class="r-title">Kişiye Özel Tercih Raporu</h1>
      <p class="r-sub">KPSS 2026/2 merkezi yerleştirme · ${esc(PLAN_NAME[f.plan])}</p>
      <table class="r-prof"><tr><td>Aday</td><td><b>${esc(f.name)}</b></td><td>Puan</td><td><b>KPSS ${SCORE[f.edu]} ${esc(f.score)}${(D.tracks || []).slice(1).map((t) => ` · ${t.type} ${esc(t.score)}`).join('')}</b></td></tr>
        <tr><td>Öğrenim</td><td>${esc(f.edu)} · ${esc(f.program)}</td><td>Şehir</td><td>${esc(cityTxt)}</td></tr>
        <tr><td>Öncelik</td><td colspan="3">${esc(PRIO[f.prio])}</td></tr></table>
      <div class="r-sum">
        <div><b>${S.total}</b><span>bölümüne uygun kadro</span></div>
        <div class="danger"><b>${cnt('hedef') + cnt('uzak')}</b><span>Hedef / uzak</span></div>
        <div class="check"><b>${cnt('gercekci')}</b><span>Gerçekçi</span></div>
        <div class="ok"><b>${cnt('guvence')}</b><span>Güvence</span></div>
        ${S.placeProb != null ? `<div class="${S.placeProb >= 0.8 ? 'ok' : S.placeProb >= 0.5 ? 'check' : 'danger'}"><b>${pct(S.placeProb)}</b><span>listenle yaklaşık yerleşme olasılığı</span></div>` : ''}
      </div>
      ${riskBlock(S)}
      ${S.ranked ? `<p class="r-note"><b>Bu liste AİS'e bu sırayla girilmek üzere hazırlandı.</b> ${S.nearFirst ? 'Puanına uygun güvence ya da gerçekçi kadro olmadığı için liste, beklenen tabanı puanına en yakın kadrolarla kuruldu (30 hakkın tamamı) ve puanına en yakın kadrodan başlıyor: 1. sırada tabanı sana en yakın kadro var, aşağı indikçe uzaklaşıyor. Yeni açılan kadroların geçmiş tabanı yok (≈ ile gösterilen tahmin); bunların tabanı tahminden düşük çıkabilir.' : (S.warnings || []).includes('HIGH_UNPLACED_RISK') ? 'Puanına uygun güvence kadro olmadığı için liste, beklenen tabanı puanına en yakın (yerleşme olasılığı en yüksek) kadrolarla kuruldu (30 hakkın tamamı); yerleşme olasılığı yukarıdan aşağı artıyor, en altta sana en yakın kadrolar var.' : PRIO_NOTE[f.prio] || PRIO_NOTE.denge} Yerleştirme, puanının yettiği ilk tercihte durur.${S.outside ? ` Seçtiğin şehirlerde yeterli güvenli kadro olmadığı için ${S.outside} şehir dışı kadro eklendi (yerleşme önceliğin gereği); istemezsen × ile çıkar, yerine yedek gelir.` : ''}</p>`
      : `<p class="r-note">Bölümüne ve puan türüne uyan kadrolar şansına göre gruplandı. Listeni kurarken zor kadroları üste, güvence kadrolarını alta koy.</p>`}
      <table class="r-list">
        <thead><tr><th>${S.ranked ? 'Sıra' : ''}</th><th>Kadro kodu<span class="no-print sub"><br>dokun, kopyalanır</span></th><th>Kadro</th><th>İl</th><th>Kont.</th><th>Geçmiş taban</th><th>Şans</th><th class="no-print"></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8">Uygun kadro bulunamadı.</td></tr>'}</tbody>
      </table>
      ${S.reserve?.length ? `<h2 class="r-h2">Yedek tercihler</h2><p class="r-small">Listeye girmeyen en ulaşılabilir ${S.reserve.length} kadro. Listendeki bir kadroyu istemezsen ya da şartını sağlamazsan yerine sıradaki yedeği koy. Tercih hakkı ${D.max} ile sınırlı; bunları listeye ek olarak giremezsin.</p>
      <table class="r-list"><thead><tr><th></th><th>Kadro kodu</th><th>Kadro</th><th>İl</th><th>Kont.</th><th>Geçmiş taban</th><th>Şans</th></tr></thead><tbody>${S.reserve.map((r, i) => { return `<tr><td class="n">Y${i + 1}</td><td class="code"><button type="button" class="cp" data-cp="${esc(r.code)}" title="Kodu kopyala">${esc(r.code)}</button></td><td><b>${esc(r.title)}</b>${r._type ? ` <span class="sp">KPSS ${esc(r._type)} ile</span>` : ''}<br><span class="sub">${esc(r.institutions?.name || '')}</span>${r.special.length ? `<br><span class="sp">Kontrol et: ${r.special.map(esc).join(', ')}</span>` : ''}</td><td>${esc(r.city)}${r.outside ? '<br><span class="sp">şehir dışı</span>' : ''}</td><td class="c">${r.quota ?? ''}</td><td class="c">${baseCell(r)}</td><td>${chanceCell(r)}</td></tr>`; }).join('')}</tbody></table>` : ''}
      ${specials.length ? `<h2 class="r-h2">Özel şart kodları</h2><p class="r-small">Cinsiyet, ehliyet, YDS ve belge şartlarını senin bilgilerine göre zaten kontrol ettik. Aşağıdaki şartları kılavuzdan oku; sağlamıyorsan o kadroyu AİS'e girme, yerleşirsen ataman yapılmaz.</p>
        <dl class="r-codes">${specials.map((c) => `<dt>${esc(c)}</dt><dd>${esc(OZEL.KURUM[c]?.[1] || D.dict[c] || 'Açıklama için ÖSYM kılavuzuna bak.')}</dd>`).join('')}</dl>` : ''}
      ${infos.length ? `<h2 class="r-h2">Bilmen gerekenler</h2><p class="r-small">Bu kodlar seni elemez; listendeki bazı kadrolarda geçer, tercih etmeden önce bil.</p>
        <dl class="r-codes">${infos.map((c) => `<dt>${esc(c)}</dt><dd>${esc(OZEL.KURUM[c][1])}</dd>`).join('')}</dl>` : ''}
      <h2 class="r-h2">Şans etiketleri ve sıralama nasıl hesaplandı?</h2>
      <dl class="r-codes">
        <dt>Yerleşme olasılığı</dt><dd>Her kadro için tahmin edilen olasılık. Üç veriyi birlikte kullanır: kadronun beklenen tabanı, kontenjanı ve verinin ne kadar güvenilir olduğu. Puanın beklenen tabana ne kadar yakın ya da üstündeyse olasılık o kadar yüksek.</dd>
        <dt>Beklenen taban</dt><dd>Önce aynı kadronun geçen dönem tabanı kullanılır (en güvenilir). Aynı kadro yoksa aynı kurumun aynı unvan ve ildeki benzer kadrosu ("benzer"). Kadro bu dönem yeniyse aynı puan türündeki aynı unvanlı kadroların ortanca tabanı ("unvan tahmini", ≈ ile gösterilir).</dd>
        <dt>Kontenjan</dt><dd>Kalabalık kadrolarda son yerleşenin puanı düşme eğilimindedir; bu yüzden çok kişilik kadroların beklenen tabanı biraz aşağı çekilir.</dd>
        <dt>Güvence</dt><dd>Yerleşme olasılığı %80 ve üstü. Listenin en altındaki "garanti" bölümü; açıkta kalmamak için.</dd>
        <dt>Gerçekçi</dt><dd>%45 ile %80 arası. Yerleşebilirsin ama garanti değil.</dd>
        <dt>Hedef</dt><dd>%12 ile %45 arası. Taban o dönem düşerse yerleşebilirsin.</dd>
        <dt>Uzak</dt><dd>%12'nin altı. Puanın beklenen tabanın belirgin altında.</dd>
        <dt>Toplam olasılık</dt><dd>Listedeki kadrolardan en az birine yerleşme olasılığının yaklaşık değeri. Kadroların tabanları birlikte hareket ettiği için tercihleri birbirinden bağımsız saymadık; bu yüzden temkinli bir tahmindir. Kesinlik değil, yön göstericidir.</dd>
        <dt>Sıra</dt><dd>ÖSYM, adayları puan üstünlüğüne göre, tercih sırasına bakarak yerleştirir; puanının yettiği ilk tercihine yerleşirsin. Sıra, yerleşip yerleşmeyeceğini değiştirmez, hangisine yerleşeceğini belirler. Bu yüzden üstte iddialı tercihler, ortada gerçekçiler, en altta güvenceler var. Şehir öncelikli listede önce senin şehir sıran gelir.</dd>
      </dl>
      <h2 class="r-h2">AİS'e giriş</h2>
      <ol class="r-steps"><li>ais.osym.gov.tr adresine T.C. kimlik numaran ve ÖSYM şifrenle ya da e-Devlet ile gir.</li>
        <li>Tercih işlemleri bölümünde KPSS-2026/2 tercihini aç.</li>
        <li>Kadro kodlarını bu listedeki sırayla gir, <b>kaydet ve onayla</b>. Ekrandaki listeyi kontrol edip ekran görüntüsünü al.</li>
        <li>Son gün: 24 Aralık 2026, 23.59. Son saate bırakma.</li></ol>
      <footer class="r-foot">Geçmiş taban puanları ${esc(D.period)} kadrolarıyla eşleştirilen önceki dönem en küçük puanlarıdır; her dönem değişir ve yerleşme garantisi vermez. Bağlayıcı olan ÖSYM kılavuzudur. MemurOl bağımsız bir bilgilendirme hizmetidir, ÖSYM ile bağlantısı yoktur. · memurol.github.io/tercih · WhatsApp +${esc(C.whatsapp)}</footer>`;
    $('#printTop').onclick = () => window.print();
    if ($('#codesTop')) $('#codesTop').onclick = () => $('#codesBtn').click();
    // AİS'te kodlar tek tek girilir: koda dokununca o kod panoya kopyalanır
    rep.querySelectorAll('[data-cp]').forEach((b) => (b.onclick = async () => {
      try { await navigator.clipboard.writeText(b.dataset.cp); } catch { prompt('Kopyala:', b.dataset.cp); }
      rep.querySelectorAll('.cp.ok').forEach((x) => x.classList.remove('ok')); b.classList.add('ok', 'done');
      setTimeout(() => b.classList.remove('ok'), 1500);
    }));
    rep.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { removed.add(b.dataset.rm); render(last.D, last.f, select(last.D, last.f)); }));
  }

  $('#buildBtn').onclick = () => { removed = new Set(); build(); };
  $('#printBtn').onclick = () => window.print();
  // Müşteri AİS'te her satıra bir kod girer: PDF'in yanında kopyala-yapıştır kolaylığı için sıralı kod listesi
  $('#codesBtn').onclick = async () => {
    if (!last) return;
    const S = select(last.D, last.f);
    const lines = S.list.map((r, i) => `${i + 1}) ${r.code}`);
    const txt = [`📋 AİS tercih kodların (${last.f.name || 'Aday'}), sırasıyla:`, '', ...lines, '', "ais.osym.gov.tr → Tercih işlemleri: kodları bu sırayla gir, en sonda KAYDET'e bas. Son gün 24 Aralık 23.59."].join('\n');
    try { await navigator.clipboard.writeText(txt); $('#codesBtn').textContent = '✓ Kopyalandı, WhatsApp\'a yapıştır'; }
    catch { prompt('Kopyala:', txt); }
    setTimeout(() => ($('#codesBtn').textContent = "📋 AİS kod listesini kopyala (WhatsApp'a yapıştır)"), 2500);
  };

  // ---------------------------------------------------------------- imzalı müşteri linki
  // Panel (MO_SIGN var): formdaki bilgileri gizli anahtarla imzalar, müşteriye gönderilecek linki kopyalar.
  // Müşteri sayfası (/tercih/rapor/): linkteki imzayı herkese açık anahtarla doğrular, raporu müşterinin cihazında oluşturur.
  const B64 = { enc: (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec: (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) };
  const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
  const FIELDS = { n: 'f_name', c: 'f_code', e: 'f_edu', p: 'f_prog', s: 'f_score', pl: 'f_plan', ci: 'f_cities', pr: 'f_prio', g: 'f_gender', l: 'f_lic', y: 'f_yds', ds: 'f_docsSet', by: 'f_by', x4: 'f_x94', x4p: 'f_x94prog', x3: 'f_x93', x3p: 'f_x93prog' };
  const pack = () => {
    const o = {};
    for (const [k, id] of Object.entries(FIELDS)) { const v = $('#' + id).value.trim(); if (v) o[k] = v; }
    const d = [...document.querySelectorAll('[data-doc]:checked')].map((x) => x.dataset.doc); if (d.length) o.d = d;
    if ($('#f_skipKurum').checked) o.sk = 1;
    if (removed.size) o.rm = [...removed];
    return o;
  };
  const unpack = (o) => {
    for (const [k, id] of Object.entries(FIELDS)) $('#' + id).value = o[k] || ($('#' + id).tagName === 'SELECT' ? $('#' + id).options[0].value : '');
    if (o.e) $('#f_edu').value = o.e; if (o.pl) $('#f_plan').value = o.pl; if (o.pr) $('#f_prio').value = o.pr;
    document.querySelectorAll('[data-doc]').forEach((cb) => (cb.checked = (o.d || []).includes(cb.dataset.doc)));
    $('#f_skipKurum').checked = !!o.sk;
    removed = new Set(o.rm || []);
  };
  if (window.MO_SIGN) {
    const btn = document.createElement('button');
    btn.className = 'btn btn-primary btn-block btn-lg'; btn.type = 'button'; btn.id = 'linkBtn'; btn.style.marginTop = '10px';
    const label = '🔗 Müşteriye rapor linki (kopyala, sohbete yapıştır)';
    btn.textContent = label;
    $('#printBtn').before(btn);
    btn.onclick = async () => {
      if (!last) return;
      const o = pack();
      const body = B64.enc(new TextEncoder().encode(JSON.stringify(o)));
      const key = await crypto.subtle.importKey('jwk', window.MO_SIGN, ALG, false, ['sign']);
      const sig = B64.enc(new Uint8Array(await crypto.subtle.sign(SIG, key, new TextEncoder().encode(body))));
      const url = `https://memurol.github.io/tercih/rapor/#${body}.${sig}`;
      const nm = (o.n || '').split(' ')[0];
      const txt = `Merhaba${nm ? ' ' + nm : ''} 👋 Kişiye özel tercih raporun hazır:\n${url}\n\nRaporda "PDF olarak kaydet" ve "AİS kodlarını kopyala" butonları var. Şartını sağlamadığın bir kadro görürsen × ile çıkar, liste kendiliğinden yenilenir. Son gün 24 Aralık 23.59.`;
      try { await navigator.clipboard.writeText(txt); btn.textContent = '✓ Kopyalandı, müşterinin sohbetine yapıştır'; } catch { prompt('Kopyala:', txt); }
      setTimeout(() => (btn.textContent = label), 3000);
    };
  }
  // ---------------------------------------------------------------- yapay zekâ ile son kontrol (yalnız panel, elle)
  // Otomatik çalışmaz. Anahtar repoda ya da kilit.js'te değildir: ilk kullanımda sen yapıştırırsın, yalnız bu tarayıcıda saklanır.
  // Gönderilen: öğrenim, puanlar, şehirler, öncelik ve liste. Ad, telefon, sipariş kodu gönderilmez.
  if (window.MO_SIGN) {
    const aiBtn = document.createElement('button');
    aiBtn.className = 'btn btn-gold btn-block'; aiBtn.type = 'button'; aiBtn.id = 'aiBtn'; aiBtn.style.marginTop = '10px';
    const aiLabel = '🤖 Yapay zekâ ile son kontrol (ücretli, elle)';
    aiBtn.textContent = aiLabel;
    $('#printBtn').before(aiBtn);
    const KEY = 'mo_gemini_key';
    aiBtn.onclick = async () => {
      if (!last) return;
      let key = localStorage.getItem(KEY);
      if (!key) { key = (prompt('Gemini API anahtarını yapıştır (yalnız bu tarayıcıda saklanır; silmek için kutuyu boş bırakıp Tamam):') || '').trim(); if (!key) return; localStorage.setItem(KEY, key); }
      const { D, f } = last; const S = select(D, f);
      const row = (r, i) => `${i}. ${r.code} | ${r.title} | ${r.city} | kont ${r.quota} | taban ${r.base ?? '-'} ${r.term || ''} | beklenen ${r.est?.mu?.toFixed(2) ?? '-'} (${r.est?.source}) | olasılık %${Math.round((r.est?.p || 0) * 100)} | ${r.section || ''}${r.outside ? ' | şehir dışı' : ''}${r._type ? ' | ' + r._type + ' ile' : ''}${r.special?.length ? ' | kontrol: ' + r.special.join(',') : ''}`;
      const prompt_ = [
        'Sen yıllardır KPSS merkezi atama tercih danışmanlığı yapan bir uzmansın. ÖSYM adayları puan üstünlüğüne göre, tercih sırasına bakarak yerleştirir; aday puanının yettiği ilk tercihine yerleşir; en çok ' + D.max + ' tercih yapılır.',
        'Aşağıdaki liste bir motorla hazırlandı (beklenen taban: aynı kadronun geçmiş tabanı, yoksa benzer kadro, yoksa unvan ortancası; kontenjan düzeltmesi var). Listeyi denetle.',
        `Aday: ${f.edu} · ${f.program} · KPSS ${SCORE[f.edu]} ${f.score}${(D.tracks || []).slice(1).map((t) => ` · ${t.type} ${t.score}`).join('')} · cinsiyet ${f.gender || '-'} · şehirler: ${f.cities.join(', ') || 'Tüm Türkiye'} · öncelik: ${PRIO[f.prio]}`,
        `Motorun tahmini yerleşme olasılığı: %${Math.round((S.placeProb || 0) * 100)}. Uyarılar: ${(S.warnings || []).join(', ') || 'yok'}`,
        'LİSTE (sıra. kod | unvan | il | kontenjan | geçmiş taban | beklenen | olasılık | bölüm):', ...S.list.map((r, i) => row(r, i + 1)),
        'YEDEKLER:', ...(S.reserve || []).map((r, i) => row(r, 'Y' + (i + 1))),
        'Türkçe, kısa ve maddeli yanıt ver: 1) Sıralama hatası var mı (daha zor kadro daha kolayın altında kalmış mı)? 2) Güvence yeterli mi, açıkta kalma riski? 3) Listeden çıkarılıp yedekle değiştirilmesi gereken kadro var mı (kod vererek)? 4) Adaya verilecek 2-3 cümlelik net tavsiye. Uydurma veri ekleme; yalnız verilen bilgileri kullan.',
      ].join('\n');
      aiBtn.disabled = true; aiBtn.textContent = '⏳ Yapay zekâ inceliyor…';
      try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-pro-latest:generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt_ }] }], generationConfig: { temperature: 0.2 } }),
        });
        const j = await res.json();
        if (!res.ok) { if (res.status === 400 || res.status === 403) localStorage.removeItem(KEY); throw new Error(j.error?.message || 'HTTP ' + res.status); }
        const txt = (j.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('').trim() || 'Yanıt boş geldi.';
        const u = j.usageMetadata || {};
        let box = $('#aiOut'); if (!box) { box = document.createElement('div'); box.id = 'aiOut'; box.className = 'card no-print'; box.style.cssText = 'margin:12px 0;padding:14px;white-space:pre-wrap;font-size:14px;line-height:1.5'; $('#report').prepend(box); }
        box.textContent = `🤖 Yapay zekâ son kontrolü (yalnız sen görürsün; müşteri raporuna girmez)\n\n${txt}\n\n— ${u.promptTokenCount || '?'} giriş + ${u.candidatesTokenCount || '?'} çıkış token`;
        box.scrollIntoView({ behavior: 'smooth' });
      } catch (e) { alert('Yapay zekâ kontrolü yapılamadı: ' + e.message); }
      aiBtn.disabled = false; aiBtn.textContent = aiLabel;
    };
  }
  if (window.MO_VERIFY) {
    (async () => {
      const st = $('#status');
      const [body, sig] = location.hash.slice(1).split('.');
      const fail = (m) => { $('#report').hidden = false; $('#report').innerHTML = `<div class="card" style="max-width:560px;margin:40px auto;padding:24px"><h2>Rapor açılamadı</h2><p>${m}</p><p><a href="https://wa.me/${C.whatsapp}">WhatsApp'tan bize yaz</a></p></div>`; };
      if (!body || !sig) return fail('Bağlantı eksik. Sana gönderilen linkin tamamını açtığından emin ol.');
      try {
        const key = await crypto.subtle.importKey('jwk', window.MO_VERIFY, ALG, false, ['verify']);
        const ok = await crypto.subtle.verify(SIG, key, B64.dec(sig), new TextEncoder().encode(body));
        if (!ok) return fail('Bu bağlantı geçerli değil.');
        const o = JSON.parse(new TextDecoder().decode(B64.dec(body)));
        unpack(o);
        // Müşterinin × ile çıkardıkları bu cihazda hatırlanır
        const RK = 'mo_rapor_rm_' + sig.slice(0, 16);
        try { JSON.parse(localStorage.getItem(RK) || '[]').forEach((c) => removed.add(c)); } catch {}
        const add = removed.add.bind(removed);
        removed.add = (c) => { const r = add(c); localStorage.setItem(RK, JSON.stringify([...removed])); return r; };
        await build();
        if (st.textContent && $('#report').hidden) fail(st.textContent);
      } catch { fail('Rapor yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.'); }
    })();
  }
})();
