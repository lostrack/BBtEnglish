// High-Quality British English (en-GB) Pronunciation & Dictionary Engine
// Tier 1: Real human studio British (-uk.mp3) recordings via api.dictionaryapi.dev (single words, cached)
// Tier 2: Free Supabase Edge Function (british-tts) streaming crisp 24kHz en-GB MP3 for sentences & words (cached)
// Tier 3: Local en-GB Web Speech API fallback when offline

import { SUPABASE_URL } from './supabaseClient.js';

const TTS_ENDPOINT = `${SUPABASE_URL}/functions/v1/british-tts`;
const RATE_STORAGE_KEY = 'bbt_audio_rate_v1';

const dictCache = new Map(); // word -> { ukAudio, ipa, definition, example } | null
const ttsBlobCache = new Map(); // key -> objectURL
let activeAudio = null;
let playSeqId = 0;

export function getAudioRate() {
  try {
    return localStorage.getItem(RATE_STORAGE_KEY) === 'slow' ? 'slow' : 'normal';
  } catch {
    return 'normal';
  }
}

export function setAudioRate(rate) {
  const val = rate === 'slow' ? 'slow' : 'normal';
  try {
    localStorage.setItem(RATE_STORAGE_KEY, val);
  } catch {
    // ignore
  }
  return val;
}

function getPlaybackSpeed(overrideRate) {
  const r = overrideRate || getAudioRate();
  return r === 'slow' ? 0.78 : 1.0;
}

function pickBestBritishVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const preferredNames = [
    'Google UK English Female',
    'Google UK English Male',
    'Microsoft Libby Online',
    'Microsoft Sonia Online',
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

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

/**
 * Fetches & caches real British audio, IPA, English definition, and example sentence
 * from api.dictionaryapi.dev for a single word.
 */
export async function fetchWordDetails(word) {
  const clean = String(word || '').trim().toLowerCase().replace(/[^a-z'-]/g, '');
  if (!clean) return null;
  if (dictCache.has(clean)) return dictCache.get(clean);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      dictCache.set(clean, null);
      return null;
    }
    const data = await res.json();
    if (!Array.isArray(data) || !data.length) {
      dictCache.set(clean, null);
      return null;
    }

    let ukAudio = null;
    let ipa = '';
    let definition = '';
    let example = '';

    for (const entry of data) {
      if (!ipa && entry.phonetic) ipa = entry.phonetic;
      if (Array.isArray(entry.phonetics)) {
        for (const p of entry.phonetics) {
          if (p?.text && (!ipa || /-uk\.mp3/i.test(p.audio || ''))) {
            ipa = p.text;
          }
          if (p?.audio) {
            if (!ukAudio && (/-uk\.mp3/i.test(p.audio) || /\/uk\//i.test(p.audio) || /gb/i.test(p.audio))) {
              ukAudio = p.audio;
            }
          }
        }
      }
      if (Array.isArray(entry.meanings)) {
        for (const m of entry.meanings) {
          if (Array.isArray(m.definitions)) {
            for (const d of m.definitions) {
              if (!definition && d.definition) definition = d.definition;
              if (!example && d.example) example = d.example;
            }
          }
        }
      }
    }

    const result = { ukAudio, ipa, definition, example };
    dictCache.set(clean, result);
    return result;
  } catch {
    dictCache.set(clean, null);
    return null;
  }
}

async function fetchCloudBritishAudio(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  const cacheKey = clean.toLowerCase();
  if (ttsBlobCache.has(cacheKey)) return ttsBlobCache.get(cacheKey);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const url = `${TTS_ENDPOINT}?text=${encodeURIComponent(clean)}&rate=normal`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob || blob.size < 150) return null;
    const objUrl = URL.createObjectURL(blob);
    // Bound cache size gently
    if (ttsBlobCache.size > 120) {
      const firstKey = ttsBlobCache.keys().next().value;
      const oldUrl = ttsBlobCache.get(firstKey);
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      ttsBlobCache.delete(firstKey);
    }
    ttsBlobCache.set(cacheKey, objUrl);
    return objUrl;
  } catch {
    return null;
  }
}

function playUrl(url, playbackRate = 1.0) {
  return new Promise((resolve) => {
    try {
      const audio = new Audio(url);
      audio.playbackRate = playbackRate;
      if ('preservesPitch' in audio) audio.preservesPitch = true;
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

function speakWithWebSpeech(text, playbackRate = 1.0) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const gbVoice = pickBestBritishVoice();
      if (gbVoice) u.voice = gbVoice;
      u.lang = 'en-GB';
      u.rate = playbackRate < 0.9 ? 0.75 : 0.92;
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
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * Pronounces a single English word using real human studio UK MP3 first,
 * then cloud British TTS, then local en-GB speech.
 */
export async function speakBritishWord(word, { rate, onStateChange } = {}) {
  stopAudio();
  const mySeq = playSeqId;
  const clean = String(word || '').trim();
  if (!clean) return;

  const speed = getPlaybackSpeed(rate);
  if (onStateChange) onStateChange(true);

  try {
    // Handle multi-word phrases via sentence engine directly
    if (clean.includes(' ') && !clean.includes('/')) {
      const cloudUrl = await fetchCloudBritishAudio(clean);
      if (mySeq !== playSeqId) return;
      if (cloudUrl) {
        const ok = await playUrl(cloudUrl, speed);
        if (ok) return;
      }
      if (mySeq === playSeqId) await speakWithWebSpeech(clean, speed);
      return;
    }

    const firstVariant = clean.split('/')[0].trim();
    const details = await fetchWordDetails(firstVariant);
    if (mySeq !== playSeqId) return;

    if (details?.ukAudio) {
      const ok = await playUrl(details.ukAudio, speed);
      if (ok) return;
    }

    if (mySeq !== playSeqId) return;
    const cloudUrl = await fetchCloudBritishAudio(firstVariant);
    if (mySeq !== playSeqId) return;
    if (cloudUrl) {
      const ok = await playUrl(cloudUrl, speed);
      if (ok) return;
    }

    if (mySeq === playSeqId) {
      await speakWithWebSpeech(firstVariant, speed);
    }
  } finally {
    if (mySeq === playSeqId && onStateChange) {
      onStateChange(false);
    }
  }
}

/**
 * Pronounces a full English example sentence in natural British English (en-GB).
 */
export async function speakBritishSentence(sentence, { rate, onStateChange } = {}) {
  stopAudio();
  const mySeq = playSeqId;
  const clean = String(sentence || '').replace(/\s+/g, ' ').trim();
  if (!clean) return;

  const speed = getPlaybackSpeed(rate);
  if (onStateChange) onStateChange(true);

  try {
    const cloudUrl = await fetchCloudBritishAudio(clean);
    if (mySeq !== playSeqId) return;
    if (cloudUrl) {
      const ok = await playUrl(cloudUrl, speed);
      if (ok) return;
    }
    if (mySeq === playSeqId) {
      await speakWithWebSpeech(clean, speed);
    }
  } finally {
    if (mySeq === playSeqId && onStateChange) {
      onStateChange(false);
    }
  }
}

/**
 * Pronounces V1 -> V2 -> V3 in crisp British English with natural pauses.
 */
export async function speakBritishVerbTriplet(v1, v2, v3, onStateChange = null) {
  stopAudio();
  const mySeq = playSeqId;
  const forms = [v1, v2, v3].filter(Boolean);
  const speed = getPlaybackSpeed();
  if (onStateChange) onStateChange(true);

  try {
    const lookups = forms.map((w, idx) => {
      const first = String(w).split('/')[0].trim();
      return v1 === 'read' && idx > 0 ? 'red' : first;
    });

    const detailsList = await Promise.all(lookups.map((w) => fetchWordDetails(w)));

    for (let i = 0; i < lookups.length; i++) {
      if (mySeq !== playSeqId) break;
      const word = lookups[i];
      const ukAudio = detailsList[i]?.ukAudio;
      let played = false;

      if (ukAudio) {
        played = await playUrl(ukAudio, speed);
      }
      if (!played && mySeq === playSeqId) {
        const cloudUrl = await fetchCloudBritishAudio(word);
        if (cloudUrl && mySeq === playSeqId) {
          played = await playUrl(cloudUrl, speed);
        }
      }
      if (!played && mySeq === playSeqId) {
        await speakWithWebSpeech(word, speed);
      }
      if (i < lookups.length - 1 && mySeq === playSeqId) {
        await new Promise((r) => setTimeout(r, speed < 0.9 ? 340 : 240));
      }
    }
  } finally {
    if (mySeq === playSeqId && onStateChange) {
      onStateChange(false);
    }
  }
}
