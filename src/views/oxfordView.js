import { store, escapeHTML } from '../store.js';
import { icons } from '../icons.js';
import { getAudioRate } from '../audio.js';

let cachedOxfordList = null;
let loadPromise = null;

export async function loadOxford3000() {
  if (cachedOxfordList) return cachedOxfordList;
  if (!loadPromise) {
    loadPromise = fetch('./src/data/oxford3000.json?v=6')
      .then((res) => {
        if (!res.ok) throw new Error('Oxford dataset failed');
        return res.json();
      })
      .then((data) => {
        cachedOxfordList = Array.isArray(data) ? data : [];
        return cachedOxfordList;
      })
      .catch(() => {
        loadPromise = null;
        return [];
      });
  }
  return loadPromise;
}

export function getCachedOxfordList() {
  return cachedOxfordList;
}

export function filterOxfordWords(list, studentId, levelFilter, searchQuery = '') {
  const st = store.getStudentById(studentId);
  const mastery = st?.oxfordMastery || {};
  const q = String(searchQuery || '').trim().toLowerCase();

  return list.filter((item) => {
    const m = mastery[item.w.toLowerCase()]?.status || 'new';
    if (levelFilter === 'review' && m !== 'review') return false;
    if (levelFilter === 'mastered' && m !== 'mastered') return false;
    if (['A1', 'A2', 'B1', 'B2'].includes(levelFilter) && item.l !== levelFilter) return false;
    if (q) {
      const match =
        item.w.toLowerCase().includes(q) ||
        (item.t || '').toLowerCase().includes(q) ||
        (item.d || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });
}

export function buildQuizChoices(targetWord, allWords) {
  const correctLabel = targetWord.t || targetWord.d || targetWord.w;
  const sameLevelPool = allWords.filter(
    (w) => w.w !== targetWord.w && (w.t || w.d) && w.l === targetWord.l
  );
  const pool = sameLevelPool.length >= 12 ? sameLevelPool : allWords.filter((w) => w.w !== targetWord.w && (w.t || w.d));

  // Deterministic pseudo-random shuffle seeded by word characters so choices stay stable across re-renders
  const seed = targetWord.w.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 13);
  const distractors = [];
  const used = new Set([correctLabel.toLowerCase()]);
  for (let i = 0; i < 40 && distractors.length < 3; i++) {
    const idx = (seed + i * 73) % pool.length;
    const cand = pool[idx];
    const lbl = cand.t || cand.d;
    if (lbl && !used.has(lbl.toLowerCase())) {
      used.add(lbl.toLowerCase());
      distractors.push({ word: cand.w, label: lbl, isCorrect: false });
    }
  }
  const options = [{ word: targetWord.w, label: correctLabel, isCorrect: true }, ...distractors];
  // Rotate options based on seed
  const shift = seed % options.length;
  return [...options.slice(shift), ...options.slice(0, shift)];
}

export function renderOxfordStudio(ui) {
  const student = store.getActiveStudent();
  if (!student) return '';

  const ox = ui.oxford;
  const allWords = getCachedOxfordList();
  const stats = store.getStudentOxfordStats(student.id);
  const audioRate = getAudioRate();

  if (!allWords) {
    return `
      <div class="card" style="text-align:center;padding:42px 24px;">
        <div class="text-sm text-muted">Oxford 3000 kelime arşivi yükleniyor...</div>
      </div>
    `;
  }

  const filtered = filterOxfordWords(allWords, student.id, ox.levelFilter, ox.mode === 'list' ? ox.search : '');
  const activeDeck = filtered.length ? filtered : allWords;
  const currentIdx = Math.max(0, Math.min(ox.index, activeDeck.length - 1));
  const current = activeDeck[currentIdx] || allWords[0];
  const currentStatus = student.oxfordMastery?.[current.w.toLowerCase()]?.status || 'new';

  const levelCounts = {
    A1: allWords.filter((w) => w.l === 'A1').length,
    A2: allWords.filter((w) => w.l === 'A2').length,
    B1: allWords.filter((w) => w.l === 'B1').length,
    B2: allWords.filter((w) => w.l === 'B2').length,
  };

  let stageHtml = '';

  if (ox.mode === 'flashcard') {
    stageHtml = `
      <div class="verb-deck-wrap">
        <div class="verb-stage ${ox.anim ? `anim-${ox.anim}` : ''}">
          <div class="verb-stage-top">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="verb-level-tag lvl-${current.l}">CEFR ${current.l}</span>
              ${current.p ? `<span class="stage-group-tag">${escapeHTML(current.p)}</span>` : ''}
              ${currentStatus === 'mastered'
                ? `<span class="badge badge-present">${icons.check(12)} Öğrenildi</span>`
                : currentStatus === 'review'
                  ? `<span class="badge badge-late">Tekrarda</span>`
                  : ''}
            </div>
            <span class="stage-counter tabular">${currentIdx + 1} / ${activeDeck.length}</span>
          </div>

          <div class="oxford-word-hero">
            <div>
              <h2 class="oxford-word-title">${escapeHTML(current.w)}</h2>
              <div class="oxford-meta-line">
                ${current.i ? `<span class="verb-ipa" style="margin:0;font-size:0.9rem;">${escapeHTML(current.i)}</span>` : ''}
              </div>
            </div>
            <div class="study-audio-bar">
              <button type="button" class="audio-btn ${ox.isAudioPlaying ? 'is-playing' : ''}" data-oxford-speak-word="${escapeHTML(current.w)}">
                ${ox.isAudioPlaying ? `<span class="audio-bars"><span></span><span></span><span></span></span>` : icons.volume(16)}
                <span>British Dinle</span>
              </button>
              <button type="button" class="rate-pill ${audioRate === 'normal' ? 'is-active' : ''}" data-set-audio-rate="normal">1.0x</button>
              <button type="button" class="rate-pill ${audioRate === 'slow' ? 'is-active' : ''}" data-set-audio-rate="slow">0.8x Yavaş</button>
            </div>
          </div>

          ${ox.revealed ? `
            ${current.t ? `
              <div class="oxford-meaning-tr">
                <div class="oxford-def-label">Türkçe Karşılığı</div>
                ${escapeHTML(current.t)}
              </div>
            ` : ''}

            ${current.d ? `
              <div class="oxford-def-box">
                <div class="oxford-def-label">İngilizce Açıklama</div>
                <div style="font-size:var(--text-sm);color:var(--ink-primary);line-height:1.55;">${escapeHTML(current.d)}</div>
              </div>
            ` : ''}

            ${current.e ? `
              <div class="verb-example-row" style="margin-top:10px;">
                <div>
                  <div class="verb-example-tense">Örnek Cümle (British Audio)</div>
                  <div class="verb-example-text">“${escapeHTML(current.e)}”</div>
                </div>
                <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(current.e)}" title="Cümleyi British aksanla dinle" aria-label="Cümleyi dinle">
                  ${icons.volume(15)}
                </button>
              </div>
            ` : ''}
          ` : `
            <div class="oxford-def-box" style="text-align:center;padding:24px 18px;margin-top:18px;">
              <div class="text-sm text-muted">Önce anlamını zihninden hatırlamaya çalış, ardından kartı aç.</div>
            </div>
          `}

          <div class="stage-actions">
            ${!ox.revealed ? `
              <button type="button" class="btn-stage-reveal" data-oxford-reveal="1">Anlamını & Örneği Göster</button>
              <button type="button" class="btn-stage-again" data-oxford-next="1">Atla ${icons.chevronRight(15)}</button>
            ` : `
              <button type="button" class="btn-stage-know" data-oxford-mark="mastered" data-word="${escapeHTML(current.w)}">
                ${icons.check(15)} Öğrendim
              </button>
              <button type="button" class="btn-stage-again" data-oxford-mark="review" data-word="${escapeHTML(current.w)}">
                ${icons.refresh(14)} Tekrar Et
              </button>
              <button type="button" class="btn btn-secondary btn-sm" style="margin-left:auto;" data-oxford-save-note="${escapeHTML(current.w)}">
                ${icons.note(14)} Notlarıma Ekle
              </button>
            `}
          </div>
          <div class="stage-kbd-hint">İpucu: Önce “British Dinle” ile telaffuzu duy, sonra anlamını kontrol et.</div>
        </div>
      </div>
    `;
  } else if (ox.mode === 'quiz') {
    const choices = buildQuizChoices(current, allWords);
    const picked = ox.quizPicked;
    stageHtml = `
      <div class="verb-deck-wrap">
        <div class="verb-stage ${ox.anim ? `anim-${ox.anim}` : ''}">
          <div class="verb-stage-top">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="verb-level-tag lvl-${current.l}">CEFR ${current.l}</span>
              ${current.p ? `<span class="stage-group-tag">${escapeHTML(current.p)}</span>` : ''}
              <span class="text-xs text-muted">Anlam Eşleştirme Alıştırması</span>
            </div>
            <span class="stage-counter tabular">${currentIdx + 1} / ${activeDeck.length}</span>
          </div>

          <div class="oxford-word-hero">
            <div>
              <h2 class="oxford-word-title">${escapeHTML(current.w)}</h2>
              ${current.i ? `<div class="verb-ipa">${escapeHTML(current.i)}</div>` : ''}
            </div>
            <button type="button" class="audio-btn ${ox.isAudioPlaying ? 'is-playing' : ''}" data-oxford-speak-word="${escapeHTML(current.w)}">
              ${icons.volume(16)} Dinle
            </button>
          </div>

          <div class="oxford-quiz-grid">
            ${choices
              .map((opt, idx) => {
                let cls = '';
                if (picked !== null) {
                  if (opt.isCorrect) cls = 'is-correct';
                  else if (picked === idx) cls = 'is-wrong';
                }
                return `
                  <button type="button" class="oxford-quiz-opt ${cls}" ${picked !== null ? 'disabled' : ''} data-oxford-quiz-pick="${idx}" data-is-correct="${opt.isCorrect ? '1' : '0'}" data-word="${escapeHTML(current.w)}">
                    ${escapeHTML(opt.label)}
                  </button>
                `;
              })
              .join('')}
          </div>

          ${picked !== null ? `
            <div class="drill-feedback ${ox.quizCorrect ? 'ok' : 'err'}">
              ${ox.quizCorrect ? 'Harika! Doğru anlamı seçtin.' : `Doğru karşılık: <strong>${escapeHTML(current.t || current.d)}</strong>`}
              ${current.e ? `<div style="margin-top:6px;font-weight:400;opacity:0.92;">“${escapeHTML(current.e)}”</div>` : ''}
            </div>
            <div class="stage-actions">
              <button type="button" class="btn-stage-reveal" data-oxford-next="1">Sıradaki Kelime ${icons.chevronRight(15)}</button>
              <button type="button" class="btn btn-secondary btn-sm" data-oxford-save-note="${escapeHTML(current.w)}">
                ${icons.note(14)} Notlarıma Ekle
              </button>
            </div>
          ` : `
            <div class="stage-actions">
              <button type="button" class="btn-stage-again" data-oxford-next="1">Atla ${icons.chevronRight(15)}</button>
            </div>
          `}
        </div>
      </div>
    `;
  } else {
    // Searchable Oxford 3000 Word List (paginated for snappy 60fps rendering)
    const visibleCount = ox.listLimit || 45;
    const slice = filtered.slice(0, visibleCount);
    stageHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Oxford 3000 Kelime Listesi (${filtered.length} kelime)</h3>
            <p class="card-subtitle">Herhangi bir kelimeyi British aksanla dinleyebilir veya kartta detaylı çalışabilirsin.</p>
          </div>
          <div class="search-box">
            ${icons.search(15)}
            <input type="text" placeholder="İngilizce veya Türkçe ara..." value="${escapeHTML(ox.search || '')}" data-oxford-search="1" />
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:44px;">Ses</th>
                <th>Kelime</th>
                <th>Seviye</th>
                <th>Türkçe & Açıklama</th>
                <th>Durum</th>
                <th style="text-align:right;">Çalış</th>
              </tr>
            </thead>
            <tbody>
              ${slice.length === 0
                ? `<tr><td colspan="6" style="text-align:center;padding:28px;" class="text-muted">Aramana uyan kelime bulunamadı.</td></tr>`
                : slice
                    .map((item) => {
                      const stCode = student.oxfordMastery?.[item.w.toLowerCase()]?.status || 'new';
                      const badge =
                        stCode === 'mastered'
                          ? `<span class="badge badge-present">Öğrenildi</span>`
                          : stCode === 'review'
                            ? `<span class="badge badge-late">Tekrarda</span>`
                            : `<span class="badge badge-muted">Yeni</span>`;
                      return `
                        <tr>
                          <td>
                            <button type="button" class="mini-speak-btn" data-oxford-speak-word="${escapeHTML(item.w)}" title="${escapeHTML(item.w)} dinle" aria-label="${escapeHTML(item.w)} dinle">
                              ${icons.volume(14)}
                            </button>
                          </td>
                          <td>
                            <div style="font-weight:700;color:var(--ink-primary);">${escapeHTML(item.w)} <span class="text-xs text-muted" style="font-weight:500;">${escapeHTML(item.p || '')}</span></div>
                            ${item.i ? `<div class="verb-ipa" style="margin:0;">${escapeHTML(item.i)}</div>` : ''}
                          </td>
                          <td><span class="verb-level-tag lvl-${item.l}">${item.l}</span></td>
                          <td>
                            <div style="font-weight:600;color:var(--ink-primary);font-size:var(--text-sm);">${escapeHTML(item.t || '—')}</div>
                            ${item.d ? `<div class="text-xs text-muted" style="max-width:340px;white-space:normal;line-height:1.4;">${escapeHTML(item.d)}</div>` : ''}
                          </td>
                          <td>${badge}</td>
                          <td style="text-align:right;">
                            <button type="button" class="btn btn-secondary btn-xs" data-oxford-jump="${escapeHTML(item.w)}">Kartta Aç</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')}
            </tbody>
          </table>
        </div>
        ${filtered.length > visibleCount ? `
          <div style="text-align:center;margin-top:16px;">
            <button type="button" class="btn btn-secondary" data-oxford-more="1">
              Daha Fazla Göster (${filtered.length - visibleCount} kelime kaldı)
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }

  return `
    <div class="oxford-header-bar">
      <div>
        <h2 style="margin:0;font-size:1.25rem;font-weight:700;color:var(--ink-primary);">Oxford 3000 Kelime Stüdyosu</h2>
        <p class="text-xs text-muted" style="margin:3px 0 0;">
          Toplam ${allWords.length} temel İngilizce kelime · Öğrenilen: <strong>${stats.mastered}</strong> · Tekrarda: <strong>${stats.review}</strong>
        </p>
      </div>
      <div class="mode-tabs" role="tablist">
        <button type="button" class="mode-tab ${ox.mode === 'flashcard' ? 'is-active' : ''}" data-oxford-mode="flashcard">${icons.layers(14)} Kelime Kartı</button>
        <button type="button" class="mode-tab ${ox.mode === 'quiz' ? 'is-active' : ''}" data-oxford-mode="quiz">${icons.check(14)} Alıştırma</button>
        <button type="button" class="mode-tab ${ox.mode === 'list' ? 'is-active' : ''}" data-oxford-mode="list">${icons.list(14)} Tüm Liste</button>
      </div>
    </div>

    <div class="pill-filters" style="margin-bottom:16px;">
      <button type="button" class="pill-filter ${ox.levelFilter === 'all' ? 'is-active' : ''}" data-oxford-level="all">Tümü (${allWords.length})</button>
      <button type="button" class="pill-filter ${ox.levelFilter === 'A1' ? 'is-active' : ''}" data-oxford-level="A1">A1 (${levelCounts.A1})</button>
      <button type="button" class="pill-filter ${ox.levelFilter === 'A2' ? 'is-active' : ''}" data-oxford-level="A2">A2 (${levelCounts.A2})</button>
      <button type="button" class="pill-filter ${ox.levelFilter === 'B1' ? 'is-active' : ''}" data-oxford-level="B1">B1 (${levelCounts.B1})</button>
      <button type="button" class="pill-filter ${ox.levelFilter === 'B2' ? 'is-active' : ''}" data-oxford-level="B2">B2 (${levelCounts.B2})</button>
      <button type="button" class="pill-filter ${ox.levelFilter === 'review' ? 'is-active' : ''}" data-oxford-level="review">Tekrar (${stats.review})</button>
      <button type="button" class="pill-filter ${ox.levelFilter === 'mastered' ? 'is-active' : ''}" data-oxford-level="mastered">Öğrendiklerim (${stats.mastered})</button>
    </div>

    ${stageHtml}
  `;
}
