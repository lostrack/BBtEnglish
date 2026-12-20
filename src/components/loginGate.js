import { store, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

export function renderLoginGate({ loginTab = 'student', errorMsg = '', allowClose = false, theme = 'light' }) {
  return `
    <div class="login-gate-v2" role="dialog" aria-modal="true" aria-label="BBT English Giriş Ekranı">
      <div class="login-top-bar">
        <div class="login-brand-mini">
          <span class="brand-crest">${icons.crest(34)}</span>
          <div>
            <div class="login-brand-name">BBT English</div>
            <div class="login-brand-sub">${escapeHTML(store.state.teacherName)}</div>
          </div>
        </div>

        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="theme-toggle-btn" data-toggle-theme aria-label="Tema değiştir">
            ${theme === 'dark' ? icons.sun(15) : icons.moon(15)}
            <span class="theme-toggle-label">${theme === 'dark' ? 'Gündüz' : 'Gece'}</span>
          </button>
          ${
            allowClose
              ? `<button type="button" class="icon-btn" data-close-login aria-label="Kapat">${icons.x(17)}</button>`
              : ''
          }
        </div>
      </div>

      <div class="login-center-stage">
        <section class="login-hero-col">
          <h1 class="login-v2-heading">İngilizce çalışma masan her zaman elinin altında.</h1>
          <p class="login-v2-desc">
            Düzensiz fiiller, Oxford 3000 kelimeleri, British telaffuz, konu kartları ve sınıf yoklamaları tek bir sade alanda.
          </p>

          <div class="login-feature-pills">
            <span class="login-feature-pill">${icons.bookOpen(14)} 164 Irregular Verbs</span>
            <span class="login-feature-pill">${icons.bookmark(14)} Oxford 3000</span>
            <span class="login-feature-pill">${icons.layers(14)} Konu Kartları</span>
            <span class="login-feature-pill">${icons.qr(14)} Hızlı QR Yoklama</span>
          </div>

          <div class="login-groups-foot">
            ${store.state.classes.map((c) => `<span class="group-tag">${escapeHTML(c.name)}</span>`).join('')}
          </div>
        </section>

        <section class="login-card-v2">
          <div class="mode-tabs mode-tabs-2" role="tablist" style="width:100%;margin-bottom:20px;">
            <button type="button" class="mode-tab ${loginTab === 'student' ? 'is-active' : ''}" data-login-tab="student">
              ${icons.user(14)} Öğrenci Girişi
            </button>
            <button type="button" class="mode-tab ${loginTab === 'teacher' ? 'is-active' : ''}" data-login-tab="teacher">
              ${icons.graduation(14)} Öğretmen Girişi
            </button>
          </div>

          ${
            loginTab === 'student'
              ? `
            <div style="margin-bottom:18px;">
              <h2 class="login-card-title">Hoş Geldin</h2>
              <p class="login-card-sub">Kişisel giriş şifreni yazarak çalışma alanına geç.</p>
            </div>

            <form data-student-code-form autocomplete="off">
              <label class="field-label" for="student-code-input">Öğrenci Şifresi</label>
              <input
                id="student-code-input"
                name="code"
                type="password"
                inputmode="numeric"
                minlength="4"
                maxlength="6"
                class="code-input-v2"
                placeholder="••••"
                autocomplete="one-time-code"
                required
              />
              ${
                errorMsg
                  ? `<div class="login-error-box">${icons.alert(15)} <span>${escapeHTML(errorMsg)}</span></div>`
                  : ''
              }
              <button type="submit" class="btn btn-primary login-submit-btn">
                ${icons.login(16)} Giriş Yap
              </button>
            </form>

            <p class="login-hint-note">
              Şifreni giriş yaptıktan sonra <strong>Profilim</strong> bölümünden dilediğin zaman değiştirebilirsin.
            </p>
          `
              : `
            <div style="margin-bottom:18px;">
              <h2 class="login-card-title">Öğretmen Paneli</h2>
              <p class="login-card-sub">Sınıf yönetimi için öğretmen PIN kodunu girin.</p>
            </div>

            <form data-teacher-pin-form autocomplete="off">
              <label class="field-label" for="teacher-pin-input">Öğretmen PIN</label>
              <input
                id="teacher-pin-input"
                name="pin"
                type="password"
                inputmode="numeric"
                minlength="4"
                maxlength="6"
                class="code-input-v2"
                placeholder="••••"
                autocomplete="off"
                required
              />
              ${
                errorMsg
                  ? `<div class="login-error-box">${icons.alert(15)} <span>${escapeHTML(errorMsg)}</span></div>`
                  : ''
              }
              <button type="submit" class="btn btn-primary login-submit-btn">
                ${icons.login(16)} Panele Gir
              </button>
            </form>
          `
          }
        </section>
      </div>
    </div>
  `;
}
