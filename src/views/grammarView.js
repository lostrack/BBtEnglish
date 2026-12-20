import { GRAMMAR_TOPICS, GRAMMAR_BY_ID } from '../data/grammarTopics.js';
import { escapeHTML } from '../store.js';
import { icons } from '../icons.js';
import { getAudioRate } from '../audio.js';

export function renderGrammarStudio(ui) {
  const g = ui.grammar;
  const topic = GRAMMAR_BY_ID[g.topicId] || GRAMMAR_TOPICS[0];
  const audioRate = getAudioRate();
  const mode = g.mode || 'study';
  const qSearch = String(g.search || '').trim().toLocaleLowerCase('tr');

  let contentHtml = '';

  if (mode === 'quiz') {
    const questions = topic.quiz || [];
    const qIdx = Math.max(0, Math.min(g.quizIndex || 0, questions.length - 1));
    const q = questions[qIdx];
    const picked = g.quizPicked;
    const isCorrect = picked !== null && picked === q.correct;

    contentHtml = `
      <div class="study-focused-wrap">
        <div class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
            <span class="badge badge-late">Soru ${qIdx + 1} / ${questions.length}</span>
            <span class="stage-counter tabular">Doğru: ${g.quizScore || 0}</span>
          </div>
          <h3 class="card-title" style="font-size:1.05rem;line-height:1.45;margin-bottom:14px;">${escapeHTML(q.q)}</h3>

          <div class="oxford-quiz-grid" style="grid-template-columns:1fr;">
            ${q.opts
              .map((opt, idx) => {
                let cls = '';
                if (picked !== null) {
                  if (idx === q.correct) cls = 'is-correct';
                  else if (idx === picked) cls = 'is-wrong';
                }
                return `
                  <button type="button" class="oxford-quiz-opt ${cls}" ${picked !== null ? 'disabled' : ''} data-grammar-quiz-pick="${idx}" data-grammar-correct="${q.correct}">
                    ${escapeHTML(opt)}
                  </button>
                `;
              })
              .join('')}
          </div>

          ${
            picked !== null
              ? `
            <div class="drill-feedback ${isCorrect ? 'ok' : 'err'}">
              <strong>${isCorrect ? 'Harika! Doğru.' : 'Dikkat!'}</strong> ${escapeHTML(q.explain)}
            </div>
            <div class="stage-actions-clean">
              <button type="button" class="btn-stage-reveal" style="flex:1;" data-grammar-quiz-next="1">
                ${qIdx + 1 < questions.length ? `Sonraki Soru ${icons.chevronRight(15)}` : 'Testi Tekrarla'}
              </button>
            </div>
          `
              : ''
          }
        </div>
      </div>
    `;
  } else {
    const isAdverbs = topic.id === 'adverbs10';

    const categoriesHtml = (topic.categories || [])
      .map((cat) => {
        const items = qSearch
          ? cat.items.filter(
              (item) =>
                item.en.toLowerCase().includes(qSearch) ||
                item.tr.toLocaleLowerCase('tr').includes(qSearch) ||
                (item.ex || '').toLowerCase().includes(qSearch)
            )
          : cat.items;
        if (qSearch && items.length === 0) return '';

        if (isAdverbs) {
          return `
            <div class="adverb-cards-grid">
              ${items
                .map(
                  (item) => `
                  <article class="adverb-card">
                    <div class="adverb-card-head">
                      <div style="display:flex;align-items:center;gap:8px;">
                        <span class="adverb-num tabular">${item.num}</span>
                        <div class="adverb-word">${escapeHTML(item.en)} <span class="text-xs text-muted" style="font-weight:500;text-transform:none;">(${escapeHTML(item.pos)})</span></div>
                      </div>
                      <button type="button" class="mini-speak-btn" data-speak-word="${escapeHTML(item.en)}" aria-label="${escapeHTML(item.en)} dinle">${icons.volume(14)}</button>
                    </div>
                    <div class="adverb-meaning">${escapeHTML(item.tr)}</div>
                    <div class="adverb-example-box">
                      <div style="min-width:0;flex:1;">
                        <div style="font-size:var(--text-sm);font-weight:600;color:var(--ink-primary);">${escapeHTML(item.ex)}</div>
                        <div class="text-xs text-muted" style="margin-top:2px;">${escapeHTML(item.exTr)}</div>
                      </div>
                      <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(item.ex)}" aria-label="Cümleyi dinle">${icons.volume(13)}</button>
                    </div>
                  </article>
                `
                )
                .join('')}
            </div>
          `;
        }

        return `
          <div class="card" style="margin-bottom:12px;">
            <div style="font-size:0.92rem;font-weight:700;color:var(--ink-primary);margin-bottom:10px;">
              ${escapeHTML(cat.title)} <span class="text-xs text-muted" style="font-weight:500;">(${items.length})</span>
            </div>
            <div class="grammar-items-grid">
              ${items
                .map(
                  (item) => `
                  <div class="grammar-item-pill">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:700;color:var(--ink-primary);font-size:0.9rem;">${escapeHTML(item.en)}</div>
                      <div class="text-xs text-muted" style="line-height:1.4;margin-top:1px;">${escapeHTML(item.tr)}</div>
                    </div>
                    <button type="button" class="mini-speak-btn" data-speak-word="${escapeHTML(item.en.replace(/\s*\(.*?\)/g, ''))}" aria-label="${escapeHTML(item.en)} dinle">${icons.volume(14)}</button>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        `;
      })
      .join('');

    const examplesHtml = topic.examples
      ? `
        <div class="card" style="margin-top:12px;">
          <div style="font-size:0.95rem;font-weight:700;color:var(--ink-primary);margin-bottom:10px;">Örnek Cümleler</div>
          <div class="verb-examples-list" style="margin-top:0;">
            ${topic.examples
              .map(
                (ex) => `
                <div class="verb-example-row">
                  <div>
                    <div class="verb-example-text" style="font-weight:600;">${escapeHTML(ex.en)}</div>
                    <div class="text-xs text-muted" style="margin-top:2px;">→ ${escapeHTML(ex.tr)}</div>
                  </div>
                  <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(ex.en)}" aria-label="Cümleyi dinle">${icons.volume(14)}</button>
                </div>
              `
              )
              .join('')}
          </div>
        </div>
      `
      : '';

    const comparisonsHtml = topic.comparisons
      ? `
        <div class="card" style="margin-top:12px;">
          <div style="font-size:0.95rem;font-weight:700;color:var(--ink-primary);margin-bottom:10px;">Doğru & Yanlış Kullanımlar</div>
          <div class="verb-examples-list" style="margin-top:0;">
            ${topic.comparisons
              .map(
                (c) => `
                <div class="verb-example-row" style="align-items:flex-start;">
                  <div style="display:flex;flex-direction:column;gap:4px;flex:1;">
                    <div style="font-size:var(--text-sm);font-weight:700;color:var(--present);">✓ ${escapeHTML(c.ok)} <span class="text-xs text-muted" style="font-weight:500;">→ ${escapeHTML(c.tr)}</span></div>
                    <div style="font-size:var(--text-xs);color:var(--absent);text-decoration:line-through;">✗ ${escapeHTML(c.wrong)}</div>
                  </div>
                  <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(c.ok)}" aria-label="Doğru cümleyi dinle">${icons.volume(14)}</button>
                </div>
              `
              )
              .join('')}
          </div>
        </div>
      `
      : '';

    contentHtml = `
      <div class="card" style="margin-bottom:12px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div style="flex:1;min-width:0;">
            <h2 style="margin:0;font-size:1.1rem;font-weight:700;color:var(--ink-primary);line-height:1.35;">${escapeHTML(topic.title)}</h2>
            <p class="text-sm text-muted" style="margin:6px 0 0;line-height:1.6;">${escapeHTML(topic.summary)}</p>
          </div>
          <div class="study-audio-bar">
            <button type="button" class="rate-pill ${audioRate === 'slow' ? 'is-active' : ''}" data-set-audio-rate="${audioRate === 'slow' ? 'normal' : 'slow'}">
              ${audioRate === 'slow' ? '0.8x Yavaş' : '1.0x'}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-grammar-save-note="${topic.id}">${icons.note(14)} Kaydet</button>
          </div>
        </div>
        ${topic.note ? `<div class="verb-tip-banner" style="margin-top:12px;">${escapeHTML(topic.note)}</div>` : ''}

        <div class="search-box" style="margin-top:12px;">
          ${icons.search(15)}
          <input type="search" placeholder="Bu konuda kelime ara..." value="${escapeHTML(g.search || '')}" data-grammar-search="1" />
        </div>
      </div>

      ${categoriesHtml || `<div class="card"><div class="empty-state">Aramana uyan madde bulunamadı.</div></div>`}
      ${comparisonsHtml}
      ${examplesHtml}
    `;
  }

  return `
    <div class="study-control-bar">
      <div class="mode-tabs mode-tabs-2" role="tablist">
        <button type="button" class="mode-tab ${mode === 'study' ? 'is-active' : ''}" data-grammar-mode="study">Konu Özeti</button>
        <button type="button" class="mode-tab ${mode === 'quiz' ? 'is-active' : ''}" data-grammar-mode="quiz">Mini Test</button>
      </div>

      <div class="study-filter-row">
        <select class="select study-filter-select" data-grammar-topic-select aria-label="Konu seçimi">
          ${GRAMMAR_TOPICS.map(
            (t) => `<option value="${t.id}" ${t.id === topic.id ? 'selected' : ''}>${escapeHTML(t.shortTitle)} (${escapeHTML(t.badge)})</option>`
          ).join('')}
        </select>
      </div>
    </div>

    ${contentHtml}
  `;
}
