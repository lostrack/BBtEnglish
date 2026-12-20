import { store, formatShortDateTR, formatDaysRemainingTR, getInitials, escapeHTML } from '../store.js';
import { icons } from '../icons.js';
import { getDateOffset } from '../data/seed.js';

const MISSION_TYPE_LABELS = {
  'irregular-verbs': 'Irregular Verbs',
  vocabulary: 'Kelime',
  reading: 'Okuma / Konuşma',
  listening: 'Dinleme',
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

  return `
    <div class="card" style="margin-bottom:16px;">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHTML(activeClass.name)} · Görevler (${missions.length})</h2>
          <p class="card-subtitle">Verdiğiniz görevler öğrencilerin Ana Sayfasında anında görünür</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-toggle-new-mission>
          ${showNewMission ? `${icons.x(15)} Kapat` : `${icons.plus(15)} Yeni Görev`}
        </button>
      </div>

      ${
        showNewMission
          ? `
        <form style="padding:14px;margin-bottom:16px;border-radius:16px;background:var(--surface-subtle);border:1px solid var(--border);" data-new-mission-form>
          <div class="form-row">
            <div class="field">
              <label class="field-label" for="m-title">Görev Başlığı</label>
              <input id="m-title" name="title" class="input" required placeholder="Örn: Haftanın 15 Fiili" />
            </div>
            <div class="field">
              <label class="field-label" for="m-group">Hedef Grup</label>
              <select id="m-group" name="classId" class="select">
                <option value="${activeClass.id}">${escapeHTML(activeClass.name)}</option>
                <option value="all">Tüm Gruplar</option>
                ${store.state.classes
                  .filter((c) => c.id !== activeClass.id)
                  .map((c) => `<option value="${c.id}">${escapeHTML(c.name)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="m-type">Tür</label>
              <select id="m-type" name="type" class="select">
                <option value="reading">Okuma / Konuşma</option>
                <option value="irregular-verbs">Irregular Verbs</option>
                <option value="vocabulary">Kelime Çalışması</option>
                <option value="listening">Dinleme</option>
                <option value="homework">Genel Görev</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label" for="m-due">Tarih</label>
              <input id="m-due" name="dueDate" type="date" class="input" value="${escapeHTML(getDateOffset(-5))}" />
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="m-desc">Kısa Açıklama</label>
            <textarea id="m-desc" name="description" class="textarea" rows="2" placeholder="Öğrencilerin nasıl hazırlanacağını yazın..."></textarea>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;">
            <button type="button" class="btn btn-secondary btn-sm" data-toggle-new-mission>Vazgeç</button>
            <button type="submit" class="btn btn-primary btn-sm">Yayınla</button>
          </div>
        </form>
      `
          : ''
      }

      ${
        missions.length === 0
          ? `<div class="empty-state" style="padding:24px 12px;">
              <p class="empty-state-title">Aktif görev yok</p>
              <p class="empty-state-desc">“Yeni Görev” butonuyla öğrencilere hemen ödev tanımlayabilirsiniz.</p>
            </div>`
          : `<div class="mobile-study-list">
              ${missions
                .map((m) => {
                  const isVerb = m.type === 'irregular-verbs';
                  const targetLabel =
                    m.classId === 'all' ? 'Tüm Gruplar' : store.getClassById(m.classId)?.name || m.classId;
                  const readyCount = isVerb
                    ? allStudents.filter((s) => store.getStudentVerbStats(s.id).percent >= 70).length
                    : allStudents.filter((s) => Boolean(s.studiedMissions?.[m.id])).length;
                  return `
                    <article class="t-mission-card">
                      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                        <div style="min-width:0;">
                          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
                            <span class="badge badge-excused">${escapeHTML(MISSION_TYPE_LABELS[m.type] || m.type)}</span>
                            <span class="group-tag">${escapeHTML(targetLabel)}</span>
                          </div>
                          <div style="font-weight:700;color:var(--ink-primary);font-size:0.94rem;">${escapeHTML(m.title)}</div>
                        </div>
                        <button type="button" class="icon-btn" style="width:32px;height:32px;" data-delete-mission="${m.id}" title="Görevi sil" aria-label="Görevi sil">
                          ${icons.trash(14)}
                        </button>
                      </div>
                      ${m.description ? `<p class="text-xs text-muted" style="margin:6px 0 0;line-height:1.48;">${escapeHTML(m.description)}</p>` : ''}
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;padding-top:8px;border-top:1px solid var(--border);font-size:0.74rem;">
                        <span class="text-muted">${formatShortDateTR(m.dueDate)} · ${formatDaysRemainingTR(m.dueDate)}</span>
                        <span class="badge badge-present tabular">${readyCount}/${allStudents.length} hazır</span>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
      }
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Çalışma İlerleme Özeti · ${escapeHTML(activeClass.name)}</h2>
          <p class="card-subtitle">Öğrencilerin Irregular Verbs, Oxford 3000 ve XP durumu</p>
        </div>
      </div>

      ${
        students.length === 0
          ? `<div class="empty-state">Öğrenci bulunamadı.</div>`
          : `<div class="t-student-grid">
              ${students
                .map((s) => {
                  const displayName = store.getStudentDisplayName(s);
                  const verbStats = store.getStudentVerbStats(s.id);
                  const oxStats = store.getStudentOxfordStats(s.id);
                  const xpInfo = store.getStudentXp(s.id);
                  return `
                    <button type="button" class="t-student-card" data-open-student="${s.id}">
                      <div class="t-student-head">
                        <span class="avatar-chip" style="${store.getAvatarStyle(s)}">${escapeHTML(getInitials(displayName))}</span>
                        <div style="min-width:0;flex:1;text-align:left;">
                          <div class="t-student-name">${escapeHTML(displayName)}</div>
                          <div class="t-student-sub">${escapeHTML(xpInfo.rank.title)} · ${xpInfo.xp} XP</div>
                        </div>
                        <span class="badge badge-present tabular">%${verbStats.percent}</span>
                      </div>
                      <div class="xp-progress-track" style="margin-top:6px;">
                        <div class="xp-progress-fill" style="width:${Math.max(4, verbStats.percent)}%;"></div>
                      </div>
                      <div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--ink-muted);margin-top:6px;">
                        <span>${icons.bookOpen(11)} ${verbStats.mastered}/${verbStats.total} fiil</span>
                        <span>${icons.bookmark(11)} ${oxStats.mastered} Oxford</span>
                      </div>
                    </button>
                  `;
                })
                .join('')}
            </div>`
      }
    </div>
  `;
}
