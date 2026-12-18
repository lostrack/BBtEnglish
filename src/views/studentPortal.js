import {
  store,
  formatShortDateTR,
  formatDaysRemainingTR,
  getInitials,
  escapeHTML,
} from '../store.js';
import { IRREGULAR_VERBS, VERB_GROUPS, VERBS_BY_ID } from '../data/verbs.js';
import { AVATAR_TONES } from '../data/seed.js';
import { icons } from '../icons.js';
import { getAudioRate } from '../audio.js';

const ATT_LABEL = {
  present: { text: 'Geldi', cls: 'present' },
  late: { text: 'Geç', cls: 'late' },
  absent: { text: 'Gelmedi', cls: 'absent' },
  excused: { text: 'İzinli', cls: 'excused' },
};

export function buildVerbDeckIds(studentId, groupFilter) {
  const student = store.getStudentById(studentId);
  if (groupFilter === 'weak') {
    const weak = IRREGULAR_VERBS.filter((v) => {
      const m = student?.verbMastery?.[v.id];
      return !m || m.status !== 'mastered';
    }).map((v) => v.id);
    return weak.length > 0 ? weak : IRREGULAR_VERBS.map((v) => v.id);
  }
  if (groupFilter === 'all') return IRREGULAR_VERBS.map((v) => v.id);
  return IRREGULAR_VERBS.filter((v) => v.group === groupFilter).map((v) => v.id);
}

// 1. STUDENT HOME ("Ana Sayfa") — Warm, Uncluttered Study Workspace + Mini XP Ranking
export function renderStudentHomeView(studentId, { checkinMsg = null, checkinCodePrefill = '', lbScope = 'group' } = {}) {
  const student = store.getStudentById(studentId);
  if (!student) return '';
  const displayName = store.getStudentDisplayName(student);
  const groups = store.getStudentGroups(student.id);
  const primaryGroupId = groups[0]?.id || 'all';
  const verbStats = store.getStudentVerbStats(student.id);
  const oxfordStats = store.getStudentOxfordStats(student.id);
  const xpInfo = store.getStudentXp(student.id);
  const leaderboard = store.getLeaderboard({ groupId: lbScope === 'group' ? primaryGroupId : 'all' });
  const myEntry = leaderboard.find((r) => r.student.id === student.id);
  const topFive = leaderboard.slice(0, 5);
  const showMeSeparate = myEntry && myEntry.position > 5;
  const notesCount = store.getStudentNotes(student.id).length;
  const att = store.getStudentAttendanceStats(student.id);
  const attHistory = store.getStudentAttendanceHistory(student.id, 4);
  const pm = store.getStudentPlusMinus(student.id);
  const missions = store.getStudentMissions(student.id);
  const activeSession = store.getActiveLiveSession();
  const isSessionForStudent = activeSession && (student.groupIds || []).includes(activeSession.classId);
  const alreadyCheckedIn =
    isSessionForStudent && activeSession.checkIns.some((c) => c.studentId === student.id);

  return `
    ${
      isSessionForStudent
        ? renderLiveCheckinCard({
            session: activeSession,
            alreadyCheckedIn,
            checkinMsg,
            checkinCodePrefill,
          })
        : ''
    }

    <section class="student-home-banner">
      <div>
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:8px;">
          ${groups.map((g) => `<span class="group-tag">${escapeHTML(g.name)}</span>`).join('')}
          ${
            student.canManagePlusMinus
              ? `<span class="status-badge late">Yetkili Öğrenci</span>`
              : ''
          }
        </div>
        <h2 class="student-home-title">Hoş geldin, ${escapeHTML(displayName)}</h2>
        <p class="student-home-sub">
          ${
            student.bio
              ? escapeHTML(student.bio)
              : 'Bugün hangi alanda çalışmak istersin? Aşağıdan hemen başlayabilirsin.'
          }
        </p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" data-student-nav="student-verbs">
          ${icons.bookOpen(15)} Irregular Verbs
        </button>
        <button type="button" class="btn btn-secondary" data-student-nav="student-oxford">
          ${icons.bookmark(15)} Oxford 3000
        </button>
      </div>
    </section>

    <section class="study-launch-grid" aria-label="Çalışma alanları">
      <button type="button" class="study-launch-card" data-student-nav="student-verbs">
        <div>
          <div class="study-launch-icon">${icons.bookOpen(20)}</div>
          <h3 class="study-launch-title" style="margin-top:12px;">Irregular Verbs</h3>
          <p class="study-launch-desc">
            ${IRREGULAR_VERBS.length} düzensiz fiil · British IPA, 3 zamanlı sesli örnekler, yazarak ve cümle tamamlayarak pratik.
          </p>
        </div>
        <div class="study-launch-foot">
          <span class="tabular">${verbStats.mastered} / ${verbStats.total} pekişti</span>
          <span>Çalışmaya geç ${icons.chevronRight(14)}</span>
        </div>
      </button>

      <button type="button" class="study-launch-card" data-student-nav="student-oxford">
        <div>
          <div class="study-launch-icon">${icons.bookmark(20)}</div>
          <h3 class="study-launch-title" style="margin-top:12px;">Oxford 3000 Kelime</h3>
          <p class="study-launch-desc">
            A1’den B2’ye en temel 3.000 İngilizce kelime · Türkçe anlam, İngilizce açıklama ve British aksanla dinleme.
          </p>
        </div>
        <div class="study-launch-foot">
          <span class="tabular">${oxfordStats.mastered} öğrenildi · ${oxfordStats.review} tekrar</span>
          <span>Kelime çalış ${icons.chevronRight(14)}</span>
        </div>
      </button>

      <button type="button" class="study-launch-card" data-student-nav="student-grammar">
        <div>
          <div class="study-launch-icon">${icons.layers(20)}</div>
          <h3 class="study-launch-title" style="margin-top:12px;">BBT Konu Kartları</h3>
          <p class="study-launch-desc">
            Intransitive Verbs (45), Stative Verbs (-ing almayanlar) ve 10 Temel Zarf · British sesli örnek & mini test.
          </p>
        </div>
        <div class="study-launch-foot">
          <span>3 ders özeti · Sesli</span>
          <span>Konuları aç ${icons.chevronRight(14)}</span>
        </div>
      </button>

      <button type="button" class="study-launch-card" data-student-nav="student-notes">
        <div>
          <div class="study-launch-icon">${icons.note(20)}</div>
          <h3 class="study-launch-title" style="margin-top:12px;">Kişisel Notlarım</h3>
          <p class="study-launch-desc">
            Derste öğrendiğin kalıpları, beğendiğin fiil veya Oxford kelimelerini tek tıkla burada topla.
          </p>
        </div>
        <div class="study-launch-foot">
          <span class="tabular">${notesCount} kayıtlı not</span>
          <span>Notları aç ${icons.chevronRight(14)}</span>
        </div>
      </button>
    </section>

    <div class="section-grid-2">
      <div>
        <div class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Sıradaki Görevler & Konular</h3>
              <p class="panel-subtitle">Ders öncesi göz atabileceğin konular</p>
            </div>
            <span class="group-tag tabular">${missions.length} konu</span>
          </div>
          <div class="panel-body-flush">
            ${
              missions.length === 0
                ? `<div class="empty-state">
                    <p class="empty-state-title">Şu an tanımlı görev yok</p>
                    <p class="empty-state-desc">Yeni bir çalışma konusu eklendiğinde burada görünür.</p>
                  </div>`
                : `<div class="list-rows">
                    ${missions
                      .map((m) => {
                        const grp = store.getClassById(m.classId);
                        const isVerb = m.type === 'irregular-verbs';
                        const isStudied = Boolean(student.studiedMissions?.[m.id]);
                        return `
                          <div class="list-row" style="align-items:flex-start;">
                            <div class="list-row-main" style="flex:1;">
                              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                                <span class="list-row-title">${escapeHTML(m.title)}</span>
                                <span class="group-tag">${escapeHTML(grp?.name || '')}</span>
                              </div>
                              <div class="list-row-sub">${escapeHTML(m.description)}</div>
                              <div style="font-size:0.74rem;color:var(--ink-muted);margin-top:5px;">
                                ${formatShortDateTR(m.dueDate)} · ${formatDaysRemainingTR(m.dueDate)}
                              </div>
                            </div>
                            <div style="flex-shrink:0;">
                              ${
                                isVerb
                                  ? `<button class="btn btn-primary btn-sm" data-student-nav="student-verbs">Çalış</button>`
                                  : `<button class="btn ${isStudied ? 'btn-primary' : 'btn-secondary'} btn-sm" data-toggle-studied="${m.id}">
                                      ${isStudied ? `${icons.check(14)} Hazırım` : 'Çalıştım'}
                                    </button>`
                              }
                            </div>
                          </div>
                        `;
                      })
                      .join('')}
                  </div>`
            }
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Tekrar Bekleyen Fiiller</h3>
              <p class="panel-subtitle">Tıklayarak doğrudan kartına geçebilirsin</p>
            </div>
            <button class="btn btn-ghost btn-sm" data-student-nav="student-verbs">Tümü</button>
          </div>
          <div class="panel-body" style="display:flex;flex-wrap:wrap;gap:7px;">
            ${
              verbStats.weakVerbs.length === 0
                ? `<span style="font-size:var(--text-xs);color:var(--present);font-weight:600;">Harika! Tekrar bekleyen fiil kalmadı.</span>`
                : verbStats.weakVerbs
                    .slice(0, 10)
                    .map(
                      (w) => `
                    <button type="button" class="verb-tag weak" style="cursor:pointer;" data-home-jump-verb="${w.verb.id}">
                      ${escapeHTML(w.verb.v1)}
                    </button>
                  `
                    )
                    .join('')
            }
          </div>
        </div>
      </div>

      <div>
        <div class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Kelime Puanım & Sıralama</h3>
              <p class="panel-subtitle">Oxford kelime +10 XP · Fiil +15 XP · Seri +5 XP</p>
            </div>
            <div class="mode-tabs" role="tablist">
              <button type="button" class="mode-tab ${lbScope === 'group' ? 'is-active' : ''}" data-lb-scope="group">Grubum</button>
              <button type="button" class="mode-tab ${lbScope === 'all' ? 'is-active' : ''}" data-lb-scope="all">Tüm Sınıf</button>
            </div>
          </div>
          <div class="panel-body">
            <div class="xp-summary-bar">
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="xp-points-big tabular">${xpInfo.xp} XP</span>
                  <span class="xp-rank-chip">${escapeHTML(xpInfo.rank.title)}</span>
                </div>
                <div class="text-xs text-muted" style="margin-top:3px;">
                  ${xpInfo.rank.remaining > 0 ? `Sonraki seviye için ${xpInfo.rank.remaining} XP kaldı` : 'En üst seviyedesin!'}
                  ${myEntry ? ` · Sıran: #${myEntry.position}` : ''}
                </div>
              </div>
              <div style="text-align:right;font-size:0.72rem;color:var(--ink-secondary);">
                <div><strong>${xpInfo.oxfordMastered}</strong> Oxford · <strong>${xpInfo.verbMastered}</strong> Fiil</div>
                <div>${xpInfo.streak} gün seri</div>
              </div>
              <div class="xp-progress-track">
                <div class="xp-progress-fill" style="width:${xpInfo.rank.pct}%;"></div>
              </div>
            </div>

            <div class="lb-list">
              ${topFive
                .map((row) => {
                  const isMe = row.student.id === student.id;
                  const posCls = row.position <= 3 ? `pos-${row.position}` : '';
                  return `
                    <div class="lb-row ${isMe ? 'is-me' : ''}">
                      <span class="lb-pos ${posCls} tabular">${row.position}</span>
                      <span class="lb-name">${escapeHTML(row.displayName)}${isMe ? ' (Sen)' : ''}</span>
                      <span class="text-xs text-muted">${escapeHTML(row.rank.title)}</span>
                      <span class="lb-xp tabular">${row.xp} XP</span>
                    </div>
                  `;
                })
                .join('')}
              ${showMeSeparate ? `
                <div class="lb-row is-me" style="margin-top:4px;">
                  <span class="lb-pos tabular">${myEntry.position}</span>
                  <span class="lb-name">${escapeHTML(myEntry.displayName)} (Sen)</span>
                  <span class="text-xs text-muted">${escapeHTML(myEntry.rank.title)}</span>
                  <span class="lb-xp tabular">${myEntry.xp} XP</span>
                </div>
              ` : ''}
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Artı / Eksi & Katılım Özeti</h3>
              <p class="panel-subtitle">Artı ve eksi 1-1 birbirini götürür</p>
            </div>
            <span class="net-score ${pm.net > 0 ? 'pos' : pm.net < 0 ? 'neg' : 'zero'}">${pm.net > 0 ? `+${pm.net}` : pm.net}</span>
          </div>
          <div class="panel-body" style="display:flex;flex-direction:column;gap:14px;">
            <div class="pip-trail">
              ${
                pm.activeCount === 0
                  ? `<span style="font-size:var(--text-xs);color:var(--ink-secondary);">${
                      pm.cancelledPairs > 0 ? 'Artı ve eksilerin birbirini götürerek sıfırlandı.' : 'Henüz artı/eksi kaydın yok.'
                    }</span>`
                  : Array.from({ length: Math.min(pm.activeCount, 12) })
                      .map(
                        () =>
                          `<span class="pip ${pm.activeType === 'plus' ? 'pip-plus' : 'pip-minus'}">${
                            pm.activeType === 'plus' ? '+' : '−'
                          }</span>`
                      )
                      .join('')
              }
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;padding-top:12px;border-top:1px solid var(--border);font-size:var(--text-sm);">
              <span style="color:var(--ink-secondary);">Genel Ders Katılımı</span>
              <span class="status-badge navy tabular">%${att.rate} (${att.present + att.late}/${att.total})</span>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Gruplarım & Son Yoklamalar</h3>
              <p class="panel-subtitle">Ders günlerin ve son kayıtların</p>
            </div>
          </div>
          <div class="panel-body-flush">
            <div class="list-rows">
              ${groups
                .map((g) => {
                  const gs = store.getStudentAttendanceStats(student.id, g.id);
                  return `
                    <div class="list-row">
                      <div class="list-row-main">
                        <div class="list-row-title">${escapeHTML(g.name)}</div>
                        <div class="list-row-sub">${escapeHTML(g.schedule)}</div>
                      </div>
                      <span class="status-badge navy tabular">%${gs.rate}</span>
                    </div>
                  `;
                })
                .join('')}
              ${attHistory
                .slice(0, 3)
                .map((h) => {
                  const meta = ATT_LABEL[h.status] || { text: h.status, cls: 'navy' };
                  return `
                    <div class="list-row">
                      <div>
                        <div class="list-row-title" style="font-weight:500;">${escapeHTML(h.groupName)}</div>
                        <div class="list-row-sub">${formatShortDateTR(h.date)}${h.note ? ` · ${escapeHTML(h.note)}` : ''}</div>
                      </div>
                      <span class="status-badge ${meta.cls}">${meta.text}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderLiveCheckinCard({ session, alreadyCheckedIn, checkinMsg, checkinCodePrefill }) {
  const grp = store.getClassById(session.classId);
  return `
    <section class="live-checkin-card" aria-label="Canlı yoklama onay kartı">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
            <span class="live-pulse-badge"><span class="live-dot"></span> Canlı Yoklama Açık</span>
            <span class="group-tag">${escapeHTML(grp?.name || session.classId)}</span>
          </div>
          <h3 style="margin:0;font-size:1.05rem;font-weight:700;color:var(--ink-primary);">
            ${alreadyCheckedIn ? 'Yoklaman Onaylandı' : 'Tahtadaki 25 Saniyelik Kodu Gir veya QR Okut'}
          </h3>
        </div>
        ${
          !alreadyCheckedIn
            ? `<button type="button" class="btn btn-secondary btn-sm" data-open-qr-scanner>
                ${icons.camera(15)} Kamerayla QR Okut
              </button>`
            : `<span class="status-badge present">${icons.check(14)} Geldi</span>`
        }
      </div>

      ${
        alreadyCheckedIn
          ? `<p style="margin:0;font-size:var(--text-sm);color:var(--present);font-weight:600;">
              Bu ders için katılımın güvenle kaydedildi. İyi dersler!
            </p>`
          : `
        <form data-self-checkin-form style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <input
            type="text"
            name="code6"
            inputmode="numeric"
            maxlength="6"
            autocomplete="off"
            required
            class="text-input tabular"
            style="max-width:210px;font-size:1.15rem;font-weight:700;letter-spacing:0.2em;text-align:center;"
            placeholder="6 haneli kod"
            value="${escapeHTML(checkinCodePrefill)}"
          />
          <button type="submit" class="btn btn-primary">
            ${icons.check(15)} Geldim Olarak Onayla
          </button>
        </form>
        ${
          checkinMsg
            ? `<div style="margin-top:10px;font-size:var(--text-xs);font-weight:600;color:${
                checkinMsg.ok ? 'var(--present)' : 'var(--absent)'
              };">${escapeHTML(checkinMsg.text)}</div>`
            : ''
        }
      `
      }
    </section>
  `;
}

// 2. STUDENT PROFILE EDITOR ("Profilim")
export function renderStudentProfileView(studentId) {
  const student = store.getStudentById(studentId);
  if (!student) return '';
  const displayName = store.getStudentDisplayName(student);
  const groups = store.getStudentGroups(student.id);

  return `
    <div class="section-grid-2">
      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Görünür Bilgilerimi Düzenle</h2>
            <p class="panel-subtitle">Adın, hedefin ve profil rengin anında güncellenir</p>
          </div>
        </div>
        <div class="panel-body">
          <form data-student-profile-form style="display:flex;flex-direction:column;gap:16px;">
            <div>
              <label class="field-label" for="prof-name">Görünen Ad Soyad</label>
              <input id="prof-name" name="displayName" class="text-input" value="${escapeHTML(displayName)}" required />
            </div>

            <div>
              <label class="field-label" for="prof-bio">Hedefim / Kısa Not</label>
              <input id="prof-bio" name="bio" class="text-input" maxlength="120" value="${escapeHTML(student.bio || '')}" placeholder="Örn: B2 konuşma pratiği..." />
            </div>

            <div>
              <label class="field-label" for="prof-goal">Haftalık Fiil Hedefim</label>
              <input id="prof-goal" name="weeklyVerbGoal" type="number" min="5" max="40" class="text-input" style="max-width:160px;" value="${escapeHTML(student.weeklyVerbGoal || 12)}" />
            </div>

            <div>
              <span class="field-label">Profil Rengi</span>
              <div class="tone-picker">
                ${AVATAR_TONES.map(
                  (t) => `
                  <label class="tone-swatch ${(student.avatarTone || 'navy') === t.id ? 'is-active' : ''}">
                    <input type="radio" name="avatarTone" value="${t.id}" ${(student.avatarTone || 'navy') === t.id ? 'checked' : ''} style="display:none;" />
                    <span class="tone-dot" style="background:${t.bg};border-color:${t.fg};"></span>
                    ${escapeHTML(t.label)}
                  </label>
                `
                ).join('')}
              </div>
            </div>

            <div style="display:flex;justify-content:flex-end;">
              <button type="submit" class="btn btn-primary">Değişiklikleri Kaydet</button>
            </div>
          </form>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Hesap Özeti</h2>
            <p class="panel-subtitle">Grup üyeliklerin ve giriş kodun</p>
          </div>
        </div>
        <div class="panel-body" style="display:flex;flex-direction:column;gap:16px;">
          <div style="display:flex;align-items:center;gap:12px;padding:14px;background:var(--surface-subtle);border:1px solid var(--border);border-radius:var(--radius-md);">
            <span class="avatar-chip" style="width:46px;height:46px;font-size:0.95rem;${store.getAvatarStyle(student)}">${escapeHTML(getInitials(displayName))}</span>
            <div>
              <div style="font-weight:700;color:var(--ink-primary);">${escapeHTML(displayName)}</div>
              <div style="font-size:var(--text-xs);color:var(--ink-secondary);margin-top:2px;">${escapeHTML(student.bio || 'Henüz hedef notu eklenmedi')}</div>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;font-size:var(--text-sm);">
            <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">
              <span style="color:var(--ink-secondary);">Giriş Kodun</span>
              <span class="verb-tag tabular" style="letter-spacing:0.1em;">${escapeHTML(student.code)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">
              <span style="color:var(--ink-secondary);">Öğrenci No</span>
              <span class="tabular" style="font-weight:600;">${escapeHTML(student.number)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);">
              <span style="color:var(--ink-secondary);">Gruplarım</span>
              <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;">
                ${groups.map((g) => `<span class="group-tag">${escapeHTML(g.name)}</span>`).join('')}
              </div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;">
              <span style="color:var(--ink-secondary);">Artı / Eksi Yetkisi</span>
              <span class="status-badge ${student.canManagePlusMinus ? 'present' : 'navy'}">
                ${student.canManagePlusMinus ? 'Yetkili Öğrenci' : 'Standart Üye'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// 3. DETAILED IRREGULAR VERBS STUDY STUDIO (All 155 Verbs, 4 Modes, British IPA + 3-Tense Audio)
export function renderStudentVerbsStudio(studentId, studioState) {
  const student = store.getStudentById(studentId);
  if (!student) return '';
  const {
    mode,
    groupFilter,
    deckIds,
    currentVerbId,
    revealed,
    drillV2,
    drillV3,
    drillResult,
    blankInput,
    blankResult,
    sessionCorrect,
    sessionTotal,
    listSearch,
    stageAnim,
    isAudioPlaying,
  } = studioState;

  const activeDeck = deckIds && deckIds.length ? deckIds : buildVerbDeckIds(studentId, groupFilter);
  const currentVerb = VERBS_BY_ID[currentVerbId] || VERBS_BY_ID[activeDeck[0]] || IRREGULAR_VERBS[0];
  const cardPos = Math.max(0, activeDeck.indexOf(currentVerb.id));
  const groupObj = VERB_GROUPS.find((g) => g.id === currentVerb.group);
  const stats = store.getStudentVerbStats(studentId);
  const audioRate = getAudioRate();

  const animClass = stageAnim === 'ok' ? 'anim-ok' : stageAnim === 'wrong' ? 'anim-wrong' : stageAnim === 'enter' ? 'anim-enter' : '';

  return `
    <div class="view-toolbar">
      <div class="toolbar-group">
        <div class="segmented" role="tablist" aria-label="Çalışma modu">
          <button class="seg-btn ${mode === 'flashcard' ? 'is-active' : ''}" data-studio-mode="flashcard">
            ${icons.layers(14)} Detaylı Kart
          </button>
          <button class="seg-btn ${mode === 'drill' ? 'is-active' : ''}" data-studio-mode="drill">
            ${icons.keyboard(14)} Yazarak Test
          </button>
          <button class="seg-btn ${mode === 'blank' ? 'is-active' : ''}" data-studio-mode="blank">
            ${icons.edit(14)} Cümle Tamamla
          </button>
          <button class="seg-btn ${mode === 'list' ? 'is-active' : ''}" data-studio-mode="list">
            ${icons.list(14)} Tam Liste (${IRREGULAR_VERBS.length})
          </button>
        </div>
      </div>

      <div class="toolbar-group">
        <button class="date-chip ${groupFilter === 'weak' ? 'is-active' : ''}" data-studio-group="weak">Tekrar</button>
        <button class="date-chip ${groupFilter === 'all' ? 'is-active' : ''}" data-studio-group="all">Tümü (${IRREGULAR_VERBS.length})</button>
        ${VERB_GROUPS.map(
          (g) => `
          <button class="date-chip ${groupFilter === g.id ? 'is-active' : ''}" data-studio-group="${g.id}">
            ${escapeHTML(g.shortName)}
          </button>
        `
        ).join('')}
      </div>
    </div>

    ${
      mode === 'list'
        ? renderVerbListMode(student, activeDeck, listSearch)
        : `
      <div class="studio-shell">
        <div class="verb-deck-wrap">
          <div class="verb-stage ${animClass}" data-stage-verb="${currentVerb.id}">
            <div class="verb-stage-top">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="verb-level-tag lvl-${currentVerb.level || 'A2'}">${currentVerb.level || 'A2'}</span>
                <span class="stage-group-tag">${escapeHTML(groupObj?.name || '')}</span>
              </div>
              <span class="stage-counter">Kart ${cardPos + 1} / ${activeDeck.length}</span>
            </div>

            <div class="verb-hero-row">
              <div>
                <p class="verb-specimen">${escapeHTML(currentVerb.v1)}</p>
                <p class="verb-tr">${escapeHTML(currentVerb.tr)}</p>
              </div>
              <div class="study-audio-bar">
                <button
                  type="button"
                  class="audio-btn ${isAudioPlaying ? 'is-playing' : ''}"
                  data-speak-triplet="${currentVerb.id}"
                  title="İngiliz aksanıyla (en-GB) 3 halini dinle"
                >
                  ${
                    isAudioPlaying
                      ? `<span class="audio-bars"><span></span><span></span><span></span></span> Dinleniyor...`
                      : `${icons.volume(15)} UK Dinle (V1-V2-V3)`
                  }
                </button>
                <button type="button" class="rate-pill ${audioRate === 'normal' ? 'is-active' : ''}" data-set-audio-rate="normal">1.0x</button>
                <button type="button" class="rate-pill ${audioRate === 'slow' ? 'is-active' : ''}" data-set-audio-rate="slow">0.8x</button>
              </div>
            </div>

            ${
              mode === 'flashcard'
                ? renderFlashcardBody(currentVerb, revealed)
                : mode === 'blank'
                  ? renderBlankDrillBody(currentVerb, blankInput, blankResult)
                  : renderDrillBody(currentVerb, drillV2, drillV3, drillResult)
            }
          </div>
        </div>

        <aside style="display:flex;flex-direction:column;gap:16px;">
          <div class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Çalışma Özeti</h2>
                <p class="panel-subtitle">Toplam ${stats.total} düzensiz fiil</p>
              </div>
            </div>
            <div class="panel-body" style="display:flex;flex-direction:column;gap:14px;">
              ${renderMasteryRing(stats)}
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
                <div style="padding:10px 6px;background:var(--present-bg);border:1px solid var(--present-border);border-radius:14px;">
                  <div class="tabular" style="font-weight:700;color:var(--present);">${stats.mastered}</div>
                  <div style="font-size:0.72rem;color:var(--present);">Pekişti</div>
                </div>
                <div style="padding:10px 6px;background:var(--late-bg);border:1px solid var(--late-border);border-radius:14px;">
                  <div class="tabular" style="font-weight:700;color:var(--late);">${stats.review}</div>
                  <div style="font-size:0.72rem;color:var(--late);">Tekrar</div>
                </div>
                <div style="padding:10px 6px;background:var(--surface-subtle);border:1px solid var(--border);border-radius:14px;">
                  <div class="tabular" style="font-weight:700;color:var(--ink-secondary);">${stats.untouched}</div>
                  <div style="font-size:0.72rem;color:var(--ink-muted);">Yeni</div>
                </div>
              </div>

              ${
                sessionTotal > 0
                  ? `<div style="padding-top:11px;border-top:1px solid var(--border);display:flex;justify-content:space-between;font-size:var(--text-xs);">
                      <span style="color:var(--ink-secondary);">Bu oturum</span>
                      <span class="tabular" style="font-weight:700;color:var(--ink-primary);">${sessionCorrect} / ${sessionTotal} doğru</span>
                    </div>`
                  : ''
              }
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Öncelikli Tekrar</h2>
            </div>
            <div class="panel-body" style="display:flex;flex-wrap:wrap;gap:6px;">
              ${
                stats.weakVerbs.length === 0
                  ? `<span style="font-size:var(--text-xs);color:var(--present);font-weight:600;">Tekrar bekleyen fiil kalmadı.</span>`
                  : stats.weakVerbs
                      .slice(0, 12)
                      .map(
                        (w) => `
                      <button type="button" class="verb-tag weak" style="cursor:pointer;" data-jump-verb="${w.verb.id}">
                        ${escapeHTML(w.verb.v1)}
                      </button>
                    `
                      )
                      .join('')
              }
            </div>
          </div>
        </aside>
      </div>
    `
    }
  `;
}

function renderMasteryRing(stats) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - stats.percent / 100);
  return `
    <div class="mastery-ring-wrap">
      <svg class="mastery-ring-svg" viewBox="0 0 84 84" aria-hidden="true">
        <circle class="mastery-ring-track" cx="42" cy="42" r="${r}" />
        <circle class="mastery-ring-arc" cx="42" cy="42" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />
        <text class="mastery-ring-text tabular" x="42" y="47" text-anchor="middle">%${stats.percent}</text>
      </svg>
      <div>
        <div style="font-size:var(--text-sm);font-weight:700;color:var(--ink-primary);">${stats.mastered} / ${stats.total} fiil</div>
        <div style="font-size:var(--text-xs);color:var(--ink-secondary);margin-top:2px;">
          ${stats.accuracy > 0 ? `Doğruluk oranı %${stats.accuracy}` : 'Çalışmaya başladığında güncellenir'}
        </div>
      </div>
    </div>
  `;
}

function renderFlashcardBody(verb, revealed) {
  const ipa = verb.ipa || ['', '', ''];
  const ex = verb.examples || { v1: '', v2: verb.example, v3: '' };

  return `
    <div class="verb-forms-grid">
      <button type="button" class="verb-form-box is-clickable" data-speak-word="${escapeHTML(verb.v1)}" title="Dinle">
        <div class="verb-form-inner">
          <div class="verb-form-label"><span>V1 · Base</span> ${icons.volume(13)}</div>
          <div class="verb-form-word">${escapeHTML(verb.v1)}</div>
          ${ipa[0] ? `<div class="verb-ipa">${escapeHTML(ipa[0])}</div>` : ''}
        </div>
      </button>
      ${
        revealed
          ? `<button type="button" class="verb-form-box is-clickable is-revealed" data-speak-word="${escapeHTML(verb.v1 === 'read' ? 'red' : verb.v2)}" title="Dinle">
              <div class="verb-form-inner">
                <div class="verb-form-label"><span>V2 · Past Simple</span> ${icons.volume(13)}</div>
                <div class="verb-form-word">${escapeHTML(verb.v2)}</div>
                ${ipa[1] ? `<div class="verb-ipa">${escapeHTML(ipa[1])}</div>` : ''}
              </div>
            </button>
            <button type="button" class="verb-form-box is-clickable is-revealed" data-speak-word="${escapeHTML(verb.v1 === 'read' ? 'red' : verb.v3)}" title="Dinle">
              <div class="verb-form-inner">
                <div class="verb-form-label"><span>V3 · Participle</span> ${icons.volume(13)}</div>
                <div class="verb-form-word">${escapeHTML(verb.v3)}</div>
                ${ipa[2] ? `<div class="verb-ipa">${escapeHTML(ipa[2])}</div>` : ''}
              </div>
            </button>`
          : `<button type="button" class="verb-form-box is-clickable" data-studio-reveal>
              <div class="verb-form-inner">
                <div class="verb-form-label"><span>V2 · Past Simple</span></div>
                <div class="verb-form-word"><span class="verb-form-hidden">Görmek için tıkla</span></div>
              </div>
            </button>
            <button type="button" class="verb-form-box is-clickable" data-studio-reveal>
              <div class="verb-form-inner">
                <div class="verb-form-label"><span>V3 · Participle</span></div>
                <div class="verb-form-word"><span class="verb-form-hidden">Görmek için tıkla</span></div>
              </div>
            </button>`
      }
    </div>

    ${
      revealed
        ? `
      <div class="verb-examples-list">
        ${ex.v1 ? `
          <div class="verb-example-row">
            <div>
              <div class="verb-example-tense">V1 · Present / Base</div>
              <div class="verb-example-text">${escapeHTML(ex.v1)}</div>
            </div>
            <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(ex.v1)}" title="Cümleyi British aksanla dinle" aria-label="V1 cümlesini dinle">${icons.volume(14)}</button>
          </div>
        ` : ''}
        ${ex.v2 ? `
          <div class="verb-example-row">
            <div>
              <div class="verb-example-tense">V2 · Past Simple</div>
              <div class="verb-example-text">${escapeHTML(ex.v2)}</div>
            </div>
            <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(ex.v2)}" title="Cümleyi British aksanla dinle" aria-label="V2 cümlesini dinle">${icons.volume(14)}</button>
          </div>
        ` : ''}
        ${ex.v3 ? `
          <div class="verb-example-row">
            <div>
              <div class="verb-example-tense">V3 · Present Perfect / Passive</div>
              <div class="verb-example-text">${escapeHTML(ex.v3)}</div>
            </div>
            <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(ex.v3)}" title="Cümleyi British aksanla dinle" aria-label="V3 cümlesini dinle">${icons.volume(14)}</button>
          </div>
        ` : ''}
      </div>
      ${verb.tip ? `<div class="verb-tip-banner"><strong>Not:</strong> ${escapeHTML(verb.tip)}</div>` : ''}
    `
        : ''
    }

    <div class="stage-actions">
      ${
        !revealed
          ? `<button type="button" class="btn-stage-reveal" data-studio-reveal>Çekimleri & Örnekleri Göster</button>`
          : `
            <button type="button" class="btn-stage-know" data-studio-grade="know" data-verb-id="${verb.id}">
              ${icons.check(15)} Biliyorum
            </button>
            <button type="button" class="btn-stage-again" data-studio-grade="review" data-verb-id="${verb.id}">
              ${icons.refresh(14)} Tekrar Et
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-verb-save-note="${verb.id}">
              ${icons.note(14)} Notlarıma Ekle
            </button>
          `
      }
      <button type="button" class="btn-stage-again" style="margin-left:auto;" data-studio-next>
        Sonraki ${icons.chevronRight(15)}
      </button>
    </div>

    <div class="stage-kbd-hint">
      İpucu: Her fiil kutusuna veya örnek cümledeki hoparlöre tıklayarak British İngilizce telaffuzu tek tek dinleyebilirsin.
    </div>
  `;
}

function renderDrillBody(verb, drillV2, drillV3, drillResult) {
  const v2Class = drillResult ? (drillResult.v2Ok ? 'is-correct' : 'is-wrong') : '';
  const v3Class = drillResult ? (drillResult.v3Ok ? 'is-correct' : 'is-wrong') : '';

  return `
    <form data-studio-drill-form data-verb-id="${verb.id}">
      <div class="drill-inputs">
        <div>
          <label class="field-label" for="drill-v2">V2 · Past Simple</label>
          <input
            id="drill-v2"
            name="v2"
            type="text"
            autocomplete="off"
            spellcheck="false"
            class="drill-input ${v2Class}"
            placeholder="2. halini yaz..."
            value="${escapeHTML(drillV2)}"
            ${drillResult ? 'readonly' : ''}
          />
        </div>
        <div>
          <label class="field-label" for="drill-v3">V3 · Past Participle</label>
          <input
            id="drill-v3"
            name="v3"
            type="text"
            autocomplete="off"
            spellcheck="false"
            class="drill-input ${v3Class}"
            placeholder="3. halini yaz..."
            value="${escapeHTML(drillV3)}"
            ${drillResult ? 'readonly' : ''}
          />
        </div>
      </div>

      ${
        drillResult
          ? `
        <div class="drill-feedback ${drillResult.allOk ? 'ok' : 'err'}">
          ${
            drillResult.allOk
              ? `Doğru! <strong>${escapeHTML(verb.v1)} — ${escapeHTML(verb.v2)} — ${escapeHTML(verb.v3)}</strong>`
              : `Doğru çekim: <strong>${escapeHTML(verb.v1)} — ${escapeHTML(verb.v2)} — ${escapeHTML(verb.v3)}</strong>`
          }
          <div style="margin-top:8px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <span style="font-style:italic;font-weight:400;">“${escapeHTML(verb.example)}”</span>
            <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(verb.example)}" title="Örneği dinle">${icons.volume(14)}</button>
          </div>
        </div>
      `
          : ''
      }

      <div class="stage-actions">
        ${
          !drillResult
            ? `<button type="submit" class="btn-stage-reveal">Cevabı Kontrol Et</button>`
            : `<button type="button" class="btn-stage-know" data-studio-next>Sonraki Fiile Geç ${icons.chevronRight(15)}</button>`
        }
        <button type="button" class="btn-stage-again" style="margin-left:auto;" data-studio-next>Atla</button>
      </div>
    </form>
  `;
}

function renderBlankDrillBody(verb, blankInput = '', blankResult = null) {
  const b = verb.blank || {
    sentence: `Yesterday we ______ (${verb.v1}) in class.`,
    answer: verb.v2,
    tense: 'V2 (Past Simple)',
  };
  const renderedSentence = escapeHTML(b.sentence).replace(
    '______',
    `<span class="blank-slot">${blankResult ? escapeHTML(b.answer) : escapeHTML(blankInput || '______')}</span>`
  );
  const fullSentence = b.sentence.replace('______', b.answer.split('/')[0]);
  const inputCls = blankResult ? (blankResult.ok ? 'is-correct' : 'is-wrong') : '';

  return `
    <form data-studio-blank-form data-verb-id="${verb.id}">
      <div class="blank-drill-sentence">
        <div class="verb-example-tense" style="margin-bottom:6px;">${escapeHTML(b.tense)} · (${escapeHTML(verb.v1)})</div>
        ${renderedSentence}
      </div>

      <div style="margin-top:14px;max-width:340px;">
        <label class="field-label" for="blank-ans">Boşluğa gelecek doğru fiil hali</label>
        <input
          id="blank-ans"
          name="blankAns"
          type="text"
          autocomplete="off"
          spellcheck="false"
          class="drill-input ${inputCls}"
          placeholder="${escapeHTML(verb.v1)} fiilinin doğru halini yaz..."
          value="${escapeHTML(blankInput)}"
          ${blankResult ? 'readonly' : ''}
        />
      </div>

      ${
        blankResult
          ? `
        <div class="drill-feedback ${blankResult.ok ? 'ok' : 'err'}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              ${
                blankResult.ok
                  ? `Harika! Doğru cevap: <strong>${escapeHTML(b.answer)}</strong>`
                  : `Doğru cevap: <strong>${escapeHTML(b.answer)}</strong> (${escapeHTML(verb.v1)} — ${escapeHTML(verb.v2)} — ${escapeHTML(verb.v3)})`
              }
            </div>
            <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(fullSentence)}" title="Tam cümleyi British aksanla dinle">
              ${icons.volume(14)}
            </button>
          </div>
        </div>
      `
          : ''
      }

      <div class="stage-actions">
        ${
          !blankResult
            ? `<button type="submit" class="btn-stage-reveal">Cevabı Kontrol Et</button>`
            : `<button type="button" class="btn-stage-know" data-studio-next>Sonraki Cümle ${icons.chevronRight(15)}</button>`
        }
        <button type="button" class="btn-stage-again" style="margin-left:auto;" data-studio-next>Atla</button>
      </div>
    </form>
  `;
}

function renderVerbListMode(student, deckIds, listSearch = '') {
  const q = (listSearch || '').trim().toLocaleLowerCase('tr');
  const verbs = deckIds
    .map((id) => VERBS_BY_ID[id])
    .filter(Boolean)
    .filter(
      (v) =>
        !q ||
        v.v1.includes(q) ||
        v.v2.includes(q) ||
        v.v3.includes(q) ||
        v.tr.toLocaleLowerCase('tr').includes(q)
    );

  return `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Tüm Irregular Verbs Listesi (${verbs.length} fiil)</h2>
          <p class="panel-subtitle">İngilizce veya Türkçe ara, UK telaffuzunu dinle ve istediğin fiili detaylı kartta aç</p>
        </div>
        <div class="search-box">
          ${icons.search(15)}
          <input
            type="search"
            class="search-input"
            placeholder="Fiil veya anlam ara..."
            value="${escapeHTML(listSearch || '')}"
            data-verb-list-search
            aria-label="Fiil ara"
          />
        </div>
      </div>
      <div class="table-wrap">
        <table class="ledger-table">
          <thead>
            <tr>
              <th>V1 (Base)</th>
              <th>V2 (Past)</th>
              <th>V3 (Participle)</th>
              <th>Türkçe</th>
              <th>Seviye</th>
              <th>Durum</th>
              <th style="text-align:right;">İşlem</th>
            </tr>
          </thead>
          <tbody>
            ${
              verbs.length === 0
                ? `<tr><td colspan="7" class="empty-state">Aramanızla eşleşen fiil bulunamadı.</td></tr>`
                : verbs
                    .map((v) => {
                      const m = student.verbMastery?.[v.id] || { status: 'new' };
                      const badgeClass = m.status === 'mastered' ? 'present' : m.status === 'review' ? 'late' : 'navy';
                      const badgeText = m.status === 'mastered' ? 'Pekişti' : m.status === 'review' ? 'Tekrar' : 'Yeni';
                      const ipa = v.ipa || [];
                      return `
                        <tr>
                          <td>
                            <div style="font-weight:700;color:var(--ink-primary);">${escapeHTML(v.v1)}</div>
                            ${ipa[0] ? `<div class="verb-ipa" style="margin:0;">${escapeHTML(ipa[0])}</div>` : ''}
                          </td>
                          <td style="font-weight:500;">${escapeHTML(v.v2)}</td>
                          <td style="font-weight:500;">${escapeHTML(v.v3)}</td>
                          <td style="color:var(--ink-secondary);">${escapeHTML(v.tr)}</td>
                          <td><span class="verb-level-tag lvl-${v.level || 'A2'}">${v.level || 'A2'}</span></td>
                          <td><span class="status-badge ${badgeClass}">${badgeText}</span></td>
                          <td style="text-align:right;">
                            <div style="display:inline-flex;gap:6px;">
                              <button
                                type="button"
                                class="btn btn-ghost btn-sm"
                                data-speak-triplet="${v.id}"
                                aria-label="${escapeHTML(v.v1)} UK telaffuzunu dinle"
                              >${icons.volume(15)} UK</button>
                              <button
                                type="button"
                                class="btn btn-secondary btn-sm"
                                data-jump-verb="${v.id}"
                              >Çalış</button>
                            </div>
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
