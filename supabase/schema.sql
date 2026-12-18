-- BBT English — Supabase PostgreSQL Schema & Anti-Cheat Attendance RPCs
-- Ready to deploy directly into any free Supabase project.

create extension if not exists pgcrypto;

create table if not exists public.groups (
  id text primary key,
  name text not null,
  level text default '',
  schedule text default '',
  created_at timestamptz default now()
);

create table if not exists public.students (
  id text primary key,
  student_number text not null,
  login_code text not null unique,
  display_name text not null,
  bio text default '',
  avatar_tone text default 'navy',
  weekly_verb_goal int default 12,
  can_manage_plus_minus boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.student_groups (
  student_id text references public.students(id) on delete cascade,
  group_id text references public.groups(id) on delete cascade,
  primary key (student_id, group_id)
);

-- Live 15-second QR attendance sessions opened by Bekir Berkay Türkay
create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  group_id text not null references public.groups(id) on delete cascade,
  lesson_date date not null default current_date,
  secret text not null default encode(gen_random_bytes(16), 'hex'),
  mode text not null default 'rolling15' check (mode in ('rolling15', 'quick15')),
  is_open boolean not null default true,
  opened_at timestamptz not null default now(),
  closes_at timestamptz,
  closed_at timestamptz
);

-- Attendance records: 1 student per session AND 1 device per session!
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  group_id text not null references public.groups(id) on delete cascade,
  lesson_date date not null,
  student_id text not null references public.students(id) on delete cascade,
  session_id uuid references public.attendance_sessions(id) on delete set null,
  status text not null check (status in ('present', 'late', 'absent', 'excused')),
  note text default '',
  marked_by text default 'Bekir Berkay Türkay',
  device_hash text,
  checked_in_at timestamptz default now(),
  unique (group_id, lesson_date, student_id)
);

create unique index if not exists idx_unique_device_per_session
  on public.attendance_records (session_id, device_hash)
  where session_id is not null and device_hash is not null;

-- Announcements (Duyuru Paneli)
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  group_id text, -- NULL = Tüm Gruplar
  title text not null,
  body text not null,
  pinned boolean not null default false,
  author text not null default 'Bekir Berkay Türkay',
  created_at timestamptz not null default now()
);

-- Missions / Assignments
create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  group_id text, -- NULL = Tüm Gruplar
  type text not null,
  title text not null,
  description text default '',
  due_date date,
  created_at timestamptz not null default now()
);

-- Private Student Study Notes
create table if not exists public.student_notes (
  id uuid primary key default gen_random_uuid(),
  student_id text not null references public.students(id) on delete cascade,
  title text not null,
  body text not null default '',
  pinned boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (students cannot directly INSERT/UPDATE attendance_records!)
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.announcements enable row level security;
alter table public.student_notes enable row level security;

-- Server-side verified 15-second self-attendance RPC
create or replace function public.submit_self_attendance(
  p_session_id uuid,
  p_student_code text,
  p_code6 text,
  p_device_hash text
) returns jsonb
language plpgsql
security definer
as $$
declare
  v_session public.attendance_sessions;
  v_student public.students;
  v_enrolled boolean;
  v_step bigint;
  v_mac bytea;
  v_offset int;
  v_bin int;
  v_expected text;
begin
  select * into v_session from public.attendance_sessions where id = p_session_id;
  if not found or not v_session.is_open then
    return jsonb_build_object('ok', false, 'error', 'Bu yoklama oturumu kapalı.');
  end if;

  if v_session.closes_at is not null and now() > v_session.closes_at then
    update public.attendance_sessions set is_open = false, closed_at = now() where id = p_session_id;
    return jsonb_build_object('ok', false, 'error', '15 saniyelik yoklama süresi doldu.');
  end if;

  select * into v_student from public.students where login_code = trim(p_student_code);
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Geçersiz öğrenci kodu.');
  end if;

  select exists(
    select 1 from public.student_groups where student_id = v_student.id and group_id = v_session.group_id
  ) into v_enrolled;

  if not v_enrolled then
    return jsonb_build_object('ok', false, 'error', 'Bu gruba kayıtlı değilsiniz. Telafi için öğretmene bildirin.');
  end if;

  -- Verify 15-second HMAC-SHA256 rolling code using server clock
  v_step := floor(extract(epoch from now()) / 15);
  v_mac := hmac(v_step::text, v_session.secret, 'sha256');
  v_offset := get_byte(v_mac, 31) & 15;
  v_bin := ((get_byte(v_mac, v_offset) & 127) << 24)
        | (get_byte(v_mac, v_offset + 1) << 16)
        | (get_byte(v_mac, v_offset + 2) << 8)
        |  get_byte(v_mac, v_offset + 3);
  v_expected := lpad((v_bin % 1000000)::text, 6, '0');

  if trim(p_code6) <> v_expected then
    return jsonb_build_object('ok', false, 'error', 'Kod hatalı veya 15 saniyelik süresi doldu.');
  end if;

  -- Enforce 1 device = 1 student per session
  if exists(
    select 1 from public.attendance_records
    where session_id = p_session_id and device_hash = p_device_hash and student_id <> v_student.id
  ) then
    return jsonb_build_object('ok', false, 'error', 'Bu cihazdan bu ders için zaten yoklama alındı.');
  end if;

  insert into public.attendance_records (
    group_id, lesson_date, student_id, session_id, status, note, marked_by, device_hash, checked_in_at
  ) values (
    v_session.group_id, v_session.lesson_date, v_student.id, p_session_id, 'present',
    'QR ile kendisi onayladı', 'QR Yoklama', p_device_hash, now()
  )
  on conflict (group_id, lesson_date, student_id)
  do update set status = 'present', session_id = p_session_id, device_hash = p_device_hash, checked_in_at = now();

  return jsonb_build_object('ok', true, 'student_name', v_student.display_name, 'checked_in_at', now());
end;
$$;

-- Delegated student ("Yetkili Öğrenci") can ONLY mark others as LATE (never present, never self)
create or replace function public.mark_student_late(
  p_delegate_id text,
  p_group_id text,
  p_lesson_date date,
  p_target_student_id text
) returns jsonb
language plpgsql
security definer
as $$
declare
  v_delegate public.students;
  v_existing text;
begin
  if p_delegate_id = p_target_student_id then
    return jsonb_build_object('ok', false, 'error', 'Kendi yoklamanızı değiştiremezsiniz.');
  end if;

  select * into v_delegate from public.students where id = p_delegate_id and can_manage_plus_minus = true;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Geç yoklama işaretleme yetkiniz yok.');
  end if;

  select status into v_existing from public.attendance_records
  where group_id = p_group_id and lesson_date = p_lesson_date and student_id = p_target_student_id;

  if v_existing = 'present' then
    return jsonb_build_object('ok', false, 'error', 'Bu öğrenci zaten Geldi olarak kayıtlı.');
  end if;

  insert into public.attendance_records (group_id, lesson_date, student_id, status, note, marked_by, checked_in_at)
  values (
    p_group_id, p_lesson_date, p_target_student_id, 'late',
    'Yetkili: ' || v_delegate.display_name, v_delegate.display_name, now()
  )
  on conflict (group_id, lesson_date, student_id)
  do update set status = 'late', note = 'Yetkili: ' || v_delegate.display_name, marked_by = v_delegate.display_name, checked_in_at = now();

  return jsonb_build_object('ok', true);
end;
$$;
