// BBT English — Isolated Supabase Cloud Client (Project: bbt-english / nwpsfmgvtfhqqrgeazuw)
// Uses modern publishable key + pinned supabase-js v2.49.4 ESM for Realtime, plus native fetch for RPCs.

export const SUPABASE_URL = 'https://nwpsfmgvtfhqqrgeazuw.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_rs5XlrHbOXRh7ZHmLPq-ZA_zVYvANcs';

const REST_HEADERS = {
  apikey: SUPABASE_PUBLISHABLE_KEY,
  Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
  'Content-Type': 'application/json',
};

export async function selectTable(table, query = '') {
  const url = `${SUPABASE_URL}/rest/v1/${table}${query ? `?${query}` : ''}`;
  const res = await fetch(url, { headers: REST_HEADERS });
  if (!res.ok) {
    throw new Error(`Supabase SELECT ${table} failed: ${res.status}`);
  }
  return res.json();
}

export async function callRpc(fnName, params = {}) {
  const url = `${SUPABASE_URL}/rest/v1/rpc/${fnName}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: REST_HEADERS,
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Supabase RPC ${fnName} failed (${res.status}): ${txt}`);
  }
  return res.json();
}

export async function fetchFullSnapshot({ includeTeacherSecret = false, teacherPin = '0000' } = {}) {
  const [
    groups,
    students,
    studentGroups,
    attendanceRecords,
    plusMinusEntries,
    missions,
    missionStatus,
    verbMastery,
    oxfordMastery,
    announcements,
    studentNotes,
    liveSessionPayload,
    teacherSecretPayload,
  ] = await Promise.all([
    selectTable('groups', 'select=*&order=sort_order.asc,created_at.asc'),
    selectTable('students', 'select=*&order=student_number.asc'),
    selectTable('student_groups', 'select=*'),
    selectTable('attendance_records', 'select=*'),
    selectTable('plus_minus_entries', 'select=*&order=created_at.desc'),
    selectTable('missions', 'select=*&order=due_date.asc'),
    selectTable('student_mission_status', 'select=*'),
    selectTable('student_verb_mastery', 'select=*'),
    selectTable('student_oxford_mastery', 'select=*').catch(() => []),
    selectTable('announcements', 'select=*&order=pinned.desc,created_at.desc'),
    selectTable('student_notes', 'select=*&order=pinned.desc,updated_at.desc'),
    callRpc('get_active_attendance_session', {}),
    includeTeacherSecret
      ? callRpc('teacher_get_active_session_secret', { p_pin: teacherPin }).catch(() => null)
      : Promise.resolve(null),
  ]);

  return {
    groups,
    students,
    studentGroups,
    attendanceRecords,
    plusMinusEntries,
    missions,
    missionStatus,
    verbMastery,
    oxfordMastery,
    announcements,
    studentNotes,
    liveSessionPayload,
    teacherSecretPayload,
  };
}

let realtimeChannel = null;

export async function startRealtimeSubscription(onDatabaseChange) {
  try {
    const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
    const client = mod.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (realtimeChannel) {
      await client.removeChannel(realtimeChannel);
    }

    let debounceTimer = null;
    const trigger = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => onDatabaseChange(), 220);
    };

    realtimeChannel = client
      .channel('bbt-english-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_records' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'plus_minus_entries' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'missions' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'groups' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_groups' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_verb_mastery' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_oxford_mastery' }, trigger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_notes' }, trigger)
      .subscribe();

    return true;
  } catch {
    return false;
  }
}
