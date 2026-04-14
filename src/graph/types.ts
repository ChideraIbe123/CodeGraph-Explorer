export type GraphNodeKind =
  | 'function'
  | 'class'
  | 'method'
  | 'interface'
  | 'module'
  | 'variable';

export type GraphEdgeKind = 'calls' | 'imports' | 'extends' | 'implements';

export interface GraphNode {
  id: string;
  name: string;
  kind: GraphNodeKind;
  filePath: string;
  startLine: number;
  endLine: number;
  sourceSnippet: string;
  position: [number, number, number];
  velocity: [number, number, number];
  complexity: number;
  fanIn: number;
  fanOut: number;
  clusterId: number;
  color: [number, number, number];
  size: number;
  selected: boolean;
  highlighted: boolean;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  kind: GraphEdgeKind;
  weight: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  fileCount: number;
  symbolCount: number;
  languageBreakdown: Record<string, number>;
}

export interface GraphSelectionState {
  hoveredNodeId: string | null;
  selectedNodeIds: string[];
  highlightedNodeIds: string[];
  activePathNodeIds: string[];
  faded: boolean;
}

export interface LayoutTuning {
  repulsionStrength: number;
  attractionStrength: number;
  damping: number;
  gravity: number;
  theta: number;
}

export interface RepositoryFile {
  path: string;
  content: string;
  language: string;
}

export interface RepositoryData {
  branch: string;
  files: RepositoryFile[];
  name: string;
  owner: string;
  source: 'github' | 'zip' | 'demo';
  url?: string;
}

export interface GraphBuildProgress {
  currentFile: number;
  message: string;
  totalFiles: number;
}

export interface SymbolReference {
  filePath: string;
  id: string;
  kind: GraphNodeKind;
  name: string;
  sourceSnippet: string;
  startLine: number;
  endLine: number;
}

export interface SymbolEdgeDraft {
  kind: GraphEdgeKind;
  source: string;
  target: string;
  weight: number;
}

export interface NodeExplanationResult {
  explanation: string;
  fallbackUsed: boolean;
}

export interface QueryResult {
  explanation: string;
  fallbackUsed: boolean;
  nodeIds: string[];
  pathNodeIds: string[];
}
