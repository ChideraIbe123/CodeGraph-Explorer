import type { RepositoryData, RepositoryFile } from '../graph/types';
import { LANGUAGE_EXTENSION_MAP } from '../utils/constants';

export interface FileTreeNode {
  children: FileTreeNode[];
  files: RepositoryFile[];
  name: string;
  path: string;
}

function getExtension(filePath: string): string {
  const dotIndex = filePath.lastIndexOf('.');
  return dotIndex >= 0 ? filePath.slice(dotIndex) : '';
}

export function inferLanguageFromPath(filePath: string): string {
  return LANGUAGE_EXTENSION_MAP[getExtension(filePath)] ?? 'text';
}

export function buildFileTree(files: RepositoryFile[]): FileTreeNode {
  const root: FileTreeNode = {
    name: 'root',
    path: '',
    files: [],
    children: [],
  };

  for (const file of files) {
    const parts = file.path.split('/').filter(Boolean);
    let current = root;

    for (let index = 0; index < parts.length - 1; index += 1) {
      const part = parts[index];
      let child = current.children.find((candidate) => candidate.name === part);

      if (!child) {
        child = {
          name: part,
          path: current.path ? `${current.path}/${part}` : part,
          files: [],
          children: [],
        };
        current.children.push(child);
      }

      current = child;
    }

    current.files.push(file);
  }

  return root;
}

export function createDemoRepository(): RepositoryData {
  const files: RepositoryFile[] = [
    {
      path: 'src/server.ts',
      language: 'typescript',
      content: `import { createApp } from './app'
import { createRouter } from './router'
import { attachLogging } from './middleware/logging'

export async function bootstrapServer() {
  const app = createApp()
  attachLogging(app)
  const router = createRouter()
  app.use(router)
  return app.listen(3000)
}
`,
    },
    {
      path: 'src/app.ts',
      language: 'typescript',
      content: `export class AppKernel {
  use(plugin: unknown) {
    return plugin
  }

  listen(port: number) {
    return port
  }
}

export function createApp() {
  return new AppKernel()
}
`,
    },
    {
      path: 'src/router.ts',
      language: 'typescript',
      content: `import { middlewareChain } from './middleware/chain'
import { getUsers } from './routes/users'
import { getHealth } from './routes/health'

export function createRouter() {
  middlewareChain()
  getUsers()
  getHealth()
  return {
    kind: 'router'
  }
}
`,
    },
    {
      path: 'src/middleware/chain.ts',
      language: 'typescript',
      content: `import { ensureAuth } from './ensureAuth'
import { loadSession } from './session'

export function middlewareChain() {
  loadSession()
  ensureAuth()
}
`,
    },
    {
      path: 'src/middleware/ensureAuth.ts',
      language: 'typescript',
      content: `export function ensureAuth() {
  if (Math.random() > 2) {
    throw new Error('unreachable')
  }
}
`,
    },
    {
      path: 'src/middleware/session.ts',
      language: 'typescript',
      content: `export function loadSession() {
  return { userId: '42' }
}
`,
    },
    {
      path: 'src/middleware/logging.ts',
      language: 'typescript',
      content: `export function attachLogging(app: { use: (value: unknown) => void }) {
  app.use({
    name: 'logging'
  })
}
`,
    },
    {
      path: 'src/routes/users.ts',
      language: 'typescript',
      content: `import { listUsers } from '../services/userService'

export async function getUsers() {
  return listUsers()
}
`,
    },
    {
      path: 'src/routes/health.ts',
      language: 'typescript',
      content: `export function getHealth() {
  return { ok: true }
}
`,
    },
    {
      path: 'src/services/userService.ts',
      language: 'typescript',
      content: `import { queryDatabase } from '../storage/database'

export async function listUsers() {
  return queryDatabase()
}
`,
    },
    {
      path: 'src/storage/database.ts',
      language: 'typescript',
      content: `export function queryDatabase() {
  return ['Ada', 'Grace', 'Linus']
}
`,
    },
  ];

  return {
    branch: 'main',
    files,
    name: 'middleware-demo',
    owner: 'codegraph',
    source: 'demo',
    url: 'demo://middleware-flow',
  };
}
