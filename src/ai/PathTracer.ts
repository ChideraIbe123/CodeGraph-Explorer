import type { GraphData } from '../graph/types';

export function traceShortestPath(graphData: GraphData, startNodeId: string, endNodeId: string): string[] {
  if (startNodeId === endNodeId) {
    return [startNodeId];
  }

  const queue = [startNodeId];
  const visited = new Set<string>([startNodeId]);
  const previous = new Map<string, string | null>([[startNodeId, null]]);
  const adjacency = new Map<string, string[]>();

  for (const edge of graphData.edges) {
    const sourceNeighbors = adjacency.get(edge.source) ?? [];
    sourceNeighbors.push(edge.target);
    adjacency.set(edge.source, sourceNeighbors);

    const targetNeighbors = adjacency.get(edge.target) ?? [];
    targetNeighbors.push(edge.source);
    adjacency.set(edge.target, targetNeighbors);
  }

  while (queue.length > 0) {
    const nodeId = queue.shift();

    if (!nodeId) {
      continue;
    }

    const neighbors = adjacency.get(nodeId) ?? [];

    for (const neighborId of neighbors) {
      if (visited.has(neighborId)) {
        continue;
      }

      visited.add(neighborId);
      previous.set(neighborId, nodeId);

      if (neighborId === endNodeId) {
        const path: string[] = [endNodeId];
        let current: string | null = endNodeId;

        while (current) {
          current = previous.get(current) ?? null;

          if (current) {
            path.unshift(current);
          }
        }

        return path;
      }

      queue.push(neighborId);
    }
  }

  return [];
}
