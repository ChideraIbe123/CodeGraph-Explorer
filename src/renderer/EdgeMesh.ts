import * as THREE from 'three/webgpu';
import type { GraphData, GraphSelectionState } from '../graph/types';

const edgeMatrix = new THREE.Matrix4();
const edgeMidpoint = new THREE.Vector3();
const edgeDirection = new THREE.Vector3();
const edgeScale = new THREE.Vector3();
const edgeQuaternion = new THREE.Quaternion();
const edgeUp = new THREE.Vector3(0, 1, 0);
export class EdgeMesh {
  private graphData: GraphData;

  private readonly emphasisGeometry: THREE.CylinderGeometry;

  private readonly emphasisMaterial: THREE.MeshBasicMaterial;

  private readonly emphasisMesh: THREE.InstancedMesh;

  private readonly geometry: THREE.BufferGeometry;

  private readonly material: THREE.LineBasicMaterial;

  public readonly object: THREE.Group;

  public constructor(graphData: GraphData) {
    this.graphData = graphData;
    this.geometry = new THREE.BufferGeometry();
    this.material = new THREE.LineBasicMaterial({
      transparent: true,
      opacity: 0.88,
      vertexColors: true,
    });
    this.material.linewidth = 2;
    const lines = new THREE.LineSegments(this.geometry, this.material);
    lines.frustumCulled = false;

    this.emphasisGeometry = new THREE.CylinderGeometry(0.09, 0.09, 1, 10, 1, true);
    this.emphasisMaterial = new THREE.MeshBasicMaterial({
      color: '#2563eb',
      transparent: true,
      opacity: 0.92,
    });
    this.emphasisMesh = new THREE.InstancedMesh(
      this.emphasisGeometry,
      this.emphasisMaterial,
      Math.max(1, graphData.edges.length),
    );
    this.emphasisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.emphasisMesh.frustumCulled = false;

    this.object = new THREE.Group();
    this.object.add(lines, this.emphasisMesh);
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
    let emphasisIndex = 0;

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
      const edgeColor = active
        ? new THREE.Color('#1d4ed8')
        : selectedEdge
          ? new THREE.Color('#0f172a')
          : emphasized
            ? new THREE.Color('#2563eb')
            : nearHighlighted
              ? new THREE.Color('#0891b2')
              : new THREE.Color(faded ? '#e9eff8' : '#8aa6c9');
      const pulseBoost = active || selectedEdge
        ? 0.18 + (Math.sin(timeMs * 0.012 + vertexOffset) + 1) * 0.08
        : emphasized
          ? 0.08
          : nearHighlighted
            ? 0.04
            : 0;
      const fadedScale = faded ? 0.45 : 1;
      const red = Math.min(1, (edgeColor.r + pulseBoost) * fadedScale);
      const green = Math.min(1, (edgeColor.g + pulseBoost) * fadedScale);
      const blue = Math.min(1, (edgeColor.b + pulseBoost) * fadedScale);

      colors.setXYZ(vertexOffset, red, green, blue);
      colors.setXYZ(vertexOffset + 1, red, green, blue);

      if (active || selectedEdge || emphasized) {
        edgeDirection.set(
          targetNode.position[0] - sourceNode.position[0],
          targetNode.position[1] - sourceNode.position[1],
          targetNode.position[2] - sourceNode.position[2],
        );
        const length = edgeDirection.length();

        if (length > 0.0001) {
          edgeMidpoint.set(
            (sourceNode.position[0] + targetNode.position[0]) / 2,
            (sourceNode.position[1] + targetNode.position[1]) / 2,
            (sourceNode.position[2] + targetNode.position[2]) / 2,
          );
          edgeQuaternion.setFromUnitVectors(edgeUp, edgeDirection.normalize());
          edgeScale.set(
            active ? 1.7 : selectedEdge ? 1.45 : 1.2,
            length,
            active ? 1.7 : selectedEdge ? 1.45 : 1.2,
          );
          edgeMatrix.compose(edgeMidpoint, edgeQuaternion, edgeScale);
          this.emphasisMesh.setMatrixAt(emphasisIndex, edgeMatrix);

          edgeColor.set(active ? '#2563eb' : selectedEdge ? '#0f172a' : '#0891b2');
          this.emphasisMesh.setColorAt(emphasisIndex, edgeColor);
          emphasisIndex += 1;
        }
      }

      vertexOffset += 2;
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;
    this.emphasisMesh.count = emphasisIndex;
    this.emphasisMesh.instanceMatrix.needsUpdate = true;

    if (this.emphasisMesh.instanceColor) {
      this.emphasisMesh.instanceColor.needsUpdate = true;
    }
  }

  private rebuild(): void {
    const positions = new Float32Array(Math.max(2, this.graphData.edges.length * 2 * 3));
    const colors = new Float32Array(Math.max(2, this.graphData.edges.length * 2 * 3));

    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.geometry.computeBoundingSphere();
    this.emphasisMesh.count = 0;
  }
}
