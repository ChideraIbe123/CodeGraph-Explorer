import type { GraphData, GraphNode } from '../graph/types';
import { getClusterMetadataById } from '../graph/ClusterMetadata';
import { createElement, highlightCode, sanitizeHtml } from '../utils/helpers';
import { NODE_KIND_LABELS } from '../utils/constants';

export interface NodePanelCallbacks {
  onClose: () => void;
  onGenerateSummary: (nodeId: string) => void;
  onAskQuestion: (nodeId: string, question: string) => void;
  onNodeClick: (nodeId: string) => void;
}

export class NodePanel {
  private readonly body: HTMLDivElement;

  private currentNodeId: string | null = null;

  private explanationBody: HTMLDivElement | null = null;

  private explanationMeta: HTMLDivElement | null = null;

  private summaryActions: HTMLDivElement | null = null;

  private readonly title: HTMLHeadingElement;

  public readonly element: HTMLElement;

  public constructor(private readonly callbacks: NodePanelCallbacks) {
    this.element = createElement(
      'aside',
      'hidden absolute inset-x-4 bottom-4 top-[4.5rem] z-40 w-auto overflow-hidden rounded-[2rem] border border-slate-200/80 bg-[rgba(250,252,255,0.9)] text-slate-900 shadow-[0_30px_100px_rgba(148,163,184,0.24)] backdrop-blur-2xl md:inset-x-6 md:top-[5.5rem] lg:inset-x-auto lg:bottom-6 lg:right-6 lg:top-[11.5rem] lg:w-[min(620px,calc(100vw-25rem))] lg:max-w-[620px] flex flex-col',
    );
    const header = createElement('div', 'flex items-start justify-between gap-4 border-b border-slate-200/80 px-5 py-5 md:px-6');
    const titleWrap = createElement('div');
    const eyebrow = createElement('div', 'text-[11px] uppercase tracking-[0.28em] text-sky-700/75', 'Code Inspector');
    this.title = createElement('h2', 'mt-2 text-2xl font-semibold tracking-tight', 'Select a node');
    const closeButton = createElement(
      'button',
      'rounded-full border border-slate-200 bg-white/80 px-3 py-2 text-xs uppercase tracking-[0.22em] text-slate-600 shadow-sm',
      'Close',
    ) as HTMLButtonElement;
    closeButton.addEventListener('click', () => this.callbacks.onClose());
    titleWrap.append(eyebrow, this.title);
    header.append(titleWrap, closeButton);
    this.body = createElement('div', 'min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-5 md:px-6 md:py-6');
    this.element.append(header, this.body);
  }

  public hide(): void {
    this.element.classList.add('hidden');
    this.currentNodeId = null;
  }

  public show(): void {
    this.element.classList.remove('hidden');
  }

  public showLoading(graphData: GraphData, node: GraphNode): void {
    this.render(graphData, node);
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
    explanation = 'Generate a summary or ask a focused question about this symbol.',
    summaryMeta = 'AI is idle until you ask',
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
        <div class="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-3 py-2 text-xs uppercase tracking-[0.26em] text-sky-700">${NODE_KIND_LABELS[node.kind]}</div>
        <div class="inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-3 py-2 text-xs uppercase tracking-[0.22em] text-slate-600">${sanitizeHtml(clusterMetadata?.label ?? `Cluster ${node.clusterId + 1}`)}</div>
      </div>
      <div class="mt-4 text-sm text-slate-600">${sanitizeHtml(node.filePath)} <span class="text-slate-400">lines ${node.startLine}-${node.endLine}</span></div>
      <div class="mt-6 rounded-[1.6rem] border border-sky-100 bg-[linear-gradient(180deg,rgba(244,249,255,0.98),rgba(236,244,252,0.94))] p-4 shadow-[0_12px_40px_rgba(148,163,184,0.14)]">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0">
            <div class="text-xs uppercase tracking-[0.28em] text-sky-700/80">Code Snippet</div>
            <div class="mt-2 text-sm text-slate-600">This is the parsed source excerpt for the selected symbol.</div>
          </div>
          <div class="w-fit rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-[11px] text-slate-500">Lines ${node.startLine}-${node.endLine}</div>
        </div>
        <pre class="mt-4 max-h-[34vh] overflow-auto rounded-[1rem] border border-slate-200 bg-white p-4 font-mono text-sm leading-6 text-slate-900 shadow-inner"><code>${highlightCode(sourceSnippet)}</code></pre>
      </div>
      <div class="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div class="rounded-[1.2rem] border border-slate-200 bg-white/80 p-3 shadow-sm">
          <div class="text-[10px] uppercase tracking-[0.22em] text-slate-500">Complexity</div>
          <div class="mt-2 text-xl font-semibold text-slate-900">${node.complexity}</div>
          <div class="mt-1 text-xs leading-5 text-slate-500">How involved this symbol looks based on control-flow hints.</div>
        </div>
        <div class="rounded-[1.2rem] border border-slate-200 bg-white/80 p-3 shadow-sm">
          <div class="text-[10px] uppercase tracking-[0.22em] text-slate-500">Fan In</div>
          <div class="mt-2 text-xl font-semibold text-slate-900">${node.fanIn}</div>
          <div class="mt-1 text-xs leading-5 text-slate-500">How many graph edges point into this symbol.</div>
        </div>
        <div class="rounded-[1.2rem] border border-slate-200 bg-white/80 p-3 shadow-sm">
          <div class="text-[10px] uppercase tracking-[0.22em] text-slate-500">Fan Out</div>
          <div class="mt-2 text-xl font-semibold text-slate-900">${node.fanOut}</div>
          <div class="mt-1 text-xs leading-5 text-slate-500">How many graph edges leave this symbol.</div>
        </div>
      </div>
      <div class="mt-6 rounded-[1.6rem] border border-slate-200 bg-white/78 p-4 shadow-sm">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div class="text-xs uppercase tracking-[0.28em] text-slate-500">Summary</div>
          <div id="node-panel-summary-meta" class="max-w-full break-words text-[11px] text-slate-500 sm:text-right">${sanitizeHtml(summaryMeta)}</div>
        </div>
        <div id="node-panel-summary-actions" class="mt-4 flex flex-col gap-3">
          <div class="flex flex-col gap-3 sm:flex-row">
            <button id="node-panel-generate-summary" class="h-11 rounded-full border border-sky-200 bg-sky-50 px-4 text-sm font-medium text-sky-700 transition hover:bg-sky-100">Generate Summary</button>
            <button id="node-panel-clear-summary" class="h-11 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50">Clear</button>
          </div>
          <div class="rounded-[1.2rem] border border-slate-200 bg-slate-50/80 p-3">
            <label for="node-panel-question" class="text-[11px] uppercase tracking-[0.22em] text-slate-500">Ask About This Node</label>
            <textarea id="node-panel-question" class="mt-3 h-24 w-full resize-none rounded-[1rem] border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none placeholder:text-slate-400" placeholder="What does this function return, and who calls it?"></textarea>
            <button id="node-panel-ask-question" class="mt-3 h-11 w-full rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 transition hover:bg-slate-50">Ask About This Node</button>
          </div>
        </div>
        <div id="node-panel-summary" class="mt-4 max-w-full break-words text-sm leading-7 text-slate-700">${sanitizeHtml(explanation).replaceAll('\n', '<br>')}</div>
      </div>
      <div class="mt-6">
        <div class="text-xs uppercase tracking-[0.28em] text-slate-500">Connected Callers</div>
        <div id="node-panel-callers" class="mt-3 flex flex-wrap gap-2"></div>
      </div>
      <div class="mt-6">
        <div class="text-xs uppercase tracking-[0.28em] text-slate-500">Connected Callees</div>
        <div id="node-panel-callees" class="mt-3 flex flex-wrap gap-2"></div>
      </div>
    `;

    this.explanationBody = this.body.querySelector('#node-panel-summary');
    this.explanationMeta = this.body.querySelector('#node-panel-summary-meta');
    this.summaryActions = this.body.querySelector('#node-panel-summary-actions');
    this.body.scrollTop = 0;
    const generateSummaryButton = this.body.querySelector<HTMLButtonElement>('#node-panel-generate-summary');
    const clearSummaryButton = this.body.querySelector<HTMLButtonElement>('#node-panel-clear-summary');
    const askQuestionButton = this.body.querySelector<HTMLButtonElement>('#node-panel-ask-question');
    const questionInput = this.body.querySelector<HTMLTextAreaElement>('#node-panel-question');
    const callersContainer = this.body.querySelector('#node-panel-callers');
    const calleesContainer = this.body.querySelector('#node-panel-callees');

    generateSummaryButton?.addEventListener('click', () => {
      this.callbacks.onGenerateSummary(node.id);
    });

    clearSummaryButton?.addEventListener('click', () => {
      if (this.currentNodeId !== node.id || !this.explanationBody || !this.explanationMeta) {
        return;
      }

      this.explanationMeta.textContent = 'AI is idle until you ask';
      this.explanationBody.innerHTML = 'Generate a summary or ask a focused question about this symbol.';
    });

    askQuestionButton?.addEventListener('click', () => {
      const question = questionInput?.value.trim() ?? '';

      if (!question) {
        return;
      }

      this.callbacks.onAskQuestion(node.id, question);
    });

    if (callers.length === 0) {
      callersContainer?.append(
        createElement('div', 'text-sm text-slate-500', 'No inbound graph edges were mapped for this symbol yet.'),
      );
    } else {
      callers.forEach((caller) => callersContainer?.append(this.createNodeChip(caller)));
    }

    if (callees.length === 0) {
      calleesContainer?.append(
        createElement('div', 'text-sm text-slate-500', 'No outbound graph edges were mapped for this symbol yet.'),
      );
    } else {
      callees.forEach((callee) => calleesContainer?.append(this.createNodeChip(callee)));
    }
  }

  public setSummaryLoading(nodeId: string, meta: string): void {
    if (this.currentNodeId !== nodeId || !this.explanationBody || !this.explanationMeta) {
      return;
    }

    this.explanationMeta.textContent = meta;
    this.explanationBody.innerHTML = 'Working...';
  }

  private createNodeChip(node: GraphNode): HTMLButtonElement {
    const button = createElement(
      'button',
      'rounded-full border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-sm transition hover:border-sky-200 hover:bg-sky-50',
      node.name,
    ) as HTMLButtonElement;
    button.addEventListener('click', () => this.callbacks.onNodeClick(node.id));
    return button;
  }
}
