import { copyFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const source = './node_modules/web-tree-sitter/tree-sitter.wasm';
const targetDir = './public/wasm';
const target = `${targetDir}/tree-sitter.wasm`;

async function main() {
  await mkdir(targetDir, { recursive: true });

  if (!existsSync(source)) {
    return;
  }

  await copyFile(source, target);
}

await main();
