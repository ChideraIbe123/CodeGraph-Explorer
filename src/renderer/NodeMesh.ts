import * as THREE from 'three/webgpu';
import type { GraphData, GraphSelectionState } from '../graph/types';
import { clamp } from '../utils/helpers';

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const scale = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const color = new THREE.Color();

export class NodeMesh {
  private graphData: GraphData;

  private revealStartedAt = performance.now();

  public readonly mesh: THREE.InstancedMesh;

  public constructor(graphData: GraphData) {
    this.graphData = graphData;

    const geometry = new THREE.SphereGeometry(1, 18, 18);
    const material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#0d1528',
      metalness: 0.25,
      roughness: 0.18,
      transparent: true,
      opacity: 0.98,
    });

    this.mesh = new THREE.InstancedMesh(geometry, material, 6000);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  public setGraphData(graphData: GraphData): void {
    this.graphData = graphData;
    this.revealStartedAt = performance.now();
    this.mesh.count = Math.max(1, graphData.nodes.length);
  }

  public update(selectionState: GraphSelectionState, timeMs: number): void {
    for (let index = 0; index < this.graphData.nodes.length; index += 1) {
      const node = this.graphData.nodes[index];
      const isSelected = selectionState.selectedNodeIds.includes(node.id);
      const isHighlighted = selectionState.highlightedNodeIds.includes(node.id);
      const isHovered = selectionState.hoveredNodeId === node.id;
      const revealDelay = index * 8;
      const revealProgress = clamp((timeMs - this.revealStartedAt - revealDelay) / 950, 0, 1);
      const pulse = isSelected || isHovered ? 1 + Math.sin(timeMs * 0.01 + index) * 0.08 : 1;
      const emphasis = isSelected ? 1.45 : isHovered ? 1.25 : isHighlighted ? 1.18 : 1;
      const fadedScale = selectionState.faded && !isHighlighted && !isSelected ? 0.54 : 1;

      position.set(node.position[0], node.position[1], node.position[2]);
      scale.setScalar(node.size * revealProgress * pulse * emphasis * fadedScale);
      matrix.compose(position, quaternion, scale);
      this.mesh.setMatrixAt(index, matrix);

      const [red, green, blue] = node.color;
      color.setRGB(red, green, blue);

      if (isSelected) {
        color.multiplyScalar(0.88);
        color.lerp(new THREE.Color('#ffffff'), 0.42);
      } else if (isHovered) {
        color.multiplyScalar(0.92);
        color.lerp(new THREE.Color('#d7f1ff'), 0.28);
      } else if (selectionState.faded && !isHighlighted) {
        color.multiplyScalar(0.08);
      } else if (isHighlighted) {
        color.multiplyScalar(0.94);
        color.lerp(new THREE.Color('#ffffff'), 0.22);
      } else {
        color.multiplyScalar(0.9);
        color.offsetHSL(0, 0.05, -0.03);
      }

      this.mesh.setColorAt(index, color);
    }

    this.mesh.instanceColor!.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public getNodeIdFromInstance(instanceId: number): string | null {
    return this.graphData.nodes[instanceId]?.id ?? null;
  }

  public getWorldPosition(nodeId: string): THREE.Vector3 | null {
    const index = this.graphData.nodes.findIndex((node) => node.id === nodeId);

    if (index < 0) {
      return null;
    }

    const node = this.graphData.nodes[index];
    return new THREE.Vector3(node.position[0], node.position[1], node.position[2]);
  }
}
