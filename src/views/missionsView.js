import { store, formatShortDateTR, formatDaysRemainingTR, getInitials, escapeHTML } from '../store.js';
import { VERB_GROUPS, IRREGULAR_VERBS } from '../data/verbs.js';
import { icons } from '../icons.js';
import { getDateOffset } from '../data/seed.js';

function getTone(pct) {
  if (pct >= 80) return 'high';
  if (pct >= 55) return 'mid';
  if (pct >= 35) return 'low';
  return 'critical';
}

const MISSION_TYPE_LABELS = {
  'irregular-verbs': 'Irregular Verbs',
  vocabulary: 'Kelime Çalışması',
  reading: 'Okuma / Konuşma',
  listening: 'Dinleme / Video',
  homework: 'Genel Görev',
};

export function renderMissionsView({ searchQuery = '', showNewMission = false }) {
  const activeClass = store.getActiveClass();
  const missions = store.getClassMissions(activeClass.id);
  const allStudents = store.getClassStudents(activeClass.id);
  const q = searchQuery.trim().toLocaleLowerCase('tr');
  const students = q
    ? allStudents.filter(
        (s) =>
          store.getStudentDisplayName(s).toLocaleLowerCase('tr').includes(q) ||
          String(s.number).includes(q)
      )
    : allStudents;

  const groupAverages = store.getClassVerbGroupAverages(activeClass.id);

  return `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${escapeHTML(activeClass.name)} · Görevler & Çalışma Konuları</h2>
          <p class="panel-subtitle">Verdiğiniz görevler öğrencilerin Ana Sayfasında ve Çalışma Konuları sekmesinde anında görünür</p>
        </div>
        <button class="btn btn-primary btn-sm" data-toggle-new-mission>
          ${showNewMission ? `${icons.x(15)} Kapat` : `${icons.plus(15)} Yeni Görev Ver`}
        </button>
      </div>

      ${
        showNewMission
          ? `
        <form class="inline-composer" data-new-mission-form>
          <div class="form-grid">
            <div>
              <label class="field-label" for="m-title">Görev Başlığı</label>
              <input id="m-title" name="title" class="text-input" required placeholder="Örn: Speaking · Haftanın Konusu" />
            </div>
            <div>
              <label class="field-label" for="m-group">Hedef Grup</label>
              <select id="m-group" name="classId" class="text-input">
                <option value="${activeClass.id}">${escapeHTML(activeClass.name)}</option>
                <option value="all">Tüm Gruplar</option>
                ${store.state.classes
                  .filter((c) => c.id !== activeClass.id)
                  .map((c) => `<option value="${c.id}">${escapeHTML(c.name)}</option>`)
                  .join('')}
              </select>
            </div>
            <div>
              <label class="field-label" for="m-type">Tür</label>
              <select id="m-type" name="type" class="text-input">
                <option value="reading">Okuma / Konuşma</option>
                <option value="irregular-verbs">Irregular Verbs</option>
                <option value="vocabulary">Kelime Çalışması</option>
                <option value="listening">Dinleme / Video</option>
                <option value="homework">Genel Görev</option>
              </select>
            </div>
            <div>
              <label class="field-label" for="m-due">Tarih</label>
              <input id="m-due" name="dueDate" type="date" class="text-input" value="${escapeHTML(getDateOffset(-5))}" />
            </div>
          </div>
          <div style="margin-bottom:12px;">
            <label class="field-label" for="m-desc">Açıklama / Yönerge</label>
            <textarea id="m-desc" name="description" class="text-input" rows="2" placeholder="Öğrencilerin nasıl hazırlanacağını kısaca yazın..."></textarea>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;">
            <button type="button" class="btn btn-secondary btn-sm" data-toggle-new-mission>Vazgeç</button>
            <button type="submit" class="btn btn-primary btn-sm">Görevi Yayınla</button>
          </div>
        </form>
      `
          : ''
      }

      <div class="panel-body-flush">
        ${
          missions.length === 0
            ? `<div class="empty-state">
                <p class="empty-state-title">Bu grup için görev yok</p>
                <p class="empty-state-desc">"Yeni Görev Ver" düğmesiyle öğrencilere hemen bir çalışma tanımlayabilirsiniz.</p>
              </div>`
            : `<div class="list-rows">
                ${missions
                  .map((m) => {
                    const isVerb = m.type === 'irregular-verbs';
                    const targetLabel =
                      m.classId === 'all' ? 'Tüm Gruplar' : store.getClassById(m.classId)?.name || m.classId;
                    const readyCount = isVerb
                      ? allStudents.filter((s) => store.getStudentVerbStats(s.id).percent >= 70).length
                      : allStudents.filter((s) => Boolean(s.studiedMissions?.[m.id])).length;
                    return `
                      <div class="list-row">
                        <div class="list-row-main" style="flex:1;">
                          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <span class="list-row-title">${escapeHTML(m.title)}</span>
                            <span class="status-badge navy">${escapeHTML(MISSION_TYPE_LABELS[m.type] || m.type)}</span>
                            <span class="group-tag">${escapeHTML(targetLabel)}</span>
                          </div>
                          <div class="list-row-sub">${escapeHTML(m.description || '')} · ${formatShortDateTR(m.dueDate)} (${formatDaysRemainingTR(m.dueDate)})</div>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                          <span class="status-badge present tabular">
                            ${readyCount}/${allStudents.length} ${isVerb ? 'pekiştirdi' : 'hazır'}
                          </span>
                          <button type="button" class="btn btn-ghost btn-sm" data-delete-mission="${m.id}" title="Görevi sil">
                            ${icons.trash(14)}
                          </button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Irregular Verbs Takip Matrisi · ${escapeHTML(activeClass.name)}</h2>
          <p class="panel-subtitle">Toplam ${IRREGULAR_VERBS.length} düzensiz fiil üzerinden öğrencilerin çalışma durumu</p>
        </div>
        <div class="toolbar-group">
          ${groupAverages
            .map(
              (g) => `<span class="status-badge navy tabular">${escapeHTML(g.shortName)}: %${g.average}</span>`
            )
            .join('')}
        </div>
      </div>

      <div class="table-wrap">
        <table class="ledger-table">
          <thead>
            <tr>
              <th>Öğrenci</th>
              <th>Genel</th>
              ${VERB_GROUPS.map((g) => `<th style="text-align:center;">${escapeHTML(g.shortName)}</th>`).join('')}
              <th>Tekrar Gerekenler</th>
              <th style="text-align:right;">Doğruluk</th>
            </tr>
          </thead>
          <tbody>
            ${
              students.length === 0
                ? `<tr><td colspan="8" class="empty-state">Aramanızla eşleşen öğrenci bulunamadı.</td></tr>`
                : students
                    .map((s) => {
                      const displayName = store.getStudentDisplayName(s);
                      const overall = store.getStudentVerbStats(s.id);
                      const groupStats = VERB_GROUPS.map((g) => store.getStudentVerbStats(s.id, g.id));
                      return `
                        <tr>
                          <td>
                            <button class="student-cell-btn" data-open-student="${s.id}">
                              <span class="avatar-chip" style="${store.getAvatarStyle(s)}">${escapeHTML(getInitials(displayName))}</span>
                              <span>
                                <span class="student-name">${escapeHTML(displayName)}</span>
                                <span class="student-num tabular">${overall.mastered}/${overall.total} fiil</span>
                              </span>
                            </button>
                          </td>
                          <td style="min-width:135px;">
                            <div class="progress-row">
                              <div class="progress-track">
                                <div class="progress-fill ${getTone(overall.percent)}" style="width:${overall.percent}%"></div>
                              </div>
                              <span class="progress-pct">%${overall.percent}</span>
                            </div>
                          </td>
                          ${groupStats
                            .map(
                              (gs) => `
                            <td style="text-align:center;">
                              <span class="mastery-cell ${getTone(gs.percent)}">%${gs.percent}</span>
                            </td>
                          `
                            )
                            .join('')}
                          <td>
                            <div style="display:flex;gap:4px;flex-wrap:wrap;max-width:210px;">
                              ${
                                overall.weakVerbs.length === 0
                                  ? `<span style="font-size:var(--text-xs);color:var(--present);font-weight:600;">Zayıf fiil yok</span>`
                                  : overall.weakVerbs
                                      .slice(0, 3)
                                      .map(
                                        (w) => `
                                      <span class="verb-tag weak" title="${escapeHTML(`${w.verb.v1} - ${w.verb.v2} - ${w.verb.v3}`)}">
                                        ${escapeHTML(w.verb.v1)}
                                      </span>
                                    `
                                      )
                                      .join('')
                              }
                            </div>
                          </td>
                          <td style="text-align:right;">
                            <span class="tabular" style="font-weight:700;color:var(--ink-primary);">
                              ${overall.accuracy > 0 ? `%${overall.accuracy}` : '—'}
                            </span>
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
