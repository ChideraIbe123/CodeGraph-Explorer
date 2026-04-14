import type { GraphBuildProgress, RepositoryFile, SymbolEdgeDraft, SymbolReference } from '../graph/types';
import { LANGUAGE_CONFIGS } from './languages';
import type { ParsedFile } from './TreeSitterManager';

export interface ASTWalkResult {
  edges: SymbolEdgeDraft[];
  imports: string[];
  symbols: SymbolReference[];
}

function getSnippet(content: string, startLine: number, maxLines = 20): string {
  const lines = content.split('\n');
  return lines.slice(Math.max(0, startLine - 1), Math.min(lines.length, startLine - 1 + maxLines)).join('\n');
}

function computeLineNumber(content: string, characterIndex: number): number {
  return content.slice(0, characterIndex).split('\n').length;
}

function collectImports(importPattern: RegExp, content: string): string[] {
  const imports: string[] = [];
  const normalizedPattern = new RegExp(importPattern.source, importPattern.flags);
  let match: RegExpExecArray | null = normalizedPattern.exec(content);

  while (match) {
    const matchedValue = match[1] ?? match[2] ?? '';

    if (matchedValue) {
      matchedValue
        .split(',')
        .map((part) => part.trim().replaceAll('"', '').replaceAll("'", ''))
        .filter(Boolean)
        .forEach((value) => imports.push(value));
    }

    match = normalizedPattern.exec(content);
  }

  return imports;
}

function collectCalls(content: string): string[] {
  const calls = new Set<string>();
  const callPattern = /\b([A-Za-z_][\w$]*)\s*\(/g;
  const ignoredNames = new Set([
    'if',
    'for',
    'while',
    'switch',
    'catch',
    'function',
    'return',
    'console',
  ]);

  let match: RegExpExecArray | null = callPattern.exec(content);

  while (match) {
    const callName = match[1];

    if (!ignoredNames.has(callName)) {
      calls.add(callName);
    }

    match = callPattern.exec(content);
  }

  return [...calls];
}

export class ASTWalker {
  public walkFile(file: RepositoryFile, parsedFile: ParsedFile): ASTWalkResult {
    const config = LANGUAGE_CONFIGS[parsedFile.language];
    const moduleId = `module:${file.path}`;
    const symbols: SymbolReference[] = [
      {
        id: moduleId,
        name: file.path.split('/').pop() ?? file.path,
        kind: 'module',
        filePath: file.path,
        startLine: 1,
        endLine: Math.max(1, file.content.split('\n').length),
        sourceSnippet: getSnippet(file.content, 1),
      },
    ];

    if (!config) {
      return {
        edges: [],
        imports: [],
        symbols,
      };
    }

    for (const languagePattern of config.patterns) {
      const pattern = new RegExp(languagePattern.pattern.source, languagePattern.pattern.flags);
      let match: RegExpExecArray | null = pattern.exec(file.content);

      while (match) {
        const symbolName = match[1];
        const startLine = computeLineNumber(file.content, match.index);

        symbols.push({
          id: `${file.path}:${symbolName}:${startLine}`,
          name: symbolName,
          kind: languagePattern.kind,
          filePath: file.path,
          startLine,
          endLine: startLine + 8,
          sourceSnippet: getSnippet(file.content, startLine),
        });

        match = pattern.exec(file.content);
      }
    }

    const imports = collectImports(config.importPattern, file.content);
    const edges: SymbolEdgeDraft[] = [];

    for (const symbol of symbols) {
      if (symbol.kind === 'module') {
        continue;
      }

      for (const callName of collectCalls(symbol.sourceSnippet)) {
        edges.push({
          kind: 'calls',
          source: symbol.id,
          target: `${file.path}:__unresolved__:${callName}`,
          weight: 1,
        });
      }
    }

    return {
      edges,
      imports,
      symbols,
    };
  }
}

export function createProgressMessage(progress: GraphBuildProgress): string {
  return `${progress.message} (${progress.currentFile}/${progress.totalFiles})`;
}
