import { store, formatDateTR, getInitials, escapeHTML } from '../store.js';
import { icons } from '../icons.js';
import { getDateOffset } from '../data/seed.js';

export function renderTeacherOverview({ searchQuery = '', teacherFilter = 'all' }) {
  const activeClass = store.getActiveClass();
  const students = store.getClassStudents(activeClass.id);
  const today = getDateOffset(0);
  const todayAtt = store.getAttendanceForDate(activeClass.id, today);

  let presentToday = 0;
  let markedToday = 0;
  students.forEach((s) => {
    const st = todayAtt[s.id]?.status;
    if (st) markedToday++;
    if (st === 'present' || st === 'late') presentToday++;
  });

  const enriched = students.map((s) => {
    const att = store.getStudentAttendanceStats(s.id, activeClass.id);
    const pm = store.getStudentPlusMinus(s.id);
    const verbStats = store.getStudentVerbStats(s.id);
    const oxStats = store.getStudentOxfordStats(s.id);
    const xpInfo = store.getStudentXp(s.id);
    const attToday = todayAtt[s.id]?.status || null;
    const needsAttention = attToday === 'absent' || pm.hasThreeMinusAlert || att.rate < 75;
    return { student: s, att, pm, verbStats, oxStats, xpInfo, attToday, needsAttention };
  });

  const minus3Count = enriched.filter((e) => e.pm.hasThreeMinusAlert).length;
  const attentionCount = enriched.filter((e) => e.needsAttention).length;
  const missionsCount = store.getClassMissions(activeClass.id).length;

  const q = searchQuery.trim().toLocaleLowerCase('tr');
  let visible = enriched.filter(
    (e) =>
      !q ||
      store.getStudentDisplayName(e.student).toLocaleLowerCase('tr').includes(q) ||
      String(e.student.number).includes(q)
  );

  if (teacherFilter === 'attention') {
    visible = visible.filter((e) => e.needsAttention);
  } else if (teacherFilter === 'minus3') {
    visible = visible.filter((e) => e.pm.hasThreeMinusAlert);
  } else if (teacherFilter === 'top') {
    visible = [...visible].sort((a, b) => b.xpInfo.xp - a.xpInfo.xp);
  }

  return `
    <div class="t-group-pills" role="group" aria-label="Grup seçimi">
      ${store.state.classes
        .map((c) => {
          const cnt = store.getClassStudents(c.id).length;
          return `
            <button type="button" class="pill-filter ${c.id === activeClass.id ? 'is-active' : ''}" data-select-class="${c.id}">
              ${escapeHTML(c.name)} <span style="opacity:0.75;">(${cnt})</span>
            </button>
          `;
        })
        .join('')}
      <span class="text-xs text-muted" style="margin-left:auto;">${escapeHTML(activeClass.schedule)} · ${escapeHTML(formatDateTR(today))}</span>
    </div>

    ${
      minus3Count > 0
        ? `
      <div class="minus-alert-banner" role="alert">
        <div class="minus-alert-icon has-photo">
          <img src="./assets/notify-avatar.jpg" alt="Uyarı" class="notify-photo-img" />
        </div>
        <div style="min-width:0;flex:1;">
          <div class="minus-alert-title">${minus3Count} öğrencide 3+ eksi bakiyesi birikti</div>
          <div class="minus-alert-sub">
            ${enriched
              .filter((e) => e.pm.hasThreeMinusAlert)
              .map((e) => `<strong>${escapeHTML(store.getStudentDisplayName(e.student))}</strong> (−${e.pm.minusAlertCount})`)
              .join(' · ')}
          </div>
        </div>
        <button type="button" class="btn btn-secondary btn-xs" data-nav="plus-minus">Listeyi Aç</button>
      </div>
    `
        : ''
    }

    <section class="study-grid-2x2" aria-label="Hızlı öğretmen işlemleri">
      <button type="button" class="study-tile t-action-tile is-primary" data-quick-start-qr>
        <div class="study-tile-top">
          <span class="study-tile-icon">${icons.qr(20)}</span>
          <span class="study-tile-count tabular">${markedToday > 0 ? `${presentToday}/${students.length}` : '1 dk'}</span>
        </div>
        <div class="study-tile-title">QR Yoklama Başlat</div>
        <div class="study-tile-sub">${markedToday > 0 ? `Bugün ${presentToday} öğrenci geldi` : 'Tahtada 1 dk QR aç'}</div>
      </button>

      <button type="button" class="study-tile" data-nav="plus-minus">
        <div class="study-tile-top">
          <span class="study-tile-icon">${icons.plusMinus(20)}</span>
          <span class="study-tile-count ${minus3Count > 0 ? 'is-alert' : ''}">${minus3Count > 0 ? `${minus3Count} uyarı` : '1-1'}</span>
        </div>
        <div class="study-tile-title">Artı / Eksi</div>
        <div class="study-tile-sub">Hızlı artı-eksi işle & takip et</div>
      </button>

      <button type="button" class="study-tile" data-quick-new-mission>
        <div class="study-tile-top">
          <span class="study-tile-icon">${icons.missions(20)}</span>
          <span class="study-tile-count tabular">${missionsCount} görev</span>
        </div>
        <div class="study-tile-title">Görev Ver</div>
        <div class="study-tile-sub">Gruba yeni ödev / konu ekle</div>
      </button>

      <button type="button" class="study-tile" data-open-new-ann="1">
        <div class="study-tile-top">
          <span class="study-tile-icon">${icons.megaphone(20)}</span>
          <span class="study-tile-count">Anlık</span>
        </div>
        <div class="study-tile-title">Duyuru Yayınla</div>
        <div class="study-tile-sub">Üst şeride mesaj gönder</div>
      </button>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHTML(activeClass.name)} · Öğrenci Takibi (${visible.length})</h2>
          <p class="card-subtitle">Detaylı karne, grup hakkı ve yetki için öğrenci kartına dokunun</p>
        </div>
        <div class="mode-tabs mode-tabs-4" role="tablist">
          <button type="button" class="mode-tab ${teacherFilter === 'all' ? 'is-active' : ''}" data-teacher-filter="all">Tümü</button>
          <button type="button" class="mode-tab ${teacherFilter === 'attention' ? 'is-active' : ''}" data-teacher-filter="attention">Dikkat (${attentionCount})</button>
          <button type="button" class="mode-tab ${teacherFilter === 'minus3' ? 'is-active' : ''}" data-teacher-filter="minus3">3+ Eksi (${minus3Count})</button>
          <button type="button" class="mode-tab ${teacherFilter === 'top' ? 'is-active' : ''}" data-teacher-filter="top">En Aktif</button>
        </div>
      </div>

      ${
        visible.length === 0
          ? `<div class="empty-state" style="padding:28px 14px;">
              <p class="empty-state-title">Bu filtrede öğrenci yok</p>
              <p class="empty-state-desc">Tüm öğrencileri görmek için “Tümü” sekmesine geçebilirsiniz.</p>
            </div>`
          : `<div class="t-student-grid">
              ${visible
                .map(({ student, att, pm, verbStats, oxStats, xpInfo, attToday }) => {
                  const displayName = store.getStudentDisplayName(student);
                  const netTone = pm.net > 0 ? 'present' : pm.net < 0 ? 'absent' : 'muted';
                  const attTone = att.rate >= 85 ? 'present' : att.rate >= 70 ? 'late' : 'absent';
                  return `
                    <button type="button" class="t-student-card" data-open-student="${student.id}">
                      <div class="t-student-head">
                        <span class="avatar-chip" style="${store.getAvatarStyle(student)}">${escapeHTML(getInitials(displayName))}</span>
                        <div style="min-width:0;flex:1;text-align:left;">
                          <div class="t-student-name">${escapeHTML(displayName)}</div>
                          <div class="t-student-sub">
                            No ${escapeHTML(student.number)}
                            ${student.canManagePlusMinus ? ' · Yetkili' : ''}
                            ${attToday === 'present' ? ' · Bugün Geldi' : attToday === 'absent' ? ' · Bugün Yok' : attToday === 'late' ? ' · Geç' : ''}
                          </div>
                        </div>
                        ${
                          pm.hasThreeMinusAlert
                            ? `<span class="badge badge-absent tabular">−${pm.minusAlertCount}</span>`
                            : `<span class="t-chevron">${icons.chevronRight(16)}</span>`
                        }
                      </div>

                      <div class="t-metric-row">
                        <span class="t-metric-pill tone-${attTone}" title="Grup devam oranı">
                          ${icons.calendar(12)} %${att.rate}
                        </span>
                        <span class="t-metric-pill" title="Öğrenilen fiil ve Oxford kelime">
                          ${icons.bookOpen(12)} ${verbStats.mastered}f · ${oxStats.mastered}k
                        </span>
                        <span class="t-metric-pill" title="Toplam çalışma puanı">
                          ${icons.bookmark(12)} ${xpInfo.xp} XP
                        </span>
                        <span class="t-metric-pill tone-${netTone}" title="Net Artı/Eksi">
                          ${pm.net > 0 ? `+${pm.net}` : pm.net}
                        </span>
                      </div>
                    </button>
                  `;
                })
                .join('')}
            </div>`
      }
    </section>
  `;
}
