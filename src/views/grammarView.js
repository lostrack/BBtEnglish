import { GRAMMAR_TOPICS, GRAMMAR_BY_ID } from '../data/grammarTopics.js';
import { escapeHTML } from '../store.js';
import { icons } from '../icons.js';
import { getAudioRate } from '../audio.js';

export function renderGrammarStudio(ui) {
  const g = ui.grammar;
  const topic = GRAMMAR_BY_ID[g.topicId] || GRAMMAR_TOPICS[0];
  const audioRate = getAudioRate();
  const mode = g.mode || 'study'; // 'study' | 'quiz'

  const topicTabs = GRAMMAR_TOPICS.map(
    (t) => `
      <button type="button" class="pill-filter ${t.id === topic.id ? 'is-active' : ''}" data-grammar-topic="${t.id}">
        ${escapeHTML(t.shortTitle)} <span style="opacity:0.75;font-weight:500;">· ${escapeHTML(t.badge)}</span>
      </button>
    `
  ).join('');

  let contentHtml = '';

  if (mode === 'quiz') {
    const questions = topic.quiz || [];
    const qIdx = Math.max(0, Math.min(g.quizIndex || 0, questions.length - 1));
    const q = questions[qIdx];
    const picked = g.quizPicked;
    const isCorrect = picked !== null && picked === q.correct;

    contentHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <span class="badge badge-late" style="margin-bottom:6px;">Mini Alıştırma · Soru ${qIdx + 1} / ${questions.length}</span>
            <h3 class="card-title" style="font-size:1.08rem;">${escapeHTML(q.q)}</h3>
          </div>
          <span class="stage-counter tabular">Doğru: ${g.quizScore || 0}</span>
        </div>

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
            <strong>${isCorrect ? 'Harika! Doğru cevap.' : 'Dikkat!'}</strong> ${escapeHTML(q.explain)}
          </div>
          <div class="stage-actions">
            <button type="button" class="btn-stage-reveal" data-grammar-quiz-next="1">
              ${qIdx + 1 < questions.length ? `Sonraki Soru ${icons.chevronRight(15)}` : 'Testi Yeniden Başlat'}
            </button>
          </div>
        `
            : ''
        }
      </div>
    `;
  } else {
    // Rich Interactive Study Poster View (with British audio on every item & example + Save to Notes!)
    const isAdverbs = topic.id === 'adverbs10';

    const categoriesHtml = (topic.categories || [])
      .map((cat) => {
        if (isAdverbs) {
          return `
            <div class="adverb-cards-grid">
              ${cat.items
                .map(
                  (item) => `
                  <article class="adverb-card">
                    <div class="adverb-card-head">
                      <div style="display:flex;align-items:center;gap:8px;">
                        <span class="adverb-num tabular">${item.num}</span>
                        <div>
                          <div class="adverb-word">${escapeHTML(item.en)} <span class="text-xs text-muted" style="font-weight:500;">(${escapeHTML(item.pos)})</span></div>
                        </div>
                      </div>
                      <button type="button" class="mini-speak-btn" data-speak-word="${escapeHTML(item.en)}" title="${escapeHTML(item.en)} dinle" aria-label="${escapeHTML(item.en)} dinle">${icons.volume(14)}</button>
                    </div>
                    <div class="adverb-meaning">${escapeHTML(item.tr)}</div>
                    <div class="adverb-example-box">
                      <div style="min-width:0;flex:1;">
                        <div style="font-size:var(--text-sm);font-weight:600;color:var(--ink-primary);">${escapeHTML(item.ex)}</div>
                        <div class="text-xs text-muted" style="margin-top:2px;">${escapeHTML(item.exTr)}</div>
                      </div>
                      <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(item.ex)}" title="Cümleyi British aksanla dinle" aria-label="Cümleyi dinle">${icons.volume(13)}</button>
                    </div>
                  </article>
                `
                )
                .join('')}
            </div>
          `;
        }

        return `
          <div class="card" style="margin-bottom:14px;">
            <div class="card-header" style="margin-bottom:12px;">
              <h3 class="card-title">${escapeHTML(cat.title)} <span class="text-xs text-muted" style="font-weight:500;">(${cat.items.length})</span></h3>
            </div>
            <div class="grammar-items-grid">
              ${cat.items
                .map(
                  (item) => `
                  <div class="grammar-item-pill">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:700;color:var(--ink-primary);font-size:var(--text-sm);">${escapeHTML(item.en)}</div>
                      <div class="text-xs text-muted" style="line-height:1.35;">${escapeHTML(item.tr)}</div>
                    </div>
                    <div style="display:inline-flex;gap:5px;flex-shrink:0;">
                      <button type="button" class="mini-speak-btn" data-speak-word="${escapeHTML(item.en.replace(/\s*\(.*?\)/g, ''))}" title="Kelimeyi British aksanla dinle" aria-label="${escapeHTML(item.en)} dinle">${icons.volume(13)}</button>
                      ${item.ex ? `<button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(item.ex)}" title="Örnek: ${escapeHTML(item.ex)}" aria-label="Örneği dinle">${icons.bookOpen(13)}</button>` : ''}
                    </div>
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
        <div class="card" style="margin-top:14px;">
          <div class="card-header" style="margin-bottom:12px;">
            <div>
              <h3 class="card-title">Örnek Cümleler (British Sesli)</h3>
              <p class="card-subtitle">Hoparlöre dokunarak her cümleyi İngiliz aksanıyla dinleyebilirsin.</p>
            </div>
          </div>
          <div class="verb-examples-list" style="margin-top:0;">
            ${topic.examples
              .map(
                (ex) => `
                <div class="verb-example-row">
                  <div>
                    <div class="verb-example-text" style="font-weight:600;">${escapeHTML(ex.en)}</div>
                    <div class="text-xs text-muted" style="margin-top:2px;">→ ${escapeHTML(ex.tr)}</div>
                  </div>
                  <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(ex.en)}" title="Dinle" aria-label="Cümleyi dinle">${icons.volume(14)}</button>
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
        <div class="card" style="margin-top:14px;">
          <div class="card-header" style="margin-bottom:12px;">
            <div>
              <h3 class="card-title">Doğru & Yanlış Kullanımlar</h3>
              <p class="card-subtitle">Stative fiillerde en sık yapılan -ing hatalarını karşılaştır.</p>
            </div>
          </div>
          <div class="verb-examples-list" style="margin-top:0;">
            ${topic.comparisons
              .map(
                (c) => `
                <div class="verb-example-row" style="align-items:flex-start;">
                  <div style="display:flex;flex-direction:column;gap:4px;flex:1;">
                    <div style="font-size:var(--text-sm);font-weight:700;color:var(--present);">✓ ${escapeHTML(c.ok)} <span class="text-xs text-muted" style="font-weight:500;">→ ${escapeHTML(c.tr)}</span></div>
                    <div style="font-size:var(--text-xs);color:var(--absent);text-decoration:line-through;opacity:0.9;">✗ ${escapeHTML(c.wrong)} (Yanlış)</div>
                  </div>
                  <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(c.ok)}" title="Doğru cümleyi dinle" aria-label="Doğru cümleyi dinle">${icons.volume(14)}</button>
                </div>
              `
              )
              .join('')}
          </div>
        </div>
      `
      : '';

    contentHtml = `
      <div class="card" style="margin-bottom:14px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <span class="badge badge-excused" style="margin-bottom:6px;">BBT English Ders Özeti · ${escapeHTML(topic.badge)}</span>
            <h2 style="margin:0;font-size:1.15rem;font-weight:700;color:var(--ink-primary);">${escapeHTML(topic.title)}</h2>
            <p class="text-sm text-muted" style="margin:6px 0 0;max-width:68ch;line-height:1.58;">${escapeHTML(topic.summary)}</p>
          </div>
          <div class="study-audio-bar">
            <button type="button" class="rate-pill ${audioRate === 'normal' ? 'is-active' : ''}" data-set-audio-rate="normal">1.0x</button>
            <button type="button" class="rate-pill ${audioRate === 'slow' ? 'is-active' : ''}" data-set-audio-rate="slow">0.8x Yavaş</button>
            <button type="button" class="btn btn-secondary btn-sm" data-grammar-save-note="${topic.id}">${icons.note(14)} Notlarıma Ekle</button>
          </div>
        </div>
        ${topic.note ? `<div class="verb-tip-banner" style="margin-top:14px;">${escapeHTML(topic.note)}</div>` : ''}
      </div>

      ${categoriesHtml}
      ${comparisonsHtml}
      ${examplesHtml}
    `;
  }

  return `
    <div class="oxford-header-bar">
      <div>
        <h2 style="margin:0;font-size:1.25rem;font-weight:700;color:var(--ink-primary);">BBT Dilbilgisi & Konu Kartları</h2>
        <p class="text-xs text-muted" style="margin:3px 0 0;">Ders notlarındaki konular · British aksanla dinleme ve mini alıştırma</p>
      </div>
      <div class="mode-tabs" role="tablist">
        <button type="button" class="mode-tab ${mode === 'study' ? 'is-active' : ''}" data-grammar-mode="study">${icons.bookOpen(14)} Konu Özeti</button>
        <button type="button" class="mode-tab ${mode === 'quiz' ? 'is-active' : ''}" data-grammar-mode="quiz">${icons.check(14)} Mini Alıştırma</button>
      </div>
    </div>

    <div class="pill-filters" style="margin-bottom:16px;">
      ${topicTabs}
    </div>

    ${contentHtml}
  `;
}
