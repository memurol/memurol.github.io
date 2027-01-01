/* Web deneme sayfası ayarları. Tercih Raporu satışı 24 Aralık 2026’da bitti; seller ve MO_PLANS yalnızca eski sözleşme sayfası için durur. */
window.MO_CONFIG = {
  email: 'bilicisoftwaree@gmail.com',
  seller: {
    name: 'Veysel Bilici', // satıcının adı soyadı ya da ticari unvanı
    address: 'İpekyolu / Van (açık adres talep hâlinde e-posta ile bildirilir)', // tebligat adresi
    taxNo: '', // varsa vergi dairesi / no
  },
  supabaseUrl: 'https://rhddiohcsjpcmqgrtoky.supabase.co',
  supabaseKey: 'sb_publishable_ZOhHIu2uqjKmIssxjJQNCA_A5905xdU', // herkese açık anahtar (uygulamada da gömülü)
  // Açık dönem varsa önce o, yoksa listenin sonuncusu hesaplanır. Yeni dönem gelince başa ekle.
  donemler: [
    { id: 'KPSS-2026/3', ad: 'KPSS 2026/3 · Sağlık Bakanlığı', kapanis: '2027-01-07T23:59:00+03:00', soru: 'Bir de Sağlık Bakanlığı kadrolarına bak (2026/3)' },
    { id: 'KPSS-2026/2', ad: 'KPSS 2026/2 · tüm kurumlar', kapanis: '2026-12-24T23:59:00+03:00', soru: 'Bir de diğer kurumlara bak (2026/2)' },
  ],
  yeniSurum: false, // 1.2.0 iki mağazada da yayınlanınca true: "Yeni sürümde" etiketleri kalkar
  telegram: '', // ileride 'https://t.me/...' yazılırsa sayfada Telegram bağlantısı görünür
};

window.MO_PLANS = [
  { id: 'rapor', name: 'Tercih Raporu', price: 149, short: ['Uygun kadrolar', 'Şans analizi', 'Kişiye özel rapor'], for: 'Listesini kendisi kurmak isteyene', items: ['Bölümüne ve puan türüne uyan kadrolar', 'Geçmiş taban puanıyla şans: güçlü, sınırda, zor', 'Seçtiğin şehirlere göre filtre', 'Kadro kodlarıyla rapor linki + PDF'] },
  { id: 'premium', name: 'Premium', price: 249, short: ['30 tercihlik hazır liste', 'Akıllı + güvenli sıralama', '1 güncelleme'], badge: 'En çok tercih edilen', best: true, for: 'Hazır ve doğru sıralı liste isteyene', items: ["Tercih Raporu'ndaki her şey", 'Akıllı sıralama: 30 tercihlik hazır liste', 'Önceliğine göre seçim ve sıralama: yerleşme şansı, şehir sırası ya da dengeli', 'Puanın yetiyorsa güvence tercihleri; şehirlerinde yoksa şehir dışından eklenir', 'Listenin dışında 5 yedek tercih', 'Özel şartlı kadrolar ayrıca işaretlenir', 'Son güne kadar 1 kez liste güncelleme'] },
  { id: 'pro', name: 'Profesyonel', price: 399, short: ['Premium + 3 soru', '2 güncelleme', 'AİS listene son kontrol'], for: 'Listesini bir de uzmana kontrol ettirmek isteyene', items: ["Premium'daki her şey", "WhatsApp'tan 3 soruya yazılı yanıt", '2 kez liste güncelleme', "AİS'e girdiğin listeyi onaylamadan önce kontrol ederiz (ekran görüntüsünü atman yeterli)", 'Öncelikli hazırlama (aynı gün)'] },
  { id: 'soru', name: 'Soru-Cevap', price: 69, for: 'Sadece aklındaki soruları sormak isteyene', items: ['3 soruya yazılı yanıt', "WhatsApp'tan, 24 saat içinde", 'Nitelik kodu, sıralama, AİS adımları'] },
];
