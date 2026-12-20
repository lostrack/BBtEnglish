import { store, getInitials, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

export function renderStudentsView({
  searchQuery = '',
  showNewStudent = false,
  showGroupManager = false,
  studentScope = 'class',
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

    <div class="study-control-bar">
      <div class="mode-tabs mode-tabs-2" role="tablist">
        <button type="button" class="mode-tab ${studentScope === 'class' ? 'is-active' : ''}" data-student-scope="class">
          ${escapeHTML(activeClass.name)} (${store.getClassStudents(activeClass.id).length})
        </button>
        <button type="button" class="mode-tab ${studentScope === 'all' ? 'is-active' : ''}" data-student-scope="all">
          Tüm Öğrenciler (${store.getAllStudents().length})
        </button>
      </div>

      <div class="toolbar-group">
        <button type="button" class="btn btn-secondary btn-sm" data-toggle-group-manager>
          ${icons.edit(14)} Gruplar
        </button>
        <button type="button" class="btn btn-primary btn-sm" data-toggle-new-student>
          ${showNewStudent ? `${icons.x(14)} Kapat` : `${icons.userPlus(14)} Öğrenci Ekle`}
        </button>
      </div>
    </div>

    ${
      showNewStudent
        ? `
      <form class="card" style="margin-bottom:14px;" data-new-student-form>
        <div class="card-header" style="margin-bottom:12px;">
          <h3 class="card-title">${icons.userPlus(16)} Yeni Öğrenci Ekle</h3>
        </div>
        <div class="form-row">
          <div class="field">
            <label class="field-label" for="st-name">Ad Soyad</label>
            <input id="st-name" name="name" class="input" required placeholder="Örn: Deniz Korkmaz" />
          </div>
          <div class="field">
            <label class="field-label" for="st-num">Sıra No</label>
            <input id="st-num" name="number" class="input" required placeholder="Örn: 18" />
          </div>
        </div>

        <div class="field">
          <span class="field-label">Gruplar (Birden fazla seçilebilir)</span>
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

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:8px;">
          <label style="display:inline-flex;align-items:center;gap:7px;font-size:var(--text-xs);font-weight:600;cursor:pointer;">
            <input type="checkbox" name="canManagePlusMinus" value="1" />
            Artı / Eksi yetkisi ver
          </label>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-secondary btn-sm" data-toggle-new-student>Vazgeç</button>
            <button type="submit" class="btn btn-primary btn-sm">Kaydet</button>
          </div>
        </div>
      </form>
    `
        : ''
    }

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${studentScope === 'all' ? 'Tüm Öğrenciler' : escapeHTML(activeClass.name)} (${students.length})</h2>
          <p class="card-subtitle">Giriş şifrelerini görün, tek tıkla yetki verin veya karneyi açın</p>
        </div>
      </div>

      ${
        students.length === 0
          ? `<div class="empty-state">Aramanızla eşleşen öğrenci bulunamadı.</div>`
          : `<div class="t-student-grid">
              ${students
                .map((s) => {
                  const displayName = store.getStudentDisplayName(s);
                  const att = store.getStudentAttendanceStats(s.id);
                  const pm = store.getStudentPlusMinus(s.id);
                  const xpInfo = store.getStudentXp(s.id);
                  const groups = store.getStudentGroups(s.id);

                  return `
                    <article class="t-manage-card">
                      <div class="t-student-head">
                        <button type="button" class="student-cell-btn" style="flex:1;min-width:0;" data-open-student="${s.id}">
                          <span class="avatar-chip" style="${store.getAvatarStyle(s)}">${escapeHTML(getInitials(displayName))}</span>
                          <span style="min-width:0;text-align:left;">
                            <span class="t-student-name">${escapeHTML(displayName)}</span>
                            <span class="t-student-sub">No ${escapeHTML(s.number)} · ${escapeHTML(groups.map((g) => g.name).join(', '))}</span>
                          </span>
                        </button>
                        <span class="verb-tag tabular" title="Öğrenci giriş şifresi" style="letter-spacing:0.08em;">${escapeHTML(s.code)}</span>
                      </div>

                      <div class="t-metric-row">
                        <span class="t-metric-pill">${icons.calendar(12)} %${att.rate}</span>
                        <span class="t-metric-pill">${icons.bookmark(12)} ${xpInfo.xp} XP</span>
                        <span class="t-metric-pill ${pm.net < 0 ? 'tone-absent' : pm.net > 0 ? 'tone-present' : ''}">
                          ${pm.net > 0 ? `+${pm.net}` : pm.net}
                        </span>
                      </div>

                      <div class="t-manage-foot">
                        <button
                          type="button"
                          class="perm-toggle ${s.canManagePlusMinus ? 'is-granted' : ''}"
                          data-toggle-pm-perm="${s.id}"
                          aria-pressed="${Boolean(s.canManagePlusMinus)}"
                        >
                          ${icons.shield(13)} ${s.canManagePlusMinus ? 'Yetkili' : 'Yetki Ver'}
                        </button>
                        <button type="button" class="btn btn-secondary btn-xs" data-open-student="${s.id}">
                          Karne ${icons.chevronRight(13)}
                        </button>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
      }
    </section>
  `;
}

function renderGroupManagerPanel() {
  return `
    <div class="card" style="margin-bottom:16px;">
      <div class="card-header">
        <div>
          <h2 class="card-title">Sınıf & Grup İsimleri</h2>
          <p class="card-subtitle">Grup isimlerini ve ders günlerini düzenleyin veya yeni grup ekleyin</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-toggle-group-manager>${icons.x(15)} Kapat</button>
      </div>

      <div>
        ${store.state.classes
          .map(
            (c) => `
          <form class="group-edit-row" data-edit-group-form="${c.id}">
            <div>
              <label class="field-label">Grup Adı</label>
              <input name="name" class="input" value="${escapeHTML(c.name)}" required />
            </div>
            <div>
              <label class="field-label">Açıklama</label>
              <input name="level" class="input" value="${escapeHTML(c.level || '')}" />
            </div>
            <div>
              <label class="field-label">Ders Günleri</label>
              <input name="schedule" class="input" value="${escapeHTML(c.schedule || '')}" />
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

      <form style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);" data-add-group-form>
        <div class="field-label" style="margin-bottom:8px;">Yeni Grup Ekle</div>
        <div class="group-edit-row" style="padding:0;border:none;">
          <div><input name="name" class="input" placeholder="Örn: Cumartesi Speaking" required /></div>
          <div><input name="level" class="input" placeholder="Açıklama" /></div>
          <div><input name="schedule" class="input" placeholder="Gün & Saat" /></div>
          <div><button type="submit" class="btn btn-secondary btn-sm">${icons.plus(14)} Ekle</button></div>
        </div>
      </form>
    </div>
  `;
}
