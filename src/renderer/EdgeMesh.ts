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
      opacity: 0.34,
      vertexColors: true,
    });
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

      const active = selectionState.activePathNodeIds.includes(edge.source) &&
        selectionState.activePathNodeIds.includes(edge.target);
      const emphasized = selectionState.highlightedNodeIds.includes(edge.source) ||
        selectionState.highlightedNodeIds.includes(edge.target);
      const faded = selectionState.faded && !active && !emphasized;
      const pulse = active ? 0.6 + (Math.sin(timeMs * 0.012 + vertexOffset) + 1) * 0.2 : 0.25;
      const edgeColor = active
        ? new THREE.Color('#ffffff')
        : emphasized
          ? new THREE.Color('#74b8ff')
          : new THREE.Color(faded ? '#111823' : '#2d4668');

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
