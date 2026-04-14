import { ASTWalker } from './ASTWalker';
import { TreeSitterManager } from './TreeSitterManager';
import { assignCommunities } from '../graph/CommunityDetection';
import { applyGraphMetrics, createSizedNode } from '../graph/Metrics';
import type {
  GraphBuildProgress,
  GraphData,
  RepositoryData,
  RepositoryFile,
  SymbolEdgeDraft,
  SymbolReference,
} from '../graph/types';
import { pathBasename, pathDirectory } from '../utils/helpers';

export interface GraphBuilderOptions {
  onProgress?: (progress: GraphBuildProgress) => void;
}

function normalizeImportTarget(importPath: string, sourceFilePath: string): string[] {
  if (importPath.startsWith('.')) {
    const baseDirectory = pathDirectory(sourceFilePath);
    return [
      `${baseDirectory}/${importPath}`.replaceAll('/./', '/'),
      `${baseDirectory}/${importPath}.ts`.replaceAll('/./', '/'),
      `${baseDirectory}/${importPath}.js`.replaceAll('/./', '/'),
      `${baseDirectory}/${importPath}/index.ts`.replaceAll('/./', '/'),
      `${baseDirectory}/${importPath}/index.js`.replaceAll('/./', '/'),
    ];
  }

  return [importPath, `${importPath}.ts`, `${importPath}.js`];
}

function resolveImportModule(
  files: RepositoryFile[],
  importPath: string,
  sourceFilePath: string,
): RepositoryFile | undefined {
  const candidates = normalizeImportTarget(importPath, sourceFilePath);

  return files.find((file) => {
    const byPath = candidates.some((candidate) => file.path.endsWith(candidate));
    const byBasename = candidates.some((candidate) => pathBasename(file.path) === pathBasename(candidate));
    return byPath || byBasename;
  });
}

function resolveCallTarget(
  callDraft: SymbolEdgeDraft,
  symbolsByName: Map<string, SymbolReference[]>,
  sourceFilePath: string,
): SymbolEdgeDraft | null {
  const unresolvedName = callDraft.target.split(':').at(-1) ?? '';
  const candidates = symbolsByName.get(unresolvedName);

  if (!candidates || candidates.length === 0) {
    return null;
  }

  const sameFile = candidates.find((candidate) => candidate.filePath === sourceFilePath);
  const target = sameFile ?? candidates[0];

  return {
    ...callDraft,
    target: target.id,
  };
}

export class GraphBuilder {
  private readonly astWalker = new ASTWalker();

  private readonly treeSitterManager = new TreeSitterManager();

  public async build(repositoryData: RepositoryData, options: GraphBuilderOptions = {}): Promise<GraphData> {
    const allSymbols: SymbolReference[] = [];
    const unresolvedEdges: SymbolEdgeDraft[] = [];
    const importEntries: Array<{ imports: string[]; sourceFile: RepositoryFile }> = [];
    const languageBreakdown: Record<string, number> = {};

    for (let index = 0; index < repositoryData.files.length; index += 1) {
      const file = repositoryData.files[index];
      languageBreakdown[file.language] = (languageBreakdown[file.language] ?? 0) + 1;

      options.onProgress?.({
        currentFile: index + 1,
        message: `Parsing ${file.path}`,
        totalFiles: repositoryData.files.length,
      });

      const parsedFile = await this.treeSitterManager.parseFile(file);
      const result = this.astWalker.walkFile(file, parsedFile);
      allSymbols.push(...result.symbols);
      unresolvedEdges.push(...result.edges);
      importEntries.push({
        imports: result.imports,
        sourceFile: file,
      });
    }

    const nodes = allSymbols
      .filter(
        (symbol, index, allItems) =>
          allItems.findIndex((candidate) => candidate.id === symbol.id) === index,
      )
      .map((symbol) => createSizedNode(symbol));

    const symbolById = new Map(allSymbols.map((symbol) => [symbol.id, symbol]));
    const symbolsByName = new Map<string, SymbolReference[]>();

    for (const symbol of allSymbols) {
      const candidates = symbolsByName.get(symbol.name) ?? [];
      candidates.push(symbol);
      symbolsByName.set(symbol.name, candidates);
    }

    const edges = new Map<string, SymbolEdgeDraft>();

    for (const entry of importEntries) {
      const sourceModuleId = `module:${entry.sourceFile.path}`;

      for (const importPath of entry.imports) {
        const targetFile = resolveImportModule(repositoryData.files, importPath, entry.sourceFile.path);

        if (!targetFile) {
          continue;
        }

        const targetModuleId = `module:${targetFile.path}`;
        const edgeId = `${sourceModuleId}->${targetModuleId}:imports`;

        edges.set(edgeId, {
          kind: 'imports',
          source: sourceModuleId,
          target: targetModuleId,
          weight: 1,
        });
      }
    }

    for (const draft of unresolvedEdges) {
      const sourceSymbol = symbolById.get(draft.source);

      if (!sourceSymbol) {
        continue;
      }

      const resolved = resolveCallTarget(draft, symbolsByName, sourceSymbol.filePath);

      if (!resolved || resolved.source === resolved.target) {
        continue;
      }

      const edgeId = `${resolved.source}->${resolved.target}:${resolved.kind}`;
      edges.set(edgeId, resolved);
    }

    const graphData: GraphData = {
      nodes,
      edges: [...edges.entries()].map(([id, edge]) => ({
        id,
        ...edge,
      })),
      fileCount: repositoryData.files.length,
      symbolCount: nodes.length,
      languageBreakdown,
    };

    return assignCommunities(applyGraphMetrics(graphData));
  }
}
