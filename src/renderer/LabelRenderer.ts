import * as THREE from 'three/webgpu';
import type { GraphData, GraphSelectionState } from '../graph/types';
import { createElement } from '../utils/helpers';
import { NODE_KIND_LABELS } from '../utils/constants';

export class LabelRenderer {
  private readonly camera: THREE.PerspectiveCamera;

  private graphData: GraphData;

  private readonly labels = new Map<string, HTMLDivElement>();

  public readonly element: HTMLDivElement;

  public constructor(camera: THREE.PerspectiveCamera, graphData: GraphData) {
    this.camera = camera;
    this.graphData = graphData;
    this.element = createElement(
      'div',
      'pointer-events-none absolute inset-0 overflow-hidden',
    );
  }

  public setGraphData(graphData: GraphData): void {
    this.graphData = graphData;
    this.labels.forEach((element) => element.remove());
    this.labels.clear();
  }

  public update(selectionState: GraphSelectionState): void {
    const priorityNodes = new Set<string>([
      ...selectionState.selectedNodeIds,
      ...selectionState.highlightedNodeIds.slice(0, 8),
    ]);

    if (selectionState.hoveredNodeId) {
      priorityNodes.add(selectionState.hoveredNodeId);
    }

    const topComplexNodes = [...this.graphData.nodes]
      .sort((left, right) => right.complexity - left.complexity)
      .slice(0, 6);

    topComplexNodes.forEach((node) => priorityNodes.add(node.id));

    for (const node of this.graphData.nodes) {
      const shouldRender = priorityNodes.has(node.id);
      const existingLabel = this.labels.get(node.id);

      if (!shouldRender) {
        existingLabel?.remove();
        this.labels.delete(node.id);
        continue;
      }

      const label = existingLabel ?? createElement(
        'div',
        'absolute rounded-2xl border border-white/10 bg-black/55 px-3 py-2 text-left text-[11px] text-white shadow-2xl backdrop-blur-md transition-opacity duration-150',
      );

      label.innerHTML = `
        <div class="font-semibold tracking-wide">${node.name}</div>
        <div class="mt-1 text-[10px] uppercase tracking-[0.22em] text-sky-200/80">${NODE_KIND_LABELS[node.kind]}</div>
        <div class="mt-1 max-w-[220px] truncate text-[10px] text-white/55">${node.filePath}</div>
      `;

      if (!existingLabel) {
        this.labels.set(node.id, label);
        this.element.append(label);
      }

      const vector = new THREE.Vector3(node.position[0], node.position[1], node.position[2]).project(this.camera);
      const visible = vector.z < 1;

      label.style.opacity = visible ? '1' : '0';
      label.style.transform = `translate(${((vector.x + 1) * 0.5) * window.innerWidth}px, ${((-vector.y + 1) * 0.5) * window.innerHeight}px) translate(-50%, -125%)`;
    }
  }
}
