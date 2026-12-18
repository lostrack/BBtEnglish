import { store, formatShortDateTR, escapeHTML } from '../store.js';
import { icons } from '../icons.js';

export function renderStudentNotesView(studentId, { noteSearch = '', editingNoteId = null, showNewNote = false } = {}) {
  const allNotes = store.getStudentNotes(studentId);
  const q = (noteSearch || '').trim().toLocaleLowerCase('tr');
  const notes = q
    ? allNotes.filter(
        (n) =>
          n.title.toLocaleLowerCase('tr').includes(q) ||
          n.body.toLocaleLowerCase('tr').includes(q)
      )
    : allNotes;

  return `
    <div class="view-toolbar">
      <div class="toolbar-group">
        <div class="search-box">
          ${icons.search(15)}
          <input
            type="search"
            class="search-input"
            placeholder="Notlarımda ara..."
            value="${escapeHTML(noteSearch)}"
            data-note-search
            aria-label="Notlarımda ara"
          />
        </div>
      </div>
      <div class="toolbar-group">
        <button class="btn btn-primary btn-sm" data-toggle-new-note>
          ${showNewNote ? `${icons.x(15)} Kapat` : `${icons.plus(15)} Yeni Not Ekle`}
        </button>
      </div>
    </div>

    ${
      showNewNote
        ? `
      <div class="panel" style="margin-bottom:20px;">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Yeni Çalışma Notu</h2>
            <p class="panel-subtitle">Notların yalnızca sana özeldir; kelime, gramer veya konuşma kalıplarını buraya kaydedebilirsin</p>
          </div>
        </div>
        <form class="panel-body" data-new-note-form style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label class="field-label" for="note-title">Başlık</label>
            <input id="note-title" name="title" class="text-input" required placeholder="Örn: Past Simple & Present Perfect Farkı" />
          </div>
          <div>
            <label class="field-label" for="note-body">Notun</label>
            <textarea id="note-body" name="body" class="text-input" rows="4" required placeholder="Örnek cümleler, telaffuz hatırlatmaları veya ders notlarını yaz..."></textarea>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <label style="display:inline-flex;align-items:center;gap:7px;font-size:var(--text-xs);font-weight:600;color:var(--ink-primary);cursor:pointer;">
              <input type="checkbox" name="pinned" value="1" />
              Üstte sabitle
            </label>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-secondary btn-sm" data-toggle-new-note>Vazgeç</button>
              <button type="submit" class="btn btn-primary btn-sm">Notu Kaydet</button>
            </div>
          </div>
        </form>
      </div>
    `
        : ''
    }

    ${
      notes.length === 0
        ? `
      <div class="panel">
        <div class="empty-state">
          <p class="empty-state-title">${q ? 'Eşleşen not bulunamadı' : 'Henüz kişisel notun yok'}</p>
          <p class="empty-state-desc">Derste öğrendiğin kalıpları veya zorlandığın fiilleri kaydetmek için "Yeni Not Ekle" düğmesini kullanabilirsin.</p>
        </div>
      </div>
    `
        : `
      <div class="notes-grid">
        ${notes
          .map((n) => {
            const isEditing = editingNoteId === n.id;
            if (isEditing) {
              return `
                <article class="panel">
                  <form class="panel-body" data-edit-note-form="${n.id}" style="display:flex;flex-direction:column;gap:10px;">
                    <input name="title" class="text-input" value="${escapeHTML(n.title)}" required />
                    <textarea name="body" class="text-input" rows="5" required>${escapeHTML(n.body)}</textarea>
                    <div style="display:flex;justify-content:flex-end;gap:8px;">
                      <button type="button" class="btn btn-secondary btn-sm" data-cancel-edit-note>Vazgeç</button>
                      <button type="submit" class="btn btn-primary btn-sm">Kaydet</button>
                    </div>
                  </form>
                </article>
              `;
            }
            return `
              <article class="panel note-card">
                <div class="panel-header" style="padding:14px 18px;">
                  <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                    ${n.pinned ? `<span class="status-badge late" style="padding:2px 8px;">${icons.pin(12)}</span>` : ''}
                    <h3 class="panel-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(n.title)}</h3>
                  </div>
                  <div style="display:flex;gap:4px;flex-shrink:0;">
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 8px;" data-toggle-note-pin="${n.id}" title="${n.pinned ? 'Sabitlemeyi kaldır' : 'Sabitle'}">
                      ${icons.pin(14)}
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 8px;" data-start-edit-note="${n.id}" title="Düzenle">
                      ${icons.edit(14)}
                    </button>
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 8px;" data-delete-note="${n.id}" title="Sil">
                      ${icons.trash(14)}
                    </button>
                  </div>
                </div>
                <div class="panel-body" style="padding:16px 18px;">
                  <div style="font-size:var(--text-sm);color:var(--ink-secondary);white-space:pre-line;line-height:1.6;">${escapeHTML(n.body)}</div>
                  <div style="font-size:0.72rem;color:var(--ink-muted);margin-top:12px;">
                    Son güncelleme: ${formatShortDateTR(n.updatedAt)}
                  </div>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `
    }
  `;
}
