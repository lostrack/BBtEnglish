import { store, formatDateTR, getInitials, escapeHTML } from '../store.js';
import { icons } from '../icons.js';
import { getDateOffset } from '../data/seed.js';

const STATUS_META = {
  present: { label: 'Geldi', cls: 'present' },
  late: { label: 'Geç', cls: 'late' },
  absent: { label: 'Gelmedi', cls: 'absent' },
  excused: { label: 'İzinli', cls: 'excused' },
};

export function renderDelegateLateView({ studentId, classId, allowedGroups }) {
  const activeGroup = store.getClassById(classId) || allowedGroups[0];
  if (!activeGroup) return '';
  const today = store.state.selectedDate || getDateOffset(0);
  const classmates = store.getClassStudents(activeGroup.id);
  const dayRec = store.getAttendanceForDate(activeGroup.id, today);

  return `
    ${
      allowedGroups.length > 1
        ? `<div class="view-toolbar">
            <div class="segmented" role="group" aria-label="Grup seçimi">
              ${allowedGroups
                .map(
                  (g) => `
                <button class="seg-btn ${g.id === activeGroup.id ? 'is-active' : ''}" data-delegate-group="${g.id}">
                  ${escapeHTML(g.name)}
                </button>
              `
                )
                .join('')}
            </div>
          </div>`
        : ''
    }

    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${escapeHTML(activeGroup.name)} · Geç Gelenleri İşaretle</h2>
          <p class="panel-subtitle">${formatDateTR(today)} · Yetkili öğrenci olarak geç gelen arkadaşlarını işaretleyebilirsin (kendi durumun ve Geldi olanlar kilitlidir)</p>
        </div>
      </div>

      <div class="panel-body-flush">
        <div class="list-rows">
          ${classmates
            .map((s) => {
              const displayName = store.getStudentDisplayName(s);
              const rec = dayRec[s.id];
              const st = rec?.status || null;
              const isSelf = s.id === studentId;
              const isAlreadyPresent = st === 'present';
              const isAlreadyLate = st === 'late';
              const meta = st ? STATUS_META[st] : null;

              return `
                <div class="list-row">
                  <div style="display:flex;align-items:center;gap:11px;min-width:0;">
                    <span class="avatar-chip" style="${store.getAvatarStyle(s)}">${escapeHTML(getInitials(displayName))}</span>
                    <div class="list-row-main">
                      <div class="list-row-title">${escapeHTML(displayName)} ${isSelf ? '<span class="group-tag">Sen</span>' : ''}</div>
                      <div class="list-row-sub">
                        No ${escapeHTML(s.number)}${rec?.note ? ` · ${escapeHTML(rec.note)}` : ''}
                      </div>
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                    ${
                      meta
                        ? `<span class="status-badge ${meta.cls}">${meta.label}</span>`
                        : `<span class="status-badge navy">Bekliyor</span>`
                    }
                    ${
                      !isSelf && !isAlreadyPresent && !isAlreadyLate
                        ? `<button
                            type="button"
                            class="btn btn-secondary btn-sm"
                            data-delegate-mark-late="${s.id}"
                            data-delegate-class="${activeGroup.id}"
                          >${icons.clock(14)} Geç Geldi</button>`
                        : ''
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    </div>
  `;
}
