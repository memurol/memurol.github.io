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
