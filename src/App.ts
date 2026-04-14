import { ExplainNode } from './ai/ExplainNode';
import { QueryEngine } from './ai/QueryEngine';
import { CodexClient } from './ai/CodexClient';
import type { GraphSelectionState, RepositoryData } from './graph/types';
import { buildFileTree, createDemoRepository } from './input/FileTree';
import { GitHubFetcher } from './input/GitHubFetcher';
import { ZipHandler } from './input/ZipHandler';
import { GraphBuilder } from './parser/GraphBuilder';
import { SceneManager } from './renderer/SceneManager';
import { InputModal } from './ui/InputModal';
import { Legend } from './ui/Legend';
import { LoadingScreen } from './ui/LoadingScreen';
import { NodePanel } from './ui/NodePanel';
import { SearchBar } from './ui/SearchBar';
import { SettingsModal } from './ui/SettingsModal';
import { Sidebar } from './ui/Sidebar';
import { APP_TITLE, STORAGE_KEYS } from './utils/constants';
import { createElement } from './utils/helpers';

interface AppController {
  dispose: () => void;
}

export async function createApp(root: HTMLElement): Promise<AppController> {
  const codexClient = new CodexClient();
  const graphBuilder = new GraphBuilder();
  const githubFetcher = new GitHubFetcher();
  const zipHandler = new ZipHandler();
  const queryEngine = new QueryEngine(codexClient);
  const explainNode = new ExplainNode(codexClient);

  root.className = 'relative min-h-screen w-full overflow-hidden bg-[#eef4fb] text-slate-950';
  root.innerHTML = '';

  const appShell = createElement('div', 'relative min-h-screen w-full overflow-hidden');
  const sceneContainer = createElement('div', 'absolute inset-0');
  const noiseOverlay = createElement('div', 'noise-overlay');

  const topBar = createElement(
    'div',
    'pointer-events-none absolute left-4 right-4 top-4 z-20 flex flex-col gap-3 lg:left-6 lg:right-6 lg:top-6 lg:flex-row lg:items-start lg:justify-between',
  );
  const brandBlock = createElement(
    'div',
    'status-chip pointer-events-auto max-w-[min(100%,24rem)] rounded-[1.5rem] px-4 py-4 text-slate-900 lg:px-5',
  );
  brandBlock.innerHTML = `
    <div class="text-xl font-semibold tracking-tight sm:text-2xl">${APP_TITLE}</div>
    <div class="mt-2 hidden max-w-xl text-sm leading-6 text-slate-700/90 2xl:block">Click a symbol to inspect its code, then use Chat to explain the surrounding graph or Search to jump straight to a function.</div>
  `;

  const topBarRight = createElement(
    'div',
    'pointer-events-auto flex flex-wrap items-center gap-2 self-start lg:max-w-[38rem] lg:justify-end',
  );
  const repoChip = createElement(
    'div',
    'status-chip max-w-[min(52vw,22rem)] truncate rounded-full px-4 py-3 text-sm font-medium text-slate-900',
    'Repository',
  );
  const loadButton = createElement(
    'button',
    'whitespace-nowrap rounded-full border border-white/12 bg-white px-5 py-3 text-xs font-semibold uppercase tracking-[0.24em] text-slate-900 shadow-2xl',
    'Load Repo',
  ) as HTMLButtonElement;

  topBarRight.append(repoChip, loadButton);
  topBar.append(brandBlock, topBarRight);

  const loadingScreen = new LoadingScreen();
  let currentRepository = createDemoRepository();
  let currentGraphData = await graphBuilder.build(currentRepository);
  let activeClusterId: number | null = null;
  let explanationAbortController: AbortController | null = null;
  let selectionState: GraphSelectionState = {
    hoveredNodeId: null,
    selectedNodeIds: [],
    highlightedNodeIds: [],
    activePathNodeIds: [],
    faded: false,
  };

  const legend = new Legend({
    onClear: () => {
      clearClusterFocus();
      nodePanel.hide();
      applySelection({
        selectedNodeIds: [],
        highlightedNodeIds: [],
        activePathNodeIds: [],
        faded: false,
      });
    },
    onSelectCluster: (clusterId) => {
      if (activeClusterId === clusterId) {
        clearClusterFocus();
        nodePanel.hide();
        applySelection({
          selectedNodeIds: [],
          highlightedNodeIds: [],
          activePathNodeIds: [],
          faded: false,
        });
        return;
      }

      activeClusterId = clusterId;
      const clusterNodes = currentGraphData.nodes.filter((node) => node.clusterId === clusterId);
      const seedNode = [...clusterNodes].sort((left, right) => right.complexity - left.complexity)[0];
      applySelection({
        selectedNodeIds: seedNode ? [seedNode.id] : [],
        highlightedNodeIds: clusterNodes.map((node) => node.id),
        activePathNodeIds: clusterNodes.map((node) => node.id),
        faded: true,
      });
      legend.update(currentGraphData, activeClusterId);
    },
  });
  const settingsModal = new SettingsModal(codexClient.getApiKey() ?? '', {
    onSave: (apiKey) => {
      codexClient.setApiKey(apiKey);
      settingsModal.hide();
    },
    onClear: () => {
      codexClient.clearApiKey();
      settingsModal.setValue('');
    },
  });

  const sidebar = new Sidebar({
    onAskQuestion: (question) => {
      clearClusterFocus();
      legend.collapse();
      void handleGraphQuestion(question);
    },
    onFileSelect: (filePath) => {
      clearClusterFocus();
      legend.collapse();
      const matchingNodeIds = currentGraphData.nodes
        .filter((node) => node.filePath === filePath)
        .map((node) => node.id);

      applySelection({
        selectedNodeIds: matchingNodeIds.slice(0, 1),
        highlightedNodeIds: matchingNodeIds,
        activePathNodeIds: [],
        faded: matchingNodeIds.length > 0,
      });

      const firstNodeId = matchingNodeIds[0];

      if (firstNodeId) {
        void inspectNode(firstNodeId, true);
      }
    },
    onNodeSelect: (nodeId) => {
      clearClusterFocus();
      legend.collapse();
      void inspectNode(nodeId, true);
    },
    onOpenSettings: () => settingsModal.show(),
  });
  const nodePanel = new NodePanel({
    onClose: () => {
      nodePanel.hide();
      clearClusterFocus();
      applySelection({
        selectedNodeIds: [],
        highlightedNodeIds: [],
        activePathNodeIds: [],
        faded: false,
      });
    },
    onGenerateSummary: (nodeId) => {
      void generateNodeSummary(nodeId);
    },
    onAskQuestion: (nodeId, question) => {
      void askAboutNode(nodeId, question);
    },
    onNodeClick: (nodeId) => {
      clearClusterFocus();
      legend.collapse();
      void inspectNode(nodeId, true);
    },
  });
  const searchBar = new SearchBar(currentGraphData, {
    onAsk: (question) => {
      clearClusterFocus();
      legend.collapse();
      void handleGraphQuestion(question);
    },
    onSelectNode: (nodeId) => {
      clearClusterFocus();
      legend.collapse();
      void inspectNode(nodeId, true);
    },
  });

  const inputModal = new InputModal({
    onSubmitUrl: (url) => {
      void loadFromGitHub(url);
    },
    onZipFile: (file) => {
      void loadFromZip(file);
    },
    onDemo: () => {
      inputModal.hide();
      setChromeVisibility(true);
      void loadRepository(createDemoRepository(), false);
    },
  });

  root.append(appShell);
  appShell.append(sceneContainer, noiseOverlay, topBar, sidebar.element, nodePanel.element, legend.element, searchBar.element, loadingScreen.element, inputModal.element, settingsModal.element);

  const chromeElements = [topBar, sidebar.element, nodePanel.element, legend.element, searchBar.element];

  const setChromeVisibility = (visible: boolean): void => {
    chromeElements.forEach((element) => {
      element.style.opacity = visible ? '1' : '0';
      element.style.pointerEvents = visible ? '' : 'none';
      element.style.transition = 'opacity 180ms ease';
    });
  };

  const sceneManager = new SceneManager({
    container: sceneContainer,
    graphData: currentGraphData,
    onClear: () => {
      clearClusterFocus();
      nodePanel.hide();
      applySelection({
        hoveredNodeId: null,
        selectedNodeIds: [],
        highlightedNodeIds: [],
        activePathNodeIds: [],
        faded: false,
      });
    },
    onHover: (nodeId) => {
      applySelection({ hoveredNodeId: nodeId });
    },
    onSelect: (nodeId, additive) => {
      clearClusterFocus();
      legend.collapse();
      const selectedNodeIds = additive
        ? Array.from(new Set([...selectionState.selectedNodeIds, nodeId]))
        : [nodeId];
      applySelection({
        selectedNodeIds,
        highlightedNodeIds: selectedNodeIds,
        activePathNodeIds: selectedNodeIds,
        faded: true,
      });
      void inspectNode(nodeId, false);
    },
    onZoom: (nodeId) => {
      sceneManager.focusNode(nodeId);
    },
  });

  await sceneManager.initialize();

  const updateRepositoryUi = (): void => {
    const repoLabel = `${currentRepository.owner}/${currentRepository.name}`;
    repoChip.textContent = repoLabel;
    repoChip.title = repoLabel;
    legend.update(currentGraphData, activeClusterId);
    sidebar.renderExplorer(buildFileTree(currentRepository.files));
    sidebar.renderStats(currentGraphData);
    searchBar.setGraphData(currentGraphData);
  };

  const clearClusterFocus = (): void => {
    if (activeClusterId === null) {
      return;
    }

    activeClusterId = null;
    legend.update(currentGraphData, activeClusterId);
  };

  updateRepositoryUi();
  inputModal.show();
  setChromeVisibility(false);

  const lastRepository = localStorage.getItem(STORAGE_KEYS.lastRepository);

  if (lastRepository) {
    repoChip.title = lastRepository;
  }

  loadButton.addEventListener('click', () => {
    inputModal.show();
    setChromeVisibility(false);
  });

  async function loadRepository(repositoryData: RepositoryData, closeModal = true): Promise<void> {
    loadingScreen.show();
    loadingScreen.update('Parsing repository...', 0, Math.max(1, repositoryData.files.length));

    try {
      const graphData = await graphBuilder.build(repositoryData, {
        onProgress: (progress) => {
          loadingScreen.update(progress.message, progress.currentFile, progress.totalFiles);
        },
      });

      currentRepository = repositoryData;
      currentGraphData = graphData;
      activeClusterId = null;
      sceneManager.setGraphData(graphData);
      applySelection({
        hoveredNodeId: null,
        selectedNodeIds: [],
        highlightedNodeIds: [],
        activePathNodeIds: [],
        faded: false,
      });
      nodePanel.hide();
      updateRepositoryUi();

      if (repositoryData.url) {
        localStorage.setItem(STORAGE_KEYS.lastRepository, repositoryData.url);
      }

      if (closeModal) {
        inputModal.hide();
        setChromeVisibility(true);
      }
    } catch (error) {
      sidebar.addChatMessage(
        'assistant',
        error instanceof Error ? error.message : 'Something went wrong while building the graph.',
      );
    } finally {
      loadingScreen.hide();
    }
  }

  async function loadFromGitHub(url: string): Promise<void> {
    if (!url) {
      return;
    }

    loadingScreen.show();
    loadingScreen.update('Fetching repository...', 0, 1);

    try {
      const repositoryData = await githubFetcher.fetchRepository(url, (progress) => {
        loadingScreen.update(progress.message, progress.current, progress.total);
      });
      await loadRepository(repositoryData);
    } catch (error) {
      loadingScreen.hide();
      sidebar.addChatMessage(
        'assistant',
        error instanceof Error
          ? `${error.message} If GitHub rate limiting is the issue, try a smaller public repo or use a ZIP.`
          : 'Unable to fetch that repository right now.',
      );
    }
  }

  async function loadFromZip(file: File): Promise<void> {
    loadingScreen.show();
    loadingScreen.update('Extracting archive...', 0, 1);

    try {
      const repositoryData = await zipHandler.load(file, (progress) => {
        loadingScreen.update(progress.message, progress.current, progress.total);
      });
      await loadRepository(repositoryData);
    } catch (error) {
      loadingScreen.hide();
      sidebar.addChatMessage(
        'assistant',
        error instanceof Error ? error.message : 'Unable to read that ZIP archive.',
      );
    }
  }

  function applySelection(nextSelection: Partial<GraphSelectionState>): void {
    selectionState = {
      ...selectionState,
      ...nextSelection,
    };
    sceneManager.setSelection(selectionState);
  }

  function getConnectedNodeIds(nodeId: string): string[] {
    const connectedNodeIds = new Set<string>([nodeId]);

    currentGraphData.edges.forEach((edge) => {
      if (edge.source === nodeId) {
        connectedNodeIds.add(edge.target);
      }

      if (edge.target === nodeId) {
        connectedNodeIds.add(edge.source);
      }
    });

    return [...connectedNodeIds];
  }

  async function inspectNode(nodeId: string, focusCamera: boolean): Promise<void> {
    const node = currentGraphData.nodes.find((candidate) => candidate.id === nodeId);

    if (!node) {
      return;
    }

    if (focusCamera) {
      sceneManager.focusNode(nodeId);
    }

    legend.collapse();

    applySelection({
      selectedNodeIds: [nodeId],
      highlightedNodeIds: getConnectedNodeIds(nodeId),
      activePathNodeIds: getConnectedNodeIds(nodeId),
      faded: true,
    });

    explanationAbortController?.abort();
    nodePanel.showLoading(currentGraphData, node);
  }

  async function generateNodeSummary(nodeId: string): Promise<void> {
    const node = currentGraphData.nodes.find((candidate) => candidate.id === nodeId);

    if (!node) {
      return;
    }

    explanationAbortController?.abort();
    explanationAbortController = new AbortController();
    nodePanel.setSummaryLoading(nodeId, 'Generating summary');

    let streamedExplanation = '';

    try {
      const explanation = await explainNode.explainNode(
        currentGraphData,
        nodeId,
        (delta) => {
          streamedExplanation += delta;
          nodePanel.updateSummary(nodeId, streamedExplanation, 'Streaming AI summary');
        },
        explanationAbortController.signal,
      );
      nodePanel.updateSummary(
        nodeId,
        explanation.explanation,
        explanation.fallbackUsed ? 'Local graph summary' : 'AI summary',
      );
    } catch {
      nodePanel.updateSummary(nodeId, 'The summary request was interrupted.', 'Interrupted');
    }
  }

  async function askAboutNode(nodeId: string, question: string): Promise<void> {
    const node = currentGraphData.nodes.find((candidate) => candidate.id === nodeId);

    if (!node) {
      return;
    }

    explanationAbortController?.abort();
    explanationAbortController = new AbortController();
    nodePanel.setSummaryLoading(nodeId, 'Answering question');

    const callers = currentGraphData.edges
      .filter((edge) => edge.target === node.id)
      .map((edge) => currentGraphData.nodes.find((candidate) => candidate.id === edge.source)?.name)
      .filter(Boolean)
      .slice(0, 6)
      .join(', ');
    const callees = currentGraphData.edges
      .filter((edge) => edge.source === node.id)
      .map((edge) => currentGraphData.nodes.find((candidate) => candidate.id === edge.target)?.name)
      .filter(Boolean)
      .slice(0, 6)
      .join(', ');

    if (!codexClient.hasApiKey()) {
      nodePanel.updateSummary(
        nodeId,
        `No OpenAI API key is set, so I cannot answer custom questions about this symbol yet. You can still use Generate Summary for a local graph summary.\n\nYour question: ${question}`,
        'Missing API key',
      );
      return;
    }

    try {
      const answer = await codexClient.complete(
        [
          {
            role: 'system',
            content: 'You answer targeted questions about a single code symbol. Be concise, concrete, and reference the source and graph context provided.',
          },
          {
            role: 'user',
            content: `Question: ${question}

Node: ${node.name}
Kind: ${node.kind}
File: ${node.filePath}
Lines: ${node.startLine}-${node.endLine}
Callers: ${callers || 'None'}
Callees: ${callees || 'None'}

Source:
${node.sourceSnippet}`,
          },
        ],
        explanationAbortController.signal,
      );
      nodePanel.updateSummary(nodeId, answer, 'Answer about selected symbol');
    } catch {
      nodePanel.updateSummary(nodeId, 'The question request was interrupted.', 'Interrupted');
    }
  }

  async function handleGraphQuestion(question: string): Promise<void> {
    if (!question.trim()) {
      return;
    }

    legend.collapse();
    sidebar.addChatMessage('user', question);
    const result = await queryEngine.run(currentGraphData, question);
    const firstNodeId = result.nodeIds[0];

    applySelection({
      highlightedNodeIds: result.nodeIds,
      selectedNodeIds: firstNodeId ? [firstNodeId] : [],
      activePathNodeIds: result.pathNodeIds,
      faded: result.nodeIds.length > 0,
    });

    if (firstNodeId) {
      const node = currentGraphData.nodes.find((candidate) => candidate.id === firstNodeId);

      if (node) {
        sceneManager.focusNode(firstNodeId);
        nodePanel.render(
          currentGraphData,
          node,
          result.explanation,
          result.fallbackUsed ? 'Closest graph match' : 'AI-guided graph match',
        );
      }
    }

    sidebar.addChatMessage(
      'assistant',
      result.explanation,
    );
  }

  void loadRepository(currentRepository, false);

  return {
    dispose() {
      explanationAbortController?.abort();
      sceneManager.dispose();
    },
  };
}
