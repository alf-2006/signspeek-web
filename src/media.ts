import { mediaConfig } from './media-config';

export class MediaManager {
  muted = true;
  paused = false;
  private started = false;
  private scene = 0;
  private voiceWasPlaying = false;
  readonly video = document.querySelector<HTMLVideoElement>('#problem-video')!;
  private score = new Audio('/assets/signspeek-score.mp3');
  private voice = new Audio('/assets/phone-demo.wav');
  private filmPlay = document.querySelector<HTMLButtonElement>('#film-play')!;
  private filmStatus = document.querySelector<HTMLElement>('#film-status')!;
  private waveform = document.querySelector<HTMLElement>('#waveform')!;

  constructor(private notify: (message: string) => void, private onState: () => void) {
    this.score.volume = 0.13;
    this.score.loop = true;
    this.score.preload = 'none';
    this.voice.preload = 'none';
    this.video.muted = true;
    const track = this.video.querySelector('track')?.track;
    if (track) {
      track.mode = 'hidden';
      const caption = document.querySelector<HTMLElement>('#film-caption')!;
      const defaultCaption = caption.textContent || '';
      track.addEventListener('cuechange', () => {
        const cue = track.activeCues?.[0] as VTTCue | undefined;
        caption.textContent = cue ? cue.text : defaultCaption;
      });
    }
    if (mediaConfig.problemVideo) {
      this.video.src = mediaConfig.problemVideo;
      this.filmStatus.textContent = 'مشهد تمثيلي للمشكلة — الحركات ليست ترجمة معتمدة.';
    } else {
      this.filmPlay.disabled = true;
      this.filmPlay.hidden = true;
    }
    this.filmPlay.addEventListener('click', () => this.playFilm(true));
    this.video.addEventListener('play', () => { this.filmPlay.hidden = true; this.score.pause(); });
    this.video.addEventListener('pause', () => { if (this.scene === 1 && mediaConfig.problemVideo) this.filmPlay.hidden = false; });
    this.video.addEventListener('ended', () => { this.filmPlay.hidden = false; });
    this.video.addEventListener('error', () => {
      this.filmPlay.hidden = true;
      this.filmStatus.textContent = 'الفيديو تعذّر تحميله. تقدر تكمل العرض وتشوف الفكرة.';
    });
    this.video.addEventListener('timeupdate', () => {
      const ratio = this.video.duration ? this.video.currentTime / this.video.duration : 0;
      document.querySelector<HTMLElement>('#film-progress-bar')!.style.width = `${ratio * 100}%`;
    });
    this.voice.addEventListener('play', () => { this.waveform.classList.add('speaking'); this.score.volume = 0.035; });
    this.voice.addEventListener('ended', () => this.endVoice());
    this.voice.addEventListener('pause', () => this.waveform.classList.remove('speaking'));
  }

  activate() { this.started = true; this.sync(); }

  setScene(index: number) {
    this.video.pause();
    this.stopVoice();
    this.scene = index;
    this.sync();
    if (index === 1 && this.started && !this.paused && mediaConfig.problemVideo) this.playFilm(false);
  }

  toggleMute() {
    this.started = true;
    this.muted = !this.muted;
    if (this.muted) this.stopVoice();
    this.sync();
    this.onState();
  }

  private sync() {
    this.video.muted = this.muted;
    this.voice.muted = this.muted;
    this.score.muted = this.muted;
    if (this.started && !this.muted && !this.paused && this.scene !== 1 && !document.hidden) {
      this.score.play().catch(() => this.notify('المتصفح منع تشغيل الصوت. اضغط زر الصوت للمحاولة.'));
    } else {
      this.score.pause();
    }
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.voiceWasPlaying = !this.voice.paused;
      this.video.pause();
      this.voice.pause();
    } else if (this.started && !document.hidden) {
      if (this.scene === 1 && mediaConfig.problemVideo) this.playFilm(false);
      if (this.voiceWasPlaying && this.scene === 4) this.voice.play().catch(() => this.notify('اضغط «اسمع الجملة» لتشغيل الصوت.'));
      this.voiceWasPlaying = false;
    }
    this.sync();
  }

  async playFilm(fromButton: boolean) {
    if (!mediaConfig.problemVideo || this.scene !== 1) return;
    if (fromButton) {
      this.started = true;
      if (this.paused) { this.paused = false; this.onState(); }
    }
    if (this.video.ended) this.video.currentTime = 0;
    try {
      await this.video.play();
      this.filmStatus.textContent = 'مشهد تمثيلي للمشكلة — الحركات ليست ترجمة معتمدة.';
    } catch {
      this.filmPlay.hidden = false;
      this.filmStatus.textContent = 'اضغط تشغيل علشان يبدأ المشهد.';
    }
  }

  async speak(explicit: boolean) {
    if (this.scene !== 4 || (this.muted && !explicit)) return;
    if (explicit) {
      this.started = true;
      this.muted = false;
      this.voice.muted = false;
      this.onState();
    }
    if (this.paused) return;
    this.voice.currentTime = 0;
    try { await this.voice.play(); }
    catch { this.notify('الصوت تعذّر تشغيله. الجملة مكتوبة على الموبايل.'); }
  }

  private endVoice() {
    this.waveform.classList.remove('speaking');
    this.score.volume = 0.13;
  }

  stopVoice() {
    this.voice.pause();
    this.voice.currentTime = 0;
    this.voiceWasPlaying = false;
    this.endVoice();
  }

  replay() {
    if (this.scene === 1 && mediaConfig.problemVideo) {
      this.video.currentTime = 0;
      if (!this.paused) this.playFilm(false);
    }
    this.stopVoice();
  }

  hide() { this.video.pause(); this.score.pause(); this.voice.pause(); }
  show() { this.sync(); }
  dispose() { this.hide(); this.video.removeAttribute('src'); this.score.src = ''; this.voice.src = ''; }
}
