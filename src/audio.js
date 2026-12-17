// High-Quality British English (en-GB) Pronunciation Engine
// 1. Primary: Free Dictionary API real human studio British (-uk.mp3) recordings (zero API key, cached)
// 2. Fallback: Curated high-quality en-GB Neural/Enhanced Web Speech voice

const audioCache = new Map(); // word -> mp3 url | null
let activeAudio = null;
let playSeqId = 0;

function pickBestBritishVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const preferredNames = [
    'Google UK English Female',
    'Google UK English Male',
    'Microsoft Sonia Online',
    'Microsoft Libby Online',
    'Microsoft Ryan Online',
    'Serena (Enhanced)',
    'Daniel (Enhanced)',
    'Martha (Enhanced)',
    'Arthur (Enhanced)',
    'Serena',
    'Daniel',
    'Martha',
    'Arthur',
    'Kate',
    'Oliver',
  ];

  for (const name of preferredNames) {
    const found = voices.find((v) => v.name.includes(name) && /en[-_]GB/i.test(v.lang));
    if (found) return found;
  }

  return (
    voices.find((v) => /^en[-_]GB$/i.test(v.lang)) ||
    voices.find((v) => /en[-_]GB/i.test(v.lang)) ||
    voices.find((v) => /British|UK/i.test(v.name)) ||
    null
  );
}

// Pre-warm speechSynthesis voices list on load
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

async function fetchBritishAudioUrl(word) {
  const clean = String(word || '').trim().toLowerCase();
  if (!clean) return null;
  if (audioCache.has(clean)) return audioCache.get(clean);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      audioCache.set(clean, null);
      return null;
    }
    const data = await res.json();
    const phonetics = [];
    if (Array.isArray(data)) {
      data.forEach((entry) => {
        if (Array.isArray(entry.phonetics)) {
          entry.phonetics.forEach((p) => {
            if (p?.audio) phonetics.push(p.audio);
          });
        }
      });
    }
    // Strongly prefer British (-uk) audio!
    const ukUrl =
      phonetics.find((u) => /-uk\.mp3/i.test(u) || /\/uk\//i.test(u)) ||
      phonetics.find((u) => /gb/i.test(u)) ||
      null;
    audioCache.set(clean, ukUrl);
    return ukUrl;
  } catch {
    audioCache.set(clean, null);
    return null;
  }
}

function playUrl(url) {
  return new Promise((resolve) => {
    try {
      const audio = new Audio(url);
      activeAudio = audio;
      audio.onended = () => resolve(true);
      audio.onerror = () => resolve(false);
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => resolve(false));
      }
    } catch {
      resolve(false);
    }
  });
}

function speakWithWebSpeech(text) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      resolve(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const gbVoice = pickBestBritishVoice();
      if (gbVoice) u.voice = gbVoice;
      u.lang = 'en-GB';
      u.rate = 0.9;
      u.pitch = 1.0;
      u.onend = () => resolve(true);
      u.onerror = () => resolve(false);
      window.speechSynthesis.speak(u);
    } catch {
      resolve(false);
    }
  });
}

export function stopAudio() {
  playSeqId++;
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export async function speakBritishWord(word) {
  stopAudio();
  const mySeq = playSeqId;
  const clean = String(word || '').trim();
  if (!clean) return;

  // Special case: "read" past tense is pronounced "red"
  const ukUrl = await fetchBritishAudioUrl(clean);
  if (mySeq !== playSeqId) return;

  if (ukUrl) {
    const ok = await playUrl(ukUrl);
    if (ok) return;
  }
  if (mySeq !== playSeqId) return;
  await speakWithWebSpeech(clean);
}

export async function speakBritishVerbTriplet(v1, v2, v3, onStateChange = null) {
  stopAudio();
  const mySeq = playSeqId;
  const forms = [v1, v2, v3].filter(Boolean);
  if (onStateChange) onStateChange(true);

  try {
    // Prefetch all 3 British MP3 URLs in parallel for seamless playback
    const urls = await Promise.all(
      forms.map((w, idx) => {
        // Past/Participle of "read" is pronounced "red"
        const lookup = v1 === 'read' && idx > 0 ? 'red' : w;
        return fetchBritishAudioUrl(lookup);
      })
    );

    for (let i = 0; i < forms.length; i++) {
      if (mySeq !== playSeqId) break;
      const word = v1 === 'read' && i > 0 ? 'red' : forms[i];
      const url = urls[i];
      let played = false;
      if (url) {
        played = await playUrl(url);
      }
      if (!played && mySeq === playSeqId) {
        await speakWithWebSpeech(word);
      }
      if (i < forms.length - 1 && mySeq === playSeqId) {
        await new Promise((r) => setTimeout(r, 240));
      }
    }
  } finally {
    if (mySeq === playSeqId && onStateChange) {
      onStateChange(false);
    }
  }
}
