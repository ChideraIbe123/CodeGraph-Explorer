import * as THREE from 'three/webgpu';
import type { GraphData, GraphSelectionState } from '../graph/types';

export class EdgeMesh {
  private graphData: GraphData;

  private readonly geometry: THREE.BufferGeometry;

  private readonly material: THREE.LineBasicMaterial;

  public readonly object: THREE.LineSegments;

  public constructor(graphData: GraphData) {
    this.graphData = graphData;
    this.geometry = new THREE.BufferGeometry();
    this.material = new THREE.LineBasicMaterial({
      transparent: true,
      opacity: 0.88,
      vertexColors: true,
    });
    this.material.linewidth = 2;
    this.object = new THREE.LineSegments(this.geometry, this.material);
    this.object.frustumCulled = false;
    this.rebuild();
  }

  public setGraphData(graphData: GraphData): void {
    this.graphData = graphData;
    this.rebuild();
  }

  public update(selectionState: GraphSelectionState, timeMs: number): void {
    const positions = this.geometry.getAttribute('position');
    const colors = this.geometry.getAttribute('color');
    const nodesById = new Map(this.graphData.nodes.map((node) => [node.id, node]));

    if (!positions || !colors) {
      return;
    }

    let vertexOffset = 0;

    for (const edge of this.graphData.edges) {
      const sourceNode = nodesById.get(edge.source);
      const targetNode = nodesById.get(edge.target);

      if (!sourceNode || !targetNode) {
        continue;
      }

      positions.setXYZ(vertexOffset, sourceNode.position[0], sourceNode.position[1], sourceNode.position[2]);
      positions.setXYZ(
        vertexOffset + 1,
        targetNode.position[0],
        targetNode.position[1],
        targetNode.position[2],
      );

      const selectedEdge = selectionState.selectedNodeIds.includes(edge.source) ||
        selectionState.selectedNodeIds.includes(edge.target);
      const active = selectionState.activePathNodeIds.includes(edge.source) &&
        selectionState.activePathNodeIds.includes(edge.target);
      const emphasized = selectionState.highlightedNodeIds.includes(edge.source) &&
        selectionState.highlightedNodeIds.includes(edge.target);
      const nearHighlighted = selectionState.highlightedNodeIds.includes(edge.source) ||
        selectionState.highlightedNodeIds.includes(edge.target);
      const faded = selectionState.faded && !active && !emphasized && !selectedEdge && !nearHighlighted;
      const pulse = active || selectedEdge
        ? 0.52 + (Math.sin(timeMs * 0.012 + vertexOffset) + 1) * 0.16
        : emphasized
          ? 0.18
          : 0.05;
      const edgeColor = active
        ? new THREE.Color('#ffffff')
        : selectedEdge
          ? new THREE.Color('#0f172a')
          : emphasized
            ? new THREE.Color('#2563eb')
            : nearHighlighted
              ? new THREE.Color('#5b8fd9')
              : new THREE.Color(faded ? '#d8e4f2' : '#7f9cc1');

      colors.setXYZ(vertexOffset, edgeColor.r + pulse, edgeColor.g + pulse, edgeColor.b + pulse);
      colors.setXYZ(vertexOffset + 1, edgeColor.r + pulse, edgeColor.g + pulse, edgeColor.b + pulse);
      vertexOffset += 2;
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;
  }

  private rebuild(): void {
    const positions = new Float32Array(Math.max(2, this.graphData.edges.length * 2 * 3));
    const colors = new Float32Array(Math.max(2, this.graphData.edges.length * 2 * 3));

    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.geometry.computeBoundingSphere();
  }
}
