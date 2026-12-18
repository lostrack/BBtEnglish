import { icons } from '../icons.js';
import { store } from '../store.js';

export function detectDefaultMobilePlatform() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'ios';
}

export function renderHelpView(ui) {
  const platform = ui.helpPlatform || detectDefaultMobilePlatform();
  const canInstallNative = Boolean(ui.deferredInstallPrompt);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);

  const iosSteps = `
    <div class="pwa-steps-grid">
      <div class="pwa-step-card">
        <div class="pwa-step-num">1</div>
        <h4 class="pwa-step-title">Safari ile açın</h4>
        <p class="pwa-step-desc">iPhone veya iPad’inizde <strong>BBT English</strong> adresini <strong>Safari</strong> tarayıcısında açın (Chrome yerine Safari gerekir).</p>
      </div>
      <div class="pwa-step-card">
        <div class="pwa-step-num">2</div>
        <h4 class="pwa-step-title">Paylaş simgesine dokunun</h4>
        <p class="pwa-step-desc">Ekranın alt çubuğundaki <strong>Paylaş</strong> ${icons.shareIos(14)} (yukarı oklu kare) simgesine dokunun.</p>
      </div>
      <div class="pwa-step-card">
        <div class="pwa-step-num">3</div>
        <h4 class="pwa-step-title">“Ana Ekrana Ekle” seçin</h4>
        <p class="pwa-step-desc">Menüyü hafifçe yukarı kaydırıp <strong>Ana Ekrana Ekle</strong>’ye, ardından sağ üstten <strong>Ekle</strong>’ye dokunun. Uygulama gibi açılacaktır.</p>
      </div>
    </div>
  `;

  const androidSteps = `
    <div class="pwa-steps-grid">
      <div class="pwa-step-card">
        <div class="pwa-step-num">1</div>
        <h4 class="pwa-step-title">Chrome ile açın</h4>
        <p class="pwa-step-desc">Android telefonunuzda <strong>BBT English</strong> sayfasını <strong>Google Chrome</strong> ile açın.</p>
      </div>
      <div class="pwa-step-card">
        <div class="pwa-step-num">2</div>
        <h4 class="pwa-step-title">Sağ üst menüyü (⋮) açın</h4>
        <p class="pwa-step-desc">Tarayıcının sağ üst köşesindeki <strong>üç nokta (⋮)</strong> simgesine dokunun.</p>
      </div>
      <div class="pwa-step-card">
        <div class="pwa-step-num">3</div>
        <h4 class="pwa-step-title">“Uygulamayı yükle” veya “Ana ekrana ekle”</h4>
        <p class="pwa-step-desc">Açılan listeden <strong>Uygulamayı yükle</strong> (veya <strong>Ana ekrana ekle</strong>) seçeneğine dokunup onaylayın. Ana ekranınıza BBT English ikonu gelir.</p>
      </div>
    </div>
  `;

  const faqs = [
    {
      q: '25 saniyelik QR Yoklama nasıl çalışır?',
      a: 'Öğretmen tahtaya QR ve 6 haneli kodu yansıttığında sıfırdan 25 saniye başlar ve kod her 25 saniyede bir kriptografik olarak yenilenir. Öğrenci Ana Sayfa’daki Canlı Yoklama kartından kamerasıyla okutarak veya 6 haneli kodu yazarak yalnızca kendi cihazından yoklamasını onaylar.',
    },
    {
      q: 'Irregular Verbs ve Oxford 3000 telaffuzları hangi aksanda?',
      a: 'Tüm kelime ve örnek cümle seslendirmeleri ücretsiz yüksek kaliteli İngiliz İngilizcesi (British English / en-GB) motoruyla çalışır. Kartların sağ üstünden normal (1.0x) veya yavaş (0.8x) okuma hızını seçebilirsiniz.',
    },
    {
      q: 'Artı (+) ve Eksi (−) sistemi nasıl hesaplanır?',
      a: 'Her bir artı bir eksiyi birebir sıfırlar (örneğin 3 artı ve 1 eksi = Net +2). Yetkili öğrenciler de öğretmenle aynı canlı listeden artı/eksi ekleyebilir veya geç kalan arkadaşlarını “Geç Geldi” olarak işaretleyebilir.',
    },
    {
      q: 'Birden fazla grupta (ör. Üniversiteli A ve B) derse katılıyorsam yoklama karışır mı?',
      a: 'Hayır. Her grup ve her ders tarihi ayrı kaydedilir; aynı gün diğer grubunuzda yoklama alındıysa öğretmen ekranında bilgilendirme etiketi görünür, kayıtlar birbirine karışmaz.',
    },
    {
      q: 'Öğrenci giriş kodumu unutursam ne yapmalıyım?',
      a: `4 haneli kişisel öğrenci kodunuzu öğretmeniniz ${store.state.teacherName}’dan anında öğrenebilirsiniz.`,
    },
  ];

  return `
    <div class="help-hero-card">
      <div>
        <div class="badge badge-excused" style="margin-bottom:8px;">${icons.smartphone(13)} Mobil Uygulama Gibi Kullanın</div>
        <h2 style="margin:0;font-size:1.25rem;font-weight:700;color:var(--ink-primary);">Telefonunuza Uygulama Olarak Ekleyin</h2>
        <p class="text-sm text-muted" style="margin:4px 0 0;max-width:58ch;">
          App Store veya Google Play’e gerek kalmadan BBT English’i ana ekranınıza ekleyip tek dokunuşla tam ekran açabilirsiniz.
        </p>
      </div>
      ${isStandalone
        ? `<span class="badge badge-present">${icons.check(14)} Zaten Uygulama Modundasınız</span>`
        : canInstallNative
          ? `<button type="button" class="btn btn-primary" data-trigger-pwa-install="1">${icons.download(15)} Şimdi Ana Ekrana Ekle</button>`
          : ''}
    </div>

    <div class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <div>
          <h3 class="card-title">Kurulum Adımları</h3>
          <p class="card-subtitle">Telefonunuza göre aşağıdan iPhone veya Android sekmesini seçin.</p>
        </div>
        <div class="mode-tabs mode-tabs-2" role="tablist">
          <button type="button" class="mode-tab ${platform === 'ios' ? 'is-active' : ''}" data-help-platform="ios">iPhone · Safari</button>
          <button type="button" class="mode-tab ${platform === 'android' ? 'is-active' : ''}" data-help-platform="android">Android · Chrome</button>
        </div>
      </div>
      ${platform === 'ios' ? iosSteps : androidSteps}
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Sık Sorulan Sorular</h3>
          <p class="card-subtitle">Sınıf düzeni, sesli çalışma alanları ve yoklama hakkında kısa özetler</p>
        </div>
      </div>
      <div class="faq-stack">
        ${faqs
          .map(
            (f) => `
            <div class="faq-card">
              <h4 class="faq-q">${f.q}</h4>
              <p class="faq-a">${f.a}</p>
            </div>
          `
          )
          .join('')}
      </div>
    </div>
  `;
}
