/* Tercih Raporu ayarları: ödeme, iletişim ve satıcı bilgileri yalnızca burada değişir. */
window.MO_CONFIG = {
  iban: '', // çalışırken ibanEnc'ten çözülür
  ibanEnc: 'VFI5MSAwMDAxIDUwMDEgNTgwMCA3MzU3IDkzNzUgNzI=', // IBAN base64 (arama motorları/botlar düz metin görmesin)
  ibanName: 'Veysel Bilici', // hesap sahibi (alıcı adı)
  bank: 'VakıfBank', // banka adı, ör. 'Ziraat Bankası'
  whatsapp: '905459594284', // ülke koduyla, boşluksuz: '905xxxxxxxxx'
  email: 'bilicisoftwaree@gmail.com',
  hours: 'Her gün 09.00–23.00',
  seller: {
    name: 'Veysel Bilici', // satıcının adı soyadı ya da ticari unvanı
    address: 'İpekyolu / Van (açık adres talep hâlinde e-posta ile bildirilir)', // tebligat adresi
    taxNo: '', // varsa vergi dairesi / no
  },
  supabaseUrl: 'https://rhddiohcsjpcmqgrtoky.supabase.co',
  supabaseKey: 'sb_publishable_ZOhHIu2uqjKmIssxjJQNCA_A5905xdU', // herkese açık anahtar (uygulamada da gömülü)
  opens: '2026-12-17T00:00:00+03:00',
  closes: '2026-12-24T23:59:00+03:00',
};

window.MO_PLANS = [
  { id: 'rapor', name: 'Tercih Raporu', price: 149, short: ['Uygun kadrolar', 'Şans analizi', 'Kişiye özel rapor'], for: 'Listesini kendisi kurmak isteyene', items: ['Bölümüne ve puan türüne uyan kadrolar', 'Geçmiş taban puanıyla şans: güçlü, sınırda, zor', 'Seçtiğin şehirlere göre filtre', 'Kadro kodlarıyla rapor linki + PDF'] },
  { id: 'premium', name: 'Premium', price: 249, short: ['30 tercihlik hazır liste', 'Akıllı + güvenli sıralama', '1 güncelleme'], badge: 'En çok tercih edilen', best: true, for: 'Hazır ve doğru sıralı liste isteyene', items: ["Tercih Raporu'ndaki her şey", 'Akıllı sıralama: 30 tercihlik hazır liste', 'Güvenli sıralama: en az 3 güvence tercihi', 'Özel şartlı kadrolar ayrıca işaretlenir', 'Son güne kadar 1 kez liste güncelleme'] },
  { id: 'pro', name: 'Profesyonel', price: 399, short: ['Premium + birebir destek', 'Sınırsız güncelleme', 'AİS öncesi kontrol'], for: 'Her adımda yanında biri olsun isteyene', items: ["Premium'daki her şey", "Tercih dönemi boyunca WhatsApp'tan soru-cevap", 'Sınırsız liste güncelleme', "AİS'e girmeden önce son kontrol", 'Öncelikli hazırlama'] },
  { id: 'soru', name: 'Soru-Cevap', price: 69, for: 'Sadece aklındaki soruları sormak isteyene', items: ['3 soruya yazılı yanıt', "WhatsApp'tan, 24 saat içinde", 'Nitelik kodu, sıralama, AİS adımları'] },
];
