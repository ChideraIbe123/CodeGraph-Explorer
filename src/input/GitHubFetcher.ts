import type { RepositoryData, RepositoryFile } from '../graph/types';
import { chunkArray } from '../utils/helpers';
import { CODE_FILE_EXTENSIONS } from '../utils/constants';
import { inferLanguageFromPath } from './FileTree';

interface GitHubRepoMeta {
  default_branch: string;
  full_name: string;
}

interface GitHubTreeItem {
  path: string;
  type: 'blob' | 'tree';
}

interface GitHubTreeResponse {
  tree: GitHubTreeItem[];
}

export interface GitHubProgress {
  current: number;
  message: string;
  total: number;
}

export interface ParsedGitHubUrl {
  branch?: string;
  owner: string;
  repo: string;
}

function parseGitHubUrl(url: string): ParsedGitHubUrl | null {
  try {
    const parsedUrl = new URL(url);
    const [, owner, repo, treeKeyword, branch] = parsedUrl.pathname.split('/');

    if (parsedUrl.hostname !== 'github.com' || !owner || !repo) {
      return null;
    }

    return {
      owner,
      repo: repo.replace(/\.git$/, ''),
      branch: treeKeyword === 'tree' ? branch : undefined,
    };
  } catch {
    return null;
  }
}

async function fetchJson<T>(url: string, token?: string): Promise<T> {
  const response = await fetch(url, {
    headers: token
      ? {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        }
      : {
          Accept: 'application/vnd.github+json',
        },
  });

  if (!response.ok) {
    throw new Error(`GitHub request failed (${response.status})`);
  }

  return (await response.json()) as T;
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`File request failed (${response.status})`);
  }

  return response.text();
}

function isCodeFile(path: string): boolean {
  return [...CODE_FILE_EXTENSIONS].some((extension) => path.endsWith(extension));
}

export class GitHubFetcher {
  public async fetchRepository(
    url: string,
    onProgress?: (progress: GitHubProgress) => void,
    token?: string,
  ): Promise<RepositoryData> {
    const parsed = parseGitHubUrl(url);

    if (!parsed) {
      throw new Error('Please paste a valid public GitHub repository URL.');
    }

    const repoMeta = await fetchJson<GitHubRepoMeta>(
      `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`,
      token,
    );
    const branch = parsed.branch ?? repoMeta.default_branch;
    const tree = await fetchJson<GitHubTreeResponse>(
      `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/git/trees/${branch}?recursive=1`,
      token,
    );

    const codeEntries = tree.tree
      .filter((item) => item.type === 'blob' && isCodeFile(item.path))
      .slice(0, 500);

    const files: RepositoryFile[] = [];
    const chunks = chunkArray(codeEntries, 10);

    for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex += 1) {
      const chunk = chunks[chunkIndex];

      onProgress?.({
        current: Math.min(chunkIndex * 10, codeEntries.length),
        message: 'Fetching repository files',
        total: codeEntries.length,
      });

      const results = await Promise.all(
        chunk.map(async (entry) => {
          const content = await fetchText(
            `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${branch}/${entry.path}`,
          );

          return {
            path: entry.path,
            content,
            language: inferLanguageFromPath(entry.path),
          } satisfies RepositoryFile;
        }),
      );

      files.push(...results);
    }

    onProgress?.({
      current: files.length,
      message: 'Repository download complete',
      total: codeEntries.length,
    });

    return {
      branch,
      files,
      name: parsed.repo,
      owner: parsed.owner,
      source: 'github',
      url,
    };
  }
}
