import { store, formatDateTR, escapeHTML, getInitials } from './store.js';
import { icons } from './icons.js';
import { VERBS_BY_ID } from './data/verbs.js';
import { speakBritishWord, speakBritishVerbTriplet, stopAudio } from './audio.js';
import { renderTeacherOverview } from './views/teacherOverview.js';
import { renderAttendanceView } from './views/attendanceView.js';
import { renderPlusMinusView } from './views/plusMinusView.js';
import { renderMissionsView } from './views/missionsView.js';
import { renderStudentsView } from './views/studentsView.js';
import {
  renderStudentHomeView,
  renderStudentMissionsView,
  renderStudentProfileView,
  renderStudentVerbsStudio,
  buildVerbDeckIds,
} from './views/studentPortal.js';
import { renderStudentDrawer } from './components/studentDrawer.js';
import { renderLoginGate } from './components/loginGate.js';

const THEME_KEY = 'bbt_english_theme_v1';

const ui = {
  theme: localStorage.getItem(THEME_KEY) || 'light',
  teacherRoute: 'overview',
  studentRoute: 'student-home',
  delegateGroupId: null,
  searchQuery: '',
  attMode: 'daily',
  pmSort: 'number',
  expandedPmStudentId: null,
  studentScope: 'class',
  showNewMission: false,
  showNewStudent: false,
  showGroupManager: false,
  drawerStudentId: null,
  mobileMenuOpen: false,
  loginOpen: false,
  loginTab: 'student',
  loginError: '',
  loginAllowClose: true,
  popover: null,
  studio: {
    mode: 'flashcard', // 'flashcard' | 'drill' | 'list'
    groupFilter: 'all', // Start on full 105-verb list or filtered deck cleanly
    deckIds: [],
    currentVerbId: null,
    revealed: false,
    drillV2: '',
    drillV3: '',
    drillResult: null,
    sessionCorrect: 0,
    sessionTotal: 0,
    listSearch: '',
    stageAnim: '',
    isAudioPlaying: false,
  },
};

// Initialize stable studio deck for a student + filter without ever mutating mid-card
function initStudioDeck(studentId, groupFilter = ui.studio.groupFilter, jumpToVerbId = null) {
  const ids = buildVerbDeckIds(studentId, groupFilter);
  ui.studio.groupFilter = groupFilter;
  ui.studio.deckIds = ids;
  ui.studio.currentVerbId = jumpToVerbId && VERBS_BY_ID[jumpToVerbId] ? jumpToVerbId : ids[0] || null;
  if (jumpToVerbId && !ids.includes(jumpToVerbId)) {
    ui.studio.deckIds = [jumpToVerbId, ...ids];
  }
  ui.studio.revealed = false;
  ui.studio.drillV2 = '';
  ui.studio.drillV3 = '';
  ui.studio.drillResult = null;
  ui.studio.stageAnim = 'enter';
}

function advanceStudioCard() {
  stopAudio();
  const ids = ui.studio.deckIds;
  if (!ids.length) {
    initStudioDeck(store.state.activeStudentId, ui.studio.groupFilter);
    return;
  }
  const idx = ids.indexOf(ui.studio.currentVerbId);
  const nextIdx = idx >= 0 && idx + 1 < ids.length ? idx + 1 : 0;
  ui.studio.currentVerbId = ids[nextIdx];
  ui.studio.revealed = false;
  ui.studio.drillV2 = '';
  ui.studio.drillV3 = '';
  ui.studio.drillResult = null;
  ui.studio.stageAnim = 'enter';
}

const appRoot = document.getElementById('app');
const portalRoot = document.getElementById('portal-root');
const toastRoot = document.getElementById('toast-root');

function showToast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, 2400);
}

function getPageTitle() {
  if (store.state.role === 'student') {
    const smap = {
      'student-home': 'Ana Sayfa',
      'student-verbs': 'Irregular Verbs Stüdyosu',
      'student-missions': 'Çalışma Konuları',
      'student-plus-minus': 'Artı / Eksi Defteri',
      'student-profile': 'Profilim',
    };
    return smap[ui.studentRoute] || 'Ana Sayfa';
  }
  const map = {
    overview: 'Sınıf Genel Bakış',
    attendance: 'Yoklama Defteri',
    'plus-minus': 'Artı / Eksi Defteri',
    missions: 'Çalışmalar & Irregular Verbs',
    students: 'Öğrenciler & Gruplar',
  };
  return map[ui.teacherRoute] || 'BBT English';
}

function renderSidebar() {
  const isTeacher = store.state.role === 'teacher';
  const activeClass = store.getActiveClass();
  const activeStudent = store.getStudentById(store.state.activeStudentId);
  const studentDisplayName = store.getStudentDisplayName(activeStudent);
  const studentGroups = activeStudent ? store.getStudentGroups(activeStudent.id) : [];

  const teacherNav = [
    { id: 'overview', label: 'Genel Bakış', icon: icons.overview(17) },
    { id: 'attendance', label: 'Yoklama Listesi', icon: icons.attendance(17) },
    { id: 'plus-minus', label: 'Artı / Eksi', icon: icons.plusMinus(17) },
    { id: 'missions', label: 'Çalışmalar & Fiiller', icon: icons.missions(17) },
    {
      id: 'students',
      label: 'Öğrenciler & Yetki',
      icon: icons.students(17),
      badge: String(store.getAllStudents().length),
    },
  ];

  const studentNav = [
    { id: 'student-home', label: 'Ana Sayfa', icon: icons.home(17) },
    { id: 'student-verbs', label: 'Irregular Verbs', icon: icons.bookOpen(17) },
    { id: 'student-missions', label: 'Çalışma Konuları', icon: icons.missions(17) },
    ...(activeStudent?.canManagePlusMinus
      ? [{ id: 'student-plus-minus', label: 'Artı / Eksi Defteri', icon: icons.plusMinus(17), badge: 'Yetkili' }]
      : []),
    { id: 'student-profile', label: 'Profilim', icon: icons.user(17) },
  ];

  return `
    <div class="sidebar-backdrop ${ui.mobileMenuOpen ? 'is-open' : ''}" data-close-mobile-menu></div>
    <aside class="sidebar ${ui.mobileMenuOpen ? 'is-open' : ''}" aria-label="Ana menü">
      <div class="sidebar-brand">
        <div class="brand-crest">${icons.crest(38)}</div>
        <div>
          <div class="brand-title">BBT English</div>
          <div class="brand-subtitle">${isTeacher ? escapeHTML(store.state.teacherName) : 'Çalışma Paneli'}</div>
        </div>
      </div>

      ${
        isTeacher
          ? `
        <div class="sidebar-section">
          <div class="sidebar-section-head">
            <span class="sidebar-label">Gruplar</span>
            <button type="button" class="sidebar-mini-action" data-open-group-manager>
              ${icons.edit(12)} Düzenle
            </button>
          </div>
          <div class="group-list" role="group" aria-label="Grup seçimi">
            ${store.state.classes
              .map((c) => {
                const count = store.getClassStudents(c.id).length;
                return `
                  <button
                    type="button"
                    class="group-row-btn ${c.id === activeClass.id ? 'is-active' : ''}"
                    data-select-class="${c.id}"
                  >
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHTML(c.name)}</span>
                    <span class="group-row-count">${count}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
          <div class="class-meta-note">${escapeHTML(activeClass.schedule)}</div>
        </div>
      `
          : `
        <div class="sidebar-section">
          <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,0.07);border:1px solid var(--border-navy);">
            <span class="avatar-chip" style="width:36px;height:36px;${store.getAvatarStyle(activeStudent)}">${escapeHTML(getInitials(studentDisplayName))}</span>
            <div style="min-width:0;">
              <div style="font-size:var(--text-sm);font-weight:600;color:#FFFFFF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHTML(studentDisplayName)}</div>
              <div style="font-size:0.72rem;color:var(--ink-on-navy-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                ${escapeHTML(studentGroups.map((g) => g.name).join(' · '))}
              </div>
            </div>
          </div>
        </div>
      `
      }

      <nav class="sidebar-nav">
        ${(isTeacher ? teacherNav : studentNav)
          .map((item) => {
            const active = isTeacher ? ui.teacherRoute === item.id : ui.studentRoute === item.id;
            const attr = isTeacher ? `data-nav="${item.id}"` : `data-student-nav="${item.id}"`;
            return `
              <button type="button" class="nav-item ${active ? 'is-active' : ''}" ${attr}>
                ${item.icon}
                <span>${item.label}</span>
                ${item.badge ? `<span class="nav-item-badge">${item.badge}</span>` : ''}
              </button>
            `;
          })
          .join('')}
      </nav>

      <div class="sidebar-footer">
        ${
          isTeacher
            ? `
          <button type="button" class="sidebar-footer-link" data-open-login="student">
            ${icons.login(14)} Öğrenci Giriş Ekranı
          </button>
        `
            : `
          <button type="button" class="sidebar-footer-link" data-logout>
            ${icons.logout(14)} Çıkış Yap
          </button>
        `
        }
      </div>
    </aside>
  `;
}

function renderTopbar() {
  const isTeacher = store.state.role === 'teacher';
  const activeClass = store.getActiveClass();
  const activeStudent = store.getStudentById(store.state.activeStudentId);
  const showSearch = isTeacher || (activeStudent?.canManagePlusMinus && ui.studentRoute === 'student-plus-minus');

  return `
    <header class="topbar">
      <div class="topbar-left">
        <button type="button" class="mobile-menu-btn" data-open-mobile-menu aria-label="Menüyü aç">
          ${icons.menu(18)}
        </button>
        <h1 class="page-title">${escapeHTML(getPageTitle())}</h1>
        <span class="topbar-context">
          ${
            isTeacher
              ? `${escapeHTML(activeClass.name)} · ${escapeHTML(formatDateTR(store.state.selectedDate))}`
              : `${escapeHTML(store.getStudentDisplayName(activeStudent))}`
          }
        </span>
      </div>

      <div class="topbar-right">
        ${
          showSearch
            ? `
          <div class="search-box">
            ${icons.search(15)}
            <input
              type="search"
              class="search-input"
              placeholder="Öğrenci ara..."
              value="${escapeHTML(ui.searchQuery)}"
              data-global-search
              aria-label="Öğrenci ara"
            />
          </div>
        `
            : ''
        }
        <button
          type="button"
          class="theme-toggle-btn"
          data-toggle-theme
          title="Göz dostu gündüz/gece temasını değiştir"
          aria-label="Tema değiştir"
        >
          ${ui.theme === 'dark' ? icons.sun(15) : icons.moon(15)}
          <span class="theme-toggle-label">${ui.theme === 'dark' ? 'Gündüz' : 'Gece'}</span>
        </button>
      </div>
    </header>
  `;
}

function renderMainView() {
  if (store.state.role === 'student') {
    const sid = store.state.activeStudentId;
    const student = store.getStudentById(sid);
    if (!student) return '';

    if (ui.studentRoute === 'student-plus-minus' && !student.canManagePlusMinus) {
      ui.studentRoute = 'student-home';
    }

    switch (ui.studentRoute) {
      case 'student-verbs':
        if (!ui.studio.currentVerbId || !ui.studio.deckIds.length) {
          initStudioDeck(sid, ui.studio.groupFilter);
        }
        return renderStudentVerbsStudio(sid, ui.studio);
      case 'student-missions':
        return renderStudentMissionsView(sid);
      case 'student-profile':
        return renderStudentProfileView(sid);
      case 'student-plus-minus': {
        const allowedGroups = store.getStudentGroups(sid);
        const validGid =
          allowedGroups.find((g) => g.id === ui.delegateGroupId)?.id || allowedGroups[0]?.id;
        ui.delegateGroupId = validGid;
        return renderPlusMinusView({
          classId: validGid,
          searchQuery: ui.searchQuery,
          pmSort: ui.pmSort,
          expandedStudentId: ui.expandedPmStudentId,
          isStudentDelegate: true,
          allowedGroups,
        });
      }
      case 'student-home':
      default:
        return renderStudentHomeView(sid);
    }
  }

  switch (ui.teacherRoute) {
    case 'attendance':
      return renderAttendanceView({ searchQuery: ui.searchQuery, attMode: ui.attMode });
    case 'plus-minus':
      return renderPlusMinusView({
        searchQuery: ui.searchQuery,
        pmSort: ui.pmSort,
        expandedStudentId: ui.expandedPmStudentId,
        isStudentDelegate: false,
      });
    case 'missions':
      return renderMissionsView({ searchQuery: ui.searchQuery, showNewMission: ui.showNewMission });
    case 'students':
      return renderStudentsView({
        searchQuery: ui.searchQuery,
        showNewStudent: ui.showNewStudent,
        showGroupManager: ui.showGroupManager,
        studentScope: ui.studentScope,
      });
    case 'overview':
    default:
      return renderTeacherOverview({ searchQuery: ui.searchQuery });
  }
}

function renderPopover() {
  if (!ui.popover) return '';
  const { type, studentId, x, y } = ui.popover;
  const student = store.getStudentById(studentId);
  if (!student) return '';
  const displayName = store.getStudentDisplayName(student);
  const clampedX = Math.min(Math.max(12, x), window.innerWidth - 310);
  const clampedY = Math.min(Math.max(12, y), window.innerHeight - 180);

  return `
    <div class="popover-backdrop" data-close-popover></div>
    <div class="reason-popover" style="left:${clampedX}px;top:${clampedY}px;" role="dialog" aria-label="Artı eksi notu">
      <p class="popover-title" style="margin-bottom:4px;">
        ${escapeHTML(displayName)} · ${type === 'plus' ? '+1 Artı' : '−1 Eksi'}
      </p>
      <p style="margin:0 0 10px;font-size:0.72rem;color:var(--ink-muted);">
        İsteğe bağlı not yazabilir veya boş bırakabilirsiniz.
      </p>
      <form data-pm-submit-form style="display:flex;flex-direction:column;gap:8px;">
        <input
          id="pm-note-input"
          type="text"
          name="reason"
          class="text-input"
          placeholder="Özel not (isteğe bağlı)..."
          autocomplete="off"
          style="font-size:var(--text-xs);padding:8px 11px;"
        />
        <div style="display:flex;justify-content:flex-end;gap:6px;">
          <button type="button" class="btn btn-ghost btn-sm" data-close-popover>Vazgeç</button>
          <button
            type="submit"
            class="btn btn-sm ${type === 'plus' ? 'pm-trigger-plus' : 'pm-trigger-minus'}"
            style="border:1.5px solid;"
          >
            ${type === 'plus' ? '+1 Artı Ekle' : '−1 Eksi Ekle'}
          </button>
        </div>
      </form>
    </div>
  `;
}

function renderPortals() {
  const parts = [];
  if (ui.drawerStudentId && store.state.role === 'teacher') {
    parts.push(renderStudentDrawer(ui.drawerStudentId));
  }
  if (ui.popover) {
    parts.push(renderPopover());
  }
  if (ui.loginOpen) {
    parts.push(
      renderLoginGate({
        loginTab: ui.loginTab,
        errorMsg: ui.loginError,
        allowClose: ui.loginAllowClose,
      })
    );
  }
  portalRoot.innerHTML = parts.join('');
}

function render() {
  const activeEl = document.activeElement;
  const focusedAttr = activeEl?.matches?.('[data-global-search]')
    ? '[data-global-search]'
    : activeEl?.matches?.('[data-verb-list-search]')
      ? '[data-verb-list-search]'
      : null;
  const selStart = focusedAttr ? activeEl.selectionStart : null;

  appRoot.innerHTML = `
    <div class="app-shell">
      ${renderSidebar()}
      <div class="workspace">
        ${renderTopbar()}
        <main class="main-content">
          ${renderMainView()}
        </main>
      </div>
    </div>
  `;

  // Clear one-shot stage animation flag after painting
  ui.studio.stageAnim = '';

  renderPortals();

  if (focusedAttr) {
    const nextEl = appRoot.querySelector(focusedAttr);
    if (nextEl) {
      nextEl.focus();
      if (selStart !== null) nextEl.setSelectionRange(selStart, selStart);
    }
  }
}

function exportAttendanceCSV() {
  const activeClass = store.getActiveClass();
  const students = store.getClassStudents(activeClass.id);
  const dates = [...store.getRecordedDatesForClass(activeClass.id)].reverse();
  const header = ['No', 'Ad Soyad', 'Gruplar', ...dates, 'Grup Devam (%)'];
  const statusMap = { present: 'Geldi', late: 'Geç', absent: 'Gelmedi', excused: 'İzinli' };
  const rows = students.map((s) => {
    const stats = store.getStudentAttendanceStats(s.id, activeClass.id);
    const groupsStr = store.getStudentGroups(s.id).map((g) => g.name).join(' + ');
    const cols = dates.map((d) => {
      const st = store.getAttendanceForDate(activeClass.id, d)[s.id]?.status;
      return statusMap[st] || '';
    });
    return [s.number, store.getStudentDisplayName(s), groupsStr, ...cols, `%${stats.rate}`];
  });
  const csv = [header, ...rows]
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `BBT-English-Yoklama-${activeClass.name}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`${activeClass.name} yoklama listesi CSV olarak indirildi.`);
}

// --- Event Delegation ---
document.addEventListener('click', (e) => {
  const target = e.target.closest(
    '[data-toggle-theme], [data-nav], [data-student-nav], [data-select-class], [data-delegate-group], [data-open-mobile-menu], [data-close-mobile-menu], [data-att-mode], [data-select-date], [data-jump-date], [data-att-student], [data-mark-all-present], [data-export-attendance], [data-pm-sort], [data-pm-open], [data-close-popover], [data-pm-toggle-history], [data-pm-delete], [data-toggle-new-mission], [data-toggle-new-student], [data-toggle-group-manager], [data-open-group-manager], [data-delete-group], [data-student-scope], [data-toggle-pm-perm], [data-toggle-student-group], [data-open-student], [data-close-drawer], [data-close-drawer-backdrop], [data-open-login], [data-logout], [data-close-login], [data-login-tab], [data-fill-code], [data-studio-mode], [data-studio-group], [data-studio-reveal], [data-studio-grade], [data-studio-next], [data-jump-verb], [data-home-jump-verb], [data-speak-triplet], [data-speak-word], [data-toggle-studied]'
  );
  if (!target) return;

  if (target.hasAttribute('data-toggle-theme')) {
    ui.theme = ui.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, ui.theme);
    document.documentElement.setAttribute('data-theme', ui.theme);
    render();
    return;
  }

  if (target.hasAttribute('data-nav')) {
    ui.teacherRoute = target.getAttribute('data-nav');
    ui.mobileMenuOpen = false;
    render();
    return;
  }

  if (target.hasAttribute('data-student-nav')) {
    const nextRoute = target.getAttribute('data-student-nav');
    ui.studentRoute = nextRoute;
    ui.mobileMenuOpen = false;
    ui.searchQuery = '';
    if (nextRoute === 'student-verbs' && !ui.studio.currentVerbId) {
      initStudioDeck(store.state.activeStudentId, ui.studio.groupFilter);
    }
    render();
    return;
  }

  if (target.hasAttribute('data-select-class')) {
    store.setActiveClass(target.getAttribute('data-select-class'));
    ui.expandedPmStudentId = null;
    ui.drawerStudentId = null;
    ui.mobileMenuOpen = false;
    return;
  }

  if (target.hasAttribute('data-delegate-group')) {
    ui.delegateGroupId = target.getAttribute('data-delegate-group');
    ui.expandedPmStudentId = null;
    render();
    return;
  }

  if (target.hasAttribute('data-open-group-manager')) {
    ui.teacherRoute = 'students';
    ui.showGroupManager = true;
    ui.mobileMenuOpen = false;
    render();
    return;
  }

  if (target.hasAttribute('data-toggle-group-manager')) {
    ui.showGroupManager = !ui.showGroupManager;
    render();
    return;
  }

  if (target.hasAttribute('data-delete-group')) {
    const gid = target.getAttribute('data-delete-group');
    const grp = store.getClassById(gid);
    if (store.deleteClass(gid)) showToast(`${grp?.name || 'Grup'} silindi.`);
    return;
  }

  if (target.hasAttribute('data-student-scope')) {
    ui.studentScope = target.getAttribute('data-student-scope');
    render();
    return;
  }

  if (target.hasAttribute('data-toggle-pm-perm')) {
    const sid = target.getAttribute('data-toggle-pm-perm');
    const st = store.getStudentById(sid);
    const granted = store.toggleStudentPlusMinusPermission(sid);
    showToast(
      granted
        ? `${store.getStudentDisplayName(st)} artık Artı/Eksi atayabilir.`
        : `${store.getStudentDisplayName(st)} Artı/Eksi yetkisi kaldırıldı.`
    );
    return;
  }

  if (target.hasAttribute('data-toggle-student-group')) {
    const sid = target.getAttribute('data-toggle-student-group');
    const gid = target.getAttribute('data-group-id');
    const ok = store.toggleStudentGroupMembership(sid, gid);
    showToast(ok ? 'Öğrencinin grup hakkı güncellendi.' : 'Bir öğrenci en az bir grupta olmalıdır.');
    return;
  }

  if (target.hasAttribute('data-open-mobile-menu')) {
    ui.mobileMenuOpen = true;
    render();
    return;
  }

  if (target.hasAttribute('data-close-mobile-menu')) {
    ui.mobileMenuOpen = false;
    render();
    return;
  }

  if (target.hasAttribute('data-att-mode')) {
    ui.attMode = target.getAttribute('data-att-mode');
    render();
    return;
  }

  if (target.hasAttribute('data-select-date')) {
    store.setSelectedDate(target.getAttribute('data-select-date'));
    return;
  }

  if (target.hasAttribute('data-jump-date')) {
    ui.attMode = 'daily';
    store.setSelectedDate(target.getAttribute('data-jump-date'));
    return;
  }

  if (target.hasAttribute('data-att-student')) {
    const cid = target.getAttribute('data-att-class') || store.state.activeClassId;
    store.setAttendanceStatus(cid, target.getAttribute('data-att-student'), target.getAttribute('data-att-status'));
    return;
  }

  if (target.hasAttribute('data-mark-all-present')) {
    store.markAllPresent();
    showToast('Gruptaki tüm öğrenciler Geldi olarak işaretlendi.');
    return;
  }

  if (target.hasAttribute('data-export-attendance')) {
    exportAttendanceCSV();
    return;
  }

  if (target.hasAttribute('data-pm-sort')) {
    ui.pmSort = target.getAttribute('data-pm-sort');
    render();
    return;
  }

  if (target.hasAttribute('data-pm-open')) {
    const rect = target.getBoundingClientRect();
    ui.popover = {
      type: target.getAttribute('data-pm-open'),
      studentId: target.getAttribute('data-pm-student'),
      x: rect.left,
      y: rect.bottom + 6,
    };
    renderPortals();
    portalRoot.querySelector('#pm-note-input')?.focus();
    return;
  }

  if (target.hasAttribute('data-close-popover')) {
    ui.popover = null;
    renderPortals();
    return;
  }

  if (target.hasAttribute('data-pm-toggle-history')) {
    const sid = target.getAttribute('data-pm-toggle-history');
    ui.expandedPmStudentId = ui.expandedPmStudentId === sid ? null : sid;
    render();
    return;
  }

  if (target.hasAttribute('data-pm-delete')) {
    store.removePlusMinus(target.getAttribute('data-pm-delete'));
    showToast('Kayıt geri alındı.');
    return;
  }

  if (target.hasAttribute('data-toggle-new-mission')) {
    ui.showNewMission = !ui.showNewMission;
    render();
    return;
  }

  if (target.hasAttribute('data-toggle-new-student')) {
    ui.showNewStudent = !ui.showNewStudent;
    render();
    return;
  }

  if (target.hasAttribute('data-open-student')) {
    ui.drawerStudentId = target.getAttribute('data-open-student');
    renderPortals();
    return;
  }

  if (target.hasAttribute('data-close-drawer')) {
    ui.drawerStudentId = null;
    renderPortals();
    return;
  }

  if (target.hasAttribute('data-close-drawer-backdrop') && e.target === target) {
    ui.drawerStudentId = null;
    renderPortals();
    return;
  }

  if (target.hasAttribute('data-open-login')) {
    ui.loginOpen = true;
    ui.loginTab = target.getAttribute('data-open-login') || 'student';
    ui.loginAllowClose = true;
    ui.loginError = '';
    ui.mobileMenuOpen = false;
    renderPortals();
    portalRoot.querySelector('#student-code-input')?.focus();
    return;
  }

  if (target.hasAttribute('data-logout')) {
    stopAudio();
    ui.loginOpen = true;
    ui.loginTab = 'student';
    ui.loginAllowClose = false;
    ui.loginError = '';
    ui.mobileMenuOpen = false;
    ui.drawerStudentId = null;
    ui.popover = null;
    renderPortals();
    portalRoot.querySelector('#student-code-input')?.focus();
    return;
  }

  if (target.hasAttribute('data-close-login')) {
    ui.loginOpen = false;
    renderPortals();
    return;
  }

  if (target.hasAttribute('data-login-tab')) {
    ui.loginTab = target.getAttribute('data-login-tab');
    ui.loginError = '';
    renderPortals();
    return;
  }

  if (target.hasAttribute('data-fill-code')) {
    const input = portalRoot.querySelector('#student-code-input');
    if (input) {
      input.value = target.getAttribute('data-fill-code');
      input.focus();
    }
    return;
  }

  // --- Irregular Verbs Studio (Bug-Free Locked currentVerbId) ---
  if (target.hasAttribute('data-studio-mode')) {
    stopAudio();
    ui.studio.mode = target.getAttribute('data-studio-mode');
    ui.studio.revealed = false;
    ui.studio.drillV2 = '';
    ui.studio.drillV3 = '';
    ui.studio.drillResult = null;
    ui.studio.stageAnim = 'enter';
    render();
    if (ui.studio.mode === 'drill') document.getElementById('drill-v2')?.focus();
    return;
  }

  if (target.hasAttribute('data-studio-group')) {
    stopAudio();
    initStudioDeck(store.state.activeStudentId, target.getAttribute('data-studio-group'));
    render();
    return;
  }

  if (target.hasAttribute('data-studio-reveal')) {
    ui.studio.revealed = true;
    render();
    return;
  }

  if (target.hasAttribute('data-studio-grade')) {
    const grade = target.getAttribute('data-studio-grade');
    const verbId = target.getAttribute('data-verb-id');
    const isKnow = grade === 'know';
    ui.studio.sessionTotal++;
    if (isKnow) ui.studio.sessionCorrect++;
    // Advance cleanly on stable deckIds BEFORE store mutation notifies render
    advanceStudioCard();
    store.recordVerbAttempt(store.state.activeStudentId, verbId, isKnow, isKnow ? 'mastered' : 'review');
    showToast(isKnow ? 'Pekiştirildi olarak kaydedildi.' : 'Tekrar listesine eklendi.');
    return;
  }

  if (target.hasAttribute('data-studio-next')) {
    advanceStudioCard();
    render();
    if (ui.studio.mode === 'drill') document.getElementById('drill-v2')?.focus();
    return;
  }

  if (target.hasAttribute('data-jump-verb') || target.hasAttribute('data-home-jump-verb')) {
    const vid = target.getAttribute('data-jump-verb') || target.getAttribute('data-home-jump-verb');
    ui.studentRoute = 'student-verbs';
    if (ui.studio.mode === 'list') ui.studio.mode = 'flashcard';
    initStudioDeck(store.state.activeStudentId, 'all', vid);
    render();
    return;
  }

  if (target.hasAttribute('data-speak-triplet')) {
    const vid = target.getAttribute('data-speak-triplet');
    const v = VERBS_BY_ID[vid];
    if (v) {
      speakBritishVerbTriplet(v.v1, v.v2, v.v3, (playing) => {
        ui.studio.isAudioPlaying = playing;
        const btn = document.querySelector(`[data-speak-triplet="${vid}"]`);
        if (btn && btn.classList.contains('audio-btn')) {
          btn.classList.toggle('is-playing', playing);
          btn.innerHTML = playing
            ? `<span class="audio-bars"><span></span><span></span><span></span></span> Dinleniyor...`
            : `${icons.volume(16)} UK Telaffuz (V1-V2-V3)`;
        }
      });
    }
    return;
  }

  if (target.hasAttribute('data-speak-word')) {
    speakBritishWord(target.getAttribute('data-speak-word'));
    return;
  }

  if (target.hasAttribute('data-toggle-studied')) {
    const mid = target.getAttribute('data-toggle-studied');
    const nowReady = store.toggleMissionStudied(store.state.activeStudentId, mid);
    showToast(nowReady ? 'Hazırım olarak işaretlendi.' : 'İşaret kaldırıldı.');
  }
});

// Input & Change handlers
document.addEventListener('input', (e) => {
  if (e.target.matches('[data-global-search]')) {
    ui.searchQuery = e.target.value;
    render();
    return;
  }
  if (e.target.matches('[data-verb-list-search]')) {
    ui.studio.listSearch = e.target.value;
    render();
    return;
  }
  if (e.target.matches('#drill-v2')) ui.studio.drillV2 = e.target.value;
  if (e.target.matches('#drill-v3')) ui.studio.drillV3 = e.target.value;
});

document.addEventListener('change', (e) => {
  if (e.target.matches('[data-pick-date]')) {
    if (e.target.value) store.setSelectedDate(e.target.value);
    return;
  }
  if (e.target.matches('[data-att-note]')) {
    const cid = e.target.getAttribute('data-att-class') || store.state.activeClassId;
    store.setAttendanceNote(cid, e.target.getAttribute('data-att-note'), e.target.value);
    return;
  }
  if (e.target.matches('input[name="groupIds"]')) {
    e.target.closest('.check-pill')?.classList.toggle('is-checked', e.target.checked);
    return;
  }
  if (e.target.matches('input[name="avatarTone"]')) {
    document.querySelectorAll('.tone-swatch').forEach((el) => el.classList.remove('is-active'));
    e.target.closest('.tone-swatch')?.classList.add('is-active');
  }
});

// Form submissions
document.addEventListener('submit', (e) => {
  if (e.target.matches('[data-pm-submit-form]') && ui.popover) {
    e.preventDefault();
    const reason = (new FormData(e.target).get('reason') || '').toString().trim();
    const { studentId, type } = ui.popover;
    const student = store.getStudentById(studentId);
    ui.popover = null;
    store.addPlusMinus(studentId, type, reason);
    const updatedPm = store.getStudentPlusMinus(studentId);
    const netLabel = updatedPm.net > 0 ? `+${updatedPm.net}` : String(updatedPm.net);
    showToast(
      `${store.getStudentDisplayName(student)}: ${type === 'plus' ? '+1 Artı' : '−1 Eksi'} (Net: ${netLabel})`
    );
    return;
  }

  if (e.target.matches('[data-new-mission-form]')) {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.addMission({
      classId: store.state.activeClassId,
      type: fd.get('type'),
      title: fd.get('title'),
      description: fd.get('description') || '',
      dueDate: fd.get('dueDate'),
    });
    ui.showNewMission = false;
    showToast('Yeni çalışma konusu eklendi.');
    return;
  }

  if (e.target.matches('[data-new-student-form]')) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const groupIds = fd.getAll('groupIds').map(String).filter(Boolean);
    const created = store.addStudent({
      groupIds: groupIds.length > 0 ? groupIds : [store.state.activeClassId],
      name: fd.get('name'),
      number: fd.get('number'),
      canManagePlusMinus: Boolean(fd.get('canManagePlusMinus')),
    });
    ui.showNewStudent = false;
    showToast(`${created.name} eklendi. Giriş kodu: ${created.code}`);
    return;
  }

  if (e.target.matches('[data-edit-group-form]')) {
    e.preventDefault();
    const gid = e.target.getAttribute('data-edit-group-form');
    const fd = new FormData(e.target);
    store.updateClass(gid, {
      name: fd.get('name'),
      level: fd.get('level'),
      schedule: fd.get('schedule'),
    });
    showToast('Grup bilgileri güncellendi.');
    return;
  }

  if (e.target.matches('[data-add-group-form]')) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const created = store.addClass({
      name: fd.get('name'),
      level: fd.get('level'),
      schedule: fd.get('schedule'),
    });
    showToast(`"${created.name}" grubu oluşturuldu.`);
    return;
  }

  if (e.target.matches('[data-student-profile-form]')) {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.updateStudentProfile(store.state.activeStudentId, {
      displayName: fd.get('displayName'),
      bio: fd.get('bio'),
      avatarTone: fd.get('avatarTone'),
      weeklyVerbGoal: fd.get('weeklyVerbGoal'),
    });
    showToast('Profil bilgilerin güncellendi.');
    return;
  }

  if (e.target.matches('[data-student-code-form]')) {
    e.preventDefault();
    const code = new FormData(e.target).get('code')?.toString().trim();
    const found = store.getStudentByCode(code);
    if (!found) {
      ui.loginError = 'Bu koda ait öğrenci bulunamadı. Örnek kodları deneyebilirsiniz (örn: 1014).';
      renderPortals();
      return;
    }
    ui.loginOpen = false;
    ui.loginError = '';
    ui.studentRoute = 'student-home';
    ui.delegateGroupId = found.groupIds?.[0] || null;
    ui.searchQuery = '';
    initStudioDeck(found.id, 'all');
    store.setRole('student', found.id);
    showToast(`Hoş geldin, ${store.getStudentDisplayName(found)}!`);
    return;
  }

  if (e.target.matches('[data-teacher-pin-form]')) {
    e.preventDefault();
    const pin = new FormData(e.target).get('pin')?.toString().trim();
    if (pin !== store.state.teacherPin) {
      ui.loginError = 'Öğretmen PIN kodu hatalı (varsayılan: 0000).';
      renderPortals();
      return;
    }
    ui.loginOpen = false;
    ui.loginError = '';
    ui.searchQuery = '';
    store.setRole('teacher');
    showToast('Öğretmen paneline giriş yapıldı.');
    return;
  }

  // Drill submission: stays LOCKED on the exact submitted verb so it NEVER skips or marks another verb!
  if (e.target.matches('[data-studio-drill-form]')) {
    e.preventDefault();
    if (ui.studio.drillResult) {
      advanceStudioCard();
      render();
      document.getElementById('drill-v2')?.focus();
      return;
    }

    const verbId = e.target.getAttribute('data-verb-id');
    const verb = VERBS_BY_ID[verbId];
    if (!verb) return;

    const fd = new FormData(e.target);
    const ansV2 = String(fd.get('v2') || '').trim().toLowerCase();
    const ansV3 = String(fd.get('v3') || '').trim().toLowerCase();
    ui.studio.drillV2 = ansV2;
    ui.studio.drillV3 = ansV3;

    // Accept "was" or "were" or "was/were" for "be"
    const v2Ok =
      verb.id === 'be'
        ? ['was', 'were', 'was/were', 'was / were'].includes(ansV2)
        : ansV2 === verb.v2.toLowerCase();
    const v3Ok = ansV3 === verb.v3.toLowerCase();
    const allOk = v2Ok && v3Ok;

    // Lock currentVerbId to THIS verb until the student clicks "Sonraki Fiile Geç"
    ui.studio.currentVerbId = verb.id;
    ui.studio.drillResult = { v2Ok, v3Ok, allOk };
    ui.studio.stageAnim = allOk ? 'ok' : 'wrong';
    ui.studio.sessionTotal++;
    if (allOk) ui.studio.sessionCorrect++;

    store.recordVerbAttempt(
      store.state.activeStudentId,
      verb.id,
      allOk,
      allOk ? 'mastered' : 'review'
    );
  }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (ui.popover) {
      ui.popover = null;
      renderPortals();
    } else if (ui.drawerStudentId) {
      ui.drawerStudentId = null;
      renderPortals();
    } else if (ui.loginOpen && ui.loginAllowClose) {
      ui.loginOpen = false;
      renderPortals();
    }
    return;
  }

  // Space to flip card in flashcard mode when not typing in an input
  if (
    e.code === 'Space' &&
    store.state.role === 'student' &&
    ui.studentRoute === 'student-verbs' &&
    ui.studio.mode === 'flashcard' &&
    !ui.loginOpen &&
    !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
  ) {
    e.preventDefault();
    ui.studio.revealed = !ui.studio.revealed;
    render();
  }
});

document.documentElement.setAttribute('data-theme', ui.theme);
store.subscribe(render);
render();
