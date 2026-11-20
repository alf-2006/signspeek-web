const paths: Record<string, string> = {
  arrow: '<path d="M18 12H5m6-6-6 6 6 6"/>',
  'arrow-right': '<path d="M6 12h13m-6-6 6 6-6 6"/>',
  play: '<path d="m9 5 11 7-11 7z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  replay: '<path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4zM17 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted: '<path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6m0-6-5 6"/>',
  fullscreen: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>'
};
function svg(name: string) { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.arrow}</svg>`; }
export function renderIcons(root: ParentNode = document) { root.querySelectorAll<HTMLElement>('[data-icon]').forEach(icon => { icon.innerHTML = svg(icon.dataset.icon!); }); }
export function setIcon(button: HTMLElement, name: string) { const icon = button.querySelector<HTMLElement>('[data-icon]'); if (icon) { icon.dataset.icon = name; icon.innerHTML = svg(name); } }
