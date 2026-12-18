import { store, formatDateTR, formatShortDateTR, getInitials, escapeHTML } from '../store.js';
import { IRREGULAR_VERBS } from '../data/verbs.js';
import { icons } from '../icons.js';
import { getDateOffset } from '../data/seed.js';

function getProgressTone(pct) {
  if (pct >= 80) return 'high';
  if (pct >= 55) return 'mid';
  if (pct >= 35) return 'low';
  return 'critical';
}

export function renderTeacherOverview({ searchQuery = '' }) {
  const activeClass = store.getActiveClass();
  const students = store.getClassStudents(activeClass.id);
  const today = getDateOffset(0);
  const todayAtt = store.getAttendanceForDate(activeClass.id, today);

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let excusedCount = 0;
  students.forEach((s) => {
    const st = todayAtt[s.id]?.status;
    if (st === 'present') presentCount++;
    else if (st === 'absent') absentCount++;
    else if (st === 'late') lateCount++;
    else if (st === 'excused') excusedCount++;
  });
  const markedToday = presentCount + absentCount + lateCount + excusedCount;

  const avgVerbPct = students.length
    ? Math.round(students.reduce((sum, s) => sum + store.getStudentVerbStats(s.id).percent, 0) / students.length)
    : 0;

  const groupNetTotal = students.reduce((sum, s) => sum + store.getStudentPlusMinus(s.id).net, 0);
  const multiGroupCount = students.filter((s) => (s.groupIds?.length || 0) > 1).length;
  const delegatesCount = students.filter((s) => s.canManagePlusMinus).length;

  const groupAverages = store.getClassVerbGroupAverages(activeClass.id);
  const recentAnnouncements = store.getAnnouncements(activeClass.id).slice(0, 2);

  const q = searchQuery.trim().toLocaleLowerCase('tr');
  const attentionList = students
    .map((s) => {
      const verbStats = store.getStudentVerbStats(s.id);
      const pm = store.getStudentPlusMinus(s.id);
      const attToday = todayAtt[s.id]?.status;
      const otherHits = store.getOtherGroupAttendanceOnDate(s.id, activeClass.id, today);
      const attendedElsewhere = otherHits.some((h) => h.status === 'present' || h.status === 'late');

      const reasons = [];
      if (attToday === 'absent' && !attendedElsewhere) reasons.push('Bugün gelmedi');
      if (verbStats.percent < 50) reasons.push(`Irregular Verbs %${verbStats.percent}`);
      if (pm.net <= -2) reasons.push(`Artı/Eksi ${pm.net}`);
      return { student: s, verbStats, pm, reasons };
    })
    .filter((item) => item.reasons.length > 0)
    .filter((item) => !q || store.getStudentDisplayName(item.student).toLocaleLowerCase('tr').includes(q))
    .sort((a, b) => a.verbStats.percent - b.verbStats.percent);

  const missions = store.getClassMissions(activeClass.id);

  return `
    <section class="ledger-strip" aria-label="Grup özeti">
      <div class="ledger-cell">
        <span class="ledger-label">Yoklama · ${escapeHTML(activeClass.name)}</span>
        <span class="ledger-value">${markedToday > 0 ? `${presentCount + lateCount}/${students.length}` : 'Alınmadı'}</span>
        <span class="ledger-note">${
          markedToday > 0
            ? `${presentCount} geldi · ${lateCount} geç · ${absentCount} gelmedi`
            : 'Tahta QR ile 25 sn’de alın'
        }</span>
      </div>
      <div class="ledger-cell">
        <span class="ledger-label">Irregular Verbs Ortalaması</span>
        <span class="ledger-value">%${avgVerbPct}</span>
        <span class="ledger-note">${IRREGULAR_VERBS.length} fiil üzerinden grup ortalaması</span>
      </div>
      <div class="ledger-cell">
        <span class="ledger-label">Grup Net Artı / Eksi</span>
        <span class="ledger-value">${groupNetTotal > 0 ? `+${groupNetTotal}` : groupNetTotal}</span>
        <span class="ledger-note">${delegatesCount} yetkili öğrenci (Artı/Eksi + Geç)</span>
      </div>
      <div class="ledger-cell">
        <span class="ledger-label">Grup Mevcudu</span>
        <span class="ledger-value">${students.length} kişi</span>
        <span class="ledger-note">${multiGroupCount} öğrenci çoklu grup hakkına sahip</span>
      </div>
    </section>

    <div class="section-grid-2">
      <div>
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Destek Gerektiren Öğrenciler</h2>
              <p class="panel-subtitle">Bugün gelmeyen veya fiil tekrarında geride kalanlar</p>
            </div>
            <button class="btn btn-secondary btn-sm" data-nav="attendance">Yoklamaya Git</button>
          </div>
          <div class="panel-body-flush">
            ${
              attentionList.length === 0
                ? `<div class="empty-state">
                    <p class="empty-state-title">Grup düzenli ilerliyor</p>
                    <p class="empty-state-desc">Acil takip gerektiren bir durum görünmüyor.</p>
                  </div>`
                : `<div class="list-rows">
                    ${attentionList
                      .map(({ student, verbStats, reasons }) => {
                        const displayName = store.getStudentDisplayName(student);
                        return `
                          <div class="list-row">
                            <button class="student-cell-btn" data-open-student="${student.id}">
                              <span class="avatar-chip" style="${store.getAvatarStyle(student)}">${escapeHTML(getInitials(displayName))}</span>
                              <span class="list-row-main">
                                <span class="student-name">${escapeHTML(displayName)} <span class="student-num">No ${escapeHTML(student.number)}</span></span>
                                <span class="list-row-sub">${escapeHTML(reasons.join(' · '))}</span>
                              </span>
                            </button>
                            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                              ${verbStats.weakVerbs
                                .slice(0, 2)
                                .map((w) => `<span class="verb-tag weak">${escapeHTML(w.verb.v1)}</span>`)
                                .join('')}
                              <button class="btn btn-ghost btn-sm" data-open-student="${student.id}">Karne</button>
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
              <h2 class="panel-title">Aktif Görevler</h2>
              <p class="panel-subtitle">${escapeHTML(activeClass.name)} grubuna tanımlanan çalışmalar</p>
            </div>
            <button class="btn btn-primary btn-sm" data-quick-new-mission>${icons.plus(14)} Görev Ver</button>
          </div>
          <div class="panel-body-flush">
            ${
              missions.length === 0
                ? `<div class="empty-state"><p class="empty-state-desc">Henüz görev tanımlanmadı.</p></div>`
                : `<div class="list-rows">
                    ${missions
                      .map((m) => {
                        const isVerb = m.type === 'irregular-verbs';
                        const readyCount = isVerb
                          ? students.filter((s) => store.getStudentVerbStats(s.id).percent >= 70).length
                          : students.filter((s) => Boolean(s.studiedMissions?.[m.id])).length;
                        return `
                          <div class="list-row">
                            <div class="list-row-main" style="flex:1;">
                              <div class="list-row-title">${escapeHTML(m.title)}</div>
                              <div class="list-row-sub">Tarih: ${formatShortDateTR(m.dueDate)}</div>
                            </div>
                            <span class="status-badge navy tabular">
                              ${readyCount}/${students.length} ${isVerb ? 'pekiştirdi' : 'hazır'}
                            </span>
                          </div>
                        `;
                      })
                      .join('')}
                  </div>`
            }
          </div>
        </div>
      </div>

      <div>
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Hızlı Sınıf İşlemleri</h2>
              <p class="panel-subtitle">${formatDateTR(today)} · ${escapeHTML(activeClass.schedule)}</p>
            </div>
          </div>
          <div class="panel-body" style="display:flex;flex-direction:column;gap:9px;">
            <button class="btn btn-primary" style="justify-content:flex-start;" data-quick-start-qr>
              ${icons.qr(16)} Tahtaya Yansıt (25 sn QR Yoklama)
            </button>
            <button class="btn btn-secondary" style="justify-content:flex-start;" data-quick-new-announcement>
              ${icons.megaphone(16)} Yeni Duyuru Yayınla
            </button>
            <button class="btn btn-secondary" style="justify-content:flex-start;" data-quick-new-mission>
              ${icons.plus(16)} Gruba Yeni Görev Ver
            </button>
            <button class="btn btn-secondary" style="justify-content:flex-start;" data-open-group-manager>
              ${icons.edit(16)} Grup İsimlerini Düzenle
            </button>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Son Duyurular</h2>
              <p class="panel-subtitle">Öğrencilerin Ana Sayfasında görünen duyurular</p>
            </div>
            <button class="btn btn-ghost btn-sm" data-nav="announcements">Tümü</button>
          </div>
          <div class="panel-body-flush">
            ${
              recentAnnouncements.length === 0
                ? `<div class="empty-state"><p class="empty-state-desc">Henüz duyuru yayınlanmadı.</p></div>`
                : `<div class="list-rows">
                    ${recentAnnouncements
                      .map(
                        (a) => `
                      <div class="list-row">
                        <div class="list-row-main">
                          <div class="list-row-title">${escapeHTML(a.title)}</div>
                          <div class="list-row-sub">${formatShortDateTR(a.date)} · ${
                            a.classId === 'all' ? 'Tüm Gruplar' : escapeHTML(store.getClassById(a.classId)?.name || '')
                          }</div>
                        </div>
                        ${a.pinned ? `<span class="status-badge late">${icons.pin(12)}</span>` : ''}
                      </div>
                    `
                      )
                      .join('')}
                  </div>`
            }
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Irregular Verbs Grup Analizi</h2>
              <p class="panel-subtitle">4 kalıp grubundaki ortalama</p>
            </div>
            <button class="btn btn-ghost btn-sm" data-nav="missions">Matris</button>
          </div>
          <div class="panel-body">
            <div style="display:flex;flex-direction:column;gap:14px;">
              ${groupAverages
                .map(
                  (g) => `
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px;">
                    <span style="font-size:var(--text-sm);font-weight:600;color:var(--ink-primary);">${escapeHTML(g.name)}</span>
                    <span class="tabular" style="font-size:var(--text-xs);font-weight:700;color:var(--ink-primary);">%${g.average}</span>
                  </div>
                  <div class="progress-track" style="height:8px;">
                    <div class="progress-fill ${getProgressTone(g.average)}" style="width:${g.average}%"></div>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}
