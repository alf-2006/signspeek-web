import { gsap } from 'gsap';
import type { MediaManager } from './media';

export class PhoneDemo {
  private timeline = gsap.timeline();
  private paused = false;
  private message = document.querySelector<HTMLElement>('#phone-message')!;
  private status = document.querySelector<HTMLElement>('#phone-status')!;
  private gesture = document.querySelector<HTMLElement>('#phone-gesture')!;
  private run = document.querySelector<HTMLButtonElement>('#run-demo')!;
  private speak = document.querySelector<HTMLButtonElement>('#speak-message')!;
  private steps = [...document.querySelectorAll<HTMLElement>('[data-step]')];
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private media: MediaManager) {
    this.run.addEventListener('click', () => this.start());
    this.speak.addEventListener('click', () => { this.media.activate(); this.media.speak(true); });
  }

  reset() {
    this.timeline.kill();
    this.timeline = gsap.timeline();
    this.media.stopVoice();
    this.gesture.classList.remove('reading');
    this.message.textContent = '…';
    this.status.textContent = 'جاهز لتجربة الفكرة';
    this.run.disabled = false;
    this.speak.disabled = true;
    this.steps.forEach(step => step.classList.remove('done'));
  }

  start() {
    this.reset();
    this.media.activate();
    this.run.disabled = true;
    const timing = this.reduced ? 0.4 : 1;
    this.timeline.call(() => {
      this.gesture.classList.add('reading');
      this.status.textContent = 'محاكاة قراءة حركة اليد…';
      this.steps[0].classList.add('done');
    }, [], 0);
    this.timeline.call(() => {
      this.status.textContent = 'مطابقة الإشارة ضمن قاموس الديمو…';
    }, [], 1.1 * timing);
    this.timeline.call(() => {
      this.message.textContent = 'محتاج مساعدة';
      this.status.textContent = 'الإشارة بقت جملة واضحة';
      this.gesture.classList.remove('reading');
      this.steps[1].classList.add('done');
      this.speak.disabled = false;
    }, [], 2.2 * timing);
    this.timeline.fromTo(this.message, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: this.reduced ? 0 : 0.4 }, 2.2 * timing);
    this.timeline.call(() => {
      this.steps[2].classList.add('done');
      this.status.textContent = this.media.muted ? 'الجملة جاهزة — اضغط «اسمع الجملة» للصوت' : 'النص اتحوّل لصوت';
      this.media.speak(false);
      this.run.disabled = false;
    }, [], 3.2 * timing);
    this.timeline.paused(this.paused);
  }

  setPaused(paused: boolean) { this.paused = paused; this.timeline.paused(paused); }
  dispose() { this.timeline.kill(); }
}
