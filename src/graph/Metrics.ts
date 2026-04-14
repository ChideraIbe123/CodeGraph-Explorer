import type { GraphData, GraphNode, SymbolReference } from './types';
import { clamp } from '../utils/helpers';

const COMPLEXITY_PATTERN =
  /\b(if|else if|for|while|switch|case|catch|&&|\|\||\?\s*[^:]+\s*:)\b/g;

export function estimateCyclomaticComplexity(sourceSnippet: string): number {
  const matches = sourceSnippet.match(COMPLEXITY_PATTERN);
  return 1 + (matches?.length ?? 0);
}

export function createSizedNode(reference: SymbolReference): GraphNode {
  const complexity = estimateCyclomaticComplexity(reference.sourceSnippet);

  return {
    ...reference,
    position: [
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 18,
    ],
    velocity: [0, 0, 0],
    complexity,
    fanIn: 0,
    fanOut: 0,
    clusterId: 0,
    color: [1, 1, 1],
    size: clamp(0.35 + complexity * 0.09, 0.35, 2.8),
    selected: false,
    highlighted: false,
  };
}

export function applyGraphMetrics(graphData: GraphData): GraphData {
  const fanInMap = new Map<string, number>();
  const fanOutMap = new Map<string, number>();

  for (const edge of graphData.edges) {
    fanOutMap.set(edge.source, (fanOutMap.get(edge.source) ?? 0) + 1);
    fanInMap.set(edge.target, (fanInMap.get(edge.target) ?? 0) + 1);
  }

  graphData.nodes = graphData.nodes.map((node) => {
    const complexity = estimateCyclomaticComplexity(node.sourceSnippet);

    return {
      ...node,
      complexity,
      fanIn: fanInMap.get(node.id) ?? 0,
      fanOut: fanOutMap.get(node.id) ?? 0,
      size: clamp(0.35 + complexity * 0.09 + (fanInMap.get(node.id) ?? 0) * 0.015, 0.35, 3),
    };
  });

  return graphData;
}

export function getGraphStats(graphData: GraphData): {
  averageComplexity: number;
  edgeCount: number;
  nodeCount: number;
  topComplexNodes: GraphNode[];
} {
  const totalComplexity = graphData.nodes.reduce((sum, node) => sum + node.complexity, 0);

  return {
    nodeCount: graphData.nodes.length,
    edgeCount: graphData.edges.length,
    averageComplexity:
      graphData.nodes.length === 0 ? 0 : totalComplexity / graphData.nodes.length,
    topComplexNodes: [...graphData.nodes]
      .sort((left, right) => right.complexity - left.complexity)
      .slice(0, 10),
  };
}
