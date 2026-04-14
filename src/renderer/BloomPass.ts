import * as THREE from 'three/webgpu';

export class BloomPassController {
  private readonly rings = new Map<string, THREE.Mesh>();

  private readonly scene: THREE.Scene;

  public constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public sync(nodeIds: string[], positions: Map<string, THREE.Vector3>, timeMs: number): void {
    const activeIds = new Set(nodeIds);

    for (const [nodeId, mesh] of this.rings.entries()) {
      if (!activeIds.has(nodeId)) {
        this.scene.remove(mesh);
        this.rings.delete(nodeId);
      }
    }

    for (const nodeId of nodeIds) {
      const worldPosition = positions.get(nodeId);

      if (!worldPosition) {
        continue;
      }

      let ring = this.rings.get(nodeId);

      if (!ring) {
        ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.3, 0.05, 12, 48),
          new THREE.MeshBasicMaterial({
            color: '#ffffff',
            transparent: true,
            opacity: 0.55,
          }),
        );
        this.scene.add(ring);
        this.rings.set(nodeId, ring);
      }

      ring.position.copy(worldPosition);
      ring.rotation.x = Math.PI / 2;
      const pulse = 0.9 + (Math.sin(timeMs * 0.005) + 1) * 0.15;
      ring.scale.setScalar(pulse);
    }
  }

  public dispose(): void {
    this.rings.forEach((mesh) => {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
    this.rings.clear();
  }
}
