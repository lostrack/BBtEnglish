import { store, formatDateTR, formatShortDateTR, getInitials, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

const STATUS_META = {
  present: { label: 'Geldi', short: 'G' },
  late: { label: 'Geç', short: 'Gç' },
  absent: { label: 'Gelmedi', short: 'Y' },
  excused: { label: 'İzinli', short: 'İ' },
};

export function renderAttendanceView({ searchQuery = '', attMode = 'daily' }) {
  const activeClass = store.getActiveClass();
  const selectedDate = store.state.selectedDate;
  const allStudents = store.getClassStudents(activeClass.id);
  const q = searchQuery.trim().toLocaleLowerCase('tr');
  const students = q
    ? allStudents.filter(
        (s) =>
          store.getStudentDisplayName(s).toLocaleLowerCase('tr').includes(q) ||
          String(s.number).includes(q)
      )
    : allStudents;

  const dates = store.getRecordedDatesForClass(activeClass.id);
  const dayRec = store.getAttendanceForDate(activeClass.id, selectedDate);

  const counts = { present: 0, late: 0, absent: 0, excused: 0, unmarked: 0 };
  allStudents.forEach((s) => {
    const st = dayRec[s.id]?.status;
    if (st && counts[st] !== undefined) counts[st]++;
    else counts.unmarked++;
  });

  return `
    <div class="view-toolbar">
      <div class="toolbar-group">
        <div class="segmented" role="tablist" aria-label="Yoklama görünümü">
          <button class="seg-btn ${attMode === 'daily' ? 'is-active' : ''}" data-att-mode="daily">Günlük Yoklama</button>
          <button class="seg-btn ${attMode === 'matrix' ? 'is-active' : ''}" data-att-mode="matrix">Dönem Çizelgesi</button>
        </div>

        ${
          attMode === 'daily'
            ? `<div class="toolbar-group">
                ${dates
                  .slice(0, 4)
                  .map(
                    (d) => `
                  <button class="date-chip ${d === selectedDate ? 'is-active' : ''}" data-select-date="${d}">
                    ${escapeHTML(formatShortDateTR(d))}
                  </button>
                `
                  )
                  .join('')}
                <input type="date" class="date-input" value="${escapeHTML(selectedDate)}" data-pick-date aria-label="Tarih seçin" />
              </div>`
            : ''
        }
      </div>

      <div class="toolbar-group">
        ${
          attMode === 'daily'
            ? `<button class="btn btn-primary btn-sm" data-mark-all-present>
                ${icons.check(15)} Herkesi Geldi İşaretle
              </button>`
            : ''
        }
        <button class="btn btn-secondary btn-sm" data-export-attendance>
          ${icons.download(15)} CSV İndir
        </button>
      </div>
    </div>

    ${
      attMode === 'daily'
        ? renderDailyLedger({ activeClass, selectedDate, students, dayRec, counts })
        : renderMatrixLedger({ activeClass, students, dates })
    }
  `;
}

function renderDailyLedger({ activeClass, selectedDate, students, dayRec, counts }) {
  return `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${escapeHTML(activeClass.name)} · ${escapeHTML(formatDateTR(selectedDate))}</h2>
          <p class="panel-subtitle">Birden fazla gruba kayıtlı öğrenciler her grubun yoklamasında ayrı tutulur; aynı gün başka gruba katıldılarsa bilgi etiketi görünür</p>
        </div>
        <div class="toolbar-group">
          <span class="status-badge present tabular">${counts.present} Geldi</span>
          <span class="status-badge late tabular">${counts.late} Geç</span>
          <span class="status-badge absent tabular">${counts.absent} Gelmedi</span>
          ${counts.excused > 0 ? `<span class="status-badge excused tabular">${counts.excused} İzinli</span>` : ''}
          ${counts.unmarked > 0 ? `<span class="status-badge navy tabular">${counts.unmarked} Bekliyor</span>` : ''}
        </div>
      </div>

      <div class="table-wrap">
        <table class="ledger-table">
          <thead>
            <tr>
              <th style="width:66px;">No</th>
              <th>Öğrenci & Grup Hakkı</th>
              <th>Bu Dersin Yoklaması</th>
              <th>Ders Notu</th>
              <th style="text-align:right;">Grup Devamı</th>
            </tr>
          </thead>
          <tbody>
            ${
              students.length === 0
                ? `<tr><td colspan="5" class="empty-state">Bu grupta aramanızla eşleşen öğrenci bulunamadı.</td></tr>`
                : students
                    .map((s) => {
                      const displayName = store.getStudentDisplayName(s);
                      const entry = dayRec[s.id] || { status: null, note: '' };
                      const groupStats = store.getStudentAttendanceStats(s.id, activeClass.id);
                      const otherGroups = store
                        .getStudentGroups(s.id)
                        .filter((g) => g.id !== activeClass.id);
                      const otherToday = store.getOtherGroupAttendanceOnDate(s.id, activeClass.id, selectedDate);

                      return `
                        <tr>
                          <td class="tabular" style="color:var(--ink-muted);font-weight:600;">${escapeHTML(s.number)}</td>
                          <td>
                            <div style="display:flex;flex-direction:column;gap:4px;">
                              <button class="student-cell-btn" data-open-student="${s.id}">
                                <span class="avatar-chip" style="${store.getAvatarStyle(s)}">${escapeHTML(getInitials(displayName))}</span>
                                <span>
                                  <span class="student-name">${escapeHTML(displayName)}</span>
                                  <span class="student-num">
                                    ${otherGroups.length > 0 ? `Ayrıca: ${escapeHTML(otherGroups.map((g) => g.name).join(', '))}` : escapeHTML(activeClass.name)}
                                  </span>
                                </span>
                              </button>
                              ${
                                otherToday.length > 0
                                  ? `<div style="display:flex;gap:5px;flex-wrap:wrap;padding-left:42px;">
                                      ${otherToday
                                        .map(
                                          (h) => `
                                        <span class="group-tag group-tag-cross">
                                          Aynı gün ${escapeHTML(h.groupName)}: ${escapeHTML(STATUS_META[h.status]?.label || h.status)}
                                        </span>
                                      `
                                        )
                                        .join('')}
                                    </div>`
                                  : ''
                              }
                            </div>
                          </td>
                          <td>
                            <div class="att-group" role="group" aria-label="${escapeHTML(displayName)} yoklama durumu">
                              ${['present', 'late', 'absent', 'excused']
                                .map(
                                  (st) => `
                                <button
                                  type="button"
                                  class="att-btn ${entry.status === st ? `is-${st}` : ''}"
                                  data-att-class="${activeClass.id}"
                                  data-att-student="${s.id}"
                                  data-att-status="${st}"
                                >${STATUS_META[st].label}</button>
                              `
                                )
                                .join('')}
                            </div>
                          </td>
                          <td>
                            <input
                              type="text"
                              class="inline-note-input"
                              placeholder="Not ekle..."
                              value="${escapeHTML(entry.note || '')}"
                              data-att-note="${s.id}"
                              data-att-class="${activeClass.id}"
                              aria-label="${escapeHTML(displayName)} için ders notu"
                            />
                          </td>
                          <td style="text-align:right;">
                            <span class="tabular" style="font-weight:700;color:${
                              groupStats.rate >= 90 ? 'var(--present)' : groupStats.rate >= 75 ? 'var(--ink-primary)' : 'var(--absent)'
                            };">%${groupStats.rate}</span>
                            <div style="font-size:0.72rem;color:var(--ink-muted);" class="tabular">${groupStats.present + groupStats.late}/${groupStats.total} ders</div>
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

function renderMatrixLedger({ activeClass, students, dates }) {
  const displayDates = [...dates].reverse().slice(-8);
  return `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${escapeHTML(activeClass.name)} · Dönem Yoklama Çizelgesi</h2>
          <p class="panel-subtitle">G: Geldi · Gç: Geç · Y: Gelmedi · İ: İzinli — yalnızca ${escapeHTML(activeClass.name)} oturumları</p>
        </div>
      </div>

      <div class="table-wrap">
        <table class="ledger-table">
          <thead>
            <tr>
              <th>Öğrenci</th>
              ${displayDates
                .map(
                  (d) => `
                <th style="text-align:center;">
                  <button class="btn btn-ghost btn-sm" style="padding:3px 6px;" data-jump-date="${d}">
                    ${escapeHTML(formatShortDateTR(d))}
                  </button>
                </th>
              `
                )
                .join('')}
              <th style="text-align:right;">Devam</th>
            </tr>
          </thead>
          <tbody>
            ${students
              .map((s) => {
                const displayName = store.getStudentDisplayName(s);
                const stats = store.getStudentAttendanceStats(s.id, activeClass.id);
                return `
                  <tr>
                    <td>
                      <button class="student-cell-btn" data-open-student="${s.id}">
                        <span class="student-name">${escapeHTML(displayName)}</span>
                        <span class="student-num">No ${escapeHTML(s.number)}</span>
                      </button>
                    </td>
                    ${displayDates
                      .map((d) => {
                        const rec = store.getAttendanceForDate(activeClass.id, d)[s.id];
                        const st = rec?.status;
                        return `
                          <td style="text-align:center;" title="${escapeHTML(rec?.note || (st ? STATUS_META[st].label : 'Kayıt yok'))}">
                            <span class="matrix-badge ${st || 'empty'}">${st ? STATUS_META[st].short : '—'}</span>
                          </td>
                        `;
                      })
                      .join('')}
                    <td style="text-align:right;">
                      <span class="tabular" style="font-weight:700;color:${
                        stats.rate >= 90 ? 'var(--present)' : stats.rate >= 75 ? 'var(--ink-primary)' : 'var(--absent)'
                      };">%${stats.rate}</span>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
