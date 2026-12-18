import { store, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

export function renderLoginGate({ loginTab = 'student', errorMsg = '', allowClose = false }) {
  const sampleStudents = [
    store.getStudentById('st-b08'), // Muhammed Said Alğan (Yetkili · B)
    store.getStudentById('st-a02'), // Ayşe Pınar Karaman (Yetkili · A)
    store.getStudentById('st-a01'), // Ayşe Kıran (A)
    store.getStudentById('st-b17'), // Firdevs Nisa Seymen (B)
  ].filter(Boolean);

  return `
    <div class="login-gate" role="dialog" aria-modal="true" aria-label="BBT English Giriş Ekranı">
      <section class="login-editorial">
        ${icons.motifRings()}
        <div style="display:flex;align-items:center;gap:12px;position:relative;z-index:1;">
          <div class="brand-crest">${icons.crest(40)}</div>
          <div>
            <div class="brand-title">BBT English</div>
            <div class="brand-subtitle">Grup, Yoklama & Çalışma Stüdyosu</div>
          </div>
        </div>

        <div style="margin:40px 0;">
          <h1 class="login-heading">Herkes kendi panelinde, net ve düzenli takip.</h1>
          <p class="login-desc">
            Öğrenciler 4 haneli kodlarıyla giriş yaparak yalnızca kendi ödevlerini, yaklaşan derslerini ve Irregular Verbs ilerlemelerini görür. Öğretmen ise Üniversiteli A, Üniversiteli B ve Pazar Grubu yoklamalarını ayrı ayrı yönetir.
          </p>

          <div class="login-specimen-strip">
            <div class="login-specimen-item">
              <div class="verb-form-label">V1 · Base</div>
              <div style="font-size:1.25rem;font-weight:700;">write</div>
            </div>
            <div class="login-specimen-item">
              <div class="verb-form-label">V2 · Past</div>
              <div style="font-size:1.25rem;font-weight:700;">wrote</div>
            </div>
            <div class="login-specimen-item">
              <div class="verb-form-label">V3 · Participle</div>
              <div style="font-size:1.25rem;font-weight:700;">written</div>
            </div>
          </div>
        </div>

        <div style="font-size:var(--text-xs);color:var(--ink-on-navy-muted);">
          BBT English · Üniversiteli A · Üniversiteli B · Pazar Grubu
        </div>
      </section>

      <section class="login-panel-wrap">
        <div class="login-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
            <div class="segmented" style="width:100%;" role="tablist">
              <button type="button" class="seg-btn ${loginTab === 'student' ? 'is-active' : ''}" style="flex:1;" data-login-tab="student">
                Öğrenci Girişi
              </button>
              <button type="button" class="seg-btn ${loginTab === 'teacher' ? 'is-active' : ''}" style="flex:1;" data-login-tab="teacher">
                Öğretmen Girişi
              </button>
            </div>
            ${
              allowClose
                ? `<button type="button" class="btn btn-ghost btn-sm" style="margin-left:8px;" data-close-login aria-label="Kapat">${icons.x(16)}</button>`
                : ''
            }
          </div>

          ${
            loginTab === 'student'
              ? `
            <div style="margin-bottom:14px;">
              <h2 style="margin:0;font-size:1.15rem;font-weight:700;color:var(--ink-primary);">Öğrenci Paneli</h2>
              <p style="margin:3px 0 0;font-size:var(--text-xs);color:var(--ink-secondary);">4 haneli kişisel öğrenci kodunu gir</p>
            </div>

            <form data-student-code-form>
              <label class="field-label" for="student-code-input">Öğrenci Kodu</label>
              <input
                id="student-code-input"
                name="code"
                type="text"
                inputmode="numeric"
                maxlength="4"
                class="code-input"
                placeholder="2008"
                autocomplete="off"
                required
              />
              ${
                errorMsg
                  ? `<div style="margin-top:8px;font-size:var(--text-xs);color:var(--absent);font-weight:600;">${escapeHTML(errorMsg)}</div>`
                  : ''
              }
              <button type="submit" class="btn btn-primary" style="width:100%;margin-top:14px;padding:10px;">
                ${icons.login(16)} Giriş Yap
              </button>
            </form>

            <div class="demo-codes">
              <span style="width:100%;font-size:var(--text-xs);color:var(--ink-muted);">Hızlı test için örnek öğrenci kodları:</span>
              ${sampleStudents
                .map((s) => {
                  const tag = s.canManagePlusMinus
                    ? 'Yetkili'
                    : (s.groupIds?.length || 0) > 1
                      ? 'Çoklu Grup'
                      : store.getClassById(s.groupIds[0])?.name || '';
                  return `
                    <button type="button" class="demo-code-chip" data-fill-code="${escapeHTML(s.code)}">
                      ${escapeHTML(store.getStudentDisplayName(s).split(' ')[0])} (${escapeHTML(tag)}) · ${escapeHTML(s.code)}
                    </button>
                  `;
                })
                .join('')}
            </div>
          `
              : `
            <div style="margin-bottom:14px;">
              <h2 style="margin:0;font-size:1.15rem;font-weight:700;color:var(--ink-primary);">Öğretmen Girişi</h2>
              <p style="margin:3px 0 0;font-size:var(--text-xs);color:var(--ink-secondary);">Öğretmen PIN kodunu girin (varsayılan: 0000)</p>
            </div>

            <form data-teacher-pin-form>
              <label class="field-label" for="teacher-pin-input">Öğretmen PIN</label>
              <input
                id="teacher-pin-input"
                name="pin"
                type="password"
                inputmode="numeric"
                maxlength="6"
                class="code-input"
                placeholder="••••"
                value="0000"
                required
              />
              ${
                errorMsg
                  ? `<div style="margin-top:8px;font-size:var(--text-xs);color:var(--absent);font-weight:600;">${escapeHTML(errorMsg)}</div>`
                  : ''
              }
              <button type="submit" class="btn btn-primary" style="width:100%;margin-top:14px;padding:10px;">
                ${icons.login(16)} Öğretmen Paneline Gir
              </button>
            </form>
          `
          }
        </div>
      </section>
    </div>
  `;
}
