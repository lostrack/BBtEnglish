import { store, formatShortDateTR, getInitials, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

export function renderStudentsView({
  searchQuery = '',
  showNewStudent = false,
  showGroupManager = false,
  studentScope = 'class', // 'class' | 'all'
}) {
  const activeClass = store.getActiveClass();
  const baseStudents =
    studentScope === 'all' ? store.getAllStudents() : store.getClassStudents(activeClass.id);

  const q = searchQuery.trim().toLocaleLowerCase('tr');
  const students = q
    ? baseStudents.filter(
        (s) =>
          store.getStudentDisplayName(s).toLocaleLowerCase('tr').includes(q) ||
          String(s.number).includes(q) ||
          String(s.code).includes(q)
      )
    : baseStudents;

  return `
    ${showGroupManager ? renderGroupManagerPanel() : ''}

    <div class="view-toolbar">
      <div class="toolbar-group">
        <div class="segmented" role="group" aria-label="Öğrenci kapsamı">
          <button class="seg-btn ${studentScope === 'class' ? 'is-active' : ''}" data-student-scope="class">
            ${escapeHTML(activeClass.name)} (${store.getClassStudents(activeClass.id).length})
          </button>
          <button class="seg-btn ${studentScope === 'all' ? 'is-active' : ''}" data-student-scope="all">
            Tüm Öğrenciler (${store.getAllStudents().length})
          </button>
        </div>
      </div>

      <div class="toolbar-group">
        <button class="btn btn-secondary btn-sm" data-toggle-group-manager>
          ${icons.edit(15)} ${showGroupManager ? 'Grup Düzenleyiciyi Kapat' : 'Sınıf / Grup İsimlerini Düzenle'}
        </button>
        <button class="btn btn-primary btn-sm" data-toggle-new-student>
          ${showNewStudent ? `${icons.x(15)} Kapat` : `${icons.userPlus(15)} Yeni Öğrenci Ekle`}
        </button>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">
            ${studentScope === 'all' ? 'Tüm Öğrenciler' : `${escapeHTML(activeClass.name)} · Öğrenci Listesi`} (${students.length})
          </h2>
          <p class="panel-subtitle">Öğrencilere birden fazla grup hakkı verebilir, seçtiğiniz kişilere Artı/Eksi atama yetkisi tanımlayabilirsiniz</p>
        </div>
      </div>

      ${
        showNewStudent
          ? `
        <form class="inline-composer" data-new-student-form>
          <div class="form-grid">
            <div>
              <label class="field-label" for="st-name">Ad Soyad</label>
              <input id="st-name" name="name" class="text-input" required placeholder="Örn: Deniz Korkmaz" />
            </div>
            <div>
              <label class="field-label" for="st-num">Öğrenci No</label>
              <input id="st-num" name="number" class="text-input" required placeholder="Örn: 124" />
            </div>
          </div>

          <div style="margin-bottom:12px;">
            <span class="field-label">Katılabileceği Gruplar (Birden fazla seçilebilir)</span>
            <div class="check-pills">
              ${store.state.classes
                .map(
                  (c) => `
                <label class="check-pill ${c.id === activeClass.id ? 'is-checked' : ''}">
                  <input type="checkbox" name="groupIds" value="${c.id}" ${c.id === activeClass.id ? 'checked' : ''} />
                  ${escapeHTML(c.name)}
                </label>
              `
                )
                .join('')}
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <label style="display:inline-flex;align-items:center;gap:7px;font-size:var(--text-xs);font-weight:600;color:var(--ink-primary);cursor:pointer;">
              <input type="checkbox" name="canManagePlusMinus" value="1" />
              Artı / Eksi atama yetkisi ver
            </label>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-secondary btn-sm" data-toggle-new-student>Vazgeç</button>
              <button type="submit" class="btn btn-primary btn-sm">Öğrenciyi Kaydet</button>
            </div>
          </div>
        </form>
      `
          : ''
      }

      <div class="table-wrap">
        <table class="ledger-table">
          <thead>
            <tr>
              <th style="width:62px;">No</th>
              <th>Öğrenci</th>
              <th>Katılabildiği Gruplar</th>
              <th>Giriş Kodu</th>
              <th>Artı / Eksi Yetkisi</th>
              <th>Irregular Verbs</th>
              <th style="text-align:right;">Net +/-</th>
              <th style="text-align:right;">Karne</th>
            </tr>
          </thead>
          <tbody>
            ${
              students.length === 0
                ? `<tr><td colspan="8" class="empty-state">Aramanızla eşleşen öğrenci bulunamadı.</td></tr>`
                : students
                    .map((s) => {
                      const displayName = store.getStudentDisplayName(s);
                      const verbStats = store.getStudentVerbStats(s.id);
                      const pm = store.getStudentPlusMinus(s.id);
                      const groups = store.getStudentGroups(s.id);
                      const netClass = pm.net > 0 ? 'pos' : pm.net < 0 ? 'neg' : 'zero';

                      return `
                        <tr>
                          <td class="tabular" style="color:var(--ink-muted);font-weight:600;">${escapeHTML(s.number)}</td>
                          <td>
                            <button class="student-cell-btn" data-open-student="${s.id}">
                              <span class="avatar-chip" style="${store.getAvatarStyle(s)}">${escapeHTML(getInitials(displayName))}</span>
                              <span>
                                <span class="student-name">${escapeHTML(displayName)}</span>
                                <span class="student-num">Son çalışma: ${formatShortDateTR(s.lastActive)}</span>
                              </span>
                            </button>
                          </td>
                          <td>
                            <div style="display:flex;gap:5px;flex-wrap:wrap;max-width:230px;">
                              ${groups
                                .map(
                                  (g) => `<span class="group-tag">${escapeHTML(g.name)}</span>`
                                )
                                .join('')}
                            </div>
                          </td>
                          <td>
                            <span class="verb-tag tabular" style="letter-spacing:0.08em;">${escapeHTML(s.code)}</span>
                          </td>
                          <td>
                            <button
                              type="button"
                              class="perm-toggle ${s.canManagePlusMinus ? 'is-granted' : ''}"
                              data-toggle-pm-perm="${s.id}"
                              aria-pressed="${Boolean(s.canManagePlusMinus)}"
                            >
                              ${icons.shield(14)} ${s.canManagePlusMinus ? 'Yetkili' : 'Yetki Ver'}
                            </button>
                          </td>
                          <td class="tabular" style="font-weight:600;">
                            %${verbStats.percent} <span style="color:var(--ink-muted);font-weight:400;">(${verbStats.mastered}/${verbStats.total})</span>
                          </td>
                          <td style="text-align:right;">
                            <span class="net-score ${netClass}">${pm.net > 0 ? `+${pm.net}` : pm.net}</span>
                          </td>
                          <td style="text-align:right;">
                            <button class="btn btn-secondary btn-sm" data-open-student="${s.id}">Düzenle</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderGroupManagerPanel() {
  return `
    <div class="panel" style="margin-bottom:20px;">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Sınıf & Grup Yönetimi</h2>
          <p class="panel-subtitle">Mevcut grupların isimlerini ve ders günlerini düzenleyebilir veya yeni bir grup ekleyebilirsiniz</p>
        </div>
        <button class="btn btn-ghost btn-sm" data-toggle-group-manager>${icons.x(15)} Kapat</button>
      </div>
      <div class="panel-body">
        <div>
          ${store.state.classes
            .map(
              (c) => `
            <form class="group-edit-row" data-edit-group-form="${c.id}">
              <div>
                <label class="field-label">Grup Adı</label>
                <input name="name" class="text-input" value="${escapeHTML(c.name)}" required />
              </div>
              <div>
                <label class="field-label">Seviye / Açıklama</label>
                <input name="level" class="text-input" value="${escapeHTML(c.level || '')}" />
              </div>
              <div>
                <label class="field-label">Ders Programı</label>
                <input name="schedule" class="text-input" value="${escapeHTML(c.schedule || '')}" />
              </div>
              <div style="display:flex;gap:6px;">
                <button type="submit" class="btn btn-primary btn-sm">Kaydet</button>
                ${
                  store.state.classes.length > 1
                    ? `<button type="button" class="btn btn-ghost btn-sm" data-delete-group="${c.id}" title="Grubu sil">${icons.trash(14)}</button>`
                    : ''
                }
              </div>
            </form>
          `
            )
            .join('')}
        </div>

        <form style="margin-top:16px;padding-top:16px;border-top:1px solid var(--border);" data-add-group-form>
          <div style="font-size:var(--text-xs);font-weight:700;color:var(--ink-primary);margin-bottom:8px;">Yeni Grup Oluştur</div>
          <div class="group-edit-row" style="padding:0;border:none;">
            <div>
              <input name="name" class="text-input" placeholder="Örn: Cumartesi Speaking" required />
            </div>
            <div>
              <input name="level" class="text-input" placeholder="Seviye (örn: B1 · Konuşma)" />
            </div>
            <div>
              <input name="schedule" class="text-input" placeholder="Gün & Saat (örn: Cmt · 14:00)" />
            </div>
            <div>
              <button type="submit" class="btn btn-secondary btn-sm">${icons.plus(14)} Grup Ekle</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  `;
}
