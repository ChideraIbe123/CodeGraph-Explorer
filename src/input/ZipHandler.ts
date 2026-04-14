import JSZip from 'jszip';
import type { RepositoryData, RepositoryFile } from '../graph/types';
import { CODE_FILE_EXTENSIONS } from '../utils/constants';
import { inferLanguageFromPath } from './FileTree';

export interface ZipProgress {
  current: number;
  message: string;
  total: number;
}

function isCodeFile(path: string): boolean {
  return [...CODE_FILE_EXTENSIONS].some((extension) => path.endsWith(extension));
}

export class ZipHandler {
  public async load(file: File, onProgress?: (progress: ZipProgress) => void): Promise<RepositoryData> {
    const zip = await JSZip.loadAsync(file);
    const entries = Object.values(zip.files).filter((entry) => !entry.dir && isCodeFile(entry.name));
    const files: RepositoryFile[] = [];

    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index];
      const content = await entry.async('string');

      files.push({
        path: entry.name,
        content,
        language: inferLanguageFromPath(entry.name),
      });

      onProgress?.({
        current: index + 1,
        message: `Extracting ${entry.name}`,
        total: entries.length,
      });
    }

    return {
      branch: 'archive',
      files,
      name: file.name.replace(/\.zip$/i, ''),
      owner: 'local',
      source: 'zip',
    };
  }
}
