import { store, formatShortDateTR, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

export function renderAnnouncementsView({ showNewAnnouncement = false, filterGroup = 'all' }) {
  const announcements = store.getAnnouncements(filterGroup === 'all' ? null : filterGroup);

  return `
    <div class="view-toolbar">
      <div class="toolbar-group">
        <button class="date-chip ${filterGroup === 'all' ? 'is-active' : ''}" data-ann-filter="all">Tümü</button>
        ${store.state.classes
          .map(
            (c) => `
          <button class="date-chip ${filterGroup === c.id ? 'is-active' : ''}" data-ann-filter="${c.id}">
            ${escapeHTML(c.name)}
          </button>
        `
          )
          .join('')}
      </div>
      <div class="toolbar-group">
        <button class="btn btn-primary btn-sm" data-toggle-new-announcement>
          ${showNewAnnouncement ? `${icons.x(15)} Kapat` : `${icons.megaphone(15)} Yeni Duyuru Yayınla`}
        </button>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Duyuru Paneli (${announcements.length})</h2>
          <p class="panel-subtitle">Yayınlanan duyurular hedef gruptaki öğrencilerin Ana Sayfasında anında görünür</p>
        </div>
      </div>

      ${
        showNewAnnouncement
          ? `
        <form class="inline-composer" data-new-announcement-form>
          <div class="form-grid">
            <div>
              <label class="field-label" for="ann-title">Duyuru Başlığı</label>
              <input id="ann-title" name="title" class="text-input" required placeholder="Örn: Bu Hafta Speaking Konusu" />
            </div>
            <div>
              <label class="field-label" for="ann-group">Hedef Grup</label>
              <select id="ann-group" name="classId" class="text-input">
                <option value="all">Tüm Gruplar</option>
                ${store.state.classes
                  .map(
                    (c) => `
                  <option value="${c.id}" ${c.id === store.state.activeClassId ? 'selected' : ''}>
                    ${escapeHTML(c.name)}
                  </option>
                `
                  )
                  .join('')}
              </select>
            </div>
          </div>
          <div style="margin-bottom:12px;">
            <label class="field-label" for="ann-body">Duyuru Metni</label>
            <textarea id="ann-body" name="body" class="text-input" rows="3" required placeholder="Öğrencilere iletmek istediğiniz mesajı yazın..."></textarea>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <label style="display:inline-flex;align-items:center;gap:7px;font-size:var(--text-xs);font-weight:600;color:var(--ink-primary);cursor:pointer;">
              <input type="checkbox" name="pinned" value="1" />
              Üstte sabitle (Önemli duyuru)
            </label>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-secondary btn-sm" data-toggle-new-announcement>Vazgeç</button>
              <button type="submit" class="btn btn-primary btn-sm">Duyuruyu Yayınla</button>
            </div>
          </div>
        </form>
      `
          : ''
      }

      <div class="panel-body-flush">
        ${
          announcements.length === 0
            ? `<div class="empty-state">
                <p class="empty-state-title">Henüz duyuru yok</p>
                <p class="empty-state-desc">Yeni bir duyuru yayınlayarak öğrencilerinizi bilgilendirebilirsiniz.</p>
              </div>`
            : `<div class="list-rows">
                ${announcements
                  .map((a) => {
                    const targetLabel =
                      a.classId === 'all' ? 'Tüm Gruplar' : store.getClassById(a.classId)?.name || a.classId;
                    return `
                      <div class="list-row" style="align-items:flex-start;">
                        <div class="list-row-main" style="flex:1;">
                          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                            ${a.pinned ? `<span class="status-badge late">${icons.pin(12)} Sabit</span>` : ''}
                            <span class="list-row-title">${escapeHTML(a.title)}</span>
                            <span class="group-tag">${escapeHTML(targetLabel)}</span>
                          </div>
                          <div style="font-size:var(--text-sm);color:var(--ink-secondary);line-height:1.55;white-space:pre-line;">${escapeHTML(a.body)}</div>
                          <div style="font-size:0.73rem;color:var(--ink-muted);margin-top:6px;">
                            ${escapeHTML(a.author)} · ${formatShortDateTR(a.date)}
                          </div>
                        </div>
                        <div style="display:flex;gap:6px;flex-shrink:0;">
                          <button type="button" class="btn btn-ghost btn-sm" data-toggle-ann-pin="${a.id}" title="${a.pinned ? 'Sabitlemeyi kaldır' : 'Üstte sabitle'}">
                            ${icons.pin(14)}
                          </button>
                          <button type="button" class="btn btn-ghost btn-sm" data-delete-ann="${a.id}" title="Duyuruyu sil">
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
  `;
}
