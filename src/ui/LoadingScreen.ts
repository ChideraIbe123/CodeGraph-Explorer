import { createElement, formatNumber } from '../utils/helpers';
import { GLASS_PANEL_CLASS } from '../utils/constants';

export class LoadingScreen {
  private readonly counter: HTMLParagraphElement;

  private readonly progressBar: HTMLDivElement;

  private readonly stepLabel: HTMLParagraphElement;

  public readonly element: HTMLDivElement;

  public constructor() {
    this.element = createElement(
      'div',
      `pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-[radial-gradient(circle_at_top,rgba(79,143,247,0.14),transparent_50%),rgba(4,6,10,0.82)] transition-opacity duration-300 opacity-0 ${GLASS_PANEL_CLASS}`,
    );
    this.element.style.opacity = '0';
    this.element.style.visibility = 'hidden';

    const panel = createElement(
      'div',
      'w-[min(560px,92vw)] rounded-[2rem] border border-white/10 bg-black/50 px-8 py-10 text-white shadow-[0_40px_120px_rgba(0,0,0,0.55)] backdrop-blur-2xl',
    );
    const title = createElement('p', 'text-xs uppercase tracking-[0.34em] text-sky-200/80', 'Compiling the constellation');
    this.stepLabel = createElement('h2', 'mt-4 text-3xl font-semibold tracking-tight', 'Fetching repository...');
    this.counter = createElement('p', 'mt-3 text-sm text-white/55', '0 / 0');

    const track = createElement('div', 'mt-8 h-3 w-full overflow-hidden rounded-full bg-white/8');
    this.progressBar = createElement('div', 'h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-white transition-all duration-300');
    this.progressBar.style.width = '0%';
    track.append(this.progressBar);

    const footer = createElement(
      'p',
      'mt-5 text-sm leading-6 text-white/60',
      'Repository fetch, parsing, graph assembly, and layout all run in staged batches so the UI stays responsive.',
    );

    panel.append(title, this.stepLabel, this.counter, track, footer);
    this.element.append(panel);
  }

  public hide(): void {
    this.element.style.opacity = '0';
    this.element.style.visibility = 'hidden';
  }

  public show(): void {
    this.element.style.opacity = '1';
    this.element.style.visibility = 'visible';
  }

  public update(step: string, current: number, total: number): void {
    this.stepLabel.textContent = step;
    this.counter.textContent = `${formatNumber(current)} / ${formatNumber(total)}`;
    const progress = total === 0 ? 0 : Math.min(100, (current / total) * 100);
    this.progressBar.style.width = `${progress}%`;
  }
}
