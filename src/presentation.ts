import { gsap } from 'gsap';
import { MediaManager } from './media';
import { PhoneDemo } from './phone-demo';
import { descriptions, type PartName } from './components';
import type { GloveScene } from './glove-scene';
import { renderIcons, setIcon } from './icons';

export class Presentation {
  private index = 0;
  private busy = false;
  private paused = false;
  private exploded = true;
  private scenes = [...document.querySelectorAll<HTMLElement>('.scene')];
  private entrance = gsap.timeline();
  private transition = gsap.timeline();
  private model?: GloveScene;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private media: MediaManager;
  private demo: PhoneDemo;
  private toastTimer = 0;

  constructor() {
    renderIcons();
    this.media = new MediaManager(message => this.toast(message), () => this.refreshMedia());
    this.demo = new PhoneDemo(this.media);
    this.bindControls();
    this.enterScene(0);
  }

  attachModel(model: GloveScene) {
    this.model = model;
    model.setScene(this.index, true);
    model.setPaused(this.paused);
  }

  private bindControls() {
    document.querySelector('#start-experience')!.addEventListener('click', () => { this.media.activate(); this.go(1); });
    document.querySelector('#next-scene')!.addEventListener('click', () => this.go(this.index + 1));
    document.querySelector('#previous-scene')!.addEventListener('click', () => this.go(this.index - 1));
    document.querySelectorAll<HTMLElement>('[data-next]').forEach(button => button.addEventListener('click', () => this.go(this.index + 1)));
    document.querySelectorAll<HTMLElement>('[data-go]').forEach(button => button.addEventListener('click', () => this.go(Number(button.dataset.go))));
    document.querySelector('.brand')!.addEventListener('click', event => { event.preventDefault(); this.go(0); });
    document.querySelector('#restart-experience')!.addEventListener('click', () => this.go(0));
    document.querySelector('#replay-scene')!.addEventListener('click', () => this.replay());
    document.querySelector('#pause-toggle')!.addEventListener('click', () => this.setPaused(!this.paused));
    document.querySelector('#sound-toggle')!.addEventListener('click', () => this.media.toggleMute());
    document.querySelector('#fullscreen-toggle')!.addEventListener('click', () => this.fullscreen());
    document.addEventListener('fullscreenchange', () => {
      document.querySelector('#fullscreen-toggle')!.setAttribute('aria-label', document.fullscreenElement ? 'الخروج من ملء الشاشة' : 'ملء الشاشة');
    });
    document.querySelector('#view-front')!.addEventListener('click', () => this.model?.setView('front'));
    document.querySelector('#view-back')!.addEventListener('click', () => this.model?.setView('back'));
    document.querySelector('#view-side')!.addEventListener('click', () => this.model?.setView('side'));
    document.querySelector('#zoom-in')!.addEventListener('click', () => this.model?.zoom(1));
    document.querySelector('#zoom-out')!.addEventListener('click', () => this.model?.zoom(-1));
    document.querySelector('#reset-view')!.addEventListener('click', () => { this.model?.setScene(this.index); this.refreshExplode(true); });
    document.querySelector('#explode-toggle')!.addEventListener('click', () => { this.refreshExplode(!this.exploded); this.model?.explode(this.exploded); });
    document.querySelector('#explode-replay')!.addEventListener('click', () => { this.model?.explode(false, true); this.refreshExplode(true); this.model?.explode(true); });
    document.querySelectorAll<HTMLButtonElement>('[data-component]').forEach(button => button.addEventListener('click', () => {
      const name = button.dataset.component as PartName;
      document.querySelectorAll<HTMLButtonElement>('[data-component]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      document.querySelector('#component-description')!.textContent = descriptions[name];
      this.model?.selectPart(name);
    }));
    document.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || this.busy) return;
      const target = event.target as HTMLElement;
      if (target.matches('input,textarea,select,[contenteditable=true]')) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowDown' || event.key === 'PageDown') { event.preventDefault(); this.go(this.index + 1); }
      else if (event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'PageUp') { event.preventDefault(); this.go(this.index - 1); }
      else if (event.code === 'Space' && !target.closest('button,a')) { event.preventDefault(); this.setPaused(!this.paused); }
      else if (event.key.toLowerCase() === 'f') this.fullscreen();
      else if (event.key.toLowerCase() === 'm') this.media.toggleMute();
      else if (event.key === 'Home') { event.preventDefault(); this.go(0); }
      else if (event.key === 'End') { event.preventDefault(); this.go(5); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.media.hide(); else this.media.show(); });
    document.querySelector('.skip-link')!.addEventListener('click', event => {
      event.preventDefault();
      document.querySelector<HTMLElement>(`#scene-title-${this.index}`)!.focus({ preventScroll: true });
    });
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', event => {
      this.reduced = event.matches;
      if (this.reduced) {
        this.transition.progress(1);
        this.entrance.progress(1);
        this.busy = false;
      }
    });
  }

  private refreshMedia() {
    const button = document.querySelector<HTMLButtonElement>('#sound-toggle')!;
    button.setAttribute('aria-pressed', String(!this.media.muted));
    button.setAttribute('aria-label', this.media.muted ? 'تشغيل الصوت' : 'كتم الصوت');
    setIcon(button, this.media.muted ? 'muted' : 'sound');
    if (this.paused !== this.media.paused) this.setPaused(this.media.paused);
  }

  private refreshExplode(open: boolean) {
    this.exploded = open;
    document.body.dataset.assembled = String(!open);
    const button = document.querySelector<HTMLButtonElement>('#explode-toggle')!;
    button.setAttribute('aria-pressed', String(open));
    button.innerHTML = `${open ? 'اجمع القفاز' : 'فكّك القفاز'} <span data-icon="layers"></span>`;
    renderIcons(button);
  }

  go(target: number) {
    if (this.busy || target < 0 || target >= this.scenes.length || target === this.index) return;
    this.media.activate();
    this.busy = true;
    this.entrance.kill();
    this.transition.kill();
    const curtain = document.querySelector<HTMLElement>('.transition-curtain')!;
    const direction = target > this.index ? -1 : 1;
    if (this.reduced || this.paused) {
      this.switchScene(target);
      this.busy = false;
      return;
    }
    this.transition = gsap.timeline({ onComplete: () => { this.busy = false; } });
    this.transition.set(curtain, { x: 0, xPercent: -direction * 100 });
    this.transition.to(curtain, { xPercent: 0, duration: 0.38, ease: 'power3.inOut' });
    this.transition.call(() => this.switchScene(target));
    this.transition.to(curtain, { xPercent: direction * 100, duration: 0.5, ease: 'power3.inOut' });
  }

  private switchScene(target: number) {
    this.scenes[this.index].hidden = true;
    this.scenes[this.index].inert = true;
    this.scenes[this.index].classList.remove('active');
    this.demo.reset();
    this.index = target;
    this.enterScene(target);
    document.querySelector<HTMLElement>(`#scene-title-${target}`)!.focus({ preventScroll: true });
  }

  private enterScene(index: number) {
    const scene = this.scenes[index];
    scene.hidden = false;
    scene.inert = false;
    scene.scrollTop = 0;
    scene.classList.add('active');
    document.body.dataset.scene = String(index);
    document.querySelector('.skip-link')!.setAttribute('href', `#scene-title-${index}`);
    document.querySelector('#visual')!.setAttribute('aria-hidden', String(index === 1 || index === 4 || index === 5));
    document.querySelector('#scene-count')!.textContent = String(index + 1).padStart(2, '0');
    document.querySelector<HTMLElement>('#scene-progress')!.style.width = `${(index + 1) / 6 * 100}%`;
    document.querySelector<HTMLButtonElement>('#previous-scene')!.disabled = index === 0;
    document.querySelector<HTMLButtonElement>('#next-scene')!.disabled = index === 5;
    document.querySelectorAll<HTMLElement>('[data-go]').forEach(button => { if (Number(button.dataset.go) === index) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current'); });
    document.querySelector<HTMLElement>('#model-toolbar')!.hidden = index !== 2 && index !== 3;
    document.querySelector<HTMLElement>('#drag-hint')!.hidden = index !== 2 && index !== 3;
    document.querySelector('#model-caption')!.textContent = index === 3 ? 'تصوّر داخلي توضيحي' : 'قفاز SIGNSPEEK';
    this.refreshExplode(true);
    this.media.setScene(index);
    this.model?.setScene(index, this.paused);
    this.model?.setPaused(this.paused);
    this.entrance.kill();
    const elements = scene.querySelectorAll('.eyebrow,h1,h2,.lead,.primary,.text-button,.feature-line,.demo-steps,.component-picker,.component-description,.disclaimer,.quiet-note');
    gsap.set(elements, { opacity: 1, x: 0, y: 0 });
    if (!this.reduced && !this.paused) {
      this.entrance = gsap.timeline();
      this.entrance.fromTo(elements, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.85, stagger: 0.055, ease: 'power3.out' }, 0.1);
      if (index === 1) this.entrance.fromTo('.film-frame', { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, duration: 1, ease: 'power3.out' }, 0);
      if (index === 4) this.entrance.fromTo('.phone', { opacity: 0, rotate: -20, y: 40 }, { opacity: 1, rotate: -6, y: 0, duration: 1.2, ease: 'power3.out' }, 0);
    }
    this.refreshMedia();
  }

  private replay() {
    if (this.busy) return;
    this.entrance.kill();
    this.demo.reset();
    this.enterScene(this.index);
    this.media.replay();
  }

  private setPaused(paused: boolean) {
    this.paused = paused;
    document.body.dataset.paused = String(paused);
    this.media.setPaused(paused);
    this.model?.setPaused(paused);
    this.demo.setPaused(paused);
    this.entrance.paused(paused);
    this.transition.paused(paused);
    const button = document.querySelector<HTMLButtonElement>('#pause-toggle')!;
    button.setAttribute('aria-pressed', String(paused));
    button.setAttribute('aria-label', paused ? 'استئناف الحركة' : 'إيقاف الحركة مؤقتًا');
    setIcon(button, paused ? 'play' : 'pause');
  }

  private async fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else this.toast('ملء الشاشة مش مدعوم في المتصفح ده؛ العرض بيملأ المساحة المتاحة.');
    } catch { this.toast('ملء الشاشة مش متاح داخل المعاينة دي. افتح العرض في نافذة مستقلة من Preview.'); }
  }

  toast(message: string) {
    const toast = document.querySelector<HTMLElement>('#toast')!;
    clearTimeout(this.toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    this.toastTimer = window.setTimeout(() => { toast.hidden = true; }, 5500);
  }

  dispose() { this.entrance.kill(); this.transition.kill(); this.demo.dispose(); this.media.dispose(); this.model?.dispose(); }
}
