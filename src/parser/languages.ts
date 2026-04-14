import type { GraphNodeKind } from '../graph/types';

export interface LanguagePattern {
  kind: GraphNodeKind;
  pattern: RegExp;
}

export interface LanguageConfig {
  grammarFile: string;
  importPattern: RegExp;
  name: string;
  patterns: LanguagePattern[];
}

export const LANGUAGE_CONFIGS: Record<string, LanguageConfig> = {
  typescript: {
    name: 'TypeScript',
    grammarFile: 'tree-sitter-typescript.wasm',
    importPattern:
      /import\s+(?:type\s+)?(?:[\w*\s{},]+from\s+)?['"]([^'"]+)['"]|export\s+.+?\s+from\s+['"]([^'"]+)['"]/g,
    patterns: [
      { kind: 'class', pattern: /\b(?:export\s+)?class\s+([A-Z][\w$]*)/g },
      { kind: 'interface', pattern: /\b(?:export\s+)?interface\s+([A-Z][\w$]*)/g },
      { kind: 'function', pattern: /\b(?:export\s+)?async\s+function\s+([\w$]+)/g },
      { kind: 'function', pattern: /\b(?:export\s+)?function\s+([\w$]+)/g },
      { kind: 'variable', pattern: /\b(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?\(/g },
    ],
  },
  javascript: {
    name: 'JavaScript',
    grammarFile: 'tree-sitter-javascript.wasm',
    importPattern:
      /import\s+(?:[\w*\s{},]+from\s+)?['"]([^'"]+)['"]|require\(['"]([^'"]+)['"]\)/g,
    patterns: [
      { kind: 'class', pattern: /\b(?:export\s+)?class\s+([A-Z][\w$]*)/g },
      { kind: 'function', pattern: /\b(?:export\s+)?async\s+function\s+([\w$]+)/g },
      { kind: 'function', pattern: /\b(?:export\s+)?function\s+([\w$]+)/g },
      { kind: 'variable', pattern: /\b(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?\(/g },
    ],
  },
  python: {
    name: 'Python',
    grammarFile: 'tree-sitter-python.wasm',
    importPattern: /(?:from\s+([.\w/]+)\s+import\s+.+)|(?:import\s+([.\w, ]+))/g,
    patterns: [
      { kind: 'class', pattern: /^\s*class\s+([A-Z][\w]*)/gm },
      { kind: 'function', pattern: /^\s*def\s+([\w]+)/gm },
    ],
  },
  cpp: {
    name: 'C++',
    grammarFile: 'tree-sitter-cpp.wasm',
    importPattern: /#include\s+[<"]([^>"]+)[>"]/g,
    patterns: [
      { kind: 'class', pattern: /\bclass\s+([A-Z][\w]*)/g },
      { kind: 'function', pattern: /\b[\w:<>*&]+\s+([\w:]+)\s*\([^;{)]*\)\s*\{/g },
    ],
  },
  c: {
    name: 'C',
    grammarFile: 'tree-sitter-c.wasm',
    importPattern: /#include\s+[<"]([^>"]+)[>"]/g,
    patterns: [{ kind: 'function', pattern: /\b[\w*]+\s+([\w]+)\s*\([^;{)]*\)\s*\{/g }],
  },
  rust: {
    name: 'Rust',
    grammarFile: 'tree-sitter-rust.wasm',
    importPattern: /use\s+([^;]+);/g,
    patterns: [
      { kind: 'class', pattern: /\bstruct\s+([A-Z][\w]*)/g },
      { kind: 'function', pattern: /\bfn\s+([\w]+)/g },
    ],
  },
  go: {
    name: 'Go',
    grammarFile: 'tree-sitter-go.wasm',
    importPattern: /import\s+(?:\(([\s\S]*?)\)|"([^"]+)")/g,
    patterns: [
      { kind: 'class', pattern: /\btype\s+([A-Z][\w]*)\s+struct\b/g },
      { kind: 'function', pattern: /\bfunc\s+(?:\([^)]+\)\s+)?([\w]+)/g },
    ],
  },
  java: {
    name: 'Java',
    grammarFile: 'tree-sitter-java.wasm',
    importPattern: /import\s+([^;]+);/g,
    patterns: [
      { kind: 'class', pattern: /\bclass\s+([A-Z][\w]*)/g },
      { kind: 'interface', pattern: /\binterface\s+([A-Z][\w]*)/g },
      { kind: 'method', pattern: /\b(?:public|private|protected)?\s+(?:static\s+)?[\w<>\[\]]+\s+([\w]+)\s*\([^)]*\)\s*\{/g },
    ],
  },
};
