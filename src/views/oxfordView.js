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
  const pool =
    sameLevelPool.length >= 12
      ? sameLevelPool
      : allWords.filter((w) => w.w !== targetWord.w && (w.t || w.d));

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
        <div class="text-sm text-muted">Oxford 3000 kelimeleri yükleniyor...</div>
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
      <div class="study-focused-wrap">
        <div class="verb-stage ${ox.anim ? `anim-${ox.anim}` : ''}">
          <div class="verb-stage-top">
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
              <span class="verb-level-tag lvl-${current.l}">${current.l}</span>
              ${current.p ? `<span class="stage-group-tag">${escapeHTML(current.p)}</span>` : ''}
              ${
                currentStatus === 'mastered'
                  ? `<span class="badge badge-present">${icons.check(12)} Öğrenildi</span>`
                  : currentStatus === 'review'
                    ? `<span class="badge badge-late">Tekrarda</span>`
                    : ''
              }
            </div>
            <span class="stage-counter tabular">${currentIdx + 1} / ${activeDeck.length}</span>
          </div>

          <div class="oxford-word-hero">
            <div>
              <h2 class="oxford-word-title">${escapeHTML(current.w)}</h2>
              ${current.i ? `<div class="verb-ipa" style="margin-top:4px;font-size:0.88rem;">${escapeHTML(current.i)}</div>` : ''}
            </div>
            <div class="study-audio-bar">
              <button type="button" class="audio-btn ${ox.isAudioPlaying ? 'is-playing' : ''}" data-oxford-speak-word="${escapeHTML(current.w)}">
                ${ox.isAudioPlaying ? `<span class="audio-bars"><span></span><span></span><span></span></span>` : icons.volume(15)}
                <span>Dinle</span>
              </button>
              <button type="button" class="rate-pill ${audioRate === 'slow' ? 'is-active' : ''}" data-set-audio-rate="${audioRate === 'slow' ? 'normal' : 'slow'}">
                ${audioRate === 'slow' ? '0.8x Yavaş' : '1.0x'}
              </button>
            </div>
          </div>

          ${
            ox.revealed
              ? `
            ${current.t ? `
              <div class="oxford-meaning-tr">
                <div class="oxford-def-label">Türkçe</div>
                ${escapeHTML(current.t)}
              </div>
            ` : ''}

            ${current.d ? `
              <div class="oxford-def-box">
                <div class="oxford-def-label">İngilizce Tanım</div>
                <div style="font-size:var(--text-sm);color:var(--ink-primary);line-height:1.58;">${escapeHTML(current.d)}</div>
              </div>
            ` : ''}

            ${current.e ? `
              <div class="verb-example-row" style="margin-top:10px;">
                <div>
                  <div class="verb-example-tense">Örnek Cümle</div>
                  <div class="verb-example-text">“${escapeHTML(current.e)}”</div>
                </div>
                <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(current.e)}" aria-label="Cümleyi dinle">
                  ${icons.volume(15)}
                </button>
              </div>
            ` : ''}
          `
              : `
            <div class="oxford-def-box" style="text-align:center;padding:24px 16px;margin-top:16px;">
              <div class="text-sm text-muted">Anlamını zihninden tahmin et, ardından kartı aç.</div>
            </div>
          `
          }

          <div class="stage-actions-clean">
            ${
              !ox.revealed
                ? `<button type="button" class="btn-stage-reveal" style="flex:1;" data-oxford-reveal="1">Anlamını Göster</button>
                   <button type="button" class="btn-stage-again" data-oxford-next="1">Atla ${icons.chevronRight(15)}</button>`
                : `
                  <button type="button" class="btn-stage-know" style="flex:1;justify-content:center;" data-oxford-mark="mastered" data-word="${escapeHTML(current.w)}">
                    ${icons.check(15)} Öğrendim (+10 XP)
                  </button>
                  <button type="button" class="btn-stage-again" style="flex:1;justify-content:center;" data-oxford-mark="review" data-word="${escapeHTML(current.w)}">
                    ${icons.refresh(14)} Tekrar Et
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" data-oxford-save-note="${escapeHTML(current.w)}" title="Notlarıma Ekle">
                    ${icons.note(14)}
                  </button>
                `
            }
          </div>
        </div>
      </div>
    `;
  } else if (ox.mode === 'quiz') {
    const choices = buildQuizChoices(current, allWords);
    const picked = ox.quizPicked;
    stageHtml = `
      <div class="study-focused-wrap">
        <div class="verb-stage ${ox.anim ? `anim-${ox.anim}` : ''}">
          <div class="verb-stage-top">
            <div style="display:flex;align-items:center;gap:7px;">
              <span class="verb-level-tag lvl-${current.l}">${current.l}</span>
              ${current.p ? `<span class="stage-group-tag">${escapeHTML(current.p)}</span>` : ''}
            </div>
            <span class="stage-counter tabular">${currentIdx + 1} / ${activeDeck.length}</span>
          </div>

          <div class="oxford-word-hero">
            <div>
              <h2 class="oxford-word-title">${escapeHTML(current.w)}</h2>
              ${current.i ? `<div class="verb-ipa">${escapeHTML(current.i)}</div>` : ''}
            </div>
            <button type="button" class="audio-btn ${ox.isAudioPlaying ? 'is-playing' : ''}" data-oxford-speak-word="${escapeHTML(current.w)}">
              ${icons.volume(15)} Dinle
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

          ${
            picked !== null
              ? `
            <div class="drill-feedback ${ox.quizCorrect ? 'ok' : 'err'}">
              ${ox.quizCorrect ? 'Doğru! (+10 XP)' : `Doğru anlam: <strong>${escapeHTML(current.t || current.d)}</strong>`}
              ${current.e ? `<div style="margin-top:6px;font-weight:400;">“${escapeHTML(current.e)}”</div>` : ''}
            </div>
            <div class="stage-actions-clean">
              <button type="button" class="btn-stage-reveal" style="flex:1;" data-oxford-next="1">Sıradaki Kelime ${icons.chevronRight(15)}</button>
              <button type="button" class="btn btn-secondary btn-sm" data-oxford-save-note="${escapeHTML(current.w)}" title="Notlarıma Ekle">${icons.note(14)}</button>
            </div>
          `
              : `
            <div class="stage-actions-clean">
              <button type="button" class="btn-stage-again" style="margin-left:auto;" data-oxford-next="1">Atla ${icons.chevronRight(15)}</button>
            </div>
          `
          }
        </div>
      </div>
    `;
  } else {
    // Clean card-based word list (zero cramped multi-column table on mobile!)
    const visibleCount = ox.listLimit || 40;
    const slice = filtered.slice(0, visibleCount);
    stageHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Oxford 3000 (${filtered.length} kelime)</h3>
            <p class="card-subtitle">Ara, British aksanla dinle veya kartta aç</p>
          </div>
          <div class="search-box">
            ${icons.search(15)}
            <input type="search" placeholder="İngilizce veya Türkçe ara..." value="${escapeHTML(ox.search || '')}" data-oxford-search="1" />
          </div>
        </div>

        ${
          slice.length === 0
            ? `<div class="empty-state">Aramana uyan kelime bulunamadı.</div>`
            : `<div class="mobile-study-list">
                ${slice
                  .map((item) => {
                    const stCode = student.oxfordMastery?.[item.w.toLowerCase()]?.status || 'new';
                    const badge =
                      stCode === 'mastered'
                        ? `<span class="badge badge-present">Öğrenildi</span>`
                        : stCode === 'review'
                          ? `<span class="badge badge-late">Tekrar</span>`
                          : '';
                    return `
                      <div class="study-list-card">
                        <div style="min-width:0;flex:1;">
                          <div class="study-list-head">
                            <span class="study-list-word">${escapeHTML(item.w)}</span>
                            <span class="verb-level-tag lvl-${item.l}">${item.l}</span>
                            ${item.p ? `<span class="text-xs text-muted">${escapeHTML(item.p)}</span>` : ''}
                            ${badge}
                          </div>
                          <div class="study-list-tr">${escapeHTML(item.t || item.d || '—')}</div>
                        </div>
                        <div class="study-list-actions">
                          <button type="button" class="mini-speak-btn" data-oxford-speak-word="${escapeHTML(item.w)}" aria-label="${escapeHTML(item.w)} dinle">${icons.volume(15)}</button>
                          <button type="button" class="btn btn-secondary btn-xs" data-oxford-jump="${escapeHTML(item.w)}">Aç</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
        }

        ${filtered.length > visibleCount ? `
          <div style="text-align:center;margin-top:16px;">
            <button type="button" class="btn btn-secondary" data-oxford-more="1">
              Daha Fazla Göster (${filtered.length - visibleCount} kaldı)
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }

  return `
    <div class="study-control-bar">
      <div class="mode-tabs mode-tabs-3" role="tablist">
        <button type="button" class="mode-tab ${ox.mode === 'flashcard' ? 'is-active' : ''}" data-oxford-mode="flashcard">Kart</button>
        <button type="button" class="mode-tab ${ox.mode === 'quiz' ? 'is-active' : ''}" data-oxford-mode="quiz">Test</button>
        <button type="button" class="mode-tab ${ox.mode === 'list' ? 'is-active' : ''}" data-oxford-mode="list">Liste</button>
      </div>

      <div class="study-filter-row">
        <select class="select study-filter-select" data-oxford-level-select aria-label="Seviye filtresi">
          <option value="all" ${ox.levelFilter === 'all' ? 'selected' : ''}>Tümü (${allWords.length})</option>
          <option value="A1" ${ox.levelFilter === 'A1' ? 'selected' : ''}>Seviye A1 (${levelCounts.A1})</option>
          <option value="A2" ${ox.levelFilter === 'A2' ? 'selected' : ''}>Seviye A2 (${levelCounts.A2})</option>
          <option value="B1" ${ox.levelFilter === 'B1' ? 'selected' : ''}>Seviye B1 (${levelCounts.B1})</option>
          <option value="B2" ${ox.levelFilter === 'B2' ? 'selected' : ''}>Seviye B2 (${levelCounts.B2})</option>
          <option value="review" ${ox.levelFilter === 'review' ? 'selected' : ''}>Tekrar (${stats.review})</option>
          <option value="mastered" ${ox.levelFilter === 'mastered' ? 'selected' : ''}>Öğrendiklerim (${stats.mastered})</option>
        </select>
        <span class="badge badge-present tabular">${stats.mastered} öğrenildi</span>
      </div>
    </div>

    ${stageHtml}
  `;
}
