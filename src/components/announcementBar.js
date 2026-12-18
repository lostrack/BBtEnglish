import { store, formatDateTR, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

export function renderAnnouncementBar(ui) {
  const isTeacher = store.state.role === 'teacher';
  const student = isTeacher ? null : store.getActiveStudent();
  const list = isTeacher
    ? store.getAnnouncements('all')
    : store.getStudentAnnouncements(student?.id);

  const pillsHtml =
    list.length === 0
      ? `<span class="ann-pill-meta" style="padding:4px 8px;">Şu an aktif duyuru yok.</span>`
      : list
          .map((a) => {
            const grp = a.classId === 'all' ? 'Genel' : store.getClassById(a.classId)?.name || '';
            return `
              <button type="button" class="ann-pill ${a.pinned ? 'is-pinned' : ''}" data-open-announcement="${a.id}" title="${escapeHTML(a.title)}">
                ${a.pinned ? `<span style="color:var(--late);display:inline-flex;">${icons.pin(13)}</span>` : ''}
                <span class="ann-pill-title">${escapeHTML(a.title)}</span>
                <span class="ann-pill-meta">· ${escapeHTML(grp)}</span>
              </button>
            `;
          })
          .join('');

  return `
    <div class="announcement-strip" role="region" aria-label="Duyurular">
      <div class="ann-strip-label">
        ${icons.megaphone(14)}
        <span>Duyurular</span>
      </div>
      <div class="ann-strip-track" id="ann-strip-track">
        ${pillsHtml}
      </div>
      <div class="ann-strip-controls">
        ${list.length > 2 ? `
          <button type="button" class="ann-scroll-btn" data-ann-scroll="-240" aria-label="Sola kaydır">${icons.chevronLeft(15)}</button>
          <button type="button" class="ann-scroll-btn" data-ann-scroll="240" aria-label="Sağa kaydır">${icons.chevronRight(15)}</button>
        ` : ''}
        ${isTeacher ? `
          <button type="button" class="btn btn-primary btn-xs" data-open-new-ann="1">${icons.plus(13)} Duyuru</button>
        ` : ''}
      </div>
    </div>
  `;
}

export function renderAnnouncementModals(ui) {
  const isTeacher = store.state.role === 'teacher';

  if (ui.openAnnouncementId) {
    const ann = (store.state.announcements || []).find((a) => a.id === ui.openAnnouncementId);
    if (!ann) return '';
    const grp = ann.classId === 'all' ? 'Tüm Gruplar' : store.getClassById(ann.classId)?.name || '';
    return `
      <div class="modal-backdrop" data-close-ann-modal="1">
        <div class="modal" style="max-width:520px;" onclick="event.stopPropagation()">
          <div class="modal-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              ${ann.pinned ? `<span class="badge badge-late">${icons.pin(12)} Sabitli</span>` : ''}
              <span class="group-tag">${escapeHTML(grp)}</span>
              <span class="text-xs text-muted">${escapeHTML(formatDateTR(ann.date))}</span>
            </div>
            <button type="button" class="icon-btn" data-close-ann-modal="1" aria-label="Kapat">${icons.x(17)}</button>
          </div>
          <div class="modal-body">
            <h3 style="margin:0 0 10px;font-size:1.12rem;font-weight:700;color:var(--ink-primary);">${escapeHTML(ann.title)}</h3>
            <p style="margin:0;font-size:0.92rem;color:var(--ink-secondary);line-height:1.65;white-space:pre-wrap;">${escapeHTML(ann.body)}</p>
            <div class="text-xs text-muted" style="margin-top:14px;">Paylaşan: <strong>${escapeHTML(ann.author || store.state.teacherName)}</strong></div>
            ${isTeacher ? `
              <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border);display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
                <button type="button" class="btn btn-secondary btn-sm" data-toggle-pin-ann="${ann.id}">
                  ${icons.pin(14)} ${ann.pinned ? 'Sabitlemeyi Kaldır' : 'Başa Sabitle'}
                </button>
                <button type="button" class="btn btn-ghost btn-sm" style="color:var(--absent);" data-delete-ann="${ann.id}">
                  ${icons.trash(14)} Duyuruyu Sil
                </button>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  if (ui.showNewAnnouncement && isTeacher) {
    const classOpts = [
      `<option value="all">Tüm Gruplar</option>`,
      ...store.state.classes.map(
        (c) => `<option value="${c.id}" ${c.id === store.state.activeClassId ? 'selected' : ''}>${escapeHTML(c.name)}</option>`
      ),
    ].join('');

    return `
      <div class="modal-backdrop" data-close-ann-modal="1">
        <div class="modal" style="max-width:520px;" onclick="event.stopPropagation()">
          <div class="modal-head">
            <h3 class="modal-title">${icons.megaphone(18)} Yeni Duyuru Yayınla</h3>
            <button type="button" class="icon-btn" data-close-ann-modal="1" aria-label="Kapat">${icons.x(17)}</button>
          </div>
          <form class="modal-body" id="new-announcement-form">
            <div class="form-row">
              <div class="field">
                <label class="field-label" for="ann-group">Hedef Grup</label>
                <select id="ann-group" name="classId" class="select">${classOpts}</select>
              </div>
              <div class="field">
                <label class="field-label" for="ann-title">Duyuru Başlığı</label>
                <input id="ann-title" name="title" class="input" required placeholder="Örn: Pazar dersi saat değişikliği" />
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="ann-body">İçerik</label>
              <textarea id="ann-body" name="body" class="textarea" rows="3" required placeholder="Öğrencilerin göreceği net duyuru metni..."></textarea>
            </div>
            <label style="display:inline-flex;align-items:center;gap:8px;font-size:var(--text-sm);cursor:pointer;margin-bottom:14px;">
              <input type="checkbox" name="pinned" /> Duyuru şeridinin başına sabitle
            </label>
            <div class="modal-actions">
              <button type="button" class="btn btn-secondary" data-close-ann-modal="1">Vazgeç</button>
              <button type="submit" class="btn btn-primary">${icons.check(15)} Yayınla</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  return '';
}
