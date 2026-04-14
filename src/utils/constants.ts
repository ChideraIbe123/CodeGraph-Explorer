import type { GraphEdgeKind, GraphNodeKind } from '../graph/types';

export const APP_TITLE = 'CodeGraph Explorer';
export const DEMO_REPO_URL = 'https://github.com/expressjs/express';
export const STORAGE_KEYS = {
  apiKey: 'codegraph.openai.apiKey',
  lastRepository: 'codegraph.lastRepository',
} as const;

export const CLUSTER_PALETTE = [
  '#4f8ff7',
  '#9b59f5',
  '#f74f8f',
  '#f7854f',
  '#4ff7b0',
  '#f7e54f',
  '#4fd4f7',
  '#f74f4f',
] as const;

export const NODE_KIND_LABELS: Record<GraphNodeKind, string> = {
  function: 'Function',
  class: 'Class',
  method: 'Method',
  interface: 'Interface',
  module: 'Module',
  variable: 'Variable',
};

export const EDGE_KIND_LABELS: Record<GraphEdgeKind, string> = {
  calls: 'Calls',
  imports: 'Imports',
  extends: 'Extends',
  implements: 'Implements',
};

export const LANGUAGE_EXTENSION_MAP: Record<string, string> = {
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.py': 'python',
  '.cpp': 'cpp',
  '.cc': 'cpp',
  '.cxx': 'cpp',
  '.c': 'c',
  '.h': 'c',
  '.hpp': 'cpp',
  '.rs': 'rust',
  '.go': 'go',
  '.java': 'java',
};

export const CODE_FILE_EXTENSIONS = new Set(Object.keys(LANGUAGE_EXTENSION_MAP));

export const GRAPH_DEFAULTS = {
  repulsionStrength: 0.9,
  attractionStrength: 0.018,
  damping: 0.87,
  gravity: 0.003,
  theta: 0.8,
  maxVelocity: 0.55,
} as const;

export const DEMO_LOADING_STEPS = [
  'Fetching repository...',
  'Parsing repository files...',
  'Building knowledge graph...',
  'Computing layout...',
  'Ready',
] as const;

export const DEFAULT_SYSTEM_PROMPTS = {
  nodeExplain:
    'You are a senior software engineer explaining code to someone onboarding to a codebase. Keep it concise, concrete, and friendly in 3-4 sentences.',
  graphQuery:
    'You identify the most relevant code symbols for a user question. Return only JSON with a `nodeIds` array.',
  pathNarration:
    'You narrate how code flows through a call path. Keep the explanation crisp and focused on why each step matters.',
} as const;

export const GLASS_PANEL_CLASS =
  'border border-white/10 bg-white/5 shadow-[0_25px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl';

export const UI_SURFACE_CLASS =
  'rounded-3xl border border-white/10 bg-[rgba(15,15,20,0.78)] backdrop-blur-xl';
