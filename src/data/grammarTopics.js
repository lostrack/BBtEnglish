// BBT English — Interactive Grammar & Usage Posters Data
// Transcribed directly from Bekir Berkay Türkay's BBT English classroom materials:
// 1. Intransitive Verbs (Nesne Almayan Fiiller — 45 verbs + 6 examples)
// 2. Stative Verbs (-ing Takısı Almayan Durum Fiilleri — 5 categories, 32 verbs + Right/Wrong comparisons)
// 3. 10 Essential Adverbs (Sık Kullanılan 10 Zarf — just, still, yet, even, ever, already, quite, rather, pretty, only)

export const GRAMMAR_TOPICS = [
  {
    id: 'intransitive',
    shortTitle: 'Intransitive Verbs',
    title: 'İngilizce’de Nesne Almayan Fiiller (Intransitive Verbs)',
    badge: '45 Fiil',
    summary:
      'Kendisinden sonra doğrudan bir nesne (object) almaz; yani “kim?” veya “ne?” sorusunun cevabını almaz. Çoğu zaman hareketi, durumu veya değişimi anlatır.',
    note: 'Unutma! Intransitive fiiller çoğu zaman hareketi, durumu veya değişimi anlatır; doğrudan nesne değil yer/zaman/edat (at, in, down...) alabilir.',
    categories: [
      {
        title: 'Hareket, Yaşam & Doğa Olayları',
        items: [
          { en: 'arrive', tr: 'varmak, ulaşmak', ex: 'I arrived at the café.' },
          { en: 'come', tr: 'gelmek', ex: 'Please come early tomorrow.' },
          { en: 'go', tr: 'gitmek', ex: 'We go to class twice a week.' },
          { en: 'leave', tr: 'ayrılmak, terk etmek', ex: 'The bus leaves at nine.' },
          { en: 'depart', tr: 'hareket etmek (ayrılmak)', ex: 'The train departed on time.' },
          { en: 'stay', tr: 'kalmak', ex: 'Let us stay at home tonight.' },
          { en: 'live', tr: 'yaşamak', ex: 'She lives in İnegöl.' },
          { en: 'die', tr: 'ölmek', ex: 'Flowers die without water.' },
          { en: 'exist', tr: 'var olmak', ex: 'Many rare species still exist here.' },
          { en: 'happen', tr: 'olmak, meydana gelmek', ex: 'What happened yesterday?' },
          { en: 'occur', tr: 'meydana gelmek', ex: 'Mistakes often occur when we rush.' },
          { en: 'rain', tr: 'yağmur yağmak', ex: 'It is raining outside.' },
          { en: 'snow', tr: 'kar yağmak', ex: 'It snows heavily in January.' },
          { en: 'blow', tr: 'esmek (rüzgâr)', ex: 'A cool breeze is blowing.' },
          { en: 'freeze', tr: 'donmak', ex: 'Water freezes at zero degrees.' },
        ],
      },
      {
        title: 'Değişim, Gelişim & Görünüm',
        items: [
          { en: 'melt', tr: 'erimek', ex: 'The snow melted quickly.' },
          { en: 'rise', tr: 'yükselmek (güneş, seviye)', ex: 'The sun rises at 7:00.' },
          { en: 'set', tr: 'batmak (güneş)', ex: 'The sun sets behind the hills.' },
          { en: 'fall', tr: 'düşmek', ex: 'He fell down on the stairs.' },
          { en: 'grow', tr: 'büyümek, gelişmek', ex: 'Your vocabulary is growing fast.' },
          { en: 'change', tr: 'değişmek', ex: 'The weather changes rapidly here.' },
          { en: 'increase', tr: 'artmak', ex: 'Attendance increased this month.' },
          { en: 'decrease', tr: 'azalmak', ex: 'Traffic decreases after nine.' },
          { en: 'improve', tr: 'iyileşmek, gelişmek', ex: 'Her pronunciation improved steadily.' },
          { en: 'get (become)', tr: 'olmak, hâline gelmek (örn. get tired)', ex: 'I get tired after long sessions.' },
          { en: 'feel', tr: 'hissetmek', ex: 'She feels much better today.' },
          { en: 'seem', tr: 'görünmek, gibi gelmek', ex: 'The exercise seems clear.' },
          { en: 'look', tr: 'görünmek (dış görünüş)', ex: 'You look refreshed today.' },
          { en: 'sound', tr: 'kulağa ... gelmek', ex: 'That idea sounds great!' },
          { en: 'smell', tr: 'kokmak', ex: 'The fresh coffee smells wonderful.' },
        ],
      },
      {
        title: 'Günlük Eylemler, Duruş & İfade',
        items: [
          { en: 'taste', tr: 'tadı ... olmak', ex: 'This tea tastes lovely.' },
          { en: 'appear', tr: 'görünmek, ortaya çıkmak', ex: 'A rainbow appeared after the rain.' },
          { en: 'disappear', tr: 'kaybolmak', ex: 'The fog disappeared by noon.' },
          { en: 'wake (up)', tr: 'uyanmak', ex: 'I wake up at seven every day.' },
          { en: 'sleep', tr: 'uyumak', ex: 'They are sleeping right now.' },
          { en: 'sit', tr: 'oturmak', ex: 'Please sit in the front row.' },
          { en: 'stand', tr: 'ayakta durmak', ex: 'He stood near the window.' },
          { en: 'lie', tr: 'uzanmak, yatmak', ex: 'The cat is lying on the sofa.' },
          { en: 'run', tr: 'koşmak', ex: 'She runs in the park every morning.' },
          { en: 'walk', tr: 'yürümek', ex: 'We walked to the café together.' },
          { en: 'swim', tr: 'yüzmek', ex: 'He swims very smoothly.' },
          { en: 'fly', tr: 'uçmak', ex: 'Birds fly south in autumn.' },
          { en: 'laugh', tr: 'gülmek', ex: 'Everyone laughed at the joke.' },
          { en: 'cry', tr: 'ağlamak', ex: 'The baby cried for a minute.' },
          { en: 'smile', tr: 'gülümsemek', ex: 'She smiled warmly at the class.' },
        ],
      },
    ],
    examples: [
      { en: 'I arrived at the café.', tr: 'Kafeye vardım.' },
      { en: 'It is raining.', tr: 'Yağmur yağıyor.' },
      { en: 'She lives in İnegöl.', tr: 'O, İnegöl’de yaşıyor.' },
      { en: 'The sun rises at 7:00.', tr: 'Güneş saat 7’de doğar.' },
      { en: 'He fell down.', tr: 'O, düştü.' },
      { en: 'They are sleeping.', tr: 'Onlar uyuyor.' },
    ],
    quiz: [
      { q: 'Hangisi nesne almayan (intransitive) fiilin doğru kullanımıdır?', opts: ['I arrived at the café.', 'I arrived the café.', 'I arrived him the café.'], correct: 0, explain: 'arrive nesne almaz; yer belirtmek için "at" edatı kullanılır.' },
      { q: '“Güneş saat 7’de doğar.” cümlesinde doğru fiil hangisidir?', opts: ['The sun raises at 7:00.', 'The sun rises at 7:00.', 'The sun rising at 7:00.'], correct: 1, explain: 'rise nesnesizdir (güneş doğar/yükselir); raise nesne alır.' },
      { q: '“depart” fiilinin Türkçe karşılığı nedir?', opts: ['erimek', 'hareket etmek (ayrılmak)', 'azaltmak'], correct: 1, explain: 'depart = hareket etmek, ayrılmak.' },
      { q: '“occur” fiili ne anlama gelir?', opts: ['meydana gelmek', 'kaybolmak', 'gülümsemek'], correct: 0, explain: 'occur (happen gibi) = meydana gelmek, olmak.' },
      { q: '“decrease” fiilinin anlamı hangisidir?', opts: ['artmak', 'azalmak', 'değişmek'], correct: 1, explain: 'increase = artmak, decrease = azalmak.' },
    ],
  },
  {
    id: 'stative',
    shortTitle: 'Stative Verbs (-ing Almayan)',
    title: 'İngilizce’de -ing Takısı Almayan Durum Fiilleri (Stative Verbs)',
    badge: '33 Fiil · 5 Grup',
    summary:
      'Bir eylemden çok durum, his, düşünce, sahiplik, algı veya ilişki bildiren fiillerdir. Genellikle Simple (Present / Past) tense ile kullanılır; -ing takısı almaz (I know ✅, I am knowing ❌).',
    note: 'Dikkat! Bazı fiiller hem stative hem de action (eylem) olarak kullanılabilir ve anlamına göre -ing alabilir. Sık görülenler: see, hear, feel, think, have, look, smell, taste.',
    categories: [
      {
        title: 'His ve Duygular (Emotions)',
        items: [
          { en: 'love', tr: 'sevmek', ex: 'She loves music.' },
          { en: 'like', tr: 'hoşlanmak', ex: 'I like British podcasts.' },
          { en: 'hate', tr: 'nefret etmek', ex: 'He hates waking up late.' },
          { en: 'prefer', tr: 'tercih etmek', ex: 'I prefer tea to coffee.' },
          { en: 'care', tr: 'önemsemek', ex: 'She really cares about her students.' },
          { en: 'mind', tr: 'umursamak, rahatsız olmak', ex: 'I do not mind waiting a few minutes.' },
          { en: 'feel', tr: 'hissetmek (fiziksel / duygusal)', ex: 'I feel confident today.' },
        ],
      },
      {
        title: 'Düşünce ve İnanç (Thoughts & Beliefs)',
        items: [
          { en: 'know', tr: 'bilmek', ex: 'I know the answer.' },
          { en: 'believe', tr: 'inanmak', ex: 'We believe you can do it.' },
          { en: 'think', tr: 'düşünmek, sanmak', ex: 'I think this rule is very clear.' },
          { en: 'suppose', tr: 'varsaymak', ex: 'I suppose he is right.' },
          { en: 'consider', tr: 'değerlendirmek', ex: 'They consider him a close friend.' },
          { en: 'understand', tr: 'anlamak', ex: 'Now I understand the difference!' },
          { en: 'remember', tr: 'hatırlamak', ex: 'Do you remember that verb?' },
          { en: 'forget', tr: 'unutmak', ex: 'Never forget to revise daily.' },
        ],
      },
      {
        title: 'Duyular ve Algı (Senses & Perception)',
        items: [
          { en: 'see', tr: 'görmek', ex: 'I see what you mean.' },
          { en: 'hear', tr: 'duymak', ex: 'Can you hear the British accent?' },
          { en: 'smell', tr: 'koklamak / kokmak', ex: 'This flower smells lovely.' },
          { en: 'taste', tr: 'tatmak / tadı olmak', ex: 'The soup tastes delicious.' },
          { en: 'feel', tr: 'dokunma ile hissetmek', ex: 'This wool feels really soft.' },
        ],
      },
      {
        title: 'Sahiplik ve İlişki (Possession & Relation)',
        items: [
          { en: 'have', tr: 'sahip olmak', ex: 'I have a car.' },
          { en: 'own', tr: 'ait olmak, sahip olmak', ex: 'They own a quiet bookshop.' },
          { en: 'belong (to)', tr: 'ait olmak', ex: 'This notebook belongs to me.' },
          { en: 'be', tr: 'olmak (kimlik, durum)', ex: 'She is an English teacher.' },
          { en: 'consist of', tr: '-den oluşmak', ex: 'The exam consists of four parts.' },
          { en: 'include', tr: 'içermek, kapsamak', ex: 'The course includes speaking practice.' },
        ],
      },
      {
        title: 'Diğer Yaygın Durum Fiilleri (Others)',
        items: [
          { en: 'mean', tr: 'anlamına gelmek', ex: 'What does this word mean?' },
          { en: 'seem', tr: 'görünmek, öyle olmak', ex: 'It seems difficult at first.' },
          { en: 'appear', tr: 'ortaya çıkmak, görünmek', ex: 'He appears calm and focused.' },
          { en: 'fit', tr: 'uymak, uygun olmak', ex: 'This coat fits perfectly.' },
          { en: 'suit', tr: 'uygun olmak (yakışmak)', ex: 'Sunday mornings suit me well.' },
          { en: 'depend (on)', tr: 'bağlı olmak', ex: 'It depends on the weather.' },
          { en: 'involve', tr: 'içermek, kapsamak', ex: 'Learning involves daily curiosity.' },
        ],
      },
    ],
    comparisons: [
      { ok: 'I know the answer.', wrong: 'I am knowing the answer.', tr: 'Cevabı biliyorum.' },
      { ok: 'She loves music.', wrong: 'She is loving music.', tr: 'Müzik seviyor.' },
      { ok: 'I have a car.', wrong: 'I am having a car.', tr: 'Bir arabam var.' },
      { ok: 'It seems difficult.', wrong: 'It is seeming difficult.', tr: 'Zor görünüyor.' },
    ],
    quiz: [
      { q: 'Hangisi doğru kullanımdır?', opts: ['I am knowing the answer.', 'I know the answer.', 'I knowing the answer.'], correct: 1, explain: 'know bir durum fiilidir (stative), genellikle -ing almaz.' },
      { q: '“Bir arabam var.” cümlesi nasıl söylenir?', opts: ['I am having a car.', 'I have a car.', 'I having a car.'], correct: 1, explain: 'Sahiplik anlamındaki "have" stative fiildir: I have a car.' },
      { q: '“consist of” ifadesinin Türkçe anlamı nedir?', opts: ['bağlı olmak', '-den oluşmak', 'tercih etmek'], correct: 1, explain: 'consist of = -den oluşmak.' },
      { q: 'Hangisi doğru kullanımdır?', opts: ['It is seeming difficult.', 'It seems difficult.', 'It seeming difficult.'], correct: 1, explain: 'seem durum fiilidir; Simple Present kullanılır: It seems difficult.' },
      { q: '“belong to” ne anlama gelir?', opts: ['ait olmak', 'varsaymak', 'önemsemek'], correct: 0, explain: 'belong (to) = ait olmak (This bag belongs to me).' },
    ],
  },
  {
    id: 'adverbs10',
    shortTitle: '10 Temel Zarf',
    title: 'İngilizce’de En Sık Kullanılan 10 Zarf (Essential Adverbs)',
    badge: '10 Zarf',
    summary:
      'Günlük konuşmada ve sınavlarda anlamı en çok incelik katan 10 temel zarf: just, still, yet, even, ever, already, quite, rather, pretty, only.',
    note: 'İpucu: Örnek cümleleri British aksanla yüksek sesle tekrar et; özellikle "already / yet / still / just" farkı cümle içinde çok hızlı oturur.',
    categories: [
      {
        title: '10 Temel Zarf ve Kullanımları',
        items: [
          { num: 1, en: 'just', pos: 'adv.', tr: 'sadece; az önce; tam olarak', ex: 'I just got home.', exTr: 'Daha şimdi eve geldim.' },
          { num: 2, en: 'still', pos: 'adv.', tr: 'hâlâ; yine de', ex: 'Are you still working?', exTr: 'Hâlâ çalışıyor musun?' },
          { num: 3, en: 'yet', pos: 'adv.', tr: 'henüz; yine de', ex: "I haven't finished yet.", exTr: 'Henüz bitirmedim.' },
          { num: 4, en: 'even', pos: 'adv.', tr: 'bile; hatta', ex: 'Even my mom liked it.', exTr: 'Annem bile beğendi.' },
          { num: 5, en: 'ever', pos: 'adv.', tr: 'hiç; herhangi bir zamanda', ex: 'Have you ever been to London?', exTr: 'Hiç Londra’ya gittin mi?' },
          { num: 6, en: 'already', pos: 'adv.', tr: 'çoktan; zaten', ex: "I've already seen it.", exTr: 'Onu zaten gördüm.' },
          { num: 7, en: 'quite', pos: 'adv.', tr: 'oldukça; epey', ex: "It's quite expensive.", exTr: 'Oldukça pahalı.' },
          { num: 8, en: 'rather', pos: 'adv.', tr: 'oldukça; daha ziyade; -meyi tercih etmek', ex: "I'd rather stay home.", exTr: 'Evde kalmayı tercih ederim.' },
          { num: 9, en: 'pretty', pos: 'adv.', tr: 'oldukça; epey', ex: "It's pretty cold today.", exTr: 'Bugün hava oldukça soğuk.' },
          { num: 10, en: 'only', pos: 'adv.', tr: 'sadece; yalnızca; ancak', ex: 'I only need five minutes.', exTr: 'Sadece beş dakikaya ihtiyacım var.' },
        ],
      },
    ],
    quiz: [
      { q: '“I haven’t finished ____.” (Henüz bitirmedim.) boşluğuna hangisi gelir?', opts: ['already', 'yet', 'ever'], correct: 1, explain: 'Olumsuz cümle sonunda “henüz” anlamında "yet" kullanılır.' },
      { q: '“Have you ____ been to London?” (Hiç Londra’ya gittin mi?)', opts: ['still', 'ever', 'only'], correct: 1, explain: 'Soru cümlelerinde “hiç” anlamında "ever" kullanılır.' },
      { q: '“I’d ____ stay home.” (Evde kalmayı tercih ederim.)', opts: ['rather', 'yet', 'even'], correct: 0, explain: 'would rather + V1 = -meyi tercih etmek.' },
      { q: '“____ my mom liked it.” (Annem bile beğendi.)', opts: ['Quite', 'Still', 'Even'], correct: 2, explain: 'even = bile, hatta.' },
      { q: '“I’ve ____ seen it.” (Onu zaten gördüm.)', opts: ['already', 'yet', 'only'], correct: 0, explain: 'Olumlu cümlede “çoktan / zaten” anlamında "already" kullanılır.' },
    ],
  },
];

export const GRAMMAR_BY_ID = Object.fromEntries(GRAMMAR_TOPICS.map((t) => [t.id, t]));
