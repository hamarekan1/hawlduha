import { RECITERS, fetchSurahWithFailover } from './api-providers.js';

export class QuranLiveEngine {
  constructor(mountEl) {
    this.mountEl = mountEl;
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.state = {
      surah: 1,
      reciterId: RECITERS[0].id,
      ayahIndex: 0,
      isPlaying: false,
      payload: null
    };
    this.bindAudioEvents();
  }

  bindAudioEvents() {
    this.audio.addEventListener('ended', () => {
      const ayahs = this.state.payload?.ayahs || [];
      if (this.state.payload?.mode === 'ayah_stream' && this.state.ayahIndex + 1 < ayahs.length) {
        this.state.ayahIndex += 1;
        this.playCurrentAyah();
      } else {
        this.state.isPlaying = false;
        this.renderStatus('تەواو بوو');
      }
    });

    this.audio.addEventListener('error', () => {
      const p = this.state.payload;
      if (p?.surahAudioUrl && this.audio.src !== p.surahAudioUrl) {
        this.audio.src = p.surahAudioUrl;
        this.audio.play().catch(() => {});
        this.renderStatus('گۆڕدرا بۆ سێرڤەری MP3');
      } else {
        this.state.isPlaying = false;
        this.renderStatus('کێشە لە پەیوەندی سێرڤەر');
      }
    });
  }

  async loadSurah(surah, autoPlay = false) {
    this.state.surah = surah;
    this.state.ayahIndex = 0;
    this.renderStatus('بارکردن...');
    const payload = await fetchSurahWithFailover(surah, this.state.reciterId);
    this.state.payload = payload;
    this.renderView();
    if (autoPlay) await this.togglePlay();
  }

  async playCurrentAyah() {
    const p = this.state.payload;
    if (!p) return;
    const src = p.mode === 'ayah_stream' ? p.ayahs[this.state.ayahIndex]?.audio : p.surahAudioUrl;
    if (!src) return;
    this.audio.src = src;
    this.state.isPlaying = true;
    await this.audio.play().catch(() => {
      this.state.isPlaying = false;
    });
    this.renderView();
  }

  async togglePlay() {
    if (!this.state.payload) {
      await this.loadSurah(this.state.surah, false);
    }
    if (this.state.isPlaying) {
      this.audio.pause();
      this.state.isPlaying = false;
      this.renderView();
    } else {
      await this.playCurrentAyah();
    }
  }

  renderStatus(msg) {
    const el = this.mountEl?.querySelector('[data-q-status]');
    if (el) el.textContent = msg;
  }

  renderView() {
    if (!this.mountEl) return;
    const p = this.state.payload;
    const ayah = p?.ayahs?.[this.state.ayahIndex];
    const playBtn = this.mountEl.querySelector('[data-q-play]');
    const textEl = this.mountEl.querySelector('[data-q-text]');
    const metaEl = this.mountEl.querySelector('[data-q-meta]');
    if (playBtn) playBtn.textContent = this.state.isPlaying ? '⏸ وەستان' : '▶ پەخش';
    if (textEl) textEl.textContent = ayah?.text || 'دەقی سوورەت ئامادەیە بۆ پەخش';
    if (metaEl) {
      metaEl.textContent = p
        ? `${p.arabicName} • ${p.reciter} • ئایەت ${ayah?.numberInSurah || 1}`
        : '';
    }
  }

  mountUI() {
    if (!this.mountEl) return;
    const options = Array.from({ length: 114 }, (_, i) => `<option value="${i + 1}">سوورەتی ${i + 1}</option>`).join('');
    const reciterOpts = RECITERS.map((r) => `<option value="${r.id}">${r.label}</option>`).join('');

    this.mountEl.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <select data-q-surah class="field-input" style="flex:1;min-width:120px;">${options}</select>
        <select data-q-reciter class="field-input" style="flex:1.4;min-width:150px;">${reciterOpts}</select>
        <button type="button" data-q-play class="primary-btn" style="width:auto;padding:0 16px;">▶ پەخش</button>
      </div>
      <div data-q-meta style="font-size:0.74rem;color:var(--text-muted);margin-bottom:6px;"></div>
      <div data-q-text style="font-family:'Amiri',serif;font-size:1.15rem;line-height:1.9;padding:10px;border-radius:12px;background:rgba(0,0,0,0.28);"></div>
      <div data-q-status style="font-size:0.72rem;color:var(--accent-2);margin-top:6px;"></div>
    `;

    this.mountEl.querySelector('[data-q-surah]').addEventListener('change', (e) => {
      this.loadSurah(Number(e.target.value), this.state.isPlaying);
    });
    this.mountEl.querySelector('[data-q-reciter]').addEventListener('change', (e) => {
      this.state.reciterId = e.target.value;
      this.loadSurah(this.state.surah, this.state.isPlaying);
    });
    this.mountEl.querySelector('[data-q-play]').addEventListener('click', () => this.togglePlay());
    this.loadSurah(1, false);
  }
}
