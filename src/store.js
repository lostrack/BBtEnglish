import { createSeedState, getDateOffset, AVATAR_TONES } from './data/seed.js';
import { IRREGULAR_VERBS, VERB_GROUPS } from './data/verbs.js';
import { generateSessionSecret, verifyRollingCode, WINDOW_SECONDS } from './security/attendanceCrypto.js';

const STORAGE_KEY = 'bbt_english_state_v4';
const CHANNEL_NAME = 'bbt_english_live_sync_v4';

function formatTimeHM(dt = new Date()) {
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

class Store {
  constructor() {
    this.state = this.load();
    this.listeners = new Set();
    this.channel = null;
    this.initCrossTabSync();
  }

  initCrossTabSync() {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = () => {
          this.reloadFromStorage();
        };
      }
      if (typeof window !== 'undefined') {
        window.addEventListener('storage', (e) => {
          if (e.key === STORAGE_KEY) this.reloadFromStorage();
        });
      }
    } catch {
      // Ignore BroadcastChannel restriction
    }
  }

  reloadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 4) return;
      // Preserve THIS tab's local session identity (role, activeStudentId, activeClassId) while syncing shared classroom data!
      const keepRole = this.state.role;
      const keepStudentId = this.state.activeStudentId;
      const keepClassId = this.state.activeClassId;
      this.state = {
        ...parsed,
        role: keepRole,
        activeStudentId: keepStudentId,
        activeClassId: parsed.classes.some((c) => c.id === keepClassId) ? keepClassId : parsed.activeClassId,
      };
      this.listeners.forEach((fn) => fn(this.state));
    } catch {
      // ignore
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 4 && Array.isArray(parsed.students) && Array.isArray(parsed.classes)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed
    }
    const seed = createSeedState();
    this.save(seed);
    return seed;
  }

  save(nextState = this.state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage quota errors
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(broadcast = true) {
    this.save();
    if (broadcast && this.channel) {
      try {
        this.channel.postMessage({ ts: Date.now() });
      } catch {
        // ignore
      }
    }
    this.listeners.forEach((fn) => fn(this.state));
  }

  // --- Group & Student Selectors ---
  getClassById(classId) {
    return this.state.classes.find((c) => c.id === classId);
  }

  getActiveClass() {
    return this.getClassById(this.state.activeClassId) || this.state.classes[0];
  }

  getClassStudents(classId = this.state.activeClassId) {
    return this.state.students
      .filter((s) => Array.isArray(s.groupIds) && s.groupIds.includes(classId))
      .sort((a, b) => Number(a.number) - Number(b.number));
  }

  getAllStudents() {
    return [...this.state.students].sort((a, b) => Number(a.number) - Number(b.number));
  }

  getStudentById(studentId) {
    return this.state.students.find((s) => s.id === studentId);
  }

  getStudentByCode(code) {
    const clean = String(code || '').trim();
    return this.state.students.find((s) => s.code === clean);
  }

  getStudentGroups(studentId) {
    const st = this.getStudentById(studentId);
    if (!st) return [];
    return (st.groupIds || []).map((gid) => this.getClassById(gid)).filter(Boolean);
  }

  getStudentDisplayName(student) {
    if (!student) return '';
    return (student.displayName || student.name || '').trim();
  }

  getAvatarStyle(student) {
    const tone = AVATAR_TONES.find((t) => t.id === student?.avatarTone) || AVATAR_TONES[0];
    return `background:${tone.bg};color:${tone.fg};`;
  }

  // --- Missions (supports single group OR 'all' groups) ---
  getClassMissions(classId = this.state.activeClassId) {
    return this.state.missions
      .filter((m) => m.classId === classId || m.classId === 'all')
      .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
  }

  getStudentMissions(studentId) {
    const st = this.getStudentById(studentId);
    if (!st) return [];
    const groupSet = new Set(st.groupIds || []);
    return this.state.missions
      .filter((m) => m.classId === 'all' || groupSet.has(m.classId))
      .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
  }

  // --- Announcements (Duyuru Paneli) ---
  getAnnouncements(filterClassId = null) {
    const list = (this.state.announcements || []).filter((a) => {
      if (!filterClassId || filterClassId === 'all') return true;
      return a.classId === 'all' || a.classId === filterClassId;
    });
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return a.date < b.date ? 1 : -1;
    });
  }

  getStudentAnnouncements(studentId) {
    const st = this.getStudentById(studentId);
    if (!st) return [];
    const groupSet = new Set(st.groupIds || []);
    return [...(this.state.announcements || [])]
      .filter((a) => a.classId === 'all' || groupSet.has(a.classId))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return a.date < b.date ? 1 : -1;
      });
  }

  addAnnouncement({ classId, title, body, pinned = false }) {
    const ann = {
      id: `ann-${Date.now()}`,
      classId: classId || 'all',
      title: String(title || '').trim(),
      body: String(body || '').trim(),
      pinned: Boolean(pinned),
      date: getDateOffset(0),
      author: this.state.teacherName,
    };
    if (!this.state.announcements) this.state.announcements = [];
    this.state.announcements.unshift(ann);
    this.notify();
    return ann;
  }

  toggleAnnouncementPin(id) {
    const ann = (this.state.announcements || []).find((a) => a.id === id);
    if (!ann) return;
    ann.pinned = !ann.pinned;
    this.notify();
  }

  deleteAnnouncement(id) {
    this.state.announcements = (this.state.announcements || []).filter((a) => a.id !== id);
    this.notify();
  }

  // --- Private Student Study Notes (Notlarım) ---
  getStudentNotes(studentId) {
    return [...(this.state.studentNotes || [])]
      .filter((n) => n.studentId === studentId)
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return (a.updatedAt || '') < (b.updatedAt || '') ? 1 : -1;
      });
  }

  addStudentNote(studentId, { title, body, pinned = false }) {
    const note = {
      id: `note-${Date.now()}`,
      studentId,
      title: String(title || 'Başlıksız Not').trim(),
      body: String(body || '').trim(),
      pinned: Boolean(pinned),
      updatedAt: getDateOffset(0),
    };
    if (!this.state.studentNotes) this.state.studentNotes = [];
    this.state.studentNotes.unshift(note);
    this.notify();
    return note;
  }

  updateStudentNote(noteId, studentId, { title, body }) {
    const note = (this.state.studentNotes || []).find((n) => n.id === noteId && n.studentId === studentId);
    if (!note) return;
    if (title !== undefined) note.title = String(title).trim() || 'Başlıksız Not';
    if (body !== undefined) note.body = String(body).trim();
    note.updatedAt = getDateOffset(0);
    this.notify();
  }

  toggleStudentNotePin(noteId, studentId) {
    const note = (this.state.studentNotes || []).find((n) => n.id === noteId && n.studentId === studentId);
    if (!note) return;
    note.pinned = !note.pinned;
    this.notify();
  }

  deleteStudentNote(noteId, studentId) {
    this.state.studentNotes = (this.state.studentNotes || []).filter(
      (n) => !(n.id === noteId && n.studentId === studentId)
    );
    this.notify();
  }

  // --- Live 15-Second Anti-Cheat QR Attendance Sessions ---
  getActiveLiveSession() {
    const sess = this.state.liveSession;
    if (!sess || !sess.isOpen) return null;
    if (sess.closesAt && Date.now() > sess.closesAt) {
      sess.isOpen = false;
      this.notify();
      return null;
    }
    return sess;
  }

  startLiveAttendanceSession({ classId = this.state.activeClassId, mode = 'rolling15' } = {}) {
    const now = Date.now();
    const session = {
      id: `att-${now.toString(36)}`,
      classId,
      date: this.state.selectedDate || getDateOffset(0),
      secret: generateSessionSecret(),
      mode, // 'rolling15' (rotates every 15s until closed) | 'quick15' (auto-closes after 15s)
      isOpen: true,
      openedAt: now,
      closesAt: mode === 'quick15' ? now + WINDOW_SECONDS * 1000 : null,
      checkIns: [],
      deviceLocks: {}, // { [deviceHash]: studentId }
    };
    this.state.liveSession = session;
    this.notify();
    return session;
  }

  closeLiveAttendanceSession({ markUncheckedAbsent = false } = {}) {
    const sess = this.state.liveSession;
    if (!sess) return;
    sess.isOpen = false;
    if (markUncheckedAbsent) {
      const key = `${sess.classId}::${sess.date}`;
      if (!this.state.attendance[key]) this.state.attendance[key] = {};
      this.getClassStudents(sess.classId).forEach((s) => {
        if (!this.state.attendance[key][s.id]?.status) {
          this.state.attendance[key][s.id] = { status: 'absent', note: '' };
        }
      });
    }
    this.notify();
  }

  async submitSelfAttendance({ studentId, code6, deviceHash, sessionId = null }) {
    const sess = this.getActiveLiveSession();
    if (!sess || (sessionId && sess.id !== sessionId)) {
      return { ok: false, error: 'Şu an açık bir canlı yoklama oturumu yok veya süresi doldu.' };
    }

    const student = this.getStudentById(studentId);
    if (!student) return { ok: false, error: 'Öğrenci kaydı bulunamadı.' };

    if (!(student.groupIds || []).includes(sess.classId)) {
      const grp = this.getClassById(sess.classId);
      return {
        ok: false,
        error: `${grp?.name || 'Bu grup'} listenizde görünmüyor. Telafi katılımı için öğretmene bildirin.`,
      };
    }

    // 1. Verify rolling 15-second HMAC code
    const check = await verifyRollingCode(sess.secret, code6);
    if (!check.valid) {
      return { ok: false, error: check.reason };
    }

    // 2. Enforce 1 Device = 1 Student per session
    const lockedOwner = sess.deviceLocks?.[deviceHash];
    if (lockedOwner && lockedOwner !== student.id) {
      return {
        ok: false,
        error: 'Bu cihazdan bu ders oturumu için zaten yoklama alındı. Başka öğrenci adına tekrar kullanılamaz.',
      };
    }

    // 3. Record attendance & device lock
    const nowTime = formatTimeHM(new Date());
    const key = `${sess.classId}::${sess.date}`;
    if (!this.state.attendance[key]) this.state.attendance[key] = {};
    this.state.attendance[key][student.id] = {
      status: 'present',
      note: `QR ile onayladı · ${nowTime}`,
    };

    if (!sess.deviceLocks) sess.deviceLocks = {};
    sess.deviceLocks[deviceHash] = student.id;

    if (!sess.checkIns.some((c) => c.studentId === student.id)) {
      sess.checkIns.unshift({
        studentId: student.id,
        studentName: this.getStudentDisplayName(student),
        time: nowTime,
      });
    }
    this.notify();
    return {
      ok: true,
      groupName: this.getClassById(sess.classId)?.name || sess.classId,
      time: nowTime,
    };
  }

  // Delegated Student ("Yetkili Öğrenci") can ONLY mark OTHER students as LATE ('late'), never self, never overwrite 'present'
  markStudentLateByDelegate(delegateStudentId, classId, targetStudentId) {
    const delegate = this.getStudentById(delegateStudentId);
    if (!delegate || !delegate.canManagePlusMinus) {
      return { ok: false, error: 'Geç yoklama işaretleme yetkiniz bulunmuyor.' };
    }
    if (delegateStudentId === targetStudentId) {
      return { ok: false, error: 'Kendi yoklama durumunuzu değiştiremezsiniz.' };
    }
    if (!(delegate.groupIds || []).includes(classId)) {
      return { ok: false, error: 'Yalnızca kayıtlı olduğunuz gruplarda işlem yapabilirsiniz.' };
    }

    const today = this.state.selectedDate || getDateOffset(0);
    const key = `${classId}::${today}`;
    if (!this.state.attendance[key]) this.state.attendance[key] = {};
    const existing = this.state.attendance[key][targetStudentId];
    if (existing?.status === 'present') {
      return { ok: false, error: 'Bu öğrenci zaten Geldi olarak kayıtlı.' };
    }

    const time = formatTimeHM(new Date());
    const delegateName = this.getStudentDisplayName(delegate);
    this.state.attendance[key][targetStudentId] = {
      status: 'late',
      note: `Yetkili: ${delegateName} · ${time}`,
    };
    this.notify();
    return { ok: true, time };
  }

  // --- Attendance Selectors ---
  getAttendanceForDate(classId = this.state.activeClassId, date = this.state.selectedDate) {
    const key = `${classId}::${date}`;
    return this.state.attendance[key] || {};
  }

  getOtherGroupAttendanceOnDate(studentId, excludeClassId, date) {
    const st = this.getStudentById(studentId);
    if (!st) return [];
    const hits = [];
    (st.groupIds || []).forEach((gid) => {
      if (gid === excludeClassId) return;
      const rec = this.state.attendance[`${gid}::${date}`]?.[studentId];
      if (rec && rec.status) {
        const grp = this.getClassById(gid);
        hits.push({ groupId: gid, groupName: grp?.name || gid, status: rec.status });
      }
    });
    return hits;
  }

  getRecordedDatesForClass(classId = this.state.activeClassId) {
    const dates = Object.keys(this.state.attendance)
      .filter((k) => k.startsWith(`${classId}::`))
      .map((k) => k.split('::')[1]);
    if (!dates.includes(getDateOffset(0))) dates.push(getDateOffset(0));
    return [...new Set(dates)].sort((a, b) => (a < b ? 1 : -1));
  }

  getStudentAttendanceStats(studentId, specificGroupId = null) {
    const student = this.getStudentById(studentId);
    if (!student) return { present: 0, late: 0, absent: 0, excused: 0, total: 0, rate: 100 };
    const allowedGroups = specificGroupId ? [specificGroupId] : student.groupIds || [];
    let present = 0;
    let late = 0;
    let absent = 0;
    let excused = 0;

    Object.entries(this.state.attendance).forEach(([key, rec]) => {
      const [gid] = key.split('::');
      if (!allowedGroups.includes(gid)) return;
      const entry = rec[studentId];
      if (!entry) return;
      if (entry.status === 'present') present++;
      else if (entry.status === 'late') late++;
      else if (entry.status === 'absent') absent++;
      else if (entry.status === 'excused') excused++;
    });

    const total = present + late + absent + excused;
    const rate = total === 0 ? 100 : Math.round(((present + late * 0.75 + excused) / total) * 100);
    return { present, late, absent, excused, total, rate };
  }

  getStudentAttendanceHistory(studentId, limit = 8) {
    const st = this.getStudentById(studentId);
    if (!st) return [];
    const allowed = new Set(st.groupIds || []);
    const list = [];
    Object.entries(this.state.attendance).forEach(([key, rec]) => {
      const [gid, date] = key.split('::');
      if (!allowed.has(gid)) return;
      const entry = rec[studentId];
      if (!entry?.status) return;
      list.push({
        groupId: gid,
        groupName: this.getClassById(gid)?.name || gid,
        date,
        status: entry.status,
        note: entry.note || '',
      });
    });
    return list.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, limit);
  }

  // --- Plus / Minus with 1-to-1 Cancellation ---
  getStudentPlusMinus(studentId) {
    const entries = this.state.plusMinus
      .filter((e) => e.studentId === studentId)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
    const plus = entries.filter((e) => e.type === 'plus').length;
    const minus = entries.filter((e) => e.type === 'minus').length;
    const cancelledPairs = Math.min(plus, minus);
    const net = plus - minus;
    return {
      entries,
      plus,
      minus,
      cancelledPairs,
      net,
      activeType: net > 0 ? 'plus' : net < 0 ? 'minus' : 'zero',
      activeCount: Math.abs(net),
    };
  }

  // --- Irregular Verbs Mastery ---
  getStudentVerbStats(studentId, groupId = null) {
    const student = this.getStudentById(studentId);
    const verbs = groupId ? IRREGULAR_VERBS.filter((v) => v.group === groupId) : IRREGULAR_VERBS;
    let mastered = 0;
    let review = 0;
    let untouched = 0;
    let totalCorrect = 0;
    let totalAttempts = 0;
    const weakVerbs = [];

    verbs.forEach((v) => {
      const m = student?.verbMastery?.[v.id];
      if (!m || m.status === 'new') {
        untouched++;
      } else if (m.status === 'mastered') {
        mastered++;
        totalCorrect += m.correct || 0;
        totalAttempts += m.attempts || 0;
      } else {
        review++;
        totalCorrect += m.correct || 0;
        totalAttempts += m.attempts || 0;
        weakVerbs.push({ verb: v, record: m });
      }
    });

    const total = verbs.length;
    const percent = total === 0 ? 0 : Math.round((mastered / total) * 100);
    const accuracy = totalAttempts === 0 ? 0 : Math.round((totalCorrect / totalAttempts) * 100);

    weakVerbs.sort((a, b) => {
      const accA = a.record.attempts ? a.record.correct / a.record.attempts : 0;
      const accB = b.record.attempts ? b.record.correct / b.record.attempts : 0;
      return accA - accB;
    });

    return { mastered, review, untouched, total, percent, accuracy, weakVerbs };
  }

  getClassVerbGroupAverages(classId = this.state.activeClassId) {
    const students = this.getClassStudents(classId);
    return VERB_GROUPS.map((group) => {
      if (students.length === 0) return { ...group, average: 0 };
      const sum = students.reduce((acc, s) => acc + this.getStudentVerbStats(s.id, group.id).percent, 0);
      return { ...group, average: Math.round(sum / students.length) };
    });
  }

  // --- Role & Navigation Mutations ---
  setRole(role, studentId = null) {
    this.state.role = role;
    if (studentId) {
      this.state.activeStudentId = studentId;
      const st = this.getStudentById(studentId);
      if (st && st.groupIds?.length && !st.groupIds.includes(this.state.activeClassId)) {
        this.state.activeClassId = st.groupIds[0];
      }
    }
    this.notify(false);
  }

  setActiveClass(classId) {
    if (!this.getClassById(classId)) return;
    this.state.activeClassId = classId;
    this.notify(false);
  }

  setSelectedDate(date) {
    this.state.selectedDate = date;
    this.notify(false);
  }

  // --- Group Management ---
  updateClass(classId, { name, level, schedule }) {
    const grp = this.getClassById(classId);
    if (!grp) return;
    if (name && name.trim()) grp.name = name.trim();
    if (level !== undefined) grp.level = level.trim();
    if (schedule !== undefined) grp.schedule = schedule.trim();
    this.notify();
  }

  addClass({ name, level, schedule }) {
    const id = `grp-${Date.now().toString(36)}`;
    const grp = {
      id,
      name: name.trim(),
      level: (level || 'Genel İngilizce').trim(),
      schedule: (schedule || 'Haftalık Ders').trim(),
    };
    this.state.classes.push(grp);
    this.state.activeClassId = id;
    this.notify();
    return grp;
  }

  deleteClass(classId) {
    if (this.state.classes.length <= 1) return false;
    this.state.classes = this.state.classes.filter((c) => c.id !== classId);
    const fallbackId = this.state.classes[0].id;
    this.state.students.forEach((s) => {
      s.groupIds = (s.groupIds || []).filter((gid) => gid !== classId);
      if (s.groupIds.length === 0) s.groupIds = [fallbackId];
    });
    if (this.state.activeClassId === classId) {
      this.state.activeClassId = fallbackId;
    }
    this.notify();
    return true;
  }

  // --- Attendance Mutations ---
  setAttendanceStatus(classId, studentId, status, note = undefined) {
    const key = `${classId}::${this.state.selectedDate}`;
    if (!this.state.attendance[key]) this.state.attendance[key] = {};
    const existing = this.state.attendance[key][studentId] || { status: 'present', note: '' };
    this.state.attendance[key][studentId] = {
      status,
      note: note !== undefined ? note : existing.note,
    };
    this.notify();
  }

  setAttendanceNote(classId, studentId, note) {
    const key = `${classId}::${this.state.selectedDate}`;
    if (!this.state.attendance[key]) this.state.attendance[key] = {};
    const existing = this.state.attendance[key][studentId] || { status: 'present', note: '' };
    this.state.attendance[key][studentId] = { ...existing, note };
    this.notify();
  }

  markAllPresent(classId = this.state.activeClassId, date = this.state.selectedDate) {
    const key = `${classId}::${date}`;
    if (!this.state.attendance[key]) this.state.attendance[key] = {};
    this.getClassStudents(classId).forEach((s) => {
      const existing = this.state.attendance[key][s.id];
      this.state.attendance[key][s.id] = {
        status: 'present',
        note: existing?.note || '',
      };
    });
    this.notify();
  }

  // --- Plus / Minus Mutations ---
  addPlusMinus(studentId, type, reason = '', actorName = null) {
    const by =
      actorName ||
      (this.state.role === 'teacher'
        ? this.state.teacherName
        : this.getStudentDisplayName(this.getStudentById(this.state.activeStudentId)));

    const entry = {
      id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId,
      type,
      reason: String(reason || '').trim(),
      date: getDateOffset(0),
      by,
    };
    this.state.plusMinus.unshift(entry);
    this.notify();
    return entry;
  }

  removePlusMinus(entryId) {
    this.state.plusMinus = this.state.plusMinus.filter((e) => e.id !== entryId);
    this.notify();
  }

  // --- Student Permissions, Groups & Self-Editable Profile ---
  toggleStudentPlusMinusPermission(studentId) {
    const st = this.getStudentById(studentId);
    if (!st) return false;
    st.canManagePlusMinus = !st.canManagePlusMinus;
    this.notify();
    return st.canManagePlusMinus;
  }

  toggleStudentGroupMembership(studentId, classId) {
    const st = this.getStudentById(studentId);
    if (!st) return false;
    const set = new Set(st.groupIds || []);
    if (set.has(classId)) {
      if (set.size <= 1) return false;
      set.delete(classId);
    } else {
      set.add(classId);
    }
    st.groupIds = [...set];
    this.notify();
    return true;
  }

  updateStudentProfile(studentId, { displayName, bio, avatarTone, weeklyVerbGoal }) {
    const st = this.getStudentById(studentId);
    if (!st) return;
    if (displayName && displayName.trim()) {
      st.displayName = displayName.trim();
      st.name = displayName.trim();
    }
    if (bio !== undefined) st.bio = String(bio).trim().slice(0, 120);
    if (avatarTone) st.avatarTone = avatarTone;
    if (weeklyVerbGoal !== undefined) {
      st.weeklyVerbGoal = Math.max(5, Math.min(40, Number(weeklyVerbGoal) || 10));
    }
    this.notify();
  }

  // --- Irregular Verbs & Missions ---
  recordVerbAttempt(studentId, verbId, isCorrect, explicitStatus = null) {
    const student = this.getStudentById(studentId);
    if (!student) return;
    if (!student.verbMastery) student.verbMastery = {};
    const prev = student.verbMastery[verbId] || { status: 'new', correct: 0, attempts: 0, lastPracticed: null };
    const nextCorrect = prev.correct + (isCorrect ? 1 : 0);
    const nextAttempts = prev.attempts + 1;
    const nextStatus = explicitStatus || (isCorrect ? 'mastered' : 'review');

    student.verbMastery[verbId] = {
      status: nextStatus,
      correct: nextCorrect,
      attempts: nextAttempts,
      lastPracticed: getDateOffset(0),
    };
    student.lastActive = getDateOffset(0);
    if (student.streak === 0) student.streak = 1;
    this.notify();
  }

  toggleMissionStudied(studentId, missionId) {
    const student = this.getStudentById(studentId);
    if (!student) return false;
    if (!student.studiedMissions) student.studiedMissions = {};
    student.studiedMissions[missionId] = !student.studiedMissions[missionId];
    student.lastActive = getDateOffset(0);
    this.notify();
    return student.studiedMissions[missionId];
  }

  addMission({ classId, type, title, description, dueDate }) {
    const mission = {
      id: `m-${Date.now()}`,
      classId: classId || this.state.activeClassId,
      type,
      title: title.trim(),
      description: description.trim(),
      dueDate: dueDate || getDateOffset(-5),
    };
    this.state.missions.unshift(mission);
    this.notify();
    return mission;
  }

  deleteMission(missionId) {
    this.state.missions = this.state.missions.filter((m) => m.id !== missionId);
    this.notify();
  }

  addStudent({ groupIds, name, number, canManagePlusMinus = false }) {
    const cleanName = name.trim();
    const numStr = String(number || Math.floor(120 + Math.random() * 180));
    const code = `${numStr}${Math.floor(1 + Math.random() * 8)}`.slice(0, 4).padEnd(4, '7');
    const validGroups = Array.isArray(groupIds) && groupIds.length > 0 ? groupIds : [this.state.activeClassId];
    const verbMastery = {};
    IRREGULAR_VERBS.forEach((v) => {
      verbMastery[v.id] = { status: 'new', correct: 0, attempts: 0, lastPracticed: null };
    });

    const student = {
      id: `st-${Date.now()}`,
      groupIds: validGroups,
      number: numStr,
      code,
      name: cleanName,
      displayName: cleanName,
      bio: '',
      avatarTone: 'navy',
      weeklyVerbGoal: 12,
      canManagePlusMinus: Boolean(canManagePlusMinus),
      streak: 0,
      lastActive: null,
      verbMastery,
      studiedMissions: {},
    };
    this.state.students.push(student);
    this.notify();
    return student;
  }
}

export const store = new Store();

// --- Turkish Date & Formatting Utilities ---
const MONTHS_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const DAYS_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

export function formatDateTR(isoDate) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const today = getDateOffset(0);
  const yesterday = getDateOffset(1);
  if (isoDate === today) return `Bugün, ${d} ${MONTHS_TR[m - 1]}`;
  if (isoDate === yesterday) return `Dün, ${d} ${MONTHS_TR[m - 1]}`;
  return `${d} ${MONTHS_TR[m - 1]} ${DAYS_TR[dt.getDay()]}`;
}

export function formatShortDateTR(isoDate) {
  if (!isoDate) return '—';
  const [, m, d] = isoDate.split('-').map(Number);
  return `${d} ${MONTHS_TR[m - 1]}`;
}

export function formatDaysRemainingTR(isoDate) {
  if (!isoDate) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const diff = Math.round((target - today) / (1000 * 60 * 60 * 24));
  if (diff < 0) return `${Math.abs(diff)} gün geçti`;
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Yarın';
  return `${diff} gün kaldı`;
}

export function getInitials(name) {
  const parts = String(name || '').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
