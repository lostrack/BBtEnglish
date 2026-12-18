import { store, formatDateTR, formatShortDateTR, getInitials, escapeHTML } from '../store.js';
import { icons } from '../icons.js';
import { renderQrSvg } from '../security/qrSvg.js';
import { WINDOW_SECONDS, buildAttendanceQrUrl } from '../security/attendanceCrypto.js';

const STATUS_META = {
  present: { label: 'Geldi', short: 'G' },
  late: { label: 'Geç', short: 'Gç' },
  absent: { label: 'Gelmedi', short: 'Y' },
  excused: { label: 'İzinli', short: 'İ' },
};

export function renderAttendanceView({ searchQuery = '', attMode = 'daily', liveQr = null }) {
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
  const activeSession = store.getActiveLiveSession();

  const counts = { present: 0, late: 0, absent: 0, excused: 0, unmarked: 0 };
  allStudents.forEach((s) => {
    const st = dayRec[s.id]?.status;
    if (st && counts[st] !== undefined) counts[st]++;
    else counts.unmarked++;
  });

  return `
    ${activeSession ? renderLiveQrBoard(activeSession, liveQr) : ''}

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
          !activeSession
            ? `<button class="btn btn-primary btn-sm" data-start-live-att="rolling15">
                ${icons.qr(15)} Tahtaya Yansıt (25 sn QR)
              </button>`
            : `<button class="btn btn-secondary btn-sm" data-close-live-att="keep">
                ${icons.x(15)} Canlı QR’ı Kapat
              </button>`
        }
        ${
          attMode === 'daily'
            ? `<button class="btn btn-secondary btn-sm" data-mark-all-present>
                ${icons.check(15)} Herkesi Geldi İşaretle
              </button>`
            : ''
        }
        <button class="btn btn-ghost btn-sm" data-export-attendance>
          ${icons.download(15)} CSV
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

function renderLiveQrBoard(session, liveQr) {
  const grp = store.getClassById(session.classId);
  const totalInGroup = store.getClassStudents(session.classId).length;
  const code6 = liveQr?.code6 || '000000';
  const secLeft = liveQr?.secondsLeft ?? WINDOW_SECONDS;
  const formattedCode = `${code6.slice(0, 3)} ${code6.slice(3)}`;
  const qrUrl = buildAttendanceQrUrl(session.id, code6);
  const qrSvg = renderQrSvg(qrUrl, { sizePx: 210, fg: '#091529', bg: '#FFFFFF' });
  const r = 24;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - secLeft / WINDOW_SECONDS);

  return `
    <section class="live-qr-board" aria-label="Tahta canlı QR yoklama ekranı">
      ${icons.motifRings()}
      <div class="live-qr-left">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <span class="stage-group-tag">${escapeHTML(grp?.name || session.classId)} · Canlı Yoklama</span>
          <span class="live-pulse-badge"><span class="live-dot"></span> ${
            session.mode === 'quick15' ? '25 sn Hızlı Kapanış' : '25 sn Dönen Güvenli Kod'
          }</span>
        </div>

        <h2 style="margin:0;font-size:1.38rem;font-weight:700;color:#FFFFFF;letter-spacing:-0.02em;">
          Kamerayla QR’ı Okut veya 6 Haneli Kodu Gir
        </h2>
        <p style="margin:5px 0 18px;font-size:var(--text-xs);color:#B7CCE6;max-width:48ch;">
          QR her açıldığında sıfırdan 25 saniye sayar, her 25 saniyede bir yenilenir ve her cihaz aynı derste yalnızca 1 öğrenci için kullanılabilir.
        </p>

        <div class="live-qr-code-strip">
          <div>
            <div style="font-size:0.72rem;color:#A9C0DE;margin-bottom:2px;">Anlık 6 Haneli Kod</div>
            <div class="live-code-digits tabular" data-live-code-display>${escapeHTML(formattedCode)}</div>
          </div>

          <div class="countdown-pill" title="Kod yenilenme süresi">
            <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true">
              <circle cx="29" cy="29" r="${r}" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="4.5"/>
              <circle cx="29" cy="29" r="${r}" fill="none" stroke="#F3D185" stroke-width="4.5" stroke-linecap="round"
                stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
                style="transform:rotate(-90deg);transform-origin:50% 50%;transition:stroke-dashoffset 280ms linear;"
              />
              <text x="29" y="34" text-anchor="middle" fill="#FFFFFF" font-family="Poppins,sans-serif" font-size="14" font-weight="700" class="tabular">${secLeft}s</text>
            </svg>
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;">
          <button type="button" class="btn-stage-reveal" data-close-live-att="mark-absent">
            Yoklamayı Kapat (Kalanlar Gelmedi)
          </button>
          <button type="button" class="btn-stage-again" data-close-live-att="keep">
            Sadece Kapat
          </button>
          ${
            session.mode === 'rolling15'
              ? `<button type="button" class="btn-stage-again" data-start-live-att="quick15" title="25 saniye sonra otomatik kapanır">
                  25 sn Tek Atım Başlat
                </button>`
              : ''
          }
        </div>
      </div>

      <div class="live-qr-right">
        <div class="qr-frame" data-live-qr-frame>
          ${qrSvg}
        </div>
        <div class="live-feed-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span style="font-size:var(--text-xs);font-weight:600;color:#DCE8F7;">Canlı Onaylar</span>
            <span class="stage-counter">${session.checkIns.length} / ${totalInGroup} kişi</span>
          </div>
          ${
            session.checkIns.length === 0
              ? `<div style="font-size:0.74rem;color:#9FB6D4;">Öğrenciler okuttukça isimleri anlık burada görünür...</div>`
              : `<div style="display:flex;flex-direction:column;gap:5px;max-height:110px;overflow-y:auto;">
                  ${session.checkIns
                    .map(
                      (c) => `
                    <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:#E8F1FC;">
                      <span>${escapeHTML(c.studentName)}</span>
                      <span class="tabular" style="color:#4CD49E;font-weight:600;">${escapeHTML(c.time)}</span>
                    </div>
                  `
                    )
                    .join('')}
                </div>`
          }
        </div>
      </div>
    </section>
  `;
}

function renderDailyLedger({ activeClass, selectedDate, students, dayRec, counts }) {
  return `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${escapeHTML(activeClass.name)} · ${escapeHTML(formatDateTR(selectedDate))}</h2>
          <p class="panel-subtitle">QR onayları ve yetkili öğrencinin işaretlediği geç kayıtları otomatik olarak not sütununa işlenir</p>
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
        <table class="ledger-table responsive-table">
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
                          <td data-label="No" class="tabular" style="color:var(--ink-muted);font-weight:600;">${escapeHTML(s.number)}</td>
                          <td data-label="Öğrenci">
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
                                  ? `<div style="display:flex;gap:5px;flex-wrap:wrap;padding-left:46px;">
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
                          <td data-label="Durum">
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
                          <td data-label="Not">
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
                          <td data-label="Devam" style="text-align:right;">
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
