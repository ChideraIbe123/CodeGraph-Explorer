import { LANGUAGE_CONFIGS } from './languages';
import { LANGUAGE_EXTENSION_MAP } from '../utils/constants';
import type { RepositoryFile } from '../graph/types';

export interface ParsedFile {
  content: string;
  grammarAvailable: boolean;
  language: string;
  treeAvailable: boolean;
}

interface WebTreeSitterLanguageLike {
  load: (path: string) => Promise<unknown>;
}

interface WebTreeSitterParserLike {
  new (): {
    parse: (content: string) => unknown;
    setLanguage: (language: unknown) => void;
  };
  init: (options: { locateFile: (scriptName: string) => string }) => Promise<void>;
  Language?: WebTreeSitterLanguageLike;
}

function getExtension(filePath: string): string {
  const dotIndex = filePath.lastIndexOf('.');
  return dotIndex >= 0 ? filePath.slice(dotIndex) : '';
}

function resolveParserExport(module: Record<string, unknown>): WebTreeSitterParserLike | null {
  const direct = module.Parser;
  const fallback = module.default;

  if (typeof direct === 'function') {
    return direct as unknown as WebTreeSitterParserLike;
  }

  if (typeof fallback === 'function') {
    return fallback as unknown as WebTreeSitterParserLike;
  }

  return null;
}

export class TreeSitterManager {
  private readonly grammarCache = new Map<string, unknown>();

  private parserConstructor: WebTreeSitterParserLike | null = null;

  private initPromise: Promise<void> | null = null;

  public async parseFile(file: RepositoryFile): Promise<ParsedFile> {
    const language = file.language || LANGUAGE_EXTENSION_MAP[getExtension(file.path)] || 'text';

    try {
      await this.ensureInitialized();

      if (!this.parserConstructor) {
        return {
          content: file.content,
          grammarAvailable: false,
          language,
          treeAvailable: false,
        };
      }

      const grammar = await this.loadGrammar(language);

      if (!grammar) {
        return {
          content: file.content,
          grammarAvailable: false,
          language,
          treeAvailable: false,
        };
      }

      const parser = new this.parserConstructor();
      parser.setLanguage(grammar);
      parser.parse(file.content);

      return {
        content: file.content,
        grammarAvailable: true,
        language,
        treeAvailable: true,
      };
    } catch {
      return {
        content: file.content,
        grammarAvailable: false,
        language,
        treeAvailable: false,
      };
    }
  }

  private async ensureInitialized(): Promise<void> {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async (): Promise<void> => {
      try {
        const module = (await import('web-tree-sitter')) as unknown as Record<string, unknown>;
        const parserConstructor = resolveParserExport(module);

        if (!parserConstructor) {
          this.parserConstructor = null;
          return;
        }

        await parserConstructor.init({
          locateFile: (scriptName: string) => `/wasm/${scriptName}`,
        });

        this.parserConstructor = parserConstructor;
      } catch {
        this.parserConstructor = null;
      }
    })();

    return this.initPromise;
  }

  private async loadGrammar(language: string): Promise<unknown | null> {
    if (this.grammarCache.has(language)) {
      return this.grammarCache.get(language) ?? null;
    }

    const config = LANGUAGE_CONFIGS[language];

    if (!config || !this.parserConstructor?.Language?.load) {
      return null;
    }

    try {
      const grammar = await this.parserConstructor.Language.load(`/wasm/${config.grammarFile}`);
      this.grammarCache.set(language, grammar);
      return grammar;
    } catch {
      return null;
    }
  }
}
