import { store, formatDateTR, escapeHTML, getInitials } from './store.js';
import { icons } from './icons.js';
import { VERBS_BY_ID } from './data/verbs.js';
import {
  speakBritishWord,
  speakBritishSentence,
  speakBritishVerbTriplet,
  setAudioRate,
  stopAudio,
} from './audio.js';
import {
  WINDOW_SECONDS,
  formatCountdownMMSS,
  computeRollingCode,
  getTimeStep,
  getSecondsRemaining,
  buildAttendanceQrUrl,
} from './security/attendanceCrypto.js';
import { getDeviceHash } from './security/deviceFingerprint.js';
import { renderQrSvg } from './security/qrSvg.js';

import { renderTeacherOverview } from './views/teacherOverview.js?v=16';
import { renderAttendanceView } from './views/attendanceView.js?v=16';
import { renderPlusMinusView } from './views/plusMinusView.js?v=16';
import { renderMissionsView } from './views/missionsView.js?v=16';
import { renderStudentsView } from './views/studentsView.js?v=16';
import { renderStudentNotesView } from './views/studentNotesView.js?v=16';
import { renderDelegateLateView } from './views/delegateLateView.js?v=16';
import {
  renderStudentHomeView,
  renderStudentProfileView,
  renderStudentVerbsStudio,
  buildVerbDeckIds,
} from './views/studentPortal.js?v=16';
import {
  renderOxfordStudio,
  loadOxford3000,
  getCachedOxfordList,
  filterOxfordWords,
} from './views/oxfordView.js?v=16';
import { renderHelpView, detectDefaultMobilePlatform } from './views/helpView.js?v=16';
import { renderGrammarStudio } from './views/grammarView.js?v=16';
import { GRAMMAR_BY_ID } from './data/grammarTopics.js';
import { renderAnnouncementBar, renderAnnouncementModals } from './components/announcementBar.js?v=16';
import { renderStudentDrawer } from './components/studentDrawer.js?v=16';
import { renderLoginGate } from './components/loginGate.js?v=16';

const THEME_KEY = 'bbt_english_theme_v1';

// Check URL query params if student scanned the smartboard QR using native phone camera
const urlParams = new URLSearchParams(window.location.search);
const initialAttSession = urlParams.get('att') || '';
const initialAttCode = urlParams.get('c') || '';

const ui = {
  theme: localStorage.getItem(THEME_KEY) || 'light',
  teacherRoute: 'overview', // 'overview' | 'attendance' | 'plus-minus' | 'missions' | 'students' | 'help'
  studentRoute: 'student-home', // 'student-home' | 'student-verbs' | 'student-oxford' | 'student-notes' | 'student-plus-minus' | 'student-late' | 'student-profile' | 'help'
  delegateGroupId: null,
  searchQuery: '',
  attMode: 'daily',
  openAnnouncementId: null,
  showNewAnnouncement: false,
  annSlideIndex: 0,
  lbScope: 'group',
  homeTab: 'missions',
  teacherFilter: 'all',
  noteSearch: '',
  editingNoteId: null,
  showNewNote: false,
  pmSort: 'number',
  expandedPmStudentId: null,
  studentScope: 'class',
  showNewMission: false,
  showNewStudent: false,
  showGroupManager: false,
  drawerStudentId: null,
  mobileMenuOpen: false,
  loginOpen: !store.localSession.loggedIn || Boolean(initialAttSession && store.state.role === 'teacher'),
  loginTab: 'student',
  loginError: '',
  loginAllowClose: Boolean(store.localSession.loggedIn),
  pwdMsg: null,
  popover: null,
  helpPlatform: detectDefaultMobilePlatform(),
  deferredInstallPrompt: null,
  liveQr: {
    sessionId: null,
    code6: '000000',
    secondsLeft: WINDOW_SECONDS,
    lastStep: -1,
  },
  checkinMsg: null,
  checkinCodePrefill: initialAttCode,
  qrScannerOpen: false,
  qrScannerStatus: '',
  studio: {
    mode: 'flashcard',
    groupFilter: 'all',
    deckIds: [],
    currentVerbId: null,
    revealed: false,
    drillV2: '',
    drillV3: '',
    drillResult: null,
    blankInput: '',
    blankResult: null,
    sessionCorrect: 0,
    sessionTotal: 0,
    listSearch: '',
    stageAnim: '',
    isAudioPlaying: false,
  },
  oxford: {
    mode: 'flashcard', // 'flashcard' | 'quiz' | 'list'
    levelFilter: 'all', // 'all' | 'A1' | 'A2' | 'B1' | 'B2' | 'review' | 'mastered'
    index: 0,
    revealed: false,
    search: '',
    listLimit: 45,
    quizPicked: null,
    quizCorrect: false,
    anim: '',
    isAudioPlaying: false,
  },
  grammar: {
    topicId: 'intransitive',
    mode: 'study', // 'study' | 'quiz'
    search: '',
    quizIndex: 0,
    quizPicked: null,
    quizScore: 0,
  },
};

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
  ui.studio.blankInput = '';
  ui.studio.blankResult = null;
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
  ui.studio.blankInput = '';
  ui.studio.blankResult = null;
  ui.studio.stageAnim = 'enter';
}

const appRoot = document.getElementById('app');
const portalRoot = document.getElementById('portal-root');
const toastRoot = document.getElementById('toast-root');

function showToast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<img src="./assets/notify-avatar.jpg" alt="" class="toast-avatar" /><span>${escapeHTML(message)}</span>`;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, 2400);
}

// --- Live 1-Minute (60s) Session-Anchored QR Ticker ---
let liveTicker = null;

function resetLiveQrTicker() {
  if (liveTicker) {
    clearInterval(liveTicker);
    liveTicker = null;
  }
  ui.liveQr = {
    sessionId: null,
    code6: '000000',
    secondsLeft: WINDOW_SECONDS,
    lastStep: -1,
  };
}

async function refreshLiveQrState(forceRender = false) {
  const sess = store.getActiveLiveSession();
  if (!sess) {
    resetLiveQrTicker();
    return;
  }

  const now = store.getServerNowMs();
  const openedAt = Number(sess.openedAt) || now;
  const isTimed = Boolean(sess.closesAt);
  const secLeft = isTimed
    ? Math.max(0, Math.ceil((sess.closesAt - now) / 1000))
    : getSecondsRemaining(now, openedAt, WINDOW_SECONDS);

  if (isTimed && secLeft <= 0) {
    resetLiveQrTicker();
    await store.closeLiveAttendanceSession({ markUncheckedAbsent: false });
    showToast('1 dakikalık yoklama süresi tamamlandı.');
    return;
  }

  const step = getTimeStep(now, openedAt, WINDOW_SECONDS);
  const sessionChanged = sess.id !== ui.liveQr.sessionId;
  const stepChanged = sessionChanged || step !== ui.liveQr.lastStep;
  ui.liveQr.sessionId = sess.id;
  ui.liveQr.secondsLeft = Math.max(1, Math.min(WINDOW_SECONDS, secLeft));

  if ((stepChanged || forceRender) && sess.secret) {
    ui.liveQr.lastStep = step;
    ui.liveQr.code6 = await computeRollingCode(sess.secret, step);
  }

  // Smoothly update ONLY QR code digits, SVG, timer text & progress bar without full re-render
  const codeEl = document.querySelector('[data-live-code-display]');
  const qrEl = document.querySelector('[data-live-qr-frame]');
  const timerEls = document.querySelectorAll('[data-live-timer-text]');
  const timerBar = document.querySelector('[data-live-timer-bar]');
  if (codeEl && (stepChanged || forceRender)) {
    codeEl.textContent = `${ui.liveQr.code6.slice(0, 3)} ${ui.liveQr.code6.slice(3)}`;
  }
  if (qrEl && (stepChanged || forceRender)) {
    qrEl.innerHTML = renderQrSvg(buildAttendanceQrUrl(sess.id, ui.liveQr.code6), {
      sizePx: 220,
      fg: '#16243A',
      bg: '#FFFFFF',
    });
  }
  timerEls.forEach((el) => {
    el.textContent = formatCountdownMMSS(ui.liveQr.secondsLeft);
  });
  if (timerBar) {
    const pct = Math.max(0, Math.min(100, Math.round((ui.liveQr.secondsLeft / WINDOW_SECONDS) * 100)));
    timerBar.style.width = `${pct}%`;
  }
}

let liveSessionPoller = null;

function ensureLiveTicker() {
  const sess = store.getActiveLiveSession();
  if (sess && !liveTicker) {
    refreshLiveQrState(true);
    liveTicker = setInterval(() => refreshLiveQrState(false), 1000);
  } else if (!sess && liveTicker) {
    resetLiveQrTicker();
  }
  // Keep lightweight cloud poll every 3s on Student Home / Teacher Attendance so live sessions appear instantly even on strict Wi-Fi
  if (!liveSessionPoller) {
    liveSessionPoller = setInterval(() => {
      if (document.visibilityState === 'visible') {
        store.refreshLiveSessionOnly();
      }
    }, 3500);
  }
}

// --- Universal Camera QR Scanner (Native BarcodeDetector + jsQR fallback for iPhone Safari / Firefox / all browsers) ---
let scannerStream = null;
let scannerRaf = null;
let cachedJsQR = null;

async function getJsQrDecoder() {
  if (cachedJsQR) return cachedJsQR;
  const mod = await import('./security/jsQR.js');
  cachedJsQR = mod.default || mod.jsQR;
  return cachedJsQR;
}

function stopQrScanner() {
  if (scannerRaf) cancelAnimationFrame(scannerRaf);
  scannerRaf = null;
  if (scannerStream) {
    scannerStream.getTracks().forEach((t) => t.stop());
    scannerStream = null;
  }
  ui.qrScannerOpen = false;
  ui.qrScannerStatus = '';
  renderPortals();
}

async function startQrScanner() {
  ui.qrScannerOpen = true;
  ui.qrScannerStatus = 'Kamera başlatılıyor...';
  renderPortals();

  if (!navigator.mediaDevices?.getUserMedia) {
    ui.qrScannerStatus =
      'Kamera erişimi yalnızca HTTPS bağlantıda çalışır. Tahtadaki 6 haneli kodu doğrudan girebilirsiniz.';
    renderPortals();
    return;
  }

  const setStatus = (msg) => {
    ui.qrScannerStatus = msg;
    const stEl = document.getElementById('qr-scanner-status');
    if (stEl) stEl.textContent = msg;
  };

  try {
    try {
      scannerStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    } catch {
      scannerStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
    }

    const video = document.getElementById('qr-video-el');
    if (!video) {
      stopQrScanner();
      return;
    }
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.muted = true;
    video.srcObject = scannerStream;
    await video.play();

    // Check if native BarcodeDetector supports qr_code (Android Chrome); otherwise use built-in jsQR (iPhone Safari, Firefox, etc.)
    let nativeDetector = null;
    if ('BarcodeDetector' in window) {
      try {
        const fmts = typeof window.BarcodeDetector.getSupportedFormats === 'function'
          ? await window.BarcodeDetector.getSupportedFormats()
          : ['qr_code'];
        if (fmts.includes('qr_code')) {
          nativeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
        }
      } catch {
        nativeDetector = null;
      }
    }

    let jsQrDecode = null;
    let canvas = null;
    let ctx = null;
    if (!nativeDetector) {
      setStatus('QR okuyucu hazırlanıyor...');
      jsQrDecode = await getJsQrDecoder();
      canvas = document.createElement('canvas');
      ctx = canvas.getContext('2d', { willReadFrequently: true });
    }

    setStatus('Tahtadaki QR kodu çerçeveye getirin...');

    let lastScanAt = 0;
    const handleDecodedRaw = async (raw) => {
      const match = String(raw || '').match(/[?&]c=(\d{6})/) || String(raw || '').match(/\b(\d{6})\b/);
      if (match) {
        const scannedCode = match[1];
        try {
          navigator.vibrate?.(60);
        } catch {
          // ignore
        }
        stopQrScanner();
        await handleStudentSelfCheckin(scannedCode);
        return true;
      }
      return false;
    };

    const scanFrame = async (now) => {
      if (!ui.qrScannerOpen) return;
      if (!video || video.readyState < 2 || !video.videoWidth) {
        scannerRaf = requestAnimationFrame(scanFrame);
        return;
      }

      if (now - lastScanAt >= 140) {
        lastScanAt = now;
        try {
          if (nativeDetector) {
            const codes = await nativeDetector.detect(video);
            if (codes.length > 0 && (await handleDecodedRaw(codes[0].rawValue))) return;
          } else if (jsQrDecode && ctx) {
            const vw = video.videoWidth;
            const vh = video.videoHeight;
            const scale = Math.min(1, 640 / Math.max(vw, vh));
            const w = Math.max(1, Math.round(vw * scale));
            const h = Math.max(1, Math.round(vh * scale));
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
            }
            ctx.drawImage(video, 0, 0, w, h);
            const imageData = ctx.getImageData(0, 0, w, h);
            const result = jsQrDecode(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
            if (result?.data && (await handleDecodedRaw(result.data))) return;
          }
        } catch {
          // ignore transient frame error
        }
      }

      if (ui.qrScannerOpen) scannerRaf = requestAnimationFrame(scanFrame);
    };

    scannerRaf = requestAnimationFrame(scanFrame);
  } catch (err) {
    const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
    setStatus(
      denied
        ? 'Kamera izni reddedildi. Tarayıcı ayarlarından kamera izni verebilir veya 6 haneli kodu yazabilirsiniz.'
        : 'Kamera başlatılamadı. Tahtadaki 6 haneli kodu doğrudan girebilirsiniz.'
    );
  }
}

async function handleStudentSelfCheckin(code6) {
  const deviceHash = await getDeviceHash();
  const res = await store.submitSelfAttendance({
    studentId: store.state.activeStudentId,
    code6,
    deviceHash,
  });
  if (res.ok) {
    ui.checkinMsg = { ok: true, text: `${res.groupName} yoklaman alındı (${res.time}).` };
    ui.checkinCodePrefill = '';
    showToast(`${res.groupName} yoklaman onaylandı!`);
  } else {
    ui.checkinMsg = { ok: false, text: res.error };
  }
  render();
}

function getPageTitle() {
  if (store.state.role === 'student') {
    const smap = {
      'student-home': 'Ana Sayfa',
      'student-verbs': 'Irregular Verbs',
      'student-oxford': 'Oxford 3000',
      'student-grammar': 'BBT Konu Kartları',
      'student-notes': 'Notlarım',
      'student-plus-minus': 'Artı / Eksi Defteri',
      'student-late': 'Geç Gelenler',
      'student-profile': 'Profilim',
      help: 'Yardım & Uygulama Kurulumu',
    };
    return smap[ui.studentRoute] || 'Ana Sayfa';
  }
  const map = {
    overview: 'Sınıf Genel Bakış',
    attendance: 'Yoklama & QR',
    'plus-minus': 'Artı / Eksi Defteri',
    missions: 'Görevler & Fiiller',
    students: 'Öğrenciler & Gruplar',
    help: 'Yardım & Uygulama Kurulumu',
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
    { id: 'attendance', label: 'Yoklama & QR', icon: icons.attendance(17) },
    { id: 'plus-minus', label: 'Artı / Eksi', icon: icons.plusMinus(17) },
    { id: 'missions', label: 'Görevler & Fiiller', icon: icons.missions(17) },
    {
      id: 'students',
      label: 'Öğrenciler & Yetki',
      icon: icons.students(17),
      badge: String(store.getAllStudents().length),
    },
    { id: 'help', label: 'Yardım & Kurulum', icon: icons.help(17) },
  ];

  const studentNav = [
    { id: 'student-home', label: 'Ana Sayfa', icon: icons.home(17) },
    { id: 'student-verbs', label: 'Irregular Verbs', icon: icons.bookOpen(17) },
    { id: 'student-oxford', label: 'Oxford 3000', icon: icons.bookmark(17) },
    { id: 'student-grammar', label: 'Konu Kartları', icon: icons.layers(17), badge: '3' },
    {
      id: 'student-notes',
      label: 'Notlarım',
      icon: icons.note(17),
      badge: String(store.getStudentNotes(activeStudent?.id).length),
    },
    ...(activeStudent?.canManagePlusMinus
      ? [
          { id: 'student-plus-minus', label: 'Artı / Eksi', icon: icons.plusMinus(17), badge: 'Yetkili' },
          { id: 'student-late', label: 'Geç Gelenler', icon: icons.clock(17), badge: 'Yetkili' },
        ]
      : []),
    { id: 'student-profile', label: 'Profilim', icon: icons.user(17) },
    { id: 'help', label: 'Yardım & Kurulum', icon: icons.help(17) },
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
        <div style="display:flex;align-items:center;justify-content:center;gap:6px;font-size:0.7rem;color:var(--ink-on-navy-muted);margin-bottom:2px;">
          <span style="width:7px;height:7px;border-radius:50%;background:${
            store.syncStatus === 'connected' ? '#4CD49E' : store.syncStatus === 'connecting' ? '#F3D185' : '#F48686'
          };"></span>
          <span>${
            store.syncStatus === 'connected'
              ? 'Canlı Bulut Bağlı'
              : store.syncStatus === 'connecting'
                ? 'Bağlanıyor...'
                : 'Yerel Mod'
          }</span>
        </div>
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

function renderMobileBottomNav() {
  const isTeacher = store.state.role === 'teacher';
  const items = isTeacher
    ? [
        { id: 'overview', label: 'Özet', icon: icons.overview(19) },
        { id: 'attendance', label: 'Yoklama', icon: icons.attendance(19) },
        { id: 'plus-minus', label: 'Artı/Eksi', icon: icons.plusMinus(19) },
        { id: 'missions', label: 'Görevler', icon: icons.missions(19) },
        { id: 'help', label: 'Yardım', icon: icons.help(19) },
      ]
    : [
        { id: 'student-home', label: 'Ana Sayfa', icon: icons.home(19) },
        { id: 'student-verbs', label: 'Fiiller', icon: icons.bookOpen(19) },
        { id: 'student-oxford', label: 'Oxford', icon: icons.bookmark(19) },
        { id: 'student-grammar', label: 'Konular', icon: icons.layers(19) },
        { id: 'help', label: 'Yardım', icon: icons.help(19) },
      ];

  return `
    <nav class="mobile-bottom-nav" aria-label="Hızlı mobil menü">
      ${items
        .map((item) => {
          const active = isTeacher ? ui.teacherRoute === item.id : ui.studentRoute === item.id;
          const attr = isTeacher ? `data-nav="${item.id}"` : `data-student-nav="${item.id}"`;
          return `
            <button type="button" class="mobile-tab ${active ? 'is-active' : ''}" ${attr}>
              ${item.icon}
              <span>${item.label}</span>
            </button>
          `;
        })
        .join('')}
    </nav>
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

    if ((ui.studentRoute === 'student-plus-minus' || ui.studentRoute === 'student-late') && !student.canManagePlusMinus) {
      ui.studentRoute = 'student-home';
    }

    switch (ui.studentRoute) {
      case 'student-verbs':
        if (!ui.studio.currentVerbId || !ui.studio.deckIds.length) {
          initStudioDeck(sid, ui.studio.groupFilter);
        }
        return renderStudentVerbsStudio(sid, ui.studio);
      case 'student-oxford':
        if (!getCachedOxfordList()) {
          loadOxford3000().then(() => render());
        }
        return renderOxfordStudio(ui);
      case 'student-grammar':
        return renderGrammarStudio(ui);
      case 'student-notes':
        return renderStudentNotesView(sid, {
          noteSearch: ui.noteSearch,
          editingNoteId: ui.editingNoteId,
          showNewNote: ui.showNewNote,
        });
      case 'student-profile':
        return renderStudentProfileView(sid, { pwdMsg: ui.pwdMsg });
      case 'help':
        return renderHelpView(ui);
      case 'student-plus-minus': {
        const allowedGroups = store.getStudentGroups(sid);
        const validGid = allowedGroups.find((g) => g.id === ui.delegateGroupId)?.id || allowedGroups[0]?.id;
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
      case 'student-late': {
        const allowedGroups = store.getStudentGroups(sid);
        const validGid = allowedGroups.find((g) => g.id === ui.delegateGroupId)?.id || allowedGroups[0]?.id;
        ui.delegateGroupId = validGid;
        return renderDelegateLateView({ studentId: sid, classId: validGid, allowedGroups });
      }
      case 'student-home':
      default:
        return renderStudentHomeView(sid, {
          checkinMsg: ui.checkinMsg,
          checkinCodePrefill: ui.checkinCodePrefill,
          lbScope: ui.lbScope,
          homeTab: ui.homeTab,
          liveQr: ui.liveQr,
        });
    }
  }

  switch (ui.teacherRoute) {
    case 'attendance':
      return renderAttendanceView({
        searchQuery: ui.searchQuery,
        attMode: ui.attMode,
        liveQr: ui.liveQr,
      });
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
    case 'help':
      return renderHelpView(ui);
    case 'overview':
    default:
      return renderTeacherOverview({ searchQuery: ui.searchQuery, teacherFilter: ui.teacherFilter });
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

function renderQrScannerOverlay() {
  if (!ui.qrScannerOpen) return '';
  return `
    <div class="scanner-overlay" role="dialog" aria-modal="true" aria-label="QR kod kamera tarayıcı">
      <div class="scanner-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="margin:0;font-size:1rem;font-weight:700;color:var(--ink-primary);">Tahta QR Kodunu Okut</h3>
          <button type="button" class="btn btn-ghost btn-sm" data-close-qr-scanner>${icons.x(16)} Kapat</button>
        </div>
        <div class="scanner-viewport">
          <video id="qr-video-el" autoplay playsinline webkit-playsinline muted></video>
          <div class="scanner-frame"></div>
        </div>
        <p id="qr-scanner-status" style="margin:12px 0 0;font-size:var(--text-xs);color:var(--ink-secondary);text-align:center;">
          ${escapeHTML(ui.qrScannerStatus)}
        </p>
      </div>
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
  if (ui.openAnnouncementId || ui.showNewAnnouncement) {
    parts.push(renderAnnouncementModals(ui));
  }
  if (ui.qrScannerOpen) {
    parts.push(renderQrScannerOverlay());
  }
  if (ui.loginOpen) {
    parts.push(
      renderLoginGate({
        loginTab: ui.loginTab,
        errorMsg: ui.loginError,
        allowClose: ui.loginAllowClose,
        theme: ui.theme,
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
      : activeEl?.matches?.('[data-oxford-search]')
        ? '[data-oxford-search]'
        : activeEl?.matches?.('[data-grammar-search]')
          ? '[data-grammar-search]'
          : activeEl?.matches?.('[data-note-search]')
            ? '[data-note-search]'
            : null;
  const selStart = focusedAttr ? activeEl.selectionStart : null;

  appRoot.innerHTML = `
    <div class="app-shell">
      ${renderSidebar()}
      <div class="workspace">
        ${renderTopbar()}
        ${renderAnnouncementBar(ui)}
        <main class="main-content">
          ${renderMainView()}
        </main>
      </div>
      ${renderMobileBottomNav()}
    </div>
  `;

  ui.studio.stageAnim = '';
  ui.oxford.anim = '';
  renderPortals();
  ensureLiveTicker();
  bindAnnouncementCarousel();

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
window.addEventListener('beforeinstallprompt', (ev) => {
  ev.preventDefault();
  ui.deferredInstallPrompt = ev;
  if (ui.teacherRoute === 'help' || ui.studentRoute === 'help') {
    render();
  }
});

document.addEventListener('click', async (e) => {
  const target = e.target.closest(
    '[data-toggle-theme], [data-nav], [data-student-nav], [data-home-tab], [data-teacher-filter], [data-select-class], [data-delegate-group], [data-open-mobile-menu], [data-close-mobile-menu], [data-att-mode], [data-select-date], [data-jump-date], [data-att-student], [data-mark-all-present], [data-export-attendance], [data-start-live-att], [data-close-live-att], [data-quick-start-qr], [data-quick-new-announcement], [data-quick-new-mission], [data-open-announcement], [data-ann-step], [data-ann-goto], [data-lb-scope], [data-open-new-ann], [data-close-ann-modal], [data-close-ann-backdrop], [data-toggle-pin-ann], [data-delete-ann], [data-delete-mission], [data-toggle-new-note], [data-toggle-note-pin], [data-start-edit-note], [data-cancel-edit-note], [data-delete-note], [data-delegate-mark-late], [data-open-qr-scanner], [data-close-qr-scanner], [data-pm-sort], [data-pm-open], [data-close-popover], [data-pm-toggle-history], [data-pm-delete], [data-toggle-new-mission], [data-toggle-new-student], [data-toggle-group-manager], [data-open-group-manager], [data-delete-group], [data-student-scope], [data-toggle-pm-perm], [data-toggle-student-group], [data-open-student], [data-close-drawer], [data-close-drawer-backdrop], [data-open-login], [data-logout], [data-close-login], [data-login-tab], [data-fill-code], [data-studio-mode], [data-studio-group], [data-studio-reveal], [data-studio-grade], [data-studio-next], [data-jump-verb], [data-home-jump-verb], [data-speak-triplet], [data-speak-word], [data-speak-sentence], [data-set-audio-rate], [data-verb-save-note], [data-oxford-mode], [data-oxford-level], [data-oxford-reveal], [data-oxford-mark], [data-oxford-next], [data-oxford-speak-word], [data-oxford-quiz-pick], [data-oxford-save-note], [data-oxford-jump], [data-oxford-more], [data-grammar-topic], [data-grammar-mode], [data-grammar-quiz-pick], [data-grammar-quiz-next], [data-grammar-save-note], [data-help-platform], [data-trigger-pwa-install], [data-toggle-studied]'
  );
  if (!target) return;

  if (target.hasAttribute('data-toggle-theme')) {
    ui.theme = ui.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, ui.theme);
    applyThemeMeta(ui.theme);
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

  if (target.hasAttribute('data-home-tab')) {
    ui.homeTab = target.getAttribute('data-home-tab') || 'missions';
    render();
    return;
  }

  if (target.hasAttribute('data-teacher-filter')) {
    ui.teacherFilter = target.getAttribute('data-teacher-filter') || 'all';
    render();
    return;
  }

  if (target.hasAttribute('data-quick-start-qr')) {
    ui.teacherRoute = 'attendance';
    ui.attMode = 'daily';
    try {
      resetLiveQrTicker();
      const res = await store.startLiveAttendanceSession({ classId: store.state.activeClassId, mode: 'quick60' });
      if (res?.session) {
        ui.liveQr = {
          sessionId: res.session.id,
          code6: res.code6 || '000000',
          secondsLeft: WINDOW_SECONDS,
          lastStep: 0,
        };
      }
      render();
      showToast('1 dakikalık QR yoklama başlatıldı!');
    } catch (err) {
      showToast(err.message || 'Canlı yoklama başlatılamadı.');
    }
    return;
  }

  if (target.hasAttribute('data-start-live-att')) {
    const mode = target.getAttribute('data-start-live-att') || 'quick60';
    try {
      resetLiveQrTicker();
      const res = await store.startLiveAttendanceSession({ classId: store.state.activeClassId, mode });
      if (res?.session) {
        ui.liveQr = {
          sessionId: res.session.id,
          code6: res.code6 || '000000',
          secondsLeft: WINDOW_SECONDS,
          lastStep: 0,
        };
      }
      render();
      showToast('1 dakikalık QR yoklama açıldı!');
    } catch (err) {
      showToast(err.message || 'Canlı yoklama başlatılamadı.');
    }
    return;
  }

  if (target.hasAttribute('data-close-live-att')) {
    const action = target.getAttribute('data-close-live-att');
    resetLiveQrTicker();
    await store.closeLiveAttendanceSession({ markUncheckedAbsent: action === 'mark-absent' });
    showToast(
      action === 'mark-absent'
        ? 'Yoklama kapatıldı; onay vermeyenler Gelmedi işaretlendi.'
        : 'Canlı QR yoklama kapatıldı.'
    );
    return;
  }

  if (target.hasAttribute('data-quick-new-announcement') || target.hasAttribute('data-open-new-ann')) {
    ui.openAnnouncementId = null;
    ui.showNewAnnouncement = true;
    renderPortals();
    portalRoot.querySelector('#ann-title')?.focus();
    return;
  }

  if (target.hasAttribute('data-open-announcement')) {
    ui.showNewAnnouncement = false;
    ui.openAnnouncementId = target.getAttribute('data-open-announcement');
    renderPortals();
    return;
  }

  if (target.hasAttribute('data-close-ann-modal') || (target.hasAttribute('data-close-ann-backdrop') && e.target === target)) {
    ui.openAnnouncementId = null;
    ui.showNewAnnouncement = false;
    renderPortals();
    return;
  }

  if (target.hasAttribute('data-ann-step')) {
    const track = document.getElementById('ann-carousel-track');
    if (track) {
      const count = Number(track.getAttribute('data-ann-count')) || 1;
      const step = Number(target.getAttribute('data-ann-step')) || 1;
      const next = (ui.annSlideIndex + step + count) % count;
      ui.annSlideIndex = next;
      track.scrollTo({ left: next * track.clientWidth, behavior: 'smooth' });
      syncAnnouncementDots(next);
    }
    return;
  }

  if (target.hasAttribute('data-ann-goto')) {
    const track = document.getElementById('ann-carousel-track');
    const idx = Number(target.getAttribute('data-ann-goto')) || 0;
    ui.annSlideIndex = idx;
    if (track) track.scrollTo({ left: idx * track.clientWidth, behavior: 'smooth' });
    syncAnnouncementDots(idx);
    return;
  }

  if (target.hasAttribute('data-lb-scope')) {
    ui.lbScope = target.getAttribute('data-lb-scope') === 'all' ? 'all' : 'group';
    render();
    return;
  }

  if (target.hasAttribute('data-quick-new-mission')) {
    ui.teacherRoute = 'missions';
    ui.showNewMission = true;
    render();
    return;
  }

  if (target.hasAttribute('data-toggle-pin-ann')) {
    store.toggleAnnouncementPin(target.getAttribute('data-toggle-pin-ann'));
    renderPortals();
    return;
  }

  if (target.hasAttribute('data-delete-ann')) {
    store.deleteAnnouncement(target.getAttribute('data-delete-ann'));
    ui.openAnnouncementId = null;
    renderPortals();
    showToast('Duyuru silindi.');
    return;
  }

  if (target.hasAttribute('data-delete-mission')) {
    store.deleteMission(target.getAttribute('data-delete-mission'));
    showToast('Görev silindi.');
    return;
  }

  // Student Notes actions
  if (target.hasAttribute('data-toggle-new-note')) {
    ui.showNewNote = !ui.showNewNote;
    render();
    return;
  }

  if (target.hasAttribute('data-toggle-note-pin')) {
    store.toggleStudentNotePin(target.getAttribute('data-toggle-note-pin'), store.state.activeStudentId);
    return;
  }

  if (target.hasAttribute('data-start-edit-note')) {
    ui.editingNoteId = target.getAttribute('data-start-edit-note');
    render();
    return;
  }

  if (target.hasAttribute('data-cancel-edit-note')) {
    ui.editingNoteId = null;
    render();
    return;
  }

  if (target.hasAttribute('data-delete-note')) {
    store.deleteStudentNote(target.getAttribute('data-delete-note'), store.state.activeStudentId);
    showToast('Not silindi.');
    return;
  }

  // Delegated Late Marking by Authorized Student
  if (target.hasAttribute('data-delegate-mark-late')) {
    const targetSid = target.getAttribute('data-delegate-mark-late');
    const cid = target.getAttribute('data-delegate-class');
    const res = await store.markStudentLateByDelegate(store.state.activeStudentId, cid, targetSid);
    if (res?.ok) {
      const st = store.getStudentById(targetSid);
      showToast(`${store.getStudentDisplayName(st)} Geç olarak işaretlendi (${res.time}).`);
    } else {
      showToast(res?.error || 'İşlem tamamlanamadı.');
    }
    return;
  }

  if (target.hasAttribute('data-open-qr-scanner')) {
    startQrScanner();
    return;
  }

  if (target.hasAttribute('data-close-qr-scanner')) {
    stopQrScanner();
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
        ? `${store.getStudentDisplayName(st)} artık Artı/Eksi ve Geç Yoklama yetkili.`
        : `${store.getStudentDisplayName(st)} yetkisi kaldırıldı.`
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
    stopQrScanner();
    store.logout();
    ui.loginOpen = true;
    ui.loginTab = 'student';
    ui.loginAllowClose = false;
    ui.loginError = '';
    ui.checkinMsg = null;
    ui.pwdMsg = null;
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

  // --- Irregular Verbs Studio ---
  if (target.hasAttribute('data-studio-mode')) {
    stopAudio();
    ui.studio.mode = target.getAttribute('data-studio-mode');
    ui.studio.revealed = false;
    ui.studio.drillV2 = '';
    ui.studio.drillV3 = '';
    ui.studio.drillResult = null;
    ui.studio.blankInput = '';
    ui.studio.blankResult = null;
    ui.studio.stageAnim = 'enter';
    render();
    if (ui.studio.mode === 'drill') document.getElementById('drill-v2')?.focus();
    if (ui.studio.mode === 'blank') document.getElementById('blank-ans')?.focus();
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
    advanceStudioCard();
    store.recordVerbAttempt(store.state.activeStudentId, verbId, isKnow, isKnow ? 'mastered' : 'review');
    showToast(isKnow ? '+15 XP · Fiil pekiştirildi!' : '+4 XP · Tekrar listesine eklendi.');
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

  if (target.hasAttribute('data-speak-sentence')) {
    speakBritishSentence(target.getAttribute('data-speak-sentence'));
    return;
  }

  if (target.hasAttribute('data-set-audio-rate')) {
    const rate = setAudioRate(target.getAttribute('data-set-audio-rate'));
    showToast(rate === 'slow' ? 'Telaffuz hızı: Yavaş (0.8x)' : 'Telaffuz hızı: Normal (1.0x)');
    render();
    return;
  }

  if (target.hasAttribute('data-verb-save-note')) {
    const vid = target.getAttribute('data-verb-save-note');
    const v = VERBS_BY_ID[vid];
    if (v) {
      store.addStudentNote(store.state.activeStudentId, {
        title: `Fiil: ${v.v1} — ${v.v2} — ${v.v3}`,
        body: `Anlam: ${v.tr}\nV1: ${v.examples?.v1 || ''}\nV2: ${v.examples?.v2 || v.example}\nV3: ${v.examples?.v3 || ''}`,
        pinned: false,
      });
      showToast(`"${v.v1}" fiili Notlarım’a kaydedildi.`);
    }
    return;
  }

  // --- Oxford 3000 Studio ---
  if (target.hasAttribute('data-oxford-mode')) {
    stopAudio();
    ui.oxford.mode = target.getAttribute('data-oxford-mode');
    ui.oxford.revealed = false;
    ui.oxford.quizPicked = null;
    ui.oxford.anim = 'enter';
    render();
    return;
  }

  if (target.hasAttribute('data-oxford-level')) {
    stopAudio();
    ui.oxford.levelFilter = target.getAttribute('data-oxford-level');
    ui.oxford.index = 0;
    ui.oxford.revealed = false;
    ui.oxford.quizPicked = null;
    ui.oxford.listLimit = 45;
    ui.oxford.anim = 'enter';
    render();
    return;
  }

  if (target.hasAttribute('data-oxford-reveal')) {
    ui.oxford.revealed = true;
    render();
    return;
  }

  if (target.hasAttribute('data-oxford-mark')) {
    const status = target.getAttribute('data-oxford-mark');
    const word = target.getAttribute('data-word');
    const all = getCachedOxfordList() || [];
    const deck = filterOxfordWords(all, store.state.activeStudentId, ui.oxford.levelFilter, '');
    ui.oxford.index = deck.length > 1 ? (ui.oxford.index + 1) % deck.length : 0;
    ui.oxford.revealed = false;
    ui.oxford.quizPicked = null;
    ui.oxford.anim = 'enter';
    store.recordOxfordWord(store.state.activeStudentId, word, status);
    showToast(status === 'mastered' ? `+10 XP · "${word}" öğrenildi!` : `+3 XP · "${word}" tekrar listesine eklendi.`);
    return;
  }

  if (target.hasAttribute('data-oxford-next')) {
    stopAudio();
    const all = getCachedOxfordList() || [];
    const deck = filterOxfordWords(all, store.state.activeStudentId, ui.oxford.levelFilter, '');
    ui.oxford.index = deck.length > 0 ? (ui.oxford.index + 1) % deck.length : 0;
    ui.oxford.revealed = false;
    ui.oxford.quizPicked = null;
    ui.oxford.anim = 'enter';
    render();
    return;
  }

  if (target.hasAttribute('data-oxford-speak-word')) {
    const w = target.getAttribute('data-oxford-speak-word');
    speakBritishWord(w, {
      onStateChange: (playing) => {
        ui.oxford.isAudioPlaying = playing;
        const btn = document.querySelector(`[data-oxford-speak-word="${CSS.escape(w)}"]`);
        if (btn && btn.classList.contains('audio-btn')) {
          btn.classList.toggle('is-playing', playing);
        }
      },
    });
    return;
  }

  if (target.hasAttribute('data-oxford-quiz-pick')) {
    const idx = Number(target.getAttribute('data-oxford-quiz-pick'));
    const ok = target.getAttribute('data-is-correct') === '1';
    const word = target.getAttribute('data-word');
    ui.oxford.quizPicked = idx;
    ui.oxford.quizCorrect = ok;
    ui.oxford.anim = ok ? 'ok' : 'wrong';
    store.recordOxfordWord(store.state.activeStudentId, word, ok ? 'mastered' : 'review');
    return;
  }

  if (target.hasAttribute('data-oxford-save-note')) {
    const w = target.getAttribute('data-oxford-save-note');
    const all = getCachedOxfordList() || [];
    const found = all.find((x) => x.w.toLowerCase() === w.toLowerCase());
    if (found) {
      store.addStudentNote(store.state.activeStudentId, {
        title: `Oxford (${found.l}): ${found.w}`,
        body: `${found.t ? `Türkçe: ${found.t}\n` : ''}${found.d ? `Tanım: ${found.d}\n` : ''}${found.e ? `Örnek: ${found.e}` : ''}`.trim(),
        pinned: false,
      });
      showToast(`"${found.w}" kelimesi Notlarım’a kaydedildi.`);
    }
    return;
  }

  if (target.hasAttribute('data-oxford-jump')) {
    const w = target.getAttribute('data-oxford-jump');
    const all = getCachedOxfordList() || [];
    ui.oxford.mode = 'flashcard';
    ui.oxford.levelFilter = 'all';
    const idx = all.findIndex((x) => x.w.toLowerCase() === w.toLowerCase());
    ui.oxford.index = idx >= 0 ? idx : 0;
    ui.oxford.revealed = true;
    ui.oxford.anim = 'enter';
    render();
    return;
  }

  if (target.hasAttribute('data-oxford-more')) {
    ui.oxford.listLimit = (ui.oxford.listLimit || 45) + 60;
    render();
    return;
  }

  // --- BBT Grammar Studio ---
  if (target.hasAttribute('data-grammar-topic')) {
    stopAudio();
    ui.grammar.topicId = target.getAttribute('data-grammar-topic');
    ui.grammar.quizIndex = 0;
    ui.grammar.quizPicked = null;
    ui.grammar.quizScore = 0;
    render();
    return;
  }

  if (target.hasAttribute('data-grammar-mode')) {
    stopAudio();
    ui.grammar.mode = target.getAttribute('data-grammar-mode');
    ui.grammar.quizIndex = 0;
    ui.grammar.quizPicked = null;
    ui.grammar.quizScore = 0;
    render();
    return;
  }

  if (target.hasAttribute('data-grammar-quiz-pick')) {
    const idx = Number(target.getAttribute('data-grammar-quiz-pick'));
    const correct = Number(target.getAttribute('data-grammar-correct'));
    ui.grammar.quizPicked = idx;
    if (idx === correct) ui.grammar.quizScore = (ui.grammar.quizScore || 0) + 1;
    render();
    return;
  }

  if (target.hasAttribute('data-grammar-quiz-next')) {
    const topic = GRAMMAR_BY_ID[ui.grammar.topicId];
    const total = topic?.quiz?.length || 1;
    if (ui.grammar.quizIndex + 1 < total) {
      ui.grammar.quizIndex++;
    } else {
      ui.grammar.quizIndex = 0;
      ui.grammar.quizScore = 0;
    }
    ui.grammar.quizPicked = null;
    render();
    return;
  }

  if (target.hasAttribute('data-grammar-save-note')) {
    const tid = target.getAttribute('data-grammar-save-note');
    const topic = GRAMMAR_BY_ID[tid];
    if (topic) {
      const sampleWords = (topic.categories || [])
        .flatMap((c) => c.items.slice(0, 6).map((i) => `${i.en} (${i.tr})`))
        .join(', ');
      store.addStudentNote(store.state.activeStudentId, {
        title: `Konu: ${topic.shortTitle}`,
        body: `${topic.summary}\n\nÖne çıkanlar: ${sampleWords}`,
        pinned: false,
      });
      showToast(`"${topic.shortTitle}" özeti Notlarım’a kaydedildi.`);
    }
    return;
  }

  // --- Help & Mobile PWA Install ---
  if (target.hasAttribute('data-help-platform')) {
    ui.helpPlatform = target.getAttribute('data-help-platform');
    render();
    return;
  }

  if (target.hasAttribute('data-trigger-pwa-install') && ui.deferredInstallPrompt) {
    const promptEv = ui.deferredInstallPrompt;
    ui.deferredInstallPrompt = null;
    await promptEv.prompt();
    await promptEv.userChoice.catch(() => {});
    render();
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
  if (e.target.matches('[data-oxford-search]')) {
    ui.oxford.search = e.target.value;
    ui.oxford.listLimit = 45;
    render();
    return;
  }
  if (e.target.matches('[data-grammar-search]')) {
    ui.grammar.search = e.target.value;
    render();
    return;
  }
  if (e.target.matches('[data-note-search]')) {
    ui.noteSearch = e.target.value;
    render();
    return;
  }
  if (e.target.matches('#drill-v2')) ui.studio.drillV2 = e.target.value;
  if (e.target.matches('#drill-v3')) ui.studio.drillV3 = e.target.value;
  if (e.target.matches('#blank-ans')) ui.studio.blankInput = e.target.value;
});

document.addEventListener('change', (e) => {
  if (e.target.matches('[data-studio-group-select]')) {
    stopAudio();
    initStudioDeck(store.state.activeStudentId, e.target.value);
    render();
    return;
  }
  if (e.target.matches('[data-oxford-level-select]')) {
    stopAudio();
    ui.oxford.levelFilter = e.target.value;
    ui.oxford.index = 0;
    ui.oxford.revealed = false;
    ui.oxford.quizPicked = null;
    ui.oxford.listLimit = 40;
    render();
    return;
  }
  if (e.target.matches('[data-grammar-topic-select]')) {
    stopAudio();
    ui.grammar.topicId = e.target.value;
    ui.grammar.search = '';
    ui.grammar.quizIndex = 0;
    ui.grammar.quizPicked = null;
    ui.grammar.quizScore = 0;
    render();
    return;
  }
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
document.addEventListener('submit', async (e) => {
  if (e.target.matches('[data-self-checkin-form]')) {
    e.preventDefault();
    const code6 = new FormData(e.target).get('code6')?.toString().trim();
    await handleStudentSelfCheckin(code6);
    return;
  }

  if (e.target.matches('#new-announcement-form') || e.target.matches('[data-new-announcement-form]')) {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.addAnnouncement({
      classId: fd.get('classId'),
      title: fd.get('title'),
      body: fd.get('body'),
      pinned: Boolean(fd.get('pinned')),
    });
    ui.showNewAnnouncement = false;
    renderPortals();
    showToast('Duyuru üst şeritte yayınlandı.');
    return;
  }

  if (e.target.matches('[data-new-note-form]')) {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.addStudentNote(store.state.activeStudentId, {
      title: fd.get('title'),
      body: fd.get('body'),
      pinned: Boolean(fd.get('pinned')),
    });
    ui.showNewNote = false;
    showToast('Notun kaydedildi.');
    return;
  }

  if (e.target.matches('[data-edit-note-form]')) {
    e.preventDefault();
    const nid = e.target.getAttribute('data-edit-note-form');
    const fd = new FormData(e.target);
    store.updateStudentNote(nid, store.state.activeStudentId, {
      title: fd.get('title'),
      body: fd.get('body'),
    });
    ui.editingNoteId = null;
    showToast('Not güncellendi.');
    return;
  }

  if (e.target.matches('[data-pm-submit-form]') && ui.popover) {
    e.preventDefault();
    const reason = (new FormData(e.target).get('reason') || '').toString().trim();
    const { studentId, type } = ui.popover;
    const student = store.getStudentById(studentId);
    ui.popover = null;
    store.addPlusMinus(studentId, type, reason);
    const updatedPm = store.getStudentPlusMinus(studentId);
    const netLabel = updatedPm.net > 0 ? `+${updatedPm.net}` : String(updatedPm.net);
    const studentName = store.getStudentDisplayName(student);
    if (type === 'minus' && updatedPm.hasThreeMinusAlert) {
      showToast(`Uyarı · ${studentName}: ${updatedPm.minusAlertCount} eksi bakiyesi birikti!`);
    } else {
      showToast(`${studentName}: ${type === 'plus' ? '+1 Artı' : '−1 Eksi'} (Net: ${netLabel})`);
    }
    return;
  }

  if (e.target.matches('[data-new-mission-form]')) {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.addMission({
      classId: fd.get('classId') || store.state.activeClassId,
      type: fd.get('type'),
      title: fd.get('title'),
      description: fd.get('description') || '',
      dueDate: fd.get('dueDate'),
    });
    ui.showNewMission = false;
    showToast('Yeni görev yayınlandı.');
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

  if (e.target.matches('[data-student-password-form]')) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const newCode = String(fd.get('newCode') || '').trim();
    const confirmCode = String(fd.get('confirmCode') || '').trim();
    if (newCode !== confirmCode) {
      ui.pwdMsg = { ok: false, text: 'Girdiğiniz iki şifre birbiriyle eşleşmiyor.' };
      render();
      return;
    }
    const res = await store.changeStudentLoginCode(store.state.activeStudentId, newCode);
    if (res.ok) {
      ui.pwdMsg = { ok: true, text: `Yeni giriş şifren kaydedildi: ${res.code}` };
      showToast('Giriş şifren başarıyla güncellendi!');
    } else {
      ui.pwdMsg = { ok: false, text: res.error };
    }
    render();
    return;
  }

  if (e.target.matches('[data-student-code-form]')) {
    e.preventDefault();
    const code = new FormData(e.target).get('code')?.toString().trim();
    const found = store.getStudentByCode(code);
    if (!found) {
      ui.loginError = 'Giriş şifresi bulunamadı. Lütfen şifrenizi kontrol edin.';
      renderPortals();
      return;
    }
    ui.loginOpen = false;
    ui.loginAllowClose = true;
    ui.loginError = '';
    ui.checkinMsg = null;
    ui.pwdMsg = null;
    ui.studentRoute = 'student-home';
    ui.delegateGroupId = found.groupIds?.[0] || null;
    ui.searchQuery = '';
    initStudioDeck(found.id, 'all');
    store.setRole('student', found.id);
    showToast(`Hoş geldin, ${store.getStudentDisplayName(found)}!`);
    const loginPm = store.getStudentPlusMinus(found.id);
    if (loginPm.hasThreeMinusAlert) {
      setTimeout(() => {
        showToast(`Uyarı · ${loginPm.minusAlertCount} eksi bakiyeniz birikti!`);
      }, 650);
    }
    return;
  }

  if (e.target.matches('[data-teacher-pin-form]')) {
    e.preventDefault();
    const pin = new FormData(e.target).get('pin')?.toString().trim();
    const res = await store.verifyTeacherLogin(pin);
    if (!res.ok) {
      ui.loginError = res.error || 'Öğretmen PIN kodu hatalı.';
      renderPortals();
      return;
    }
    ui.loginOpen = false;
    ui.loginAllowClose = true;
    ui.loginError = '';
    ui.searchQuery = '';
    render();
    showToast('Öğretmen paneline giriş yapıldı.');
    return;
  }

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

    const v2Ok =
      verb.id === 'be'
        ? ['was', 'were', 'was/were', 'was / were'].includes(ansV2)
        : ansV2 === verb.v2.toLowerCase();
    const v3Ok = ansV3 === verb.v3.toLowerCase();
    const allOk = v2Ok && v3Ok;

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
    return;
  }

  if (e.target.matches('[data-studio-blank-form]')) {
    e.preventDefault();
    if (ui.studio.blankResult) {
      advanceStudioCard();
      render();
      document.getElementById('blank-ans')?.focus();
      return;
    }

    const verbId = e.target.getAttribute('data-verb-id');
    const verb = VERBS_BY_ID[verbId];
    if (!verb) return;

    const ans = String(new FormData(e.target).get('blankAns') || '').trim().toLowerCase();
    ui.studio.blankInput = ans;
    const expected = (verb.blank?.answer || verb.v2).toLowerCase();
    const accepted = expected.split('/').map((s) => s.trim());
    const ok = accepted.includes(ans) || ans === expected;

    ui.studio.currentVerbId = verb.id;
    ui.studio.blankResult = { ok };
    ui.studio.stageAnim = ok ? 'ok' : 'wrong';
    ui.studio.sessionTotal++;
    if (ok) ui.studio.sessionCorrect++;

    store.recordVerbAttempt(
      store.state.activeStudentId,
      verb.id,
      ok,
      ok ? 'mastered' : 'review'
    );
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (ui.qrScannerOpen) {
      stopQrScanner();
    } else if (ui.openAnnouncementId || ui.showNewAnnouncement) {
      ui.openAnnouncementId = null;
      ui.showNewAnnouncement = false;
      renderPortals();
    } else if (ui.popover) {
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

function applyThemeMeta(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#131211' : '#F4EFE6');
}

function syncAnnouncementDots(idx) {
  const dots = document.querySelectorAll('#ann-carousel-dots .ann-dot');
  dots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
}

function bindAnnouncementCarousel() {
  const track = document.getElementById('ann-carousel-track');
  if (!track) return;
  if (ui.annSlideIndex > 0 && track.clientWidth > 0) {
    track.scrollLeft = ui.annSlideIndex * track.clientWidth;
  }
  let rafId = null;
  track.addEventListener(
    'scroll',
    () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (!track.clientWidth) return;
        const idx = Math.round(track.scrollLeft / track.clientWidth);
        if (idx !== ui.annSlideIndex) {
          ui.annSlideIndex = idx;
          syncAnnouncementDots(idx);
        }
      });
    },
    { passive: true }
  );
}

applyThemeMeta(ui.theme);
store.subscribe(render);
render();
