export const QURAN_PROVIDERS = [
  {
    id: 'alquran_cloud',
    name: 'AlQuran Cloud API',
    textEndpoint: (surah) => `https://api.alquran.cloud/v1/surah/${surah}/quran-uthmani`,
    audioSurahEndpoint: (surah, reciter = 'ar.alafasy') =>
      `https://api.alquran.cloud/v1/surah/${surah}/${reciter}`
  },
  {
    id: 'mp3quran_cdn',
    name: 'MP3Quran CDN',
    surahMp3: (surah, serverBase = 'https://server8.mp3quran.net/afs/') =>
      `${serverBase}${String(surah).padStart(3, '0')}.mp3`
  },
  {
    id: 'everyayah_ayah',
    name: 'EveryAyah Verse CDN',
    ayahMp3: (surah, ayah, folder = 'Alafasy_128kbps') =>
      `https://everyayah.com/data/${folder}/${String(surah).padStart(3, '0')}${String(ayah).padStart(3, '0')}.mp3`
  }
];

export const RECITERS = [
  { id: 'ar.alafasy', label: 'میشاری ڕاشید عەفاسی', mp3Base: 'https://server8.mp3quran.net/afs/', ayahFolder: 'Alafasy_128kbps' },
  { id: 'ar.abdulbasitmurattal', label: 'عەبدولباسط عەبدوسەمەد', mp3Base: 'https://server7.mp3quran.net/basit/', ayahFolder: 'Abdul_Basit_Murattal_192kbps' },
  { id: 'ar.husary', label: 'مەحموود خەلیل حوسەری', mp3Base: 'https://server13.mp3quran.net/husr/', ayahFolder: 'Husary_128kbps' },
  { id: 'ar.minshawi', label: 'محەمەد سدیق منشاوی', mp3Base: 'https://server10.mp3quran.net/minsh/', ayahFolder: 'Minshawy_Murattal_128kbps' }
];

const TIMEOUT_MS = 7000;

async function fetchJsonWithTimeout(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSurahWithFailover(surahNumber, reciterId = 'ar.alafasy') {
  const surah = Math.min(114, Math.max(1, Number(surahNumber) || 1));
  const reciter = RECITERS.find((r) => r.id === reciterId) || RECITERS[0];

  const cacheKey = `quran_cache_s${surah}_${reciter.id}`;
  try {
    const data = await fetchJsonWithTimeout(
      QURAN_PROVIDERS[0].audioSurahEndpoint(surah, reciter.id)
    );
    const ayahs = data?.data?.ayahs || [];
    if (ayahs.length > 0) {
      const payload = {
        surah,
        surahName: data.data.englishName || `Surah ${surah}`,
        arabicName: data.data.name || '',
        reciter: reciter.label,
        mode: 'ayah_stream',
        ayahs: ayahs.map((a) => ({
          numberInSurah: a.numberInSurah,
          text: a.text,
          audio: a.audio || QURAN_PROVIDERS[2].ayahMp3(surah, a.numberInSurah, reciter.ayahFolder)
        }))
      };
      localStorage.setItem(cacheKey, JSON.stringify(payload));
      return payload;
    }
    throw new Error('Empty ayahs');
  } catch (_) {
    // جێگرەوەی یەکەم: داتای خەزنکراوی ناوخۆیی
    const cached = localStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached);

    // جێگرەوەی دووەم: پەخشی ڕاستەوخۆی سوورەت بە MP3
    return {
      surah,
      surahName: `Surah ${surah}`,
      arabicName: '',
      reciter: reciter.label,
      mode: 'surah_mp3',
      surahAudioUrl: QURAN_PROVIDERS[1].surahMp3(surah, reciter.mp3Base),
      ayahs: []
    };
  }
}
