import './style.css';
import { Presentation } from './presentation';

const presentation = new Presentation();
const fallback = () => {
  document.querySelector<HTMLElement>('#webgl-fallback')!.hidden = false;
  document.querySelector<HTMLElement>('#model-loading')!.hidden = true;
  document.querySelector<HTMLElement>('#canvas-host')!.style.opacity = '0';
  document.querySelector<HTMLElement>('#canvas-host')!.setAttribute('aria-hidden', 'true');
  document.querySelectorAll<HTMLButtonElement>('#model-toolbar button,#explode-toggle,#explode-replay,[data-component]').forEach(button => { button.disabled = true; });
  document.querySelector<HTMLElement>('#part-markers')!.hidden = true;
};

async function initializeModel() {
  try {
    const { GloveScene } = await import('./glove-scene');
    const model = new GloveScene(document.querySelector<HTMLElement>('#canvas-host')!, fallback);
    presentation.attachModel(model);
  } catch (error) {
    console.error('WebGL unavailable', error);
    fallback();
  }
}
initializeModel();
window.addEventListener('pagehide', event => { if (!event.persisted) presentation.dispose(); });
