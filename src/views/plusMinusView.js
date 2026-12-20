import { store, formatShortDateTR, getInitials, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

// Shared by Teacher AND Authorized Students (canManagePlusMinus === true)
// Core rules:
// 1. No preset reasons — optional custom note or leave blank.
// 2. Plus and Minus cancel each other out 1-to-1!
export function renderPlusMinusView({
  classId = null,
  searchQuery = '',
  pmSort = 'number',
  expandedStudentId = null,
  isStudentDelegate = false,
  allowedGroups = null,
}) {
  const targetClassId = classId || store.state.activeClassId;
  const activeClass = store.getClassById(targetClassId) || store.getActiveClass();
  const q = searchQuery.trim().toLocaleLowerCase('tr');

  let rows = store.getClassStudents(activeClass.id).map((s) => {
    const pm = store.getStudentPlusMinus(s.id);
    return { student: s, ...pm };
  });

  if (q) {
    rows = rows.filter(
      (r) =>
        store.getStudentDisplayName(r.student).toLocaleLowerCase('tr').includes(q) ||
        String(r.student.number).includes(q)
    );
  }

  if (pmSort === 'net-desc') {
    rows.sort((a, b) => b.net - a.net || Number(a.student.number) - Number(b.student.number));
  } else if (pmSort === 'net-asc') {
    rows.sort((a, b) => a.net - b.net || Number(a.student.number) - Number(b.student.number));
  } else {
    rows.sort((a, b) => Number(a.student.number) - Number(b.student.number));
  }

  const netPositiveStudents = rows.filter((r) => r.net > 0).length;
  const netNegativeStudents = rows.filter((r) => r.net < 0).length;
  const threeMinusRows = rows.filter((r) => r.hasThreeMinusAlert);

  return `
    ${
      threeMinusRows.length > 0
        ? `
      <div class="minus-alert-banner" role="alert">
        <div class="minus-alert-icon has-photo">
          <img src="./assets/notify-avatar.jpg" alt="Uyarı" class="notify-photo-img" />
        </div>
        <div style="min-width:0;flex:1;">
          <div class="minus-alert-title">3+ Eksi Bakiyesi Biriken Öğrenciler (${threeMinusRows.length})</div>
          <div class="minus-alert-sub">
            ${threeMinusRows
              .map((r) => `<strong>${escapeHTML(store.getStudentDisplayName(r.student))}</strong> (${r.minusAlertCount} eksi)`)
              .join(' · ')}
          </div>
        </div>
      </div>
    `
        : ''
    }

    <div class="view-toolbar">
      <div class="toolbar-group">
        ${
          isStudentDelegate && allowedGroups && allowedGroups.length > 1
            ? `<div class="segmented" role="group" aria-label="Grup seçimi">
                ${allowedGroups
                  .map(
                    (g) => `
                  <button class="seg-btn ${g.id === activeClass.id ? 'is-active' : ''}" data-delegate-group="${g.id}">
                    ${escapeHTML(g.name)}
                  </button>
                `
                  )
                  .join('')}
              </div>`
            : ''
        }

        <div class="segmented" role="group" aria-label="Sıralama">
          <button class="seg-btn ${pmSort === 'number' ? 'is-active' : ''}" data-pm-sort="number">Okul No</button>
          <button class="seg-btn ${pmSort === 'net-desc' ? 'is-active' : ''}" data-pm-sort="net-desc">En Yüksek Artı</button>
          <button class="seg-btn ${pmSort === 'net-asc' ? 'is-active' : ''}" data-pm-sort="net-asc">Eksi Bakiyesi</button>
        </div>
      </div>

      <div class="toolbar-group">
        <span class="status-badge present tabular">${netPositiveStudents} öğrenci artıda</span>
        <span class="status-badge absent tabular">${netNegativeStudents} öğrenci ekside</span>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${escapeHTML(activeClass.name)} · Artı / Eksi Defteri</h2>
          <p class="panel-subtitle">
            ${
              isStudentDelegate
                ? 'Yetkili öğrenci olarak grubuna artı/eksi işleyebilirsin · Artı ve eksi 1-1 birbirini götürür'
                : 'Artı ve eksi 1-1 birbirini götürür · Not alanı isteğe bağlıdır, boş bırakılarak hemen eklenebilir'
            }
          </p>
        </div>
      </div>

      <div class="table-wrap">
        <table class="ledger-table responsive-table">
          <thead>
            <tr>
              <th style="width:66px;">No</th>
              <th>Öğrenci</th>
              <th>Hızlı İşle</th>
              <th>Kalan Aktif İşaretler</th>
              <th style="text-align:right;">Net Bakiye</th>
              <th style="width:96px;text-align:right;">Geçmiş</th>
            </tr>
          </thead>
          <tbody>
            ${
              rows.length === 0
                ? `<tr><td colspan="6" class="empty-state">Aramanızla eşleşen öğrenci bulunamadı.</td></tr>`
                : rows
                    .map(({ student, entries, plus, minus, cancelledPairs, net, activeType, activeCount, hasThreeMinusAlert, minusAlertCount }) => {
                      const displayName = store.getStudentDisplayName(student);
                      const isExpanded = expandedStudentId === student.id;
                      const netClass = net > 0 ? 'pos' : net < 0 ? 'neg' : 'zero';
                      const netText = net > 0 ? `+${net}` : String(net);
                      const visiblePips = Math.min(activeCount, 8);
                      const overflowPips = Math.max(0, activeCount - 8);
                      const alertPill = hasThreeMinusAlert
                        ? `<span class="status-badge absent" style="margin-left:6px;font-size:0.68rem;padding:2px 8px;">${minusAlertCount} Eksi Birikti</span>`
                        : '';

                      return `
                        <tr>
                          <td data-label="No" class="tabular" style="color:var(--ink-muted);font-weight:600;">${escapeHTML(student.number)}</td>
                          <td data-label="Öğrenci">
                            ${
                              isStudentDelegate
                                ? `<div style="display:flex;align-items:center;gap:10px;">
                                    <span class="avatar-chip" style="${store.getAvatarStyle(student)}">${escapeHTML(getInitials(displayName))}</span>
                                    <span>
                                      <span class="student-name">${escapeHTML(displayName)}${alertPill}</span>
                                      <span class="student-num tabular">${
                                        cancelledPairs > 0
                                          ? `${cancelledPairs} çift artı/eksi birbirini götürdü`
                                          : entries.length === 0
                                            ? 'Kayıt yok'
                                            : `${entries.length} işlem`
                                      }</span>
                                    </span>
                                  </div>`
                                : `<button class="student-cell-btn" data-open-student="${student.id}">
                                    <span class="avatar-chip" style="${store.getAvatarStyle(student)}">${escapeHTML(getInitials(displayName))}</span>
                                    <span>
                                      <span class="student-name">${escapeHTML(displayName)}${alertPill}</span>
                                      <span class="student-num tabular">${
                                        cancelledPairs > 0
                                          ? `${cancelledPairs} çift artı/eksi birbirini götürdü`
                                          : entries.length === 0
                                            ? 'Kayıt yok'
                                            : `${entries.length} işlem`
                                      }</span>
                                    </span>
                                  </button>`
                            }
                          </td>
                          <td>
                            <div class="pm-actions">
                              <button
                                type="button"
                                class="pm-trigger pm-trigger-plus"
                                data-pm-open="plus"
                                data-pm-student="${student.id}"
                              >${icons.plus(14)} Artı</button>
                              <button
                                type="button"
                                class="pm-trigger pm-trigger-minus"
                                data-pm-open="minus"
                                data-pm-student="${student.id}"
                              >${icons.minus(14)} Eksi</button>
                            </div>
                          </td>
                          <td>
                            <div class="pip-trail">
                              ${
                                activeCount === 0
                                  ? `<span style="font-size:var(--text-xs);color:var(--ink-muted);">${
                                      cancelledPairs > 0 ? 'Sıfırlandı (dengede)' : 'Henüz işaret yok'
                                    }</span>`
                                  : `${Array.from({ length: visiblePips })
                                      .map(
                                        () =>
                                          `<span class="pip ${activeType === 'plus' ? 'pip-plus' : 'pip-minus'}">${
                                            activeType === 'plus' ? '+' : '−'
                                          }</span>`
                                      )
                                      .join('')}${
                                      overflowPips > 0
                                        ? `<span style="font-size:var(--text-xs);font-weight:700;color:var(--ink-secondary);margin-left:3px;">+${overflowPips}</span>`
                                        : ''
                                    }`
                              }
                            </div>
                          </td>
                          <td style="text-align:right;">
                            <span class="net-score ${netClass}">${netText}</span>
                          </td>
                          <td style="text-align:right;">
                            <button
                              type="button"
                              class="btn btn-ghost btn-sm"
                              data-pm-toggle-history="${student.id}"
                              aria-expanded="${isExpanded}"
                            >${isExpanded ? 'Gizle' : `Geçmiş (${entries.length})`}</button>
                          </td>
                        </tr>
                        ${
                          isExpanded
                            ? `
                          <tr>
                            <td colspan="6" style="background:var(--canvas);padding:14px 20px;">
                              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:var(--text-xs);color:var(--ink-secondary);">
                                <span>Toplam ${plus} artı · ${minus} eksi${
                                  cancelledPairs > 0 ? ` (${cancelledPairs} çift birbirini götürdü → Net ${netText})` : ''
                                }</span>
                              </div>
                              ${
                                entries.length === 0
                                  ? `<span style="font-size:var(--text-xs);color:var(--ink-secondary);">Bu öğrenci için kayıtlı artı/eksi bulunmuyor.</span>`
                                  : `<div style="display:flex;flex-direction:column;gap:7px;">
                                      ${entries
                                        .map(
                                          (e) => `
                                        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 12px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-sm);">
                                          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                                            <span class="pip ${e.type === 'plus' ? 'pip-plus' : 'pip-minus'}">${e.type === 'plus' ? '+' : '−'}</span>
                                            <span style="font-size:var(--text-sm);font-weight:500;color:${
                                              e.reason ? 'var(--ink-primary)' : 'var(--ink-muted)'
                                            };">${e.reason ? escapeHTML(e.reason) : 'Not girilmedi'}</span>
                                            <span style="font-size:var(--text-xs);color:var(--ink-muted);">${escapeHTML(formatShortDateTR(e.date))} · ${escapeHTML(e.by || '')}</span>
                                          </div>
                                          <button
                                            type="button"
                                            class="btn btn-ghost btn-sm"
                                            data-pm-delete="${e.id}"
                                            title="Kaydı geri al"
                                          >${icons.undo(13)} Geri Al</button>
                                        </div>
                                      `
                                        )
                                        .join('')}
                                    </div>`
                              }
                            </td>
                          </tr>
                        `
                            : ''
                        }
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
