import { store, formatShortDateTR, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

export function renderStudentDrawer(studentId) {
  if (!studentId) return '';
  const student = store.getStudentById(studentId);
  if (!student) return '';

  const displayName = store.getStudentDisplayName(student);
  const att = store.getStudentAttendanceStats(student.id);
  const pm = store.getStudentPlusMinus(student.id);
  const verbStats = store.getStudentVerbStats(student.id);
  const studentGroups = store.getStudentGroups(student.id);

  return `
    <div class="drawer-overlay" data-close-drawer-backdrop>
      <aside class="drawer-panel" role="dialog" aria-modal="true" aria-label="${escapeHTML(displayName)} öğrenci karnesi">
        <div class="drawer-header">
          <div>
            <div style="font-size:var(--text-xs);color:var(--ink-on-navy-muted);margin-bottom:3px;">
              No ${escapeHTML(student.number)} · Giriş Kodu: ${escapeHTML(student.code)}
            </div>
            <h2 style="margin:0;font-size:1.25rem;font-weight:700;letter-spacing:-0.015em;">${escapeHTML(displayName)}</h2>
            ${
              student.bio
                ? `<div style="font-size:var(--text-xs);color:var(--ink-on-navy-muted);margin-top:4px;">${escapeHTML(student.bio)}</div>`
                : ''
            }
          </div>
          <button type="button" class="drawer-close" data-close-drawer aria-label="Karneyi kapat">
            ${icons.x(17)}
          </button>
        </div>

        <div class="drawer-body">
          <div class="drawer-mini-grid">
            <div class="drawer-mini-cell">
              <div class="ledger-label">Irregular Verbs</div>
              <div class="tabular" style="font-size:1.2rem;font-weight:700;margin-top:2px;">%${verbStats.percent}</div>
              <div style="font-size:0.72rem;color:var(--ink-muted);">${verbStats.mastered}/${verbStats.total} fiil</div>
            </div>
            <div class="drawer-mini-cell">
              <div class="ledger-label">Genel Devam</div>
              <div class="tabular" style="font-size:1.2rem;font-weight:700;margin-top:2px;">%${att.rate}</div>
              <div style="font-size:0.72rem;color:var(--ink-muted);">${att.present + att.late}/${att.total} ders</div>
            </div>
            <div class="drawer-mini-cell">
              <div class="ledger-label">Net Artı / Eksi</div>
              <div class="tabular" style="font-size:1.2rem;font-weight:700;margin-top:2px;color:${
                pm.net > 0 ? 'var(--present)' : pm.net < 0 ? 'var(--absent)' : 'var(--ink-primary)'
              };">${pm.net > 0 ? `+${pm.net}` : pm.net}</div>
              <div style="font-size:0.72rem;color:var(--ink-muted);">${
                pm.cancelledPairs > 0 ? `${pm.cancelledPairs} çift götürdü` : `+${pm.plus} / −${pm.minus}`
              }</div>
            </div>
          </div>

          <section>
            <h3 class="drawer-section-title">Katılabildiği Gruplar (Çoklu Grup Hakkı)</h3>
            <div class="check-pills">
              ${store.state.classes
                .map((c) => {
                  const isMember = (student.groupIds || []).includes(c.id);
                  return `
                    <button
                      type="button"
                      class="check-pill ${isMember ? 'is-checked' : ''}"
                      data-toggle-student-group="${student.id}"
                      data-group-id="${c.id}"
                    >
                      ${isMember ? icons.check(13) : icons.plus(13)} ${escapeHTML(c.name)}
                    </button>
                  `;
                })
                .join('')}
            </div>
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;">
              ${studentGroups
                .map((g) => {
                  const gs = store.getStudentAttendanceStats(student.id, g.id);
                  return `
                    <div style="display:flex;justify-content:space-between;font-size:var(--text-xs);padding:6px 10px;background:var(--canvas);border-radius:var(--radius-xs);border:1px solid var(--border);">
                      <span style="font-weight:600;color:var(--ink-primary);">${escapeHTML(g.name)}</span>
                      <span class="tabular" style="color:var(--ink-secondary);">${gs.present + gs.late}/${gs.total} ders (%${gs.rate})</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </section>

          <section>
            <h3 class="drawer-section-title">Öğrenci Yetkisi & Hızlı İşlem</h3>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button
                type="button"
                class="perm-toggle ${student.canManagePlusMinus ? 'is-granted' : ''}"
                data-toggle-pm-perm="${student.id}"
              >
                ${icons.shield(14)} ${student.canManagePlusMinus ? 'Artı/Eksi Yetkili' : 'Artı/Eksi Yetkisi Ver'}
              </button>
              <button type="button" class="pm-trigger pm-trigger-plus" data-pm-open="plus" data-pm-student="${student.id}">
                ${icons.plus(14)} Artı
              </button>
              <button type="button" class="pm-trigger pm-trigger-minus" data-pm-open="minus" data-pm-student="${student.id}">
                ${icons.minus(14)} Eksi
              </button>
            </div>
          </section>

          <section>
            <h3 class="drawer-section-title">Tekrar Gerektiren Düzensiz Fiiller</h3>
            ${
              verbStats.weakVerbs.length === 0
                ? `<p style="margin:0;font-size:var(--text-sm);color:var(--present);">Tekrar bekleyen zayıf fiil bulunmuyor.</p>`
                : `<div style="display:flex;flex-direction:column;gap:7px;">
                    ${verbStats.weakVerbs
                      .slice(0, 5)
                      .map(
                        ({ verb, record }) => `
                      <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--canvas);">
                        <div>
                          <div style="font-weight:700;font-size:var(--text-sm);color:var(--ink-primary);">
                            ${escapeHTML(verb.v1)} → ${escapeHTML(verb.v2)} → ${escapeHTML(verb.v3)}
                          </div>
                          <div style="font-size:var(--text-xs);color:var(--ink-secondary);">${escapeHTML(verb.tr)}</div>
                        </div>
                        <span class="status-badge absent tabular">${record.correct}/${record.attempts} doğru</span>
                      </div>
                    `
                      )
                      .join('')}
                  </div>`
            }
          </section>

          <section>
            <h3 class="drawer-section-title">Son Artı / Eksi Kayıtları</h3>
            ${
              pm.entries.length === 0
                ? `<p style="margin:0;font-size:var(--text-sm);color:var(--ink-secondary);">Henüz kayıt yok.</p>`
                : `<div style="display:flex;flex-direction:column;gap:7px;">
                    ${pm.entries
                      .slice(0, 6)
                      .map(
                        (e) => `
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 11px;border:1px solid var(--border);border-radius:var(--radius-sm);">
                        <div style="display:flex;align-items:center;gap:9px;">
                          <span class="pip ${e.type === 'plus' ? 'pip-plus' : 'pip-minus'}">${e.type === 'plus' ? '+' : '−'}</span>
                          <div>
                            <div style="font-size:var(--text-xs);font-weight:600;color:${e.reason ? 'var(--ink-primary)' : 'var(--ink-muted)'};">${
                              e.reason ? escapeHTML(e.reason) : 'Not girilmedi'
                            }</div>
                            <div style="font-size:0.72rem;color:var(--ink-muted);">${escapeHTML(formatShortDateTR(e.date))} · ${escapeHTML(e.by || '')}</div>
                          </div>
                        </div>
                        <button type="button" class="btn btn-ghost btn-sm" data-pm-delete="${e.id}" title="Kaydı geri al">
                          ${icons.undo(13)}
                        </button>
                      </div>
                    `
                      )
                      .join('')}
                  </div>`
            }
          </section>
        </div>
      </aside>
    </div>
  `;
}
