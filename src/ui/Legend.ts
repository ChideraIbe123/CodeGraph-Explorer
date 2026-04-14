import type { GraphData } from '../graph/types';
import { CLUSTER_PALETTE, NODE_KIND_LABELS } from '../utils/constants';
import { getClusterMetadata } from '../graph/ClusterMetadata';
import { createElement } from '../utils/helpers';

export interface LegendCallbacks {
  onClear: () => void;
  onSelectCluster: (clusterId: number) => void;
}

export class Legend {
  private activeClusterId: number | null = null;

  private clusterCount = 0;

  private readonly content: HTMLDivElement;

  private expanded = false;

  public readonly element: HTMLDivElement;

  private readonly body: HTMLDivElement;

  private readonly clearButton: HTMLButtonElement;

  private readonly subtitle: HTMLDivElement;

  private readonly toggleButton: HTMLButtonElement;

  public constructor(private readonly callbacks: LegendCallbacks) {
    this.element = createElement(
      'div',
      'absolute bottom-6 right-6 z-20 hidden text-white lg:block',
    );
    const card = createElement(
      'div',
      'rounded-[1.4rem] border border-white/10 bg-black/45 shadow-2xl backdrop-blur-xl transition-all duration-200',
    );
    const header = createElement('div', 'flex items-center justify-between gap-3 px-4 py-3');
    const titleWrap = createElement('div');
    const title = createElement('div', 'text-xs uppercase tracking-[0.32em] text-white/45', 'Clusters');
    this.subtitle = createElement('div', 'mt-2 text-sm text-white/55', 'Click a cluster to isolate it.');
    this.toggleButton = createElement(
      'button',
      'rounded-full border border-white/10 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-white/65 transition hover:border-white/20 hover:text-white',
      'Show Clusters',
    ) as HTMLButtonElement;
    this.clearButton = createElement(
      'button',
      'rounded-full border border-white/10 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-white/55 transition hover:border-white/20 hover:text-white',
      'Show All',
    ) as HTMLButtonElement;
    this.toggleButton.addEventListener('click', () => this.setExpanded(!this.expanded));
    this.clearButton.addEventListener('click', () => this.callbacks.onClear());
    titleWrap.append(title);
    header.append(titleWrap, this.toggleButton);
    this.content = createElement('div', 'px-4 pb-4');
    this.content.append(this.subtitle);
    this.body = createElement('div', 'mt-4 flex flex-wrap gap-2');
    const actions = createElement('div', 'mt-4 flex items-center justify-end');
    actions.append(this.clearButton);
    this.content.append(actions, this.body);
    card.append(header, this.content);
    this.element.append(card);
    this.syncLayout();
  }

  public update(graphData: GraphData, activeClusterId: number | null): void {
    this.activeClusterId = activeClusterId;
    this.body.innerHTML = '';
    const clusterEntries = getClusterMetadata(graphData).slice(0, 8);
    this.clusterCount = clusterEntries.length;

    this.subtitle.textContent = activeClusterId === null
      ? 'Named by the dominant folder or file. Click to isolate.'
      : `Showing ${clusterEntries.find((entry) => entry.clusterId === activeClusterId)?.label ?? `Cluster ${activeClusterId + 1}`}.`;

    clusterEntries.forEach(({ clusterId, count, dominantKind, label, scope }) => {
      const active = this.activeClusterId === clusterId;
      const chip = createElement(
        'button',
        active
          ? 'inline-flex w-full items-center justify-between gap-3 rounded-[1.1rem] border border-white/20 bg-white/10 px-3 py-3 text-left text-sm text-white shadow-lg'
          : 'inline-flex w-full items-center justify-between gap-3 rounded-[1.1rem] border border-white/10 bg-white/4 px-3 py-3 text-left text-sm text-white/80 transition hover:border-white/20 hover:bg-white/8',
      ) as HTMLButtonElement;
      const left = createElement('div', 'flex items-center gap-3');
      const swatch = createElement('span', 'h-3.5 w-3.5 rounded-full border border-white/30 shadow-[0_0_18px_rgba(255,255,255,0.22)]');
      swatch.style.background = CLUSTER_PALETTE[clusterId % CLUSTER_PALETTE.length];
      const labelWrap = createElement('div');
      const labelElement = createElement('div', active ? 'font-semibold text-white' : 'font-medium text-white', label);
      const meta = createElement(
        'div',
        'mt-1 text-xs text-white/50',
        `${scope} • mostly ${NODE_KIND_LABELS[dominantKind].toLowerCase()}s • ${count} node${count === 1 ? '' : 's'}`,
      );
      const badge = createElement(
        'div',
        active
          ? 'rounded-full border border-sky-300/30 bg-sky-300/10 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-sky-100'
          : 'rounded-full border border-white/10 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-white/45',
        active ? 'Active' : 'Filter',
      );
      labelWrap.replaceChildren(labelElement, meta);
      left.append(swatch, labelWrap);
      chip.append(left, badge);
      chip.addEventListener('click', () => this.callbacks.onSelectCluster(clusterId));
      this.body.append(chip);
    });

    this.syncLayout();
  }

  public collapse(): void {
    if (!this.expanded) {
      return;
    }

    this.setExpanded(false);
  }

  private setExpanded(expanded: boolean): void {
    this.expanded = expanded;
    this.syncLayout();
  }

  private syncLayout(): void {
    this.element.className = this.expanded
      ? 'absolute bottom-6 right-6 z-20 hidden w-[320px] text-white lg:block'
      : 'absolute bottom-6 right-6 z-20 hidden w-auto text-white lg:block';
    this.content.classList.toggle('hidden', !this.expanded);
    this.clearButton.classList.toggle('hidden', !this.expanded);
    this.toggleButton.textContent = this.expanded
      ? 'Hide'
      : `Clusters${this.clusterCount > 0 ? ` (${this.clusterCount})` : ''}`;
  }
}
