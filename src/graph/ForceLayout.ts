import type { GraphData, GraphNode, LayoutTuning } from './types';
import { GRAPH_DEFAULTS } from '../utils/constants';
import { clamp } from '../utils/helpers';

export interface ForceLayoutSnapshot {
  alpha: number;
  graphData: GraphData;
  mode: 'webgpu' | 'webgl';
}

export interface ForceLayoutController {
  dispose: () => void;
  getSnapshot: () => ForceLayoutSnapshot;
  retune: (nextTuning: Partial<LayoutTuning>) => void;
  setGraphData: (graphData: GraphData) => void;
  subscribe: (listener: (snapshot: ForceLayoutSnapshot) => void) => () => void;
}

function applyRepulsion(
  sourceNode: GraphNode,
  targetNode: GraphNode,
  tuning: LayoutTuning,
  alpha: number,
): void {
  const dx = sourceNode.position[0] - targetNode.position[0];
  const dy = sourceNode.position[1] - targetNode.position[1];
  const dz = sourceNode.position[2] - targetNode.position[2];
  const distanceSquared = dx * dx + dy * dy + dz * dz + 0.01;
  const distance = Math.sqrt(distanceSquared);
  const force = (tuning.repulsionStrength * alpha) / distanceSquared;

  sourceNode.velocity[0] += (dx / distance) * force;
  sourceNode.velocity[1] += (dy / distance) * force;
  sourceNode.velocity[2] += (dz / distance) * force;
}

function applyAttraction(
  sourceNode: GraphNode,
  targetNode: GraphNode,
  weight: number,
  tuning: LayoutTuning,
  alpha: number,
): void {
  const dx = targetNode.position[0] - sourceNode.position[0];
  const dy = targetNode.position[1] - sourceNode.position[1];
  const dz = targetNode.position[2] - sourceNode.position[2];
  const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.0001;
  const restLength = 1.8 + 1.5 / Math.max(weight, 1);
  const stretch = distance - restLength;
  const force = stretch * tuning.attractionStrength * alpha;

  sourceNode.velocity[0] += (dx / distance) * force;
  sourceNode.velocity[1] += (dy / distance) * force;
  sourceNode.velocity[2] += (dz / distance) * force;

  targetNode.velocity[0] -= (dx / distance) * force * 0.35;
  targetNode.velocity[1] -= (dy / distance) * force * 0.35;
  targetNode.velocity[2] -= (dz / distance) * force * 0.35;
}

function integrateNode(node: GraphNode, tuning: LayoutTuning, alpha: number): void {
  node.velocity[0] += -node.position[0] * tuning.gravity * alpha;
  node.velocity[1] += -node.position[1] * tuning.gravity * alpha;
  node.velocity[2] += -node.position[2] * tuning.gravity * alpha;

  node.velocity[0] *= tuning.damping;
  node.velocity[1] *= tuning.damping;
  node.velocity[2] *= tuning.damping;

  node.velocity[0] = clamp(node.velocity[0], -GRAPH_DEFAULTS.maxVelocity, GRAPH_DEFAULTS.maxVelocity);
  node.velocity[1] = clamp(node.velocity[1], -GRAPH_DEFAULTS.maxVelocity, GRAPH_DEFAULTS.maxVelocity);
  node.velocity[2] = clamp(node.velocity[2], -GRAPH_DEFAULTS.maxVelocity, GRAPH_DEFAULTS.maxVelocity);

  node.position[0] += node.velocity[0];
  node.position[1] += node.velocity[1];
  node.position[2] += node.velocity[2];
}

export function createForceLayout(initialGraphData: GraphData): ForceLayoutController {
  let graphData = initialGraphData;
  let tuning: LayoutTuning = { ...GRAPH_DEFAULTS };
  let alpha = 1;
  let rafId = 0;
  const mode: 'webgpu' | 'webgl' = 'gpu' in navigator ? 'webgpu' : 'webgl';
  const listeners = new Set<(snapshot: ForceLayoutSnapshot) => void>();

  const tick = (): void => {
    if (graphData.nodes.length > 0) {
      const nodeCount = graphData.nodes.length;

      for (let sourceIndex = 0; sourceIndex < nodeCount; sourceIndex += 1) {
        const sourceNode = graphData.nodes[sourceIndex];

        for (
          let targetIndex = sourceIndex + 1;
          targetIndex < Math.min(nodeCount, sourceIndex + 42);
          targetIndex += 1
        ) {
          const targetNode = graphData.nodes[targetIndex];
          applyRepulsion(sourceNode, targetNode, tuning, alpha);
          applyRepulsion(targetNode, sourceNode, tuning, alpha);
        }
      }

      const nodesById = new Map(graphData.nodes.map((node) => [node.id, node]));

      for (const edge of graphData.edges) {
        const sourceNode = nodesById.get(edge.source);
        const targetNode = nodesById.get(edge.target);

        if (!sourceNode || !targetNode) {
          continue;
        }

        applyAttraction(sourceNode, targetNode, edge.weight, tuning, alpha);
      }

      for (const node of graphData.nodes) {
        integrateNode(node, tuning, alpha);
      }

      alpha = Math.max(0.04, alpha * 0.995);
    }

    const snapshot = {
      alpha,
      graphData,
      mode,
    } satisfies ForceLayoutSnapshot;

    listeners.forEach((listener) => listener(snapshot));
    rafId = window.requestAnimationFrame(tick);
  };

  rafId = window.requestAnimationFrame(tick);

  return {
    subscribe(listener): () => void {
      listeners.add(listener);
      listener({ alpha, graphData, mode });

      return (): void => {
        listeners.delete(listener);
      };
    },
    getSnapshot(): ForceLayoutSnapshot {
      return { alpha, graphData, mode };
    },
    setGraphData(nextGraphData): void {
      graphData = nextGraphData;
      alpha = 1;
    },
    retune(nextTuning): void {
      tuning = {
        ...tuning,
        ...nextTuning,
      };
      alpha = 1;
    },
    dispose(): void {
      window.cancelAnimationFrame(rafId);
      listeners.clear();
    },
  };
}
