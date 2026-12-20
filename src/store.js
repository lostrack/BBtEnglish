import { createSeedState, getDateOffset, AVATAR_TONES } from './data/seed.js';
import { IRREGULAR_VERBS, VERB_GROUPS } from './data/verbs.js';
import {
  fetchFullSnapshot,
  callRpc,
  startRealtimeSubscription,
} from './supabaseClient.js';

const STORAGE_KEY = 'bbt_english_state_v5_cloud';
const SESSION_KEY = 'bbt_english_local_session_v1';

function formatTimeHM(dt = new Date()) {
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

function loadLocalSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { loggedIn: false, role: 'student', activeClassId: 'uni-a', activeStudentId: 'st-b08', teacherPin: '' };
}

function saveLocalSession(sess) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
  } catch {
    // ignore
  }
}

class Store {
  constructor() {
    this.localSession = loadLocalSession();
    this.state = this.loadCached();
    this.state.role = this.localSession.role || 'student';
    this.state.activeClassId = this.localSession.activeClassId || 'uni-a';
    this.state.activeStudentId = this.localSession.activeStudentId || 'st-b08';
    this.state.teacherPin = this.localSession.teacherPin || '';

    this.listeners = new Set();
    this.syncStatus = 'connecting'; // 'connecting' | 'connected' | 'offline'
    this.serverClockOffsetMs = 0;
    this.teacherSessionSecret = null; // Kept in memory ONLY for authenticated teacher tab
    this.liveSessionSeq = 0;
    this.isHydrating = false;

    this.bootstrapCloud();
  }

  getServerNowMs() {
    return Date.now() + this.serverClockOffsetMs;
  }

  loadCached() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.classes)) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return createSeedState();
  }

  saveCache() {
    try {
      // Never cache teacherSessionSecret into localStorage
      const safeState = {
        ...this.state,
        liveSession: this.state.liveSession
          ? { ...this.state.liveSession, secret: undefined }
          : null,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(safeState));
    } catch {
      // ignore
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.saveCache();
    this.listeners.forEach((fn) => fn(this.state));
  }

  async bootstrapCloud() {
    await this.syncFromCloud();
    startRealtimeSubscription(() => {
      this.syncFromCloud();
    });
  }

  async syncFromCloud() {
    if (this.isHydrating) return;
    this.isHydrating = true;
    try {
      const isTeacher = this.state.role === 'teacher';
      const snap = await fetchFullSnapshot({
        includeTeacherSecret: isTeacher,
        teacherPin: this.state.teacherPin || '0000',
      });

      this.applySnapshot(snap);
      this.syncStatus = 'connected';
      this.notify();
    } catch {
      this.syncStatus = 'offline';
      this.notify();
    } finally {
      this.isHydrating = false;
    }
  }

  async refreshLiveSessionOnly() {
    const seqAtStart = this.liveSessionSeq;
    try {
      const res = await callRpc('get_active_attendance_session', {});
      if (seqAtStart !== this.liveSessionSeq) return;
      if (res?.server_time_ms) {
        this.serverClockOffsetMs = res.server_time_ms - Date.now();
      }
      const nextSess = res?.session || null;
      if (nextSess && this.state.role === 'teacher') {
        if (!this.teacherSessionSecret || this.state.liveSession?.id !== nextSess.id) {
          const secRes = await callRpc('teacher_get_active_session_secret', {
            p_pin: this.state.teacherPin || '0000',
          }).catch(() => null);
          if (secRes?.ok && secRes.secret) {
            this.teacherSessionSecret = secRes.secret;
          }
        }
        nextSess.secret = this.teacherSessionSecret;
      } else if (!nextSess) {
        this.teacherSessionSecret = null;
      }

      const prevJson = JSON.stringify(this.state.liveSession);
      const nextJson = JSON.stringify(nextSess);
      if (prevJson !== nextJson) {
        this.state.liveSession = nextSess;
        this.notify();
      }
    } catch {
      // silent
    }
  }

  applySnapshot(snap) {
    if (snap.liveSessionPayload?.server_time_ms) {
      this.serverClockOffsetMs = snap.liveSessionPayload.server_time_ms - Date.now();
    }

    const classes = (snap.groups || []).map((g) => ({
      id: g.id,
      name: g.name,
      level: g.level || '',
      schedule: g.schedule || '',
    }));

    // Build student groupIds map
    const groupMap = {};
    (snap.studentGroups || []).forEach((sg) => {
      if (!groupMap[sg.student_id]) groupMap[sg.student_id] = [];
      groupMap[sg.student_id].push(sg.group_id);
    });

    // Build student verbMastery map
    const verbMap = {};
    (snap.verbMastery || []).forEach((vm) => {
      if (!verbMap[vm.student_id]) verbMap[vm.student_id] = {};
      verbMap[vm.student_id][vm.verb_id] = {
        status: vm.status,
        correct: vm.correct,
        attempts: vm.attempts,
        lastPracticed: vm.last_practiced,
      };
    });

    // Build student oxfordMastery map
    const oxfordMap = {};
    (snap.oxfordMastery || []).forEach((om) => {
      if (!oxfordMap[om.student_id]) oxfordMap[om.student_id] = {};
      oxfordMap[om.student_id][om.word] = {
        status: om.status,
        attempts: om.attempts,
        lastPracticed: om.last_practiced,
      };
    });

    // Build student studiedMissions map
    const studiedMap = {};
    (snap.missionStatus || []).forEach((ms) => {
      if (!studiedMap[ms.student_id]) studiedMap[ms.student_id] = {};
      studiedMap[ms.student_id][ms.mission_id] = Boolean(ms.studied);
    });

    const students = (snap.students || []).map((s) => ({
      id: s.id,
      groupIds: groupMap[s.id] || (classes[0] ? [classes[0].id] : []),
      number: s.student_number,
      code: s.login_code,
      name: s.display_name,
      displayName: s.display_name,
      bio: s.bio || '',
      avatarTone: s.avatar_tone || 'navy',
      weeklyVerbGoal: s.weekly_verb_goal || 12,
      canManagePlusMinus: Boolean(s.can_manage_plus_minus),
      streak: s.streak || 0,
      lastActive: s.last_active || null,
      verbMastery: verbMap[s.id] || {},
      oxfordMastery: oxfordMap[s.id] || {},
      studiedMissions: studiedMap[s.id] || {},
    }));

    const attendance = {};
    (snap.attendanceRecords || []).forEach((ar) => {
      const key = `${ar.group_id}::${ar.lesson_date}`;
      if (!attendance[key]) attendance[key] = {};
      attendance[key][ar.student_id] = {
        status: ar.status,
        note: ar.note || '',
      };
    });

    const plusMinus = (snap.plusMinusEntries || []).map((e) => ({
      id: e.id,
      studentId: e.student_id,
      type: e.type,
      reason: e.reason || '',
      date: e.entry_date,
      by: e.created_by || 'Bekir Berkay Türkay',
    }));

    const missions = (snap.missions || []).map((m) => ({
      id: m.id,
      classId: m.group_id,
      type: m.type,
      title: m.title,
      description: m.description || '',
      dueDate: m.due_date || getDateOffset(-3),
    }));

    const announcements = (snap.announcements || []).map((a) => ({
      id: a.id,
      classId: a.group_id,
      title: a.title,
      body: a.body,
      pinned: Boolean(a.pinned),
      date: a.entry_date,
      author: a.author || 'Bekir Berkay Türkay',
    }));

    const studentNotes = (snap.studentNotes || []).map((n) => ({
      id: n.id,
      studentId: n.student_id,
      title: n.title,
      body: n.body || '',
      pinned: Boolean(n.pinned),
      updatedAt: n.updated_at,
    }));

    const liveSession = snap.liveSessionPayload?.session || null;
    if (liveSession && snap.teacherSecretPayload?.ok && snap.teacherSecretPayload.secret) {
      this.teacherSessionSecret = snap.teacherSecretPayload.secret;
      liveSession.secret = this.teacherSessionSecret;
    } else if (liveSession && this.state.role === 'teacher' && this.teacherSessionSecret) {
      liveSession.secret = this.teacherSessionSecret;
    } else if (!liveSession) {
      this.teacherSessionSecret = null;
    }

    if (classes.length > 0) this.state.classes = classes;
    if (students.length > 0) this.state.students = students;
    this.state.attendance = attendance;
    this.state.plusMinus = plusMinus;
    this.state.missions = missions;
    this.state.announcements = announcements;
    this.state.studentNotes = studentNotes;
    this.state.liveSession = liveSession;

    if (!this.state.classes.some((c) => c.id === this.state.activeClassId) && this.state.classes[0]) {
      this.state.activeClassId = this.state.classes[0].id;
    }
    if (!this.state.students.some((s) => s.id === this.state.activeStudentId) && this.state.students[0]) {
      this.state.activeStudentId = this.state.students[0].id;
    }
  }

  // --- Selectors ---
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

  getActiveStudent() {
    return this.getStudentById(this.state.activeStudentId);
  }

  getActiveStudentCode() {
    return this.getStudentById(this.state.activeStudentId)?.code || '';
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

  getStudentNotes(studentId) {
    return [...(this.state.studentNotes || [])]
      .filter((n) => n.studentId === studentId)
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return (a.updatedAt || '') < (b.updatedAt || '') ? 1 : -1;
      });
  }

  getActiveLiveSession() {
    const sess = this.state.liveSession;
    if (!sess || !sess.isOpen) return null;
    if (sess.closesAt && this.getServerNowMs() > sess.closesAt) {
      sess.isOpen = false;
      return null;
    }
    return sess;
  }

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
      hasThreeMinusAlert: net <= -3,
      minusAlertCount: net < 0 ? Math.abs(net) : 0,
    };
  }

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

  // --- Auth & Session Mutations ---
  async verifyTeacherLogin(pin) {
    try {
      const res = await callRpc('verify_teacher_pin', { p_pin: pin });
      if (res?.ok) {
        this.state.teacherPin = String(pin).trim();
        this.state.teacherName = res.teacher_name || this.state.teacherName;
        this.setRole('teacher');
        await this.syncFromCloud();
        return { ok: true };
      }
      return { ok: false, error: res?.error || 'Öğretmen PIN kodu hatalı.' };
    } catch {
      if (String(pin).trim() === (this.state.teacherPin || '0000')) {
        this.setRole('teacher');
        return { ok: true };
      }
      return { ok: false, error: 'Öğretmen PIN kodu hatalı.' };
    }
  }

  setRole(role, studentId = null) {
    this.state.role = role;
    if (studentId) {
      this.state.activeStudentId = studentId;
      const st = this.getStudentById(studentId);
      if (st && st.groupIds?.length && !st.groupIds.includes(this.state.activeClassId)) {
        this.state.activeClassId = st.groupIds[0];
      }
    }
    if (role !== 'teacher') {
      this.teacherSessionSecret = null;
      if (this.state.liveSession) delete this.state.liveSession.secret;
    }
    this.localSession = {
      loggedIn: true,
      role: this.state.role,
      activeClassId: this.state.activeClassId,
      activeStudentId: this.state.activeStudentId,
      teacherPin: this.state.teacherPin,
    };
    saveLocalSession(this.localSession);
    this.notify();
  }

  logout() {
    this.teacherSessionSecret = null;
    if (this.state.liveSession) delete this.state.liveSession.secret;
    this.localSession = {
      ...this.localSession,
      loggedIn: false,
      teacherPin: '',
    };
    this.state.teacherPin = '';
    saveLocalSession(this.localSession);
    this.notify();
  }

  async changeStudentLoginCode(studentId, newCode) {
    const st = this.getStudentById(studentId);
    if (!st) return { ok: false, error: 'Öğrenci kaydı bulunamadı.' };
    const clean = String(newCode || '').replace(/\s+/g, '');
    if (!/^\d{4,6}$/.test(clean)) {
      return { ok: false, error: 'Yeni şifre 4 ile 6 hane arasında sadece rakam olmalıdır.' };
    }
    try {
      const res = await callRpc('student_change_login_code', {
        p_current_code: st.code,
        p_new_code: clean,
      });
      if (res?.ok) {
        st.code = res.code || clean;
        this.notify();
        return { ok: true, code: st.code };
      }
      return { ok: false, error: res?.error || 'Şifre güncellenemedi.' };
    } catch {
      return { ok: false, error: 'Sunucuya bağlanılamadı. Lütfen tekrar deneyin.' };
    }
  }

  setActiveClass(classId) {
    if (!this.getClassById(classId)) return;
    this.state.activeClassId = classId;
    this.localSession.activeClassId = classId;
    saveLocalSession(this.localSession);
    this.notify();
  }

  setSelectedDate(date) {
    this.state.selectedDate = date;
    this.notify();
  }

  // --- Live 25-Second Server-Verified QR Attendance ---
  async startLiveAttendanceSession({ classId = this.state.activeClassId, mode = 'rolling15' } = {}) {
    this.liveSessionSeq++;
    const res = await callRpc('teacher_start_attendance_session', {
      p_pin: this.state.teacherPin || '0000',
      p_group_id: classId,
      p_lesson_date: this.state.selectedDate || getDateOffset(0),
      p_mode: mode,
    });
    if (res?.ok && res.session) {
      this.liveSessionSeq++;
      if (res.server_time_ms) this.serverClockOffsetMs = res.server_time_ms - Date.now();
      this.teacherSessionSecret = res.session.secret;
      this.state.liveSession = res.session;
      this.notify();
      return res;
    }
    throw new Error(res?.error || 'Canlı yoklama başlatılamadı.');
  }

  async closeLiveAttendanceSession({ markUncheckedAbsent = false } = {}) {
    this.liveSessionSeq++;
    this.teacherSessionSecret = null;
    this.state.liveSession = null;
    this.notify();
    await callRpc('teacher_close_attendance_session', {
      p_pin: this.state.teacherPin || '0000',
      p_mark_unchecked_absent: markUncheckedAbsent,
    }).catch(() => null);
    this.liveSessionSeq++;
    await this.syncFromCloud();
  }

  async submitSelfAttendance({ studentId, code6, deviceHash, sessionId = null }) {
    const student = this.getStudentById(studentId);
    if (!student) return { ok: false, error: 'Öğrenci kaydı bulunamadı.' };
    try {
      const res = await callRpc('submit_self_attendance', {
        p_student_code: student.code,
        p_code6: String(code6 || '').trim(),
        p_device_hash: deviceHash,
        p_session_id: sessionId || this.state.liveSession?.id || null,
      });
      if (res?.ok) {
        await this.syncFromCloud();
      }
      return res;
    } catch {
      return { ok: false, error: 'Sunucu bağlantısı kurulamadı. İnternet bağlantınızı kontrol edin.' };
    }
  }

  async markStudentLateByDelegate(delegateStudentId, classId, targetStudentId) {
    const delegate = this.getStudentById(delegateStudentId);
    if (!delegate) return { ok: false, error: 'Yetkili kaydı bulunamadı.' };
    const res = await callRpc('delegate_mark_late', {
      p_delegate_code: delegate.code,
      p_group_id: classId,
      p_lesson_date: this.state.selectedDate || getDateOffset(0),
      p_target_student_id: targetStudentId,
    });
    if (res?.ok) {
      await this.syncFromCloud();
    }
    return res;
  }

  // --- Teacher & Student Optimistic + Cloud Persisted Mutations ---
  addAnnouncement({ classId, title, body, pinned = false }) {
    const temp = {
      id: `ann-${Date.now()}`,
      classId: classId || 'all',
      title: String(title || '').trim(),
      body: String(body || '').trim(),
      pinned: Boolean(pinned),
      date: getDateOffset(0),
      author: this.state.teacherName,
    };
    this.state.announcements.unshift(temp);
    this.notify();
    callRpc('teacher_add_announcement', {
      p_pin: this.state.teacherPin,
      p_group_id: temp.classId,
      p_title: temp.title,
      p_body: temp.body,
      p_pinned: temp.pinned,
    }).then(() => this.syncFromCloud()).catch(() => {});
    return temp;
  }

  toggleAnnouncementPin(id) {
    const ann = this.state.announcements.find((a) => a.id === id);
    if (ann) ann.pinned = !ann.pinned;
    this.notify();
    callRpc('teacher_toggle_announcement_pin', { p_pin: this.state.teacherPin, p_id: id })
      .then(() => this.syncFromCloud())
      .catch(() => {});
  }

  deleteAnnouncement(id) {
    this.state.announcements = this.state.announcements.filter((a) => a.id !== id);
    this.notify();
    callRpc('teacher_delete_announcement', { p_pin: this.state.teacherPin, p_id: id })
      .then(() => this.syncFromCloud())
      .catch(() => {});
  }

  addStudentNote(studentId, { title, body, pinned = false }) {
    const code = this.getStudentById(studentId)?.code;
    const temp = {
      id: `note-${Date.now()}`,
      studentId,
      title: String(title || 'Başlıksız Not').trim(),
      body: String(body || '').trim(),
      pinned: Boolean(pinned),
      updatedAt: getDateOffset(0),
    };
    this.state.studentNotes.unshift(temp);
    this.notify();
    callRpc('student_save_note', {
      p_code: code,
      p_note_id: null,
      p_title: temp.title,
      p_body: temp.body,
      p_pinned: temp.pinned,
    }).then(() => this.syncFromCloud()).catch(() => {});
    return temp;
  }

  updateStudentNote(noteId, studentId, { title, body }) {
    const code = this.getStudentById(studentId)?.code;
    const note = this.state.studentNotes.find((n) => n.id === noteId && n.studentId === studentId);
    if (note) {
      note.title = String(title || '').trim() || 'Başlıksız Not';
      note.body = String(body || '').trim();
      note.updatedAt = getDateOffset(0);
    }
    this.notify();
    callRpc('student_save_note', {
      p_code: code,
      p_note_id: noteId,
      p_title: note?.title || title,
      p_body: note?.body || body,
      p_pinned: Boolean(note?.pinned),
    }).then(() => this.syncFromCloud()).catch(() => {});
  }

  toggleStudentNotePin(noteId, studentId) {
    const code = this.getStudentById(studentId)?.code;
    const note = this.state.studentNotes.find((n) => n.id === noteId && n.studentId === studentId);
    if (note) note.pinned = !note.pinned;
    this.notify();
    callRpc('student_toggle_note_pin', { p_code: code, p_note_id: noteId })
      .then(() => this.syncFromCloud())
      .catch(() => {});
  }

  deleteStudentNote(noteId, studentId) {
    const code = this.getStudentById(studentId)?.code;
    this.state.studentNotes = this.state.studentNotes.filter((n) => !(n.id === noteId && n.studentId === studentId));
    this.notify();
    callRpc('student_delete_note', { p_code: code, p_note_id: noteId })
      .then(() => this.syncFromCloud())
      .catch(() => {});
  }

  updateClass(classId, { name, level, schedule }) {
    const grp = this.getClassById(classId);
    if (grp) {
      if (name && name.trim()) grp.name = name.trim();
      if (level !== undefined) grp.level = level.trim();
      if (schedule !== undefined) grp.schedule = schedule.trim();
    }
    this.notify();
    callRpc('teacher_upsert_group', {
      p_pin: this.state.teacherPin,
      p_id: classId,
      p_name: grp?.name || name,
      p_level: grp?.level || '',
      p_schedule: grp?.schedule || '',
    }).then(() => this.syncFromCloud()).catch(() => {});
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
    callRpc('teacher_upsert_group', {
      p_pin: this.state.teacherPin,
      p_id: id,
      p_name: grp.name,
      p_level: grp.level,
      p_schedule: grp.schedule,
    }).then(() => this.syncFromCloud()).catch(() => {});
    return grp;
  }

  deleteClass(classId) {
    if (this.state.classes.length <= 1) return false;
    this.state.classes = this.state.classes.filter((c) => c.id !== classId);
    if (this.state.activeClassId === classId) this.state.activeClassId = this.state.classes[0].id;
    this.notify();
    callRpc('teacher_delete_group', { p_pin: this.state.teacherPin, p_id: classId })
      .then(() => this.syncFromCloud())
      .catch(() => {});
    return true;
  }

  setAttendanceStatus(classId, studentId, status, note = undefined) {
    const date = this.state.selectedDate || getDateOffset(0);
    const key = `${classId}::${date}`;
    if (!this.state.attendance[key]) this.state.attendance[key] = {};
    const existing = this.state.attendance[key][studentId] || { status: 'present', note: '' };
    this.state.attendance[key][studentId] = {
      status,
      note: note !== undefined ? note : existing.note,
    };
    this.notify();
    callRpc('teacher_set_attendance', {
      p_pin: this.state.teacherPin,
      p_group_id: classId,
      p_lesson_date: date,
      p_student_id: studentId,
      p_status: status,
      p_note: note !== undefined ? note : null,
    }).catch(() => {});
  }

  setAttendanceNote(classId, studentId, note) {
    const date = this.state.selectedDate || getDateOffset(0);
    const key = `${classId}::${date}`;
    if (!this.state.attendance[key]) this.state.attendance[key] = {};
    const existing = this.state.attendance[key][studentId] || { status: 'present', note: '' };
    this.state.attendance[key][studentId] = { ...existing, note };
    this.notify();
    callRpc('teacher_set_attendance', {
      p_pin: this.state.teacherPin,
      p_group_id: classId,
      p_lesson_date: date,
      p_student_id: studentId,
      p_status: existing.status || 'present',
      p_note: note,
    }).catch(() => {});
  }

  markAllPresent(classId = this.state.activeClassId, date = this.state.selectedDate) {
    const key = `${classId}::${date}`;
    if (!this.state.attendance[key]) this.state.attendance[key] = {};
    this.getClassStudents(classId).forEach((s) => {
      const existing = this.state.attendance[key][s.id];
      this.state.attendance[key][s.id] = { status: 'present', note: existing?.note || '' };
    });
    this.notify();
    callRpc('teacher_mark_all_present', {
      p_pin: this.state.teacherPin,
      p_group_id: classId,
      p_lesson_date: date,
    }).catch(() => {});
  }

  addPlusMinus(studentId, type, reason = '') {
    const isTeacher = this.state.role === 'teacher';
    const by = isTeacher
      ? this.state.teacherName
      : this.getStudentDisplayName(this.getStudentById(this.state.activeStudentId));
    const entry = {
      id: `pm-${Date.now()}`,
      studentId,
      type,
      reason: String(reason || '').trim(),
      date: getDateOffset(0),
      by,
    };
    this.state.plusMinus.unshift(entry);
    this.notify();
    callRpc('add_plus_minus_rpc', {
      p_actor_role: isTeacher ? 'teacher' : 'student',
      p_actor_secret: isTeacher ? this.state.teacherPin : this.getActiveStudentCode(),
      p_student_id: studentId,
      p_type: type,
      p_reason: entry.reason,
    }).then(() => this.syncFromCloud()).catch(() => {});
    return entry;
  }

  removePlusMinus(entryId) {
    const isTeacher = this.state.role === 'teacher';
    this.state.plusMinus = this.state.plusMinus.filter((e) => e.id !== entryId);
    this.notify();
    callRpc('remove_plus_minus_rpc', {
      p_actor_role: isTeacher ? 'teacher' : 'student',
      p_actor_secret: isTeacher ? this.state.teacherPin : this.getActiveStudentCode(),
      p_entry_id: entryId,
    }).then(() => this.syncFromCloud()).catch(() => {});
  }

  toggleStudentPlusMinusPermission(studentId) {
    const st = this.getStudentById(studentId);
    if (!st) return false;
    st.canManagePlusMinus = !st.canManagePlusMinus;
    this.notify();
    callRpc('teacher_toggle_student_perm', {
      p_pin: this.state.teacherPin,
      p_student_id: studentId,
    }).catch(() => {});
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
    callRpc('teacher_toggle_student_group', {
      p_pin: this.state.teacherPin,
      p_student_id: studentId,
      p_group_id: classId,
    }).catch(() => {});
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
    if (weeklyVerbGoal !== undefined) st.weeklyVerbGoal = Math.max(5, Math.min(40, Number(weeklyVerbGoal) || 10));
    this.notify();
    callRpc('student_update_profile', {
      p_code: st.code,
      p_display_name: st.displayName,
      p_bio: st.bio,
      p_avatar_tone: st.avatarTone,
      p_weekly_goal: st.weeklyVerbGoal,
    }).catch(() => {});
  }

  recordVerbAttempt(studentId, verbId, isCorrect, explicitStatus = null) {
    const student = this.getStudentById(studentId);
    if (!student) return;
    if (!student.verbMastery) student.verbMastery = {};
    const prev = student.verbMastery[verbId] || { status: 'new', correct: 0, attempts: 0, lastPracticed: null };
    const nextStatus = explicitStatus || (isCorrect ? 'mastered' : 'review');
    student.verbMastery[verbId] = {
      status: nextStatus,
      correct: prev.correct + (isCorrect ? 1 : 0),
      attempts: prev.attempts + 1,
      lastPracticed: getDateOffset(0),
    };
    student.lastActive = getDateOffset(0);
    if (student.streak === 0) student.streak = 1;
    this.notify();
    callRpc('student_record_verb', {
      p_code: student.code,
      p_verb_id: verbId,
      p_is_correct: Boolean(isCorrect),
      p_status: nextStatus,
    }).catch(() => {});
  }

  getStudentOxfordStats(studentId) {
    const st = this.getStudentById(studentId);
    const map = st?.oxfordMastery || {};
    let mastered = 0;
    let review = 0;
    Object.values(map).forEach((entry) => {
      if (entry?.status === 'mastered') mastered++;
      else if (entry?.status === 'review') review++;
    });
    return { mastered, review, totalTracked: mastered + review, map };
  }

  getRankMeta(xp) {
    const tiers = [
      { id: 'starter', title: 'Başlangıç', min: 0, next: 100, badge: 'bronze' },
      { id: 'rising', title: 'Gelişen', min: 100, next: 300, badge: 'silver' },
      { id: 'fluent', title: 'Akıcı', min: 300, next: 700, badge: 'gold' },
      { id: 'scholar', title: 'Usta', min: 700, next: 1500, badge: 'emerald' },
      { id: 'master', title: 'Oxford Master', min: 1500, next: 3000, badge: 'royal' },
    ];
    let cur = tiers[0];
    for (const t of tiers) {
      if (xp >= t.min) cur = t;
    }
    const span = Math.max(1, cur.next - cur.min);
    const pct = cur.id === 'master' ? 100 : Math.min(100, Math.round(((xp - cur.min) / span) * 100));
    const remaining = Math.max(0, cur.next - xp);
    return { ...cur, pct, remaining };
  }

  getStudentXp(studentId) {
    const st = this.getStudentById(studentId);
    if (!st) {
      return { xp: 0, oxfordMastered: 0, verbMastered: 0, streak: 0, rank: this.getRankMeta(0) };
    }
    const ox = this.getStudentOxfordStats(studentId);
    const vb = this.getStudentVerbStats(studentId);
    const streak = Number(st.streak || 0);
    const xp = ox.mastered * 10 + ox.review * 3 + vb.mastered * 15 + vb.review * 4 + streak * 5;
    return {
      xp,
      oxfordMastered: ox.mastered,
      verbMastered: vb.mastered,
      streak,
      rank: this.getRankMeta(xp),
    };
  }

  getLeaderboard({ groupId = 'all' } = {}) {
    const pool =
      groupId && groupId !== 'all'
        ? this.getClassStudents(groupId)
        : this.getAllStudents();
    const rows = pool.map((st) => {
      const info = this.getStudentXp(st.id);
      return {
        student: st,
        displayName: this.getStudentDisplayName(st),
        ...info,
      };
    });
    rows.sort((a, b) => b.xp - a.xp || b.oxfordMastered - a.oxfordMastered || a.displayName.localeCompare(b.displayName, 'tr'));
    return rows.map((r, idx) => ({ ...r, position: idx + 1 }));
  }

  recordOxfordWord(studentId, word, status) {
    const student = this.getStudentById(studentId);
    const cleanWord = String(word || '').trim().toLowerCase();
    if (!student || !cleanWord) return;
    if (!student.oxfordMastery) student.oxfordMastery = {};
    const prev = student.oxfordMastery[cleanWord] || { status: 'new', attempts: 0 };
    const nextStatus = status === 'mastered' ? 'mastered' : 'review';
    student.oxfordMastery[cleanWord] = {
      status: nextStatus,
      attempts: (prev.attempts || 0) + 1,
      lastPracticed: getDateOffset(0),
    };
    student.lastActive = getDateOffset(0);
    if (student.streak === 0) student.streak = 1;
    this.notify();
    callRpc('student_record_oxford_word', {
      p_code: student.code,
      p_word: cleanWord,
      p_status: nextStatus,
    }).catch(() => {});
  }

  toggleMissionStudied(studentId, missionId) {
    const student = this.getStudentById(studentId);
    if (!student) return false;
    if (!student.studiedMissions) student.studiedMissions = {};
    student.studiedMissions[missionId] = !student.studiedMissions[missionId];
    this.notify();
    callRpc('student_toggle_studied', { p_code: student.code, p_mission_id: missionId }).catch(() => {});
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
    callRpc('teacher_add_mission', {
      p_pin: this.state.teacherPin,
      p_group_id: mission.classId,
      p_type: mission.type,
      p_title: mission.title,
      p_description: mission.description,
      p_due_date: mission.dueDate,
    }).then(() => this.syncFromCloud()).catch(() => {});
    return mission;
  }

  deleteMission(missionId) {
    this.state.missions = this.state.missions.filter((m) => m.id !== missionId);
    this.notify();
    callRpc('teacher_delete_mission', { p_pin: this.state.teacherPin, p_id: missionId })
      .then(() => this.syncFromCloud())
      .catch(() => {});
  }

  addStudent({ groupIds, name, number, canManagePlusMinus = false }) {
    const cleanName = name.trim();
    const numStr = String(number || Math.floor(120 + Math.random() * 180));
    const existingCodes = new Set(this.state.students.map((s) => String(s.code)));
    let code = '';
    for (let i = 0; i < 40; i++) {
      const cand = String(1000 + Math.floor(Math.random() * 9000));
      if (!existingCodes.has(cand) && new Set(cand).size >= 3) {
        code = cand;
        break;
      }
    }
    if (!code) code = String(1000 + Math.floor(Math.random() * 9000));
    const validGroups = Array.isArray(groupIds) && groupIds.length > 0 ? groupIds : [this.state.activeClassId];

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
      verbMastery: {},
      oxfordMastery: {},
      studiedMissions: {},
    };
    this.state.students.push(student);
    this.notify();
    callRpc('teacher_add_student', {
      p_pin: this.state.teacherPin,
      p_name: cleanName,
      p_number: numStr,
      p_code: code,
      p_group_ids: validGroups,
      p_can_manage: Boolean(canManagePlusMinus),
    }).then(() => this.syncFromCloud()).catch(() => {});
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
