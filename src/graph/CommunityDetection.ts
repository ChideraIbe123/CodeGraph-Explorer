import type { GraphData } from './types';
import { CLUSTER_PALETTE } from '../utils/constants';
import { rgbTupleFromHex } from '../utils/helpers';

interface CommunityState {
  communityId: number;
  nodeId: string;
}

export function assignCommunities(graphData: GraphData): GraphData {
  const adjacency = new Map<string, Map<string, number>>();
  const communityByNodeId = new Map<string, number>();
  const degreeByNodeId = new Map<string, number>();

  for (const node of graphData.nodes) {
    adjacency.set(node.id, new Map());
    communityByNodeId.set(node.id, communityByNodeId.size);
    degreeByNodeId.set(node.id, 0);
  }

  for (const edge of graphData.edges) {
    const sourceMap = adjacency.get(edge.source);
    const targetMap = adjacency.get(edge.target);

    if (!sourceMap || !targetMap) {
      continue;
    }

    sourceMap.set(edge.target, (sourceMap.get(edge.target) ?? 0) + edge.weight);
    targetMap.set(edge.source, (targetMap.get(edge.source) ?? 0) + edge.weight);
    degreeByNodeId.set(edge.source, (degreeByNodeId.get(edge.source) ?? 0) + edge.weight);
    degreeByNodeId.set(edge.target, (degreeByNodeId.get(edge.target) ?? 0) + edge.weight);
  }

  const totalWeight = Math.max(
    1,
    graphData.edges.reduce((sum, edge) => sum + edge.weight, 0),
  );

  for (let pass = 0; pass < 6; pass += 1) {
    let changed = false;

    for (const node of graphData.nodes) {
      const currentCommunity = communityByNodeId.get(node.id) ?? 0;
      const neighborCommunities = new Map<number, number>();
      const neighbors = adjacency.get(node.id);

      if (!neighbors) {
        continue;
      }

      neighbors.forEach((weight, neighborId) => {
        const neighborCommunity = communityByNodeId.get(neighborId) ?? currentCommunity;
        neighborCommunities.set(
          neighborCommunity,
          (neighborCommunities.get(neighborCommunity) ?? 0) + weight,
        );
      });

      let bestCommunity = currentCommunity;
      let bestGain = Number.NEGATIVE_INFINITY;

      neighborCommunities.forEach((internalWeight, candidateCommunity) => {
        const communityDegree = Array.from(communityByNodeId.entries()).reduce(
          (sum, [candidateNodeId, communityId]) =>
            communityId === candidateCommunity ? sum + (degreeByNodeId.get(candidateNodeId) ?? 0) : sum,
          0,
        );

        const nodeDegree = degreeByNodeId.get(node.id) ?? 0;
        const gain = internalWeight - (nodeDegree * communityDegree) / (2 * totalWeight);

        if (gain > bestGain) {
          bestGain = gain;
          bestCommunity = candidateCommunity;
        }
      });

      if (bestCommunity !== currentCommunity) {
        communityByNodeId.set(node.id, bestCommunity);
        changed = true;
      }
    }

    if (!changed) {
      break;
    }
  }

  const communityIds = new Map<number, number>();
  let clusterIndex = 0;

  graphData.nodes = graphData.nodes.map((node) => {
    const rawCommunity = communityByNodeId.get(node.id) ?? 0;

    if (!communityIds.has(rawCommunity)) {
      communityIds.set(rawCommunity, clusterIndex);
      clusterIndex += 1;
    }

    const normalizedClusterId = communityIds.get(rawCommunity) ?? 0;
    const color = rgbTupleFromHex(CLUSTER_PALETTE[normalizedClusterId % CLUSTER_PALETTE.length]);

    return {
      ...node,
      clusterId: normalizedClusterId,
      color,
    };
  });

  return graphData;
}

export function getClusterSummary(graphData: GraphData): CommunityState[] {
  return graphData.nodes.map((node) => ({
    nodeId: node.id,
    communityId: node.clusterId,
  }));
}
