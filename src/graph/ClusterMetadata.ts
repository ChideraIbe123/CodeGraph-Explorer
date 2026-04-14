import type { GraphData, GraphNodeKind } from './types';
import { pathBasename } from '../utils/helpers';

export interface ClusterMetadata {
  clusterId: number;
  count: number;
  dominantKind: GraphNodeKind;
  label: string;
  scope: string;
}

const GENERIC_ROOT_SEGMENTS = new Set([
  'src',
  'app',
  'apps',
  'backend',
  'client',
  'frontend',
  'lib',
  'libs',
  'packages',
  'server',
  'web',
]);

function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '');
}

function formatLabelPart(value: string): string {
  return value
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getDirectoryCandidate(filePath: string): string | null {
  const segments = filePath.split('/').filter(Boolean);
  const directorySegments = segments.slice(0, -1).filter((segment) =>
    !GENERIC_ROOT_SEGMENTS.has(segment.toLowerCase()),
  );

  return directorySegments[0] ?? null;
}

function getDominantEntry(values: string[]): { count: number; value: string } | null {
  const counts = new Map<string, number>();

  values.forEach((value) => {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  });

  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([value, count]) => ({ value, count }))[0] ?? null;
}

function getDominantKind(kinds: GraphNodeKind[]): GraphNodeKind {
  const defaultKind: GraphNodeKind = 'module';
  const dominant = getDominantEntry(kinds);

  return (dominant?.value as GraphNodeKind | undefined) ?? defaultKind;
}

export function getClusterMetadata(graphData: GraphData): ClusterMetadata[] {
  const groupedNodes = new Map<number, typeof graphData.nodes>();

  graphData.nodes.forEach((node) => {
    const clusterNodes = groupedNodes.get(node.clusterId) ?? [];
    clusterNodes.push(node);
    groupedNodes.set(node.clusterId, clusterNodes);
  });

  return [...groupedNodes.entries()]
    .map(([clusterId, nodes]) => {
      const directory = getDominantEntry(
        nodes
          .map((node) => getDirectoryCandidate(node.filePath))
          .filter((candidate): candidate is string => Boolean(candidate)),
      );
      const file = getDominantEntry(nodes.map((node) => pathBasename(node.filePath)));
      const dominantKind = getDominantKind(nodes.map((node) => node.kind));

      let label = `Cluster ${clusterId + 1}`;
      let scope = `${nodes.length} nodes`;

      if (directory && directory.count >= Math.max(2, Math.ceil(nodes.length * 0.35))) {
        label = formatLabelPart(directory.value);
        scope = `Mostly ${directory.value}`;
      } else if (file) {
        label = formatLabelPart(stripExtension(file.value));
        scope = `Centered on ${file.value}`;
      } else if (nodes[0]) {
        label = formatLabelPart(nodes[0].name);
        scope = `Centered on ${pathBasename(nodes[0].filePath)}`;
      }

      return {
        clusterId,
        count: nodes.length,
        dominantKind,
        label,
        scope,
      };
    })
    .sort((left, right) => right.count - left.count);
}

export function getClusterMetadataById(graphData: GraphData): Map<number, ClusterMetadata> {
  return new Map(getClusterMetadata(graphData).map((entry) => [entry.clusterId, entry]));
}
