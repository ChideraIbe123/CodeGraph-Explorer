import type { GraphData, GraphNode } from '../graph/types';
import { getClusterMetadataById } from '../graph/ClusterMetadata';
import { createElement, highlightCode, sanitizeHtml } from '../utils/helpers';
import { NODE_KIND_LABELS } from '../utils/constants';

export interface NodePanelCallbacks {
  onClose: () => void;
  onNodeClick: (nodeId: string) => void;
}

export class NodePanel {
  private readonly body: HTMLDivElement;

  private currentNodeId: string | null = null;

  private explanationBody: HTMLDivElement | null = null;

  private explanationMeta: HTMLDivElement | null = null;

  private readonly title: HTMLHeadingElement;

  public readonly element: HTMLElement;

  public constructor(private readonly callbacks: NodePanelCallbacks) {
    this.element = createElement(
      'aside',
      'absolute inset-x-4 bottom-4 top-[4.5rem] z-30 w-auto translate-x-[110%] rounded-[2rem] border border-white/10 bg-[rgba(9,11,18,0.92)] text-white shadow-2xl backdrop-blur-2xl transition-transform duration-200 md:inset-x-6 md:top-[5.5rem] lg:inset-x-auto lg:bottom-6 lg:right-6 lg:top-[13.5rem] lg:w-[min(420px,calc(100vw-28rem))]',
    );
    const header = createElement('div', 'flex items-start justify-between border-b border-white/10 px-6 py-5');
    this.title = createElement('h2', 'text-2xl font-semibold tracking-tight', 'Select a node');
    const closeButton = createElement(
      'button',
      'rounded-full border border-white/10 px-3 py-2 text-xs uppercase tracking-[0.22em] text-white/65',
      'Close',
    ) as HTMLButtonElement;
    closeButton.addEventListener('click', () => this.callbacks.onClose());
    header.append(this.title, closeButton);
    this.body = createElement('div', 'h-[calc(100%-82px)] overflow-y-auto px-6 py-6');
    this.element.append(header, this.body);
  }

  public hide(): void {
    this.element.style.transform = 'translateX(100%)';
  }

  public show(): void {
    this.element.style.transform = 'translateX(0)';
  }

  public showLoading(graphData: GraphData, node: GraphNode): void {
    this.render(graphData, node, 'Reading the source and graph context for this symbol...', 'Preparing summary');
  }

  public updateSummary(nodeId: string, explanation: string, summaryMeta = 'Generating summary'): void {
    if (this.currentNodeId !== nodeId || !this.explanationBody || !this.explanationMeta) {
      return;
    }

    this.explanationMeta.textContent = summaryMeta;
    this.explanationBody.innerHTML = sanitizeHtml(explanation || 'Generating summary...').replaceAll('\n', '<br>');
  }

  public render(
    graphData: GraphData,
    node: GraphNode,
    explanation: string,
    summaryMeta = 'Summary from the current graph context',
  ): void {
    this.show();
    this.currentNodeId = node.id;
    this.title.textContent = node.name;
    const clusterMetadata = getClusterMetadataById(graphData).get(node.clusterId);
    const sourceSnippet = node.sourceSnippet.trim()
      ? node.sourceSnippet
      : '// No source excerpt is available for this symbol yet.';

    const callers = graphData.edges
      .filter((edge) => edge.target === node.id)
      .map((edge) => graphData.nodes.find((candidate) => candidate.id === edge.source))
      .filter(Boolean) as GraphNode[];
    const callees = graphData.edges
      .filter((edge) => edge.source === node.id)
      .map((edge) => graphData.nodes.find((candidate) => candidate.id === edge.target))
      .filter(Boolean) as GraphNode[];

    this.body.innerHTML = `
      <div class="flex flex-wrap items-center gap-2">
        <div class="inline-flex items-center rounded-full border border-sky-300/15 bg-sky-300/8 px-3 py-2 text-xs uppercase tracking-[0.26em] text-sky-200/80">${NODE_KIND_LABELS[node.kind]}</div>
        <div class="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs uppercase tracking-[0.22em] text-white/60">${sanitizeHtml(clusterMetadata?.label ?? `Cluster ${node.clusterId + 1}`)}</div>
      </div>
      <div class="mt-4 text-sm text-white/50">${sanitizeHtml(node.filePath)} <span class="text-white/30">lines ${node.startLine}-${node.endLine}</span></div>
      <div class="mt-6 grid grid-cols-3 gap-3">
        <div class="rounded-[1.2rem] border border-white/10 bg-black/20 p-3">
          <div class="text-[10px] uppercase tracking-[0.22em] text-white/40">Complexity</div>
          <div class="mt-2 text-xl font-semibold text-white">${node.complexity}</div>
        </div>
        <div class="rounded-[1.2rem] border border-white/10 bg-black/20 p-3">
          <div class="text-[10px] uppercase tracking-[0.22em] text-white/40">Fan In</div>
          <div class="mt-2 text-xl font-semibold text-white">${node.fanIn}</div>
        </div>
        <div class="rounded-[1.2rem] border border-white/10 bg-black/20 p-3">
          <div class="text-[10px] uppercase tracking-[0.22em] text-white/40">Fan Out</div>
          <div class="mt-2 text-xl font-semibold text-white">${node.fanOut}</div>
        </div>
      </div>
      <div class="mt-6 rounded-[1.6rem] border border-white/10 bg-black/25 p-4">
        <div class="flex items-center justify-between gap-3">
          <div class="text-xs uppercase tracking-[0.28em] text-white/40">Code Snippet</div>
          <div class="text-[11px] text-white/35">Around lines ${node.startLine}-${node.endLine}</div>
        </div>
        <pre class="mt-4 overflow-x-auto rounded-[1rem] border border-white/6 bg-[#05070d] p-4 text-sm leading-6 text-white/82"><code>${highlightCode(sourceSnippet)}</code></pre>
      </div>
      <div class="mt-6 rounded-[1.6rem] border border-white/10 bg-black/25 p-4">
        <div class="flex items-center justify-between gap-3">
          <div class="text-xs uppercase tracking-[0.28em] text-white/40">Summary</div>
          <div id="node-panel-summary-meta" class="text-[11px] text-white/40">${sanitizeHtml(summaryMeta)}</div>
        </div>
        <div id="node-panel-summary" class="mt-4 text-sm leading-7 text-white/78">${sanitizeHtml(explanation).replaceAll('\n', '<br>')}</div>
      </div>
      <div class="mt-6">
        <div class="text-xs uppercase tracking-[0.28em] text-white/40">Connected Callers</div>
        <div id="node-panel-callers" class="mt-3 flex flex-wrap gap-2"></div>
      </div>
      <div class="mt-6">
        <div class="text-xs uppercase tracking-[0.28em] text-white/40">Connected Callees</div>
        <div id="node-panel-callees" class="mt-3 flex flex-wrap gap-2"></div>
      </div>
    `;

    this.explanationBody = this.body.querySelector('#node-panel-summary');
    this.explanationMeta = this.body.querySelector('#node-panel-summary-meta');
    this.body.scrollTop = 0;
    const callersContainer = this.body.querySelector('#node-panel-callers');
    const calleesContainer = this.body.querySelector('#node-panel-callees');

    if (callers.length === 0) {
      callersContainer?.append(
        createElement('div', 'text-sm text-white/40', 'No inbound graph edges were mapped for this symbol yet.'),
      );
    } else {
      callers.forEach((caller) => callersContainer?.append(this.createNodeChip(caller)));
    }

    if (callees.length === 0) {
      calleesContainer?.append(
        createElement('div', 'text-sm text-white/40', 'No outbound graph edges were mapped for this symbol yet.'),
      );
    } else {
      callees.forEach((callee) => calleesContainer?.append(this.createNodeChip(callee)));
    }
  }

  private createNodeChip(node: GraphNode): HTMLButtonElement {
    const button = createElement(
      'button',
      'rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/72 transition hover:border-sky-300/25 hover:bg-sky-300/10',
      node.name,
    ) as HTMLButtonElement;
    button.addEventListener('click', () => this.callbacks.onNodeClick(node.id));
    return button;
  }
}
