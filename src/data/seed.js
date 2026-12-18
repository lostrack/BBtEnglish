import { IRREGULAR_VERBS } from './verbs.js';

export function getDateOffset(daysAgo = 0) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const AVATAR_TONES = [
  { id: 'navy', label: 'Lacivert', bg: '#E3ECF8', fg: '#0E2444' },
  { id: 'emerald', label: 'Zümrüt', bg: '#E1F3EB', fg: '#0E5B3E' },
  { id: 'slate', label: 'Kurşuni', bg: '#E8EEF5', fg: '#2C3E57' },
  { id: 'brass', label: 'Pirinç', bg: '#F7EFE0', fg: '#7B5410' },
  { id: 'indigo', label: 'Çivit', bg: '#E7E9FA', fg: '#28327A' },
];

function generateVerbMastery(level, weakIds = []) {
  const map = {};
  IRREGULAR_VERBS.forEach((verb, idx) => {
    if (weakIds.includes(verb.id)) {
      map[verb.id] = {
        status: 'review',
        correct: 1,
        attempts: 3,
        lastPracticed: getDateOffset(1),
      };
      return;
    }
    const seedVal = ((idx * 19 + Math.round(level * 100)) % 100) / 100;
    if (seedVal < level * 0.72) {
      map[verb.id] = {
        status: 'mastered',
        correct: 2 + (idx % 3),
        attempts: 2 + (idx % 3),
        lastPracticed: getDateOffset(idx % 6),
      };
    } else if (seedVal < level * 0.95) {
      map[verb.id] = {
        status: 'review',
        correct: 1,
        attempts: 2,
        lastPracticed: getDateOffset(2 + (idx % 4)),
      };
    } else {
      map[verb.id] = {
        status: 'new',
        correct: 0,
        attempts: 0,
        lastPracticed: null,
      };
    }
  });
  return map;
}

export function createSeedState() {
  const d0 = getDateOffset(0);
  const d1 = getDateOffset(1);
  const d2 = getDateOffset(3);
  const d3 = getDateOffset(5);

  const classes = [
    {
      id: 'uni-a',
      name: 'Üniversiteli A',
      level: 'B1+ · Akademik & Konuşma',
      schedule: 'Salı, Perşembe · 18:30',
    },
    {
      id: 'uni-b',
      name: 'Üniversiteli B',
      level: 'A2–B1 · Temel & Akıcılık',
      schedule: 'Çarşamba, Cuma · 19:00',
    },
    {
      id: 'pazar',
      name: 'Pazar Grubu',
      level: 'Hafta Sonu · Pratik & Telafi',
      schedule: 'Pazar · 11:00',
    },
  ];

  const students = [
    {
      id: 'st-1',
      groupIds: ['uni-a', 'pazar'],
      number: '101',
      code: '1014',
      name: 'Zeynep Kaya',
      displayName: 'Zeynep Kaya',
      bio: 'Hedef: Yaz sonuna kadar B2 konuşma akıcılığı',
      avatarTone: 'navy',
      weeklyVerbGoal: 15,
      canManagePlusMinus: true,
      streak: 6,
      lastActive: d0,
      verbMastery: generateVerbMastery(0.78, ['teach', 'catch', 'forbid']),
      studiedMissions: { 'm-2': true, 'm-5': true },
    },
    {
      id: 'st-2',
      groupIds: ['uni-a', 'uni-b'],
      number: '104',
      code: '1048',
      name: 'Kerem Demir',
      displayName: 'Kerem Demir',
      bio: 'Vardiyalı ders programım nedeniyle A ve B gruplarına katılıyorum',
      avatarTone: 'slate',
      weeklyVerbGoal: 12,
      canManagePlusMinus: false,
      streak: 3,
      lastActive: d0,
      verbMastery: generateVerbMastery(0.42, ['bring', 'buy', 'teach', 'write', 'begin', 'choose']),
      studiedMissions: { 'm-2': false, 'm-4': true },
    },
    {
      id: 'st-3',
      groupIds: ['uni-a'],
      number: '108',
      code: '1082',
      name: 'Elif Yılmaz',
      displayName: 'Elif Yılmaz',
      bio: 'IELTS hazırlık — her gün 15 dk düzensiz fiil',
      avatarTone: 'emerald',
      weeklyVerbGoal: 20,
      canManagePlusMinus: false,
      streak: 9,
      lastActive: d0,
      verbMastery: generateVerbMastery(0.9, ['shrink', 'swear']),
      studiedMissions: { 'm-2': true },
    },
    {
      id: 'st-4',
      groupIds: ['uni-a', 'pazar'],
      number: '112',
      code: '1126',
      name: 'Mert Arslan',
      displayName: 'Mert Arslan',
      bio: 'Bilgisayar Mühendisliği 2. sınıf',
      avatarTone: 'brass',
      weeklyVerbGoal: 10,
      canManagePlusMinus: false,
      streak: 0,
      lastActive: d2,
      verbMastery: generateVerbMastery(0.28, ['go', 'buy', 'bring', 'speak', 'choose', 'forget']),
      studiedMissions: {},
    },
    {
      id: 'st-5',
      groupIds: ['uni-a', 'uni-b', 'pazar'],
      number: '115',
      code: '1159',
      name: 'Defne Çelik',
      displayName: 'Defne Çelik',
      bio: 'Erasmus mülakatına hazırlanıyorum',
      avatarTone: 'indigo',
      weeklyVerbGoal: 15,
      canManagePlusMinus: false,
      streak: 5,
      lastActive: d0,
      verbMastery: generateVerbMastery(0.7, ['understand', 'choose', 'ring']),
      studiedMissions: { 'm-2': true, 'm-4': true, 'm-5': true },
    },
    {
      id: 'st-6',
      groupIds: ['uni-a'],
      number: '119',
      code: '1193',
      name: 'Emir Şahin',
      displayName: 'Emir Şahin',
      bio: 'Dinleme ve telaffuz odaklı çalışıyorum',
      avatarTone: 'navy',
      weeklyVerbGoal: 10,
      canManagePlusMinus: false,
      streak: 2,
      lastActive: d1,
      verbMastery: generateVerbMastery(0.58, ['teach', 'break', 'fly']),
      studiedMissions: { 'm-2': false },
    },
    {
      id: 'st-7',
      groupIds: ['uni-b', 'pazar'],
      number: '202',
      code: '2025',
      name: 'Selin Aydın',
      displayName: 'Selin Aydın',
      bio: 'Üniversiteli B grup sorumlusu',
      avatarTone: 'emerald',
      weeklyVerbGoal: 15,
      canManagePlusMinus: true,
      streak: 7,
      lastActive: d0,
      verbMastery: generateVerbMastery(0.76, ['catch', 'freeze']),
      studiedMissions: { 'm-4': true, 'm-5': true },
    },
    {
      id: 'st-8',
      groupIds: ['uni-b'],
      number: '206',
      code: '2061',
      name: 'Arda Özkan',
      displayName: 'Arda Özkan',
      bio: 'Mimarlık 3. sınıf · günlük konuşma pratiği',
      avatarTone: 'slate',
      weeklyVerbGoal: 10,
      canManagePlusMinus: false,
      streak: 1,
      lastActive: d1,
      verbMastery: generateVerbMastery(0.46, ['write', 'think', 'spend', 'forget']),
      studiedMissions: {},
    },
    {
      id: 'st-9',
      groupIds: ['uni-b', 'uni-a'],
      number: '211',
      code: '2117',
      name: 'İrem Kılıç',
      displayName: 'İrem Kılıç',
      bio: 'Akademik okuma & fiil pratiği',
      avatarTone: 'indigo',
      weeklyVerbGoal: 14,
      canManagePlusMinus: false,
      streak: 4,
      lastActive: d0,
      verbMastery: generateVerbMastery(0.68, ['bring', 'drink', 'begin']),
      studiedMissions: { 'm-2': true, 'm-4': true },
    },
    {
      id: 'st-10',
      groupIds: ['uni-b'],
      number: '216',
      code: '2164',
      name: 'Caner Bulut',
      displayName: 'Caner Bulut',
      bio: 'Temel gramer ve kelime tekrarı',
      avatarTone: 'brass',
      weeklyVerbGoal: 8,
      canManagePlusMinus: false,
      streak: 0,
      lastActive: d3,
      verbMastery: generateVerbMastery(0.32, ['buy', 'teach', 'speak', 'eat', 'sing']),
      studiedMissions: {},
    },
    {
      id: 'st-11',
      groupIds: ['pazar'],
      number: '304',
      code: '3049',
      name: 'Beren Koç',
      displayName: 'Beren Koç',
      bio: 'Hafta içi staj nedeniyle Pazar grubundayım',
      avatarTone: 'emerald',
      weeklyVerbGoal: 12,
      canManagePlusMinus: false,
      streak: 4,
      lastActive: d0,
      verbMastery: generateVerbMastery(0.72, ['choose', 'ring']),
      studiedMissions: { 'm-5': true },
    },
    {
      id: 'st-12',
      groupIds: ['pazar', 'uni-b'],
      number: '309',
      code: '3092',
      name: 'Ege Polat',
      displayName: 'Ege Polat',
      bio: 'Konuşma kulübü & Irregular Verbs',
      avatarTone: 'navy',
      weeklyVerbGoal: 10,
      canManagePlusMinus: false,
      streak: 2,
      lastActive: d1,
      verbMastery: generateVerbMastery(0.54, ['think', 'break', 'fly']),
      studiedMissions: { 'm-5': false },
    },
  ];

  const attendance = {
    [`uni-a::${d0}`]: {
      'st-1': { status: 'present', note: '' },
      'st-2': { status: 'absent', note: 'B grubuna katılacak' },
      'st-3': { status: 'present', note: '' },
      'st-4': { status: 'absent', note: '' },
      'st-5': { status: 'present', note: '' },
      'st-6': { status: 'late', note: '10 dk geç' },
      'st-9': { status: 'present', note: '' },
    },
    [`uni-a::${d1}`]: {
      'st-1': { status: 'present', note: '' },
      'st-2': { status: 'present', note: '' },
      'st-3': { status: 'present', note: '' },
      'st-4': { status: 'absent', note: '' },
      'st-5': { status: 'present', note: '' },
      'st-6': { status: 'present', note: '' },
      'st-9': { status: 'excused', note: 'Vize sınavı' },
    },
    [`uni-a::${d2}`]: {
      'st-1': { status: 'present', note: '' },
      'st-2': { status: 'present', note: '' },
      'st-3': { status: 'present', note: '' },
      'st-4': { status: 'present', note: '' },
      'st-5': { status: 'present', note: '' },
      'st-6': { status: 'present', note: '' },
      'st-9': { status: 'present', note: '' },
    },
    [`uni-b::${d0}`]: {
      'st-2': { status: 'present', note: 'Telafi olarak geldi' },
      'st-5': { status: 'absent', note: 'A grubuna katıldı' },
      'st-7': { status: 'present', note: '' },
      'st-8': { status: 'late', note: '5 dk geç' },
      'st-9': { status: 'absent', note: 'A grubuna katıldı' },
      'st-10': { status: 'absent', note: '' },
      'st-12': { status: 'present', note: '' },
    },
    [`uni-b::${d1}`]: {
      'st-2': { status: 'absent', note: '' },
      'st-5': { status: 'present', note: '' },
      'st-7': { status: 'present', note: '' },
      'st-8': { status: 'present', note: '' },
      'st-9': { status: 'present', note: '' },
      'st-10': { status: 'late', note: '' },
      'st-12': { status: 'present', note: '' },
    },
    [`pazar::${d0}`]: {
      'st-1': { status: 'present', note: '' },
      'st-4': { status: 'present', note: '' },
      'st-5': { status: 'present', note: '' },
      'st-7': { status: 'present', note: '' },
      'st-11': { status: 'present', note: '' },
      'st-12': { status: 'late', note: '' },
    },
  };

  const teacher = 'Bekir Berkay Türkay';

  const plusMinus = [
    { id: 'pm-1', studentId: 'st-1', type: 'plus', reason: 'Speaking sunumu harikaydı', date: d0, by: teacher },
    { id: 'pm-2', studentId: 'st-1', type: 'plus', reason: '', date: d1, by: teacher },
    { id: 'pm-3', studentId: 'st-1', type: 'plus', reason: 'Irregular verbs tam', date: d2, by: teacher },
    { id: 'pm-4', studentId: 'st-2', type: 'plus', reason: 'B grubunda telafi yaptı', date: d0, by: teacher },
    { id: 'pm-5', studentId: 'st-2', type: 'minus', reason: 'Ödev yarım kalmıştı', date: d1, by: 'Zeynep Kaya' },
    { id: 'pm-6', studentId: 'st-3', type: 'plus', reason: '', date: d0, by: teacher },
    { id: 'pm-7', studentId: 'st-3', type: 'plus', reason: 'Makale özeti çok iyi', date: d1, by: teacher },
    { id: 'pm-8', studentId: 'st-4', type: 'minus', reason: '', date: d0, by: 'Zeynep Kaya' },
    { id: 'pm-9', studentId: 'st-4', type: 'minus', reason: 'Metin çalışması yapılmamış', date: d2, by: teacher },
    { id: 'pm-10', studentId: 'st-5', type: 'plus', reason: '', date: d0, by: teacher },
    { id: 'pm-11', studentId: 'st-5', type: 'plus', reason: 'Pazar konuşma katkısı', date: d1, by: 'Selin Aydın' },
    { id: 'pm-12', studentId: 'st-6', type: 'plus', reason: '', date: d1, by: teacher },
    { id: 'pm-13', studentId: 'st-6', type: 'minus', reason: '', date: d2, by: teacher },
    { id: 'pm-14', studentId: 'st-7', type: 'plus', reason: '', date: d0, by: teacher },
    { id: 'pm-15', studentId: 'st-7', type: 'plus', reason: 'Grup koordinasyonu', date: d1, by: teacher },
    { id: 'pm-16', studentId: 'st-8', type: 'minus', reason: '', date: d1, by: 'Selin Aydın' },
    { id: 'pm-17', studentId: 'st-10', type: 'minus', reason: '2 haftadır ödev eksik', date: d1, by: teacher },
    { id: 'pm-18', studentId: 'st-10', type: 'minus', reason: '', date: d2, by: 'Selin Aydın' },
    { id: 'pm-19', studentId: 'st-11', type: 'plus', reason: 'Pazar sunumu', date: d0, by: teacher },
  ];

  const missions = [
    {
      id: 'm-1',
      classId: 'uni-a',
      type: 'irregular-verbs',
      title: 'Irregular Verbs · Tüm Fiiller Çalışması',
      description: 'Kartlar ve yazma alıştırmasıyla A-A-A, A-B-B, A-B-C ve sesli değişimi fiillerini pekiştir.',
      dueDate: getDateOffset(-2),
    },
    {
      id: 'm-2',
      classId: 'uni-a',
      type: 'reading',
      title: 'Academic Reading · TED Talk Dinleme & Özet',
      description: 'Seçilen 6 dakikalık konuşmayı İngiliz aksanına dikkat ederek dinle ve 5 cümlelik not çıkar.',
      dueDate: getDateOffset(-4),
    },
    {
      id: 'm-3',
      classId: 'uni-b',
      type: 'irregular-verbs',
      title: 'Irregular Verbs · A-B-B ve A-B-C Tekrarı',
      description: 'En sık kullanılan düzensiz fiillerin V2 ve V3 hallerini sesli dinleyerek tekrar et.',
      dueDate: getDateOffset(-3),
    },
    {
      id: 'm-4',
      classId: 'uni-b',
      type: 'vocabulary',
      title: 'Günlük İfadeler & Phrasal Verbs Çalışması',
      description: 'Ders notundaki 15 kalıbı oku ve kendi cümlelerinle konuşma pratiğine hazırlan.',
      dueDate: getDateOffset(-5),
    },
    {
      id: 'm-5',
      classId: 'pazar',
      type: 'reading',
      title: 'Pazar Konuşma Kulübü · Haftanın Konusu',
      description: '“Remote Work vs Campus Life” başlığında 2 dakikalık kısa görüş hazırla.',
      dueDate: getDateOffset(-3),
    },
  ];

  const announcements = [
    {
      id: 'ann-1',
      classId: 'all',
      title: 'Pazar Grubu Konuşma Kulübü Başlıyor',
      body: 'Bu Pazar saat 11:00’de “Remote Work vs Campus Life” başlığıyla serbest konuşma pratiği yapıyoruz. Tüm gruplardan müsait öğrencilerimiz katılabilir.',
      pinned: true,
      date: d0,
      author: teacher,
    },
    {
      id: 'ann-2',
      classId: 'uni-a',
      title: 'Perşembe Dersi · Irregular Verbs Telaffuz Tekrarı',
      body: 'Dersin ilk 15 dakikasında A-B-B ve A-B-C fiillerini İngiliz aksanıyla sesli tekrar edeceğiz. Çalışma panelindeki UK telaffuz düğmesiyle önceden dinleyebilirsiniz.',
      pinned: false,
      date: d1,
      author: teacher,
    },
    {
      id: 'ann-3',
      classId: 'uni-b',
      title: 'Haftalık Phrasal Verbs Notu',
      body: 'Geçen derste işlediğimiz 15 kalıbı kendi Notlarım alanınıza örnek cümleleriyle kaydetmenizi öneririm.',
      pinned: false,
      date: d1,
      author: teacher,
    },
  ];

  const studentNotes = [
    {
      id: 'note-1',
      studentId: 'st-2',
      title: 'Karıştırdığım Fiiller',
      body: 'bring -> brought -> brought (getirmek)\nbuy -> bought -> bought (satın almak)\nteach -> taught -> taught (öğretmek)\nNot: "read" geçmiş zamanda /red/ diye okunuyor!',
      pinned: true,
      updatedAt: d0,
    },
    {
      id: 'note-2',
      studentId: 'st-2',
      title: 'Konuşma Kalıpları (Perşembe Dersi)',
      body: '• To be honest, I would rather...\n• From my point of view...\n• That makes a lot of sense.',
      pinned: false,
      updatedAt: d1,
    },
    {
      id: 'note-3',
      studentId: 'st-1',
      title: 'Speaking Sunumu Notları',
      body: 'Giriş cümlesinde Past Simple yerine Present Perfect kullan: "Have you ever noticed how..."',
      pinned: true,
      updatedAt: d0,
    },
  ];

  return {
    version: 4,
    teacherName: teacher,
    teacherPin: '0000',
    schoolLabel: 'BBT English',
    role: 'teacher',
    activeClassId: 'uni-a',
    activeStudentId: 'st-2',
    selectedDate: d0,
    classes,
    students,
    attendance,
    plusMinus,
    missions,
    announcements,
    studentNotes,
    liveSession: null,
  };
}
