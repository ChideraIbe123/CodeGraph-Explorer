import type { FileTreeNode } from '../input/FileTree';
import type { GraphData } from '../graph/types';
import { createElement, formatNumber, sanitizeHtml } from '../utils/helpers';
import { getGraphStats } from '../graph/Metrics';

export interface SidebarCallbacks {
  onAskQuestion: (question: string) => void;
  onFileSelect: (filePath: string) => void;
  onNodeSelect: (nodeId: string) => void;
  onOpenSettings: () => void;
}

export class Sidebar {
  private readonly explorerContent: HTMLDivElement;

  private readonly statsContent: HTMLDivElement;

  private readonly chatContent: HTMLDivElement;

  private readonly chatInput: HTMLTextAreaElement;

  public readonly element: HTMLElement;

  public constructor(private readonly callbacks: SidebarCallbacks) {
    this.element = createElement(
      'aside',
      'absolute inset-x-4 bottom-4 z-20 flex h-[min(42vh,430px)] w-auto flex-col rounded-[2rem] border border-white/10 bg-[rgba(8,10,16,0.82)] text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl md:inset-x-6 md:h-[min(38vh,420px)] lg:bottom-6 lg:left-6 lg:right-auto lg:top-[15.25rem] lg:h-[calc(100%-16.75rem)] lg:w-[348px]',
    );

    const header = createElement('div', 'flex items-center justify-between border-b border-white/10 px-5 py-4');
    header.innerHTML = `
      <div>
        <div class="text-xs uppercase tracking-[0.28em] text-white/40">Code Explorer</div>
        <div class="mt-1 text-lg font-semibold tracking-tight">Files, symbols, and hotspots</div>
      </div>
    `;
    const settingsButton = createElement(
      'button',
      'rounded-full border border-white/10 px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-white/55 transition hover:border-sky-300/25 hover:text-white',
      'Settings',
    ) as HTMLButtonElement;
    settingsButton.addEventListener('click', () => this.callbacks.onOpenSettings());
    header.append(settingsButton);

    const tabs = createElement('div', 'flex gap-2 border-b border-white/10 p-3');
    const explorerButton = this.createTabButton('Explorer', true);
    const chatButton = this.createTabButton('Chat');
    const statsButton = this.createTabButton('Stats');
    tabs.append(explorerButton, chatButton, statsButton);

    this.explorerContent = createElement('div', 'flex-1 overflow-y-auto px-4 py-4');
    this.chatContent = createElement('div', 'hidden flex-1 overflow-y-auto px-4 py-4');
    this.statsContent = createElement('div', 'hidden flex-1 overflow-y-auto px-4 py-4');

    const chatComposer = createElement('div', 'hidden border-t border-white/10 p-4');
    this.chatInput = createElement(
      'textarea',
      'h-24 w-full rounded-[1.4rem] border border-white/10 bg-black/25 p-4 text-sm text-white outline-none placeholder:text-white/30',
    ) as HTMLTextAreaElement;
    this.chatInput.placeholder = 'Ask: how does middleware chaining work?';
    const askButton = createElement(
      'button',
      'mt-3 h-11 w-full rounded-full bg-white text-xs font-semibold uppercase tracking-[0.24em] text-slate-900',
      'Ask Codex',
    ) as HTMLButtonElement;
    askButton.addEventListener('click', () => {
      const question = this.chatInput.value.trim();

      if (question) {
        this.callbacks.onAskQuestion(question);
        this.chatInput.value = '';
      }
    });
    chatComposer.append(this.chatInput, askButton);

    const showTab = (tab: 'explorer' | 'chat' | 'stats'): void => {
      this.explorerContent.classList.toggle('hidden', tab !== 'explorer');
      this.chatContent.classList.toggle('hidden', tab !== 'chat');
      this.statsContent.classList.toggle('hidden', tab !== 'stats');
      chatComposer.classList.toggle('hidden', tab !== 'chat');
      explorerButton.dataset.active = String(tab === 'explorer');
      chatButton.dataset.active = String(tab === 'chat');
      statsButton.dataset.active = String(tab === 'stats');
      [explorerButton, chatButton, statsButton].forEach((button) => {
        const active = button.dataset.active === 'true';
        button.className = this.getTabClass(active);
      });
    };

    explorerButton.addEventListener('click', () => showTab('explorer'));
    chatButton.addEventListener('click', () => showTab('chat'));
    statsButton.addEventListener('click', () => showTab('stats'));

    this.element.append(header, tabs, this.explorerContent, this.chatContent, this.statsContent, chatComposer);
  }

  public addChatMessage(role: 'assistant' | 'user', content: string): void {
    const bubble = createElement(
      'div',
      role === 'assistant'
        ? 'mb-3 rounded-[1.4rem] border border-white/10 bg-white/5 p-4 text-sm leading-7 text-white/78'
        : 'mb-3 ml-auto max-w-[90%] rounded-[1.4rem] border border-sky-300/18 bg-sky-300/8 p-4 text-sm leading-7 text-white',
    );
    bubble.innerHTML = sanitizeHtml(content).replaceAll('\n', '<br />');
    this.chatContent.append(bubble);
    this.chatContent.scrollTop = this.chatContent.scrollHeight;
  }

  public renderExplorer(fileTree: FileTreeNode): void {
    this.explorerContent.innerHTML = `
      <div class="mb-4 rounded-[1.2rem] border border-white/10 bg-white/4 px-4 py-3 text-sm leading-6 text-white/65">
        Click a file to focus its symbols in the graph. Use <span class="text-white">Stats</span> for hotspots and <span class="text-white">Chat</span> to ask about a function or subsystem.
      </div>
    `;
    this.renderFileNode(fileTree, this.explorerContent, 0);
  }

  public renderStats(graphData: GraphData): void {
    const stats = getGraphStats(graphData);
    this.statsContent.innerHTML = `
      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-[1.4rem] border border-white/10 bg-white/4 p-4">
          <div class="text-xs uppercase tracking-[0.24em] text-white/40">Files</div>
          <div class="mt-3 text-3xl font-semibold">${formatNumber(graphData.fileCount)}</div>
        </div>
        <div class="rounded-[1.4rem] border border-white/10 bg-white/4 p-4">
          <div class="text-xs uppercase tracking-[0.24em] text-white/40">Nodes</div>
          <div class="mt-3 text-3xl font-semibold">${formatNumber(stats.nodeCount)}</div>
        </div>
        <div class="rounded-[1.4rem] border border-white/10 bg-white/4 p-4">
          <div class="text-xs uppercase tracking-[0.24em] text-white/40">Edges</div>
          <div class="mt-3 text-3xl font-semibold">${formatNumber(stats.edgeCount)}</div>
        </div>
        <div class="rounded-[1.4rem] border border-white/10 bg-white/4 p-4">
          <div class="text-xs uppercase tracking-[0.24em] text-white/40">Avg Complexity</div>
          <div class="mt-3 text-3xl font-semibold">${stats.averageComplexity.toFixed(1)}</div>
        </div>
      </div>
      <div class="mt-6 text-xs uppercase tracking-[0.26em] text-white/40">Hotspots</div>
      <div class="mt-3 space-y-2">
        ${stats.topComplexNodes
          .map(
            (node) => `
              <button data-node-id="${node.id}" class="hotspot-button block w-full rounded-[1.2rem] border border-white/10 bg-black/25 px-4 py-3 text-left transition hover:border-sky-300/25 hover:bg-sky-300/8">
                <div class="text-sm font-medium text-white">${sanitizeHtml(node.name)}</div>
                <div class="mt-1 text-xs text-white/45">${sanitizeHtml(node.filePath)}</div>
              </button>
            `,
          )
          .join('')}
      </div>
    `;

    this.statsContent.querySelectorAll<HTMLButtonElement>('.hotspot-button').forEach((button) => {
      const nodeId = button.dataset.nodeId;

      if (!nodeId) {
        return;
      }

      button.addEventListener('click', () => this.callbacks.onNodeSelect(nodeId));
    });
  }

  private createTabButton(label: string, active = false): HTMLButtonElement {
    const button = createElement('button', this.getTabClass(active), label) as HTMLButtonElement;
    button.dataset.active = String(active);
    return button;
  }

  private getTabClass(active: boolean): string {
    return active
      ? 'min-w-0 flex-1 whitespace-nowrap rounded-full border border-sky-300/18 bg-sky-300/10 px-3 py-2 text-center text-[11px] font-medium text-sky-100'
      : 'min-w-0 flex-1 whitespace-nowrap rounded-full border border-white/8 bg-white/3 px-3 py-2 text-center text-[11px] font-medium text-white/55';
  }

  private renderFileNode(node: FileTreeNode, container: HTMLElement, depth: number): void {
    if (node.path) {
      const directory = createElement(
        'div',
        'mb-2 rounded-[1rem] border border-white/6 bg-white/3 px-3 py-2 text-xs uppercase tracking-[0.22em] text-white/40',
        `${' '.repeat(depth)}${node.name}`,
      );
      container.append(directory);
    }

    node.files.forEach((file) => {
      const fileButton = createElement(
        'button',
        'mb-2 block w-full rounded-[1rem] border border-white/8 bg-black/20 px-3 py-3 text-left text-sm text-white/68 transition hover:border-sky-300/18 hover:bg-sky-300/8',
        file.path.split('/').pop() ?? file.path,
      ) as HTMLButtonElement;
      fileButton.addEventListener('click', () => this.callbacks.onFileSelect(file.path));
      const filePath = createElement('div', 'mt-1 text-xs text-white/38', file.path);
      fileButton.append(filePath);
      container.append(fileButton);
    });

    node.children.forEach((child) => this.renderFileNode(child, container, depth + 1));
  }
}
