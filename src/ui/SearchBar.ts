import type { GraphData } from '../graph/types';
import { createElement, fuzzyScore, sanitizeHtml } from '../utils/helpers';

export interface SearchBarCallbacks {
  onAsk: (question: string) => void;
  onSelectNode: (nodeId: string) => void;
}

export class SearchBar {
  private readonly input: HTMLInputElement;

  private graphData: GraphData;

  private readonly launcher: HTMLButtonElement;

  private readonly dialog: HTMLDivElement;

  private readonly results: HTMLDivElement;

  public readonly element: HTMLDivElement;

  public constructor(graphData: GraphData, private readonly callbacks: SearchBarCallbacks) {
    this.graphData = graphData;
    this.element = createElement(
      'div',
      'absolute left-4 right-4 top-[9.5rem] z-30 md:left-6 md:right-6 md:top-[8.75rem] lg:left-1/2 lg:right-auto lg:top-[6.75rem] lg:w-[min(640px,calc(100vw-2rem))] lg:-translate-x-1/2',
    );

    this.launcher = createElement(
      'button',
      'flex h-14 w-full items-center justify-between rounded-full border border-white/10 bg-black/35 px-5 text-left text-sm text-white/55 shadow-2xl backdrop-blur-xl',
    ) as HTMLButtonElement;
    this.launcher.innerHTML = `
      <span>Search nodes or type <span class="text-sky-200">? auth flow</span></span>
      <span class="rounded-full border border-white/10 px-3 py-1 text-[10px] uppercase tracking-[0.24em] text-white/40">Cmd+K</span>
    `;
    this.element.append(this.launcher);

    this.dialog = createElement(
      'div',
      'mt-3 hidden overflow-hidden rounded-[1.8rem] border border-white/10 bg-[rgba(10,12,18,0.94)] shadow-[0_32px_120px_rgba(0,0,0,0.55)] backdrop-blur-xl',
    );
    const dialogHeader = createElement('div', 'flex items-center justify-between border-b border-white/10 px-5 py-3');
    const dialogTitle = createElement(
      'div',
      'text-[11px] uppercase tracking-[0.28em] text-white/42',
      'Search',
    );
    const closeButton = createElement(
      'button',
      'rounded-full border border-white/10 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-white/55 transition hover:border-white/20 hover:text-white',
      'Close',
    ) as HTMLButtonElement;

    this.input = createElement(
      'input',
      'h-16 w-full bg-transparent px-5 text-base text-white outline-none placeholder:text-white/35',
    ) as HTMLInputElement;
    this.input.placeholder = 'Search a symbol or ask ? how does middleware chaining work';
    this.results = createElement('div', 'max-h-[360px] overflow-y-auto p-3');

    dialogHeader.append(dialogTitle, closeButton);
    this.dialog.append(dialogHeader, this.input, this.results);
    this.element.append(this.dialog);

    this.launcher.addEventListener('click', () => this.openDialog());
    closeButton.addEventListener('click', () => this.closeDialog());
    document.addEventListener('keydown', (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        this.openDialog();
      }

      if (event.key === 'Escape') {
        this.closeDialog();
      }
    });
    document.addEventListener('pointerdown', (event) => {
      const target = event.target as Node | null;

      if (!target) {
        return;
      }

      if (!this.element.contains(target)) {
        this.closeDialog();
      }
    });
    this.input.addEventListener('input', () => this.renderResults());
    this.input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        const value = this.input.value.trim();

        if (value.startsWith('?')) {
          this.callbacks.onAsk(value.replace(/^\?\s*/, ''));
          this.closeDialog();
          return;
        }

        const bestMatch = this.getMatches()[0];

        if (bestMatch) {
          this.callbacks.onSelectNode(bestMatch.id);
          this.closeDialog();
        }
      }
    });
  }

  public setGraphData(graphData: GraphData): void {
    this.graphData = graphData;
    this.renderResults();
  }

  private getMatches(): Array<{ filePath: string; id: string; kind: string; name: string; score: number }> {
    const query = this.input.value.trim();

    if (!query || query.startsWith('?')) {
      return this.graphData.nodes.slice(0, 12).map((node) => ({
        id: node.id,
        name: node.name,
        kind: node.kind,
        filePath: node.filePath,
        score: 0,
      }));
    }

    return this.graphData.nodes
      .map((node) => ({
        id: node.id,
        name: node.name,
        kind: node.kind,
        filePath: node.filePath,
        score: fuzzyScore(query, `${node.name} ${node.kind} ${node.filePath}`),
      }))
      .filter((entry) => entry.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, 12);
  }

  private renderResults(): void {
    const query = this.input.value.trim();

    if (query.startsWith('?')) {
      this.results.innerHTML = `
        <button class="w-full rounded-[1.2rem] border border-sky-300/18 bg-sky-300/8 px-4 py-4 text-left text-white/78 transition hover:bg-sky-300/12">
          <div class="text-xs uppercase tracking-[0.28em] text-sky-200/80">AI Query</div>
          <div class="mt-2 text-base">Ask: ${sanitizeHtml(query.replace(/^\?\s*/, ''))}</div>
        </button>
      `;
      const action = this.results.querySelector('button');
      action?.addEventListener('click', () => {
        this.callbacks.onAsk(query.replace(/^\?\s*/, ''));
        this.closeDialog();
      });
      return;
    }

    const matches = this.getMatches();
    this.results.innerHTML = '';

    matches.forEach((match) => {
      const button = createElement(
        'button',
        'mb-2 block w-full rounded-[1.2rem] border border-white/8 bg-white/4 px-4 py-3 text-left transition hover:border-sky-300/18 hover:bg-sky-300/8',
      ) as HTMLButtonElement;
      button.innerHTML = `
        <div class="text-base font-medium text-white">${sanitizeHtml(match.name)}</div>
        <div class="mt-1 text-[11px] uppercase tracking-[0.24em] text-sky-200/70">${sanitizeHtml(match.kind)}</div>
        <div class="mt-1 truncate text-xs text-white/45">${sanitizeHtml(match.filePath)}</div>
      `;
      button.addEventListener('click', () => {
        this.callbacks.onSelectNode(match.id);
        this.closeDialog();
      });
      this.results.append(button);
    });
  }

  private closeDialog(): void {
    this.dialog.classList.add('hidden');
    this.input.blur();
  }

  private openDialog(): void {
    this.dialog.classList.remove('hidden');
    this.input.focus();
    this.renderResults();
  }
}
