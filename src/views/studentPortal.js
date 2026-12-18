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

// 1. STUDENT HOME ("Ana Sayfa") — Calm Study & Schedule Workspace (not a discipline tracker)
export function renderStudentHomeView(studentId, { checkinMsg = null, checkinCodePrefill = '' } = {}) {
  const student = store.getStudentById(studentId);
  if (!student) return '';
  const displayName = store.getStudentDisplayName(student);
  const groups = store.getStudentGroups(student.id);
  const verbStats = store.getStudentVerbStats(student.id);
  const att = store.getStudentAttendanceStats(student.id);
  const attHistory = store.getStudentAttendanceHistory(student.id, 5);
  const pm = store.getStudentPlusMinus(student.id);
  const missions = store.getStudentMissions(student.id);
  const announcements = store.getStudentAnnouncements(student.id);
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
      ${icons.motifRings()}
      <div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          ${groups
            .map(
              (g) => `
            <span style="font-size:0.72rem;font-weight:600;padding:4px 11px;border-radius:var(--radius-full);background:rgba(255,255,255,0.12);color:#EBF2FB;border:1px solid rgba(255,255,255,0.18);">
              ${escapeHTML(g.name)}
            </span>
          `
            )
            .join('')}
          ${
            student.canManagePlusMinus
              ? `<span style="font-size:0.72rem;font-weight:600;padding:4px 11px;border-radius:var(--radius-full);background:rgba(207,160,68,0.2);color:#F6D78F;border:1px solid rgba(207,160,68,0.4);">
                  Yetkili Öğrenci
                </span>`
              : ''
          }
        </div>
        <h2 class="student-home-title">Hoş geldin, ${escapeHTML(displayName)}</h2>
        <p class="student-home-sub">
          ${
            student.bio
              ? escapeHTML(student.bio)
              : 'İngilizce çalışma konularını, duyuruları, notlarını ve düzensiz fiil pratiğini tek ekrandan yönet.'
          }
        </p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button type="button" class="btn-stage-reveal" data-student-nav="student-verbs">
          Irregular Verbs Çalış
        </button>
        <button type="button" class="btn-stage-again" data-student-nav="student-notes">
          ${icons.note(15)} Notlarım
        </button>
      </div>
    </section>

    <section class="ledger-strip" aria-label="Özet bilgilerin">
      <div class="ledger-cell">
        <span class="ledger-label">Irregular Verbs</span>
        <span class="ledger-value">${verbStats.mastered} / ${verbStats.total}</span>
        <span class="ledger-note">Pekiştirilen fiil · ${verbStats.review} tekrar bekliyor</span>
      </div>
      <div class="ledger-cell">
        <span class="ledger-label">Çalışma Konuları</span>
        <span class="ledger-value">${missions.length}</span>
        <span class="ledger-note">Kayıtlı olduğun gruplardaki konular</span>
      </div>
      <div class="ledger-cell">
        <span class="ledger-label">Net Artı / Eksi</span>
        <span class="ledger-value" style="color:${pm.net > 0 ? 'var(--present)' : pm.net < 0 ? 'var(--absent)' : 'var(--ink-primary)'};">
          ${pm.net > 0 ? `+${pm.net}` : pm.net}
        </span>
        <span class="ledger-note">${
          pm.cancelledPairs > 0 ? `${pm.cancelledPairs} çift birbirini götürdü` : 'Artı ve eksi 1-1 birbirini götürür'
        }</span>
      </div>
      <div class="ledger-cell">
        <span class="ledger-label">Katılım</span>
        <span class="ledger-value">%${att.rate}</span>
        <span class="ledger-note">${att.present + att.late}/${att.total} ders kaydı</span>
      </div>
    </section>

    <div class="section-grid-2">
      <div>
        ${
          announcements.length > 0
            ? `
          <div class="panel">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">${icons.megaphone(16)} Duyurular</h3>
                <p class="panel-subtitle">${escapeHTML(store.state.teacherName)} tarafından paylaşılan güncel duyurular</p>
              </div>
            </div>
            <div class="panel-body-flush">
              <div class="list-rows">
                ${announcements
                  .slice(0, 4)
                  .map((a) => {
                    const target = a.classId === 'all' ? 'Tüm Gruplar' : store.getClassById(a.classId)?.name || '';
                    return `
                      <div class="list-row" style="align-items:flex-start;">
                        <div class="list-row-main" style="flex:1;">
                          <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:3px;">
                            ${a.pinned ? `<span class="status-badge late" style="padding:2px 8px;">${icons.pin(11)} Sabit</span>` : ''}
                            <span class="list-row-title">${escapeHTML(a.title)}</span>
                            <span class="group-tag">${escapeHTML(target)}</span>
                          </div>
                          <div class="list-row-sub" style="white-space:pre-line;">${escapeHTML(a.body)}</div>
                          <div style="font-size:0.72rem;color:var(--ink-muted);margin-top:5px;">${formatShortDateTR(a.date)}</div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          </div>
        `
            : ''
        }

        <div class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Çalışma Konuları & Görevler</h3>
              <p class="panel-subtitle">Ders öncesinde hazırlanabileceğin konular ve tarihleri</p>
            </div>
            <button class="btn btn-ghost btn-sm" data-student-nav="student-missions">Tümü</button>
          </div>
          <div class="panel-body-flush">
            ${
              missions.length === 0
                ? `<div class="empty-state">
                    <p class="empty-state-title">Şu an tanımlı bir konu yok</p>
                    <p class="empty-state-desc">Yeni bir çalışma eklendiğinde burada görünür.</p>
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
                              <div style="font-size:0.74rem;color:var(--ink-muted);margin-top:6px;">
                                Tarih: ${formatShortDateTR(m.dueDate)} · ${formatDaysRemainingTR(m.dueDate)}
                              </div>
                            </div>
                            <div style="flex-shrink:0;">
                              ${
                                isVerb
                                  ? `<button class="btn btn-primary btn-sm" data-student-nav="student-verbs">Stüdyoda Çalış</button>`
                                  : `<button class="btn ${isStudied ? 'btn-primary' : 'btn-secondary'} btn-sm" data-toggle-studied="${m.id}">
                                      ${isStudied ? `${icons.check(14)} Hazırım` : 'Çalıştım İşaretle'}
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
              <h3 class="panel-title">Tekrar Edilecek Fiiller</h3>
              <p class="panel-subtitle">Bir fiile tıklayarak doğrudan kartına geçebilirsin</p>
            </div>
            <button class="btn btn-ghost btn-sm" data-student-nav="student-verbs">${IRREGULAR_VERBS.length} Fiilin Tümü</button>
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
              <h3 class="panel-title">Ders Programım</h3>
              <p class="panel-subtitle">Katılabileceğin gruplar</p>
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
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Son Yoklama Kayıtlarım</h3>
              <p class="panel-subtitle">Grup bazlı katılım geçmişin</p>
            </div>
          </div>
          <div class="panel-body-flush">
            ${
              attHistory.length === 0
                ? `<div class="empty-state"><p class="empty-state-desc">Henüz yoklama kaydı yok.</p></div>`
                : `<div class="list-rows">
                    ${attHistory
                      .map((h) => {
                        const meta = ATT_LABEL[h.status] || { text: h.status, cls: 'navy' };
                        return `
                          <div class="list-row">
                            <div>
                              <div class="list-row-title">${escapeHTML(h.groupName)}</div>
                              <div class="list-row-sub">${formatShortDateTR(h.date)}${h.note ? ` · ${escapeHTML(h.note)}` : ''}</div>
                            </div>
                            <span class="status-badge ${meta.cls}">${meta.text}</span>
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
              <h3 class="panel-title">Artı / Eksi Durumum</h3>
              <p class="panel-subtitle">Aktif bakiye</p>
            </div>
            <span class="net-score ${pm.net > 0 ? 'pos' : pm.net < 0 ? 'neg' : 'zero'}">${pm.net > 0 ? `+${pm.net}` : pm.net}</span>
          </div>
          <div class="panel-body">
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
          <h3 style="margin:0;font-size:1.08rem;font-weight:700;color:var(--ink-primary);">
            ${alreadyCheckedIn ? 'Yoklaman Onaylandı' : 'Tahtadaki 15 Saniyelik Kodu Gir veya QR Okut'}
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

// 2. STUDENT STUDY TOPICS VIEW ("Çalışma Konuları")
export function renderStudentMissionsView(studentId) {
  const student = store.getStudentById(studentId);
  if (!student) return '';
  const missions = store.getStudentMissions(student.id);

  return `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Çalışma Konuları & Ödevler</h2>
          <p class="panel-subtitle">Zorlayıcı yüzde takibi yerine rahatça hazırlanabileceğin çalışma listesi</p>
        </div>
        <button class="btn btn-primary btn-sm" data-student-nav="student-verbs">
          ${icons.bookOpen(15)} Irregular Verbs Stüdyosu
        </button>
      </div>
      <div class="panel-body-flush">
        ${
          missions.length === 0
            ? `<div class="empty-state">
                <p class="empty-state-title">Aktif çalışma konusu yok</p>
                <p class="empty-state-desc">Yeni bir konu eklendiğinde burada görünecektir.</p>
              </div>`
            : `<div class="list-rows">
                ${missions
                  .map((m) => {
                    const grp = store.getClassById(m.classId);
                    const isVerbMission = m.type === 'irregular-verbs';
                    const isStudied = Boolean(student.studiedMissions?.[m.id]);
                    return `
                      <div class="list-row" style="align-items:flex-start;">
                        <div class="list-row-main" style="flex:1;">
                          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <span class="list-row-title">${escapeHTML(m.title)}</span>
                            <span class="group-tag">${escapeHTML(grp?.name || '')}</span>
                          </div>
                          <div class="list-row-sub">${escapeHTML(m.description)}</div>
                          <div style="font-size:0.74rem;color:var(--ink-muted);margin-top:6px;">
                            Tarih: ${formatShortDateTR(m.dueDate)} · ${formatDaysRemainingTR(m.dueDate)}
                          </div>
                        </div>
                        <div style="flex-shrink:0;">
                          ${
                            isVerbMission
                              ? `<button class="btn btn-primary btn-sm" data-student-nav="student-verbs">Stüdyoda Çalış</button>`
                              : `<button class="btn ${isStudied ? 'btn-primary' : 'btn-secondary'} btn-sm" data-toggle-studied="${m.id}">
                                  ${isStudied ? `${icons.check(14)} Hazırım` : 'Çalıştım İşaretle'}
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
  `;
}

// 3. STUDENT PROFILE EDITOR ("Profilim")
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
          <div style="display:flex;align-items:center;gap:12px;padding:14px;background:var(--canvas);border:1.5px solid var(--border);border-radius:var(--radius-md);">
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

// 4. IRREGULAR VERBS STUDY STUDIO (All 105 Verbs, Locked Verb ID Bug-Free State, British Audio, Tactile Motion)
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

  const animClass = stageAnim === 'ok' ? 'anim-ok' : stageAnim === 'wrong' ? 'anim-wrong' : stageAnim === 'enter' ? 'anim-enter' : '';

  return `
    <div class="view-toolbar">
      <div class="toolbar-group">
        <div class="segmented" role="tablist" aria-label="Çalışma modu">
          <button class="seg-btn ${mode === 'flashcard' ? 'is-active' : ''}" data-studio-mode="flashcard">
            ${icons.layers(14)} Kartlarla Çalış
          </button>
          <button class="seg-btn ${mode === 'drill' ? 'is-active' : ''}" data-studio-mode="drill">
            ${icons.keyboard(14)} Yazarak Test Et
          </button>
          <button class="seg-btn ${mode === 'list' ? 'is-active' : ''}" data-studio-mode="list">
            ${icons.list(14)} Tüm Fiiller (${IRREGULAR_VERBS.length})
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
            ${icons.motifRings()}
            <div class="verb-stage-top">
              <span class="stage-group-tag">${escapeHTML(groupObj?.name || '')}</span>
              <span class="stage-counter">Kart ${cardPos + 1} / ${activeDeck.length}</span>
            </div>

            <div class="verb-hero-row">
              <div>
                <p class="verb-specimen">${escapeHTML(currentVerb.v1)}</p>
                <p class="verb-tr">${escapeHTML(currentVerb.tr)}</p>
              </div>
              <button
                type="button"
                class="audio-btn ${isAudioPlaying ? 'is-playing' : ''}"
                data-speak-triplet="${currentVerb.id}"
                title="İngiliz aksanıyla (en-GB) 3 halini dinle"
              >
                ${
                  isAudioPlaying
                    ? `<span class="audio-bars"><span></span><span></span><span></span></span> Dinleniyor...`
                    : `${icons.volume(16)} UK Telaffuz (V1-V2-V3)`
                }
              </button>
            </div>

            ${
              mode === 'flashcard'
                ? renderFlashcardBody(currentVerb, revealed)
                : renderDrillBody(currentVerb, drillV2, drillV3, drillResult)
            }
          </div>
        </div>

        <aside style="display:flex;flex-direction:column;gap:18px;">
          <div class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Çalışma Özeti</h2>
                <p class="panel-subtitle">Toplam ${stats.total} düzensiz fiil</p>
              </div>
            </div>
            <div class="panel-body" style="display:flex;flex-direction:column;gap:16px;">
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
                <div style="padding:10px 6px;background:var(--canvas);border:1px solid var(--border);border-radius:14px;">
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
                      .slice(0, 10)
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
  return `
    <div class="verb-forms-grid">
      <button type="button" class="verb-form-box is-clickable" data-speak-word="${escapeHTML(verb.v1)}" title="Dinle">
        <div class="verb-form-inner">
          <div class="verb-form-label"><span>V1 · Base</span> ${icons.volume(13)}</div>
          <div class="verb-form-word">${escapeHTML(verb.v1)}</div>
        </div>
      </button>
      ${
        revealed
          ? `<button type="button" class="verb-form-box is-clickable is-revealed" data-speak-word="${escapeHTML(verb.v1 === 'read' ? 'red' : verb.v2)}" title="Dinle">
              <div class="verb-form-inner">
                <div class="verb-form-label"><span>V2 · Past</span> ${icons.volume(13)}</div>
                <div class="verb-form-word">${escapeHTML(verb.v2)}</div>
              </div>
            </button>
            <button type="button" class="verb-form-box is-clickable is-revealed" data-speak-word="${escapeHTML(verb.v1 === 'read' ? 'red' : verb.v3)}" title="Dinle">
              <div class="verb-form-inner">
                <div class="verb-form-label"><span>V3 · Participle</span> ${icons.volume(13)}</div>
                <div class="verb-form-word">${escapeHTML(verb.v3)}</div>
              </div>
            </button>`
          : `<button type="button" class="verb-form-box is-clickable" data-studio-reveal>
              <div class="verb-form-inner">
                <div class="verb-form-label"><span>V2 · Past</span></div>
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

    ${revealed ? `<div class="verb-example-box">“${escapeHTML(verb.example)}”</div>` : ''}

    <div class="stage-actions">
      ${
        !revealed
          ? `<button type="button" class="btn-stage-reveal" data-studio-reveal>Çekimleri Göster</button>`
          : `
            <button type="button" class="btn-stage-know" data-studio-grade="know" data-verb-id="${verb.id}">
              ${icons.check(16)} Biliyorum
            </button>
            <button type="button" class="btn-stage-again" data-studio-grade="review" data-verb-id="${verb.id}">
              ${icons.refresh(15)} Tekrar Et
            </button>
          `
      }
      <button type="button" class="btn-stage-again" style="margin-left:auto;" data-studio-next>
        Sonraki ${icons.chevronRight(15)}
      </button>
    </div>

    <div class="stage-kbd-hint">
      İpucu: Herhangi bir fiil kutusuna tıklayarak o halin İngiliz aksanını tek tek dinleyebilir, Boşluk tuşuyla çekimleri açabilirsin.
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
          <label class="field-label" style="color:#C3D5EC;" for="drill-v2">V2 · Past Simple</label>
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
          <label class="field-label" style="color:#C3D5EC;" for="drill-v3">V3 · Past Participle</label>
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
          <div style="margin-top:6px;opacity:0.92;font-style:italic;">“${escapeHTML(verb.example)}”</div>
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
          <h2 class="panel-title">Tüm Irregular Verbs Listesi (${verbs.length})</h2>
          <p class="panel-subtitle">İngilizce veya Türkçe arayabilir, UK telaffuzunu dinleyip istediğin fiili kartta çalışabilirsin</p>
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
              <th>Durum</th>
              <th style="text-align:right;">İşlem</th>
            </tr>
          </thead>
          <tbody>
            ${
              verbs.length === 0
                ? `<tr><td colspan="6" class="empty-state">Aramanızla eşleşen fiil bulunamadı.</td></tr>`
                : verbs
                    .map((v) => {
                      const m = student.verbMastery?.[v.id] || { status: 'new' };
                      const badgeClass = m.status === 'mastered' ? 'present' : m.status === 'review' ? 'late' : 'navy';
                      const badgeText = m.status === 'mastered' ? 'Pekişti' : m.status === 'review' ? 'Tekrar' : 'Yeni';
                      return `
                        <tr>
                          <td style="font-weight:700;color:var(--ink-primary);">${escapeHTML(v.v1)}</td>
                          <td style="font-weight:500;">${escapeHTML(v.v2)}</td>
                          <td style="font-weight:500;">${escapeHTML(v.v3)}</td>
                          <td style="color:var(--ink-secondary);">${escapeHTML(v.tr)}</td>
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
