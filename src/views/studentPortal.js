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
import { formatCountdownMMSS } from '../security/attendanceCrypto.js';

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

// 1. STUDENT HOME ("Ana Sayfa") — Calm, Clutter-Free Mobile-First Workspace
export function renderStudentHomeView(
  studentId,
  { checkinMsg = null, checkinCodePrefill = '', lbScope = 'group', homeTab = 'missions', liveQr = null } = {}
) {
  const student = store.getStudentById(studentId);
  if (!student) return '';
  const displayName = store.getStudentDisplayName(student);
  const firstName = displayName.split(' ')[0];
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
  const attHistory = store.getStudentAttendanceHistory(student.id, 6);
  const pm = store.getStudentPlusMinus(student.id);
  const missions = store.getStudentMissions(student.id);
  const activeSession = store.getActiveLiveSession();
  const isSessionForStudent = activeSession && (student.groupIds || []).includes(activeSession.classId);
  const alreadyCheckedIn =
    isSessionForStudent && activeSession.checkIns.some((c) => c.studentId === student.id);

  // Clean tabbed bottom content so mobile doesn't become a 6-card vertical wall
  let tabContentHtml = '';
  if (homeTab === 'ranking') {
    tabContentHtml = `
      <div class="xp-summary-bar">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="xp-points-big tabular">${xpInfo.xp} XP</span>
            <span class="xp-rank-chip">${escapeHTML(xpInfo.rank.title)}</span>
          </div>
          <div class="text-xs text-muted" style="margin-top:3px;">
            ${xpInfo.rank.remaining > 0 ? `Sonraki seviye için ${xpInfo.rank.remaining} XP` : 'En üst seviyedesin!'}
            ${myEntry ? ` · Sıran: #${myEntry.position}` : ''}
          </div>
        </div>
        <div class="mode-tabs" role="tablist">
          <button type="button" class="mode-tab ${lbScope === 'group' ? 'is-active' : ''}" data-lb-scope="group">Grubum</button>
          <button type="button" class="mode-tab ${lbScope === 'all' ? 'is-active' : ''}" data-lb-scope="all">Tümü</button>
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
                <span class="lb-xp tabular">${row.xp} XP</span>
              </div>
            `;
          })
          .join('')}
        ${showMeSeparate ? `
          <div class="lb-row is-me" style="margin-top:4px;">
            <span class="lb-pos tabular">${myEntry.position}</span>
            <span class="lb-name">${escapeHTML(myEntry.displayName)} (Sen)</span>
            <span class="lb-xp tabular">${myEntry.xp} XP</span>
          </div>
        ` : ''}
      </div>
    `;
  } else if (homeTab === 'attendance') {
    tabContentHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:14px;background:var(--surface-subtle);border:1px solid var(--border);margin-bottom:12px;">
        <div>
          <div class="text-xs text-muted">Genel Devam Oranın</div>
          <div style="font-size:1.15rem;font-weight:700;color:var(--ink-primary);" class="tabular">%${att.rate} <span class="text-xs text-muted" style="font-weight:500;">(${att.present + att.late}/${att.total} ders)</span></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${groups.map((g) => `<span class="group-tag">${escapeHTML(g.name)}</span>`).join('')}
        </div>
      </div>

      ${
        attHistory.length === 0
          ? `<div class="empty-state" style="padding:20px 12px;"><p class="empty-state-desc">Henüz yoklama kaydı yok.</p></div>`
          : `<div class="list-rows">
              ${attHistory
                .map((h) => {
                  const meta = ATT_LABEL[h.status] || { text: h.status, cls: 'navy' };
                  return `
                    <div class="list-row" style="padding:10px 4px;">
                      <div>
                        <div class="list-row-title" style="font-size:var(--text-sm);">${escapeHTML(h.groupName)}</div>
                        <div class="list-row-sub">${formatShortDateTR(h.date)}${h.note ? ` · ${escapeHTML(h.note)}` : ''}</div>
                      </div>
                      <span class="status-badge ${meta.cls}">${meta.text}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>`
      }
    `;
  } else {
    tabContentHtml =
      missions.length === 0
        ? `<div class="empty-state" style="padding:22px 12px;">
            <p class="empty-state-title">Şu an aktif görev yok</p>
            <p class="empty-state-desc">Yukarıdaki çalışma alanlarından serbest pratik yapabilirsin.</p>
          </div>`
        : `<div class="list-rows">
            ${missions
              .map((m) => {
                const grp = store.getClassById(m.classId);
                const isVerb = m.type === 'irregular-verbs';
                const isStudied = Boolean(student.studiedMissions?.[m.id]);
                return `
                  <div class="list-row" style="align-items:flex-start;padding:12px 4px;">
                    <div class="list-row-main" style="flex:1;">
                      <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                        <span class="list-row-title">${escapeHTML(m.title)}</span>
                        <span class="group-tag">${escapeHTML(grp?.name || '')}</span>
                      </div>
                      <div class="list-row-sub" style="margin-top:3px;">${escapeHTML(m.description)}</div>
                      <div class="text-xs text-muted" style="margin-top:4px;">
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
          </div>`;
  }

  return `
    ${
      isSessionForStudent
        ? renderLiveCheckinCard({
            session: activeSession,
            alreadyCheckedIn,
            checkinMsg,
            checkinCodePrefill,
            liveQr,
          })
        : ''
    }

    ${
      pm.hasThreeMinusAlert
        ? `
      <div class="minus-alert-banner" role="alert">
        <div class="minus-alert-icon has-photo">
          <img src="./assets/notify-avatar.jpg" alt="Uyarı" class="notify-photo-img" />
        </div>
        <div style="min-width:0;flex:1;">
          <div class="minus-alert-title">${pm.minusAlertCount} eksi bakiyeniz birikti</div>
          <div class="minus-alert-sub">
            Derste aktif katılım veya artı kazanarak eksilerinizi 1-1 sıfırlayabilirsiniz.
          </div>
        </div>
        <span class="status-badge absent tabular" style="font-weight:700;">−${pm.minusAlertCount}</span>
      </div>
    `
        : ''
    }

    <section class="home-greet-strip">
      <div>
        <h2 class="home-greet-title">Merhaba, ${escapeHTML(firstName)}</h2>
        <div class="home-greet-meta">
          ${groups.map((g) => `<span class="group-tag">${escapeHTML(g.name)}</span>`).join('')}
          ${student.canManagePlusMinus ? `<span class="status-badge late">Yetkili</span>` : ''}
        </div>
      </div>
      <div class="home-stat-pills">
        <button type="button" class="home-stat-pill" data-home-tab="ranking" title="Puan ve sıralama">
          <span class="home-stat-label">Puan</span>
          <span class="home-stat-val tabular">${xpInfo.xp} XP</span>
        </button>
        <div class="home-stat-pill ${pm.net < 0 ? 'is-neg' : pm.net > 0 ? 'is-pos' : ''}">
          <span class="home-stat-label">Artı/Eksi</span>
          <span class="home-stat-val tabular">${pm.net > 0 ? `+${pm.net}` : pm.net}</span>
        </div>
      </div>
    </section>

    <section class="study-grid-2x2" aria-label="Çalışma alanları">
      <button type="button" class="study-tile" data-student-nav="student-verbs">
        <div class="study-tile-top">
          <span class="study-tile-icon">${icons.bookOpen(19)}</span>
          <span class="study-tile-count tabular">${verbStats.mastered}/${verbStats.total}</span>
        </div>
        <div class="study-tile-title">Irregular Verbs</div>
        <div class="study-tile-sub">164 fiil · Kart, yazma & ses</div>
      </button>

      <button type="button" class="study-tile" data-student-nav="student-oxford">
        <div class="study-tile-top">
          <span class="study-tile-icon">${icons.bookmark(19)}</span>
          <span class="study-tile-count tabular">${oxfordStats.mastered} klm</span>
        </div>
        <div class="study-tile-title">Oxford 3000</div>
        <div class="study-tile-sub">A1–B2 kelime & British ses</div>
      </button>

      <button type="button" class="study-tile" data-student-nav="student-grammar">
        <div class="study-tile-top">
          <span class="study-tile-icon">${icons.layers(19)}</span>
          <span class="study-tile-count">3 konu</span>
        </div>
        <div class="study-tile-title">Konu Kartları</div>
        <div class="study-tile-sub">Intransitive, Stative, 10 Zarf</div>
      </button>

      <button type="button" class="study-tile" data-student-nav="student-notes">
        <div class="study-tile-top">
          <span class="study-tile-icon">${icons.note(19)}</span>
          <span class="study-tile-count tabular">${notesCount} not</span>
        </div>
        <div class="study-tile-title">Notlarım</div>
        <div class="study-tile-sub">Kaydettiğin kelime & notlar</div>
      </button>
    </section>

    <section class="card home-tabs-card">
      <div class="mode-tabs mode-tabs-3" role="tablist" style="width:100%;margin-bottom:14px;">
        <button type="button" class="mode-tab ${homeTab === 'missions' ? 'is-active' : ''}" data-home-tab="missions">Görevler (${missions.length})</button>
        <button type="button" class="mode-tab ${homeTab === 'ranking' ? 'is-active' : ''}" data-home-tab="ranking">Sıralama</button>
        <button type="button" class="mode-tab ${homeTab === 'attendance' ? 'is-active' : ''}" data-home-tab="attendance">Yoklamam</button>
      </div>
      ${tabContentHtml}
    </section>
  `;
}

function renderLiveCheckinCard({ session, alreadyCheckedIn, checkinMsg, checkinCodePrefill, liveQr }) {
  const grp = store.getClassById(session.classId);
  const secLeft = liveQr?.secondsLeft ?? 60;

  return `
    <section class="simple-checkin-card ${alreadyCheckedIn ? 'is-done' : ''}" aria-label="Canlı yoklama onay kartı">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="live-pulse-badge"><span class="live-dot"></span> Yoklama Açık</span>
          <span class="group-tag">${escapeHTML(grp?.name || session.classId)}</span>
        </div>
        ${
          alreadyCheckedIn
            ? `<span class="status-badge present">${icons.check(14)} Katılım Onaylandı</span>`
            : `<span class="simple-qr-timer-sm tabular" data-live-timer-text>${formatCountdownMMSS(secLeft)}</span>`
        }
      </div>

      ${
        alreadyCheckedIn
          ? `<p style="margin:10px 0 0;font-size:var(--text-sm);color:var(--present);font-weight:600;">
              Bugünkü yoklaman kaydedildi. İyi dersler!
            </p>`
          : `
        <h3 style="margin:10px 0 4px;font-size:1.05rem;font-weight:700;color:var(--ink-primary);">
          Yoklamanı 1 Dakika İçinde Onayla
        </h3>
        <p class="text-xs text-muted" style="margin:0 0 14px;">
          Kamerayla tahtadaki QR’ı okut veya 6 haneli kodu yaz.
        </p>

        <div class="simple-checkin-actions">
          <button type="button" class="btn btn-primary simple-qr-scan-btn" data-open-qr-scanner>
            ${icons.camera(17)} Kamerayla QR Okut
          </button>

          <form data-self-checkin-form class="simple-code-form">
            <input
              type="text"
              name="code6"
              inputmode="numeric"
              maxlength="6"
              autocomplete="off"
              required
              class="text-input tabular simple-code-input"
              placeholder="6 haneli kod"
              value="${escapeHTML(checkinCodePrefill)}"
            />
            <button type="submit" class="btn btn-secondary">
              ${icons.check(15)} Geldim
            </button>
          </form>
        </div>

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

// 2. STUDENT PROFILE EDITOR ("Profilim") + Password Change
export function renderStudentProfileView(studentId, { pwdMsg = null } = {}) {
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

          <div style="margin-top:4px;padding-top:16px;border-top:1.5px solid var(--border);">
            <h3 style="margin:0 0 4px;font-size:0.96rem;font-weight:700;color:var(--ink-primary);">Giriş Şifremi Değiştir</h3>
            <p class="text-xs text-muted" style="margin:0 0 12px;">
              4–6 haneli yeni bir rakam şifresi belirleyebilirsin.
            </p>
            <form data-student-password-form style="display:flex;flex-direction:column;gap:10px;">
              <div class="form-row">
                <div>
                  <label class="field-label" for="new-code-1">Yeni Şifre</label>
                  <input
                    id="new-code-1"
                    name="newCode"
                    type="password"
                    inputmode="numeric"
                    minlength="4"
                    maxlength="6"
                    pattern="[0-9]{4,6}"
                    class="text-input tabular"
                    placeholder="4–6 rakam"
                    required
                  />
                </div>
                <div>
                  <label class="field-label" for="new-code-2">Yeni Şifre (Tekrar)</label>
                  <input
                    id="new-code-2"
                    name="confirmCode"
                    type="password"
                    inputmode="numeric"
                    minlength="4"
                    maxlength="6"
                    pattern="[0-9]{4,6}"
                    class="text-input tabular"
                    placeholder="Tekrar yaz"
                    required
                  />
                </div>
              </div>
              ${
                pwdMsg
                  ? `<div style="font-size:var(--text-xs);font-weight:600;color:${
                      pwdMsg.ok ? 'var(--present)' : 'var(--absent)'
                    };">${escapeHTML(pwdMsg.text)}</div>`
                  : ''
              }
              <div style="display:flex;justify-content:flex-end;">
                <button type="submit" class="btn btn-primary btn-sm">Şifremi Güncelle</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  `;
}

// 3. IRREGULAR VERBS STUDY STUDIO — Clean, Focused Mobile & Desktop Reading Experience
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
    <div class="study-control-bar">
      <div class="mode-tabs mode-tabs-4" role="tablist" aria-label="Çalışma modu">
        <button type="button" class="mode-tab ${mode === 'flashcard' ? 'is-active' : ''}" data-studio-mode="flashcard">Kart</button>
        <button type="button" class="mode-tab ${mode === 'drill' ? 'is-active' : ''}" data-studio-mode="drill">Yaz</button>
        <button type="button" class="mode-tab ${mode === 'blank' ? 'is-active' : ''}" data-studio-mode="blank">Cümle</button>
        <button type="button" class="mode-tab ${mode === 'list' ? 'is-active' : ''}" data-studio-mode="list">Liste</button>
      </div>

      <div class="study-filter-row">
        <select class="select study-filter-select" data-studio-group-select aria-label="Fiil grubu filtresi">
          <option value="all" ${groupFilter === 'all' ? 'selected' : ''}>Tüm Fiiller (${IRREGULAR_VERBS.length})</option>
          <option value="weak" ${groupFilter === 'weak' ? 'selected' : ''}>Tekrar Bekleyenler (${stats.review + stats.untouched})</option>
          ${VERB_GROUPS.map(
            (g) => `<option value="${g.id}" ${groupFilter === g.id ? 'selected' : ''}>${escapeHTML(g.name)}</option>`
          ).join('')}
        </select>
        <span class="badge badge-present tabular">${stats.mastered}/${stats.total} pekişti</span>
      </div>
    </div>

    ${
      mode === 'list'
        ? renderVerbListMode(student, activeDeck, listSearch)
        : `
      <div class="study-focused-wrap">
        <div class="verb-stage ${animClass}" data-stage-verb="${currentVerb.id}">
          <div class="verb-stage-top">
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
              <span class="verb-level-tag lvl-${currentVerb.level || 'A2'}">${currentVerb.level || 'A2'}</span>
              <span class="stage-group-tag">${escapeHTML(groupObj?.shortName || '')}</span>
            </div>
            <span class="stage-counter tabular">${cardPos + 1} / ${activeDeck.length}</span>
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
                title="İngiliz aksanıyla 3 halini dinle"
              >
                ${
                  isAudioPlaying
                    ? `<span class="audio-bars"><span></span><span></span><span></span></span>`
                    : icons.volume(15)
                }
                <span>UK Dinle</span>
              </button>
              <button type="button" class="rate-pill ${audioRate === 'slow' ? 'is-active' : ''}" data-set-audio-rate="${audioRate === 'slow' ? 'normal' : 'slow'}" title="Okuma hızını değiştir">
                ${audioRate === 'slow' ? '0.8x Yavaş' : '1.0x'}
              </button>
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
    `
    }
  `;
}

function renderFlashcardBody(verb, revealed) {
  const ipa = verb.ipa || ['', '', ''];
  const ex = verb.examples || { v1: '', v2: verb.example, v3: '' };

  return `
    <div class="verb-forms-strip">
      <button type="button" class="verb-form-box is-clickable" data-speak-word="${escapeHTML(verb.v1)}" title="Dinle">
        <div class="verb-form-label"><span>V1</span> ${icons.volume(12)}</div>
        <div class="verb-form-word">${escapeHTML(verb.v1)}</div>
        ${ipa[0] ? `<div class="verb-ipa">${escapeHTML(ipa[0])}</div>` : ''}
      </button>
      ${
        revealed
          ? `<button type="button" class="verb-form-box is-clickable is-revealed" data-speak-word="${escapeHTML(verb.v1 === 'read' ? 'red' : verb.v2)}" title="Dinle">
              <div class="verb-form-label"><span>V2</span> ${icons.volume(12)}</div>
              <div class="verb-form-word">${escapeHTML(verb.v2)}</div>
              ${ipa[1] ? `<div class="verb-ipa">${escapeHTML(ipa[1])}</div>` : ''}
            </button>
            <button type="button" class="verb-form-box is-clickable is-revealed" data-speak-word="${escapeHTML(verb.v1 === 'read' ? 'red' : verb.v3)}" title="Dinle">
              <div class="verb-form-label"><span>V3</span> ${icons.volume(12)}</div>
              <div class="verb-form-word">${escapeHTML(verb.v3)}</div>
              ${ipa[2] ? `<div class="verb-ipa">${escapeHTML(ipa[2])}</div>` : ''}
            </button>`
          : `<button type="button" class="verb-form-box is-clickable" data-studio-reveal>
              <div class="verb-form-label"><span>V2</span></div>
              <div class="verb-form-word"><span class="verb-form-hidden">?</span></div>
            </button>
            <button type="button" class="verb-form-box is-clickable" data-studio-reveal>
              <div class="verb-form-label"><span>V3</span></div>
              <div class="verb-form-word"><span class="verb-form-hidden">?</span></div>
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
              <div class="verb-example-tense">V1 · Present</div>
              <div class="verb-example-text">${escapeHTML(ex.v1)}</div>
            </div>
            <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(ex.v1)}" aria-label="V1 cümlesini dinle">${icons.volume(14)}</button>
          </div>
        ` : ''}
        ${ex.v2 ? `
          <div class="verb-example-row">
            <div>
              <div class="verb-example-tense">V2 · Past</div>
              <div class="verb-example-text">${escapeHTML(ex.v2)}</div>
            </div>
            <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(ex.v2)}" aria-label="V2 cümlesini dinle">${icons.volume(14)}</button>
          </div>
        ` : ''}
        ${ex.v3 ? `
          <div class="verb-example-row">
            <div>
              <div class="verb-example-tense">V3 · Perfect</div>
              <div class="verb-example-text">${escapeHTML(ex.v3)}</div>
            </div>
            <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(ex.v3)}" aria-label="V3 cümlesini dinle">${icons.volume(14)}</button>
          </div>
        ` : ''}
      </div>
      ${verb.tip ? `<div class="verb-tip-banner">${escapeHTML(verb.tip)}</div>` : ''}
    `
        : ''
    }

    <div class="stage-actions-clean">
      ${
        !revealed
          ? `<button type="button" class="btn-stage-reveal" style="flex:1;" data-studio-reveal>Çekimleri Göster</button>
             <button type="button" class="btn-stage-again" data-studio-next>Atla ${icons.chevronRight(15)}</button>`
          : `
            <button type="button" class="btn-stage-know" style="flex:1;justify-content:center;" data-studio-grade="know" data-verb-id="${verb.id}">
              ${icons.check(15)} Biliyorum (+15 XP)
            </button>
            <button type="button" class="btn-stage-again" style="flex:1;justify-content:center;" data-studio-grade="review" data-verb-id="${verb.id}">
              ${icons.refresh(14)} Tekrar Et
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-verb-save-note="${verb.id}" title="Notlarıma Ekle">
              ${icons.note(14)}
            </button>
          `
      }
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

      <div class="stage-actions-clean">
        ${
          !drillResult
            ? `<button type="submit" class="btn-stage-reveal" style="flex:1;">Kontrol Et</button>`
            : `<button type="button" class="btn-stage-know" style="flex:1;justify-content:center;" data-studio-next>Sonraki Fiil ${icons.chevronRight(15)}</button>`
        }
        <button type="button" class="btn-stage-again" data-studio-next>Atla</button>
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

      <div style="margin-top:14px;">
        <label class="field-label" for="blank-ans">Boşluğa gelecek fiil</label>
        <input
          id="blank-ans"
          name="blankAns"
          type="text"
          autocomplete="off"
          spellcheck="false"
          class="drill-input ${inputCls}"
          placeholder="${escapeHTML(verb.v1)} fiilinin doğru hali..."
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
            <button type="button" class="mini-speak-btn" data-speak-sentence="${escapeHTML(fullSentence)}" title="Tam cümleyi dinle">
              ${icons.volume(14)}
            </button>
          </div>
        </div>
      `
          : ''
      }

      <div class="stage-actions-clean">
        ${
          !blankResult
            ? `<button type="submit" class="btn-stage-reveal" style="flex:1;">Kontrol Et</button>`
            : `<button type="button" class="btn-stage-know" style="flex:1;justify-content:center;" data-studio-next>Sonraki Cümle ${icons.chevronRight(15)}</button>`
        }
        <button type="button" class="btn-stage-again" data-studio-next>Atla</button>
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
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Irregular Verbs (${verbs.length})</h3>
          <p class="card-subtitle">Ara, British aksanla dinle veya kartta çalış</p>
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

      ${
        verbs.length === 0
          ? `<div class="empty-state">Aramanızla eşleşen fiil bulunamadı.</div>`
          : `<div class="mobile-study-list">
              ${verbs
                .map((v) => {
                  const m = student.verbMastery?.[v.id] || { status: 'new' };
                  const badgeClass = m.status === 'mastered' ? 'present' : m.status === 'review' ? 'late' : 'navy';
                  const badgeText = m.status === 'mastered' ? 'Pekişti' : m.status === 'review' ? 'Tekrar' : 'Yeni';
                  return `
                    <div class="study-list-card">
                      <div style="min-width:0;flex:1;">
                        <div class="study-list-head">
                          <span class="study-list-word">${escapeHTML(v.v1)} · ${escapeHTML(v.v2)} · ${escapeHTML(v.v3)}</span>
                          <span class="status-badge ${badgeClass}" style="font-size:0.68rem;padding:2px 8px;">${badgeText}</span>
                        </div>
                        <div class="study-list-tr">${escapeHTML(v.tr)}</div>
                      </div>
                      <div class="study-list-actions">
                        <button type="button" class="mini-speak-btn" data-speak-triplet="${v.id}" aria-label="${escapeHTML(v.v1)} dinle">${icons.volume(15)}</button>
                        <button type="button" class="btn btn-secondary btn-xs" data-jump-verb="${v.id}">Aç</button>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>`
      }
    </div>
  `;
}
