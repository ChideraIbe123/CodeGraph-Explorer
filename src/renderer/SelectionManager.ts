import * as THREE from 'three/webgpu';
import { throttle } from '../utils/helpers';
import type { NodeMesh } from './NodeMesh';

export interface SelectionManagerCallbacks {
  onClear: () => void;
  onHover: (nodeId: string | null) => void;
  onSelect: (nodeId: string, additive: boolean) => void;
  onZoom: (nodeId: string) => void;
}

export class SelectionManager {
  private readonly callbacks: SelectionManagerCallbacks;

  private readonly camera: THREE.PerspectiveCamera;

  private readonly canvas: HTMLCanvasElement;

  private readonly nodeMesh: NodeMesh;

  private readonly raycaster = new THREE.Raycaster();

  private readonly pointer = new THREE.Vector2();

  private readonly unsubscribe: Array<() => void> = [];

  public constructor(
    canvas: HTMLCanvasElement,
    camera: THREE.PerspectiveCamera,
    nodeMesh: NodeMesh,
    callbacks: SelectionManagerCallbacks,
  ) {
    this.canvas = canvas;
    this.camera = camera;
    this.nodeMesh = nodeMesh;
    this.callbacks = callbacks;

    const onPointerMove = throttle((event: PointerEvent) => {
      const nodeId = this.pickNodeId(event);
      this.callbacks.onHover(nodeId);
    }, 16);

    const onClick = (event: MouseEvent): void => {
      const nodeId = this.pickNodeId(event);

      if (nodeId) {
        this.callbacks.onSelect(nodeId, event.shiftKey);
        return;
      }

      this.callbacks.onClear();
    };

    const onDoubleClick = (event: MouseEvent): void => {
      const nodeId = this.pickNodeId(event);

      if (nodeId) {
        this.callbacks.onZoom(nodeId);
      }
    };

    this.canvas.addEventListener('pointermove', onPointerMove);
    this.canvas.addEventListener('click', onClick);
    this.canvas.addEventListener('dblclick', onDoubleClick);

    this.unsubscribe.push(() => this.canvas.removeEventListener('pointermove', onPointerMove));
    this.unsubscribe.push(() => this.canvas.removeEventListener('click', onClick));
    this.unsubscribe.push(() => this.canvas.removeEventListener('dblclick', onDoubleClick));
  }

  public dispose(): void {
    this.unsubscribe.forEach((cleanup) => cleanup());
  }

  private pickNodeId(event: MouseEvent | PointerEvent): string | null {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const intersections = this.raycaster.intersectObject(this.nodeMesh.mesh);
    const instanceId = intersections[0]?.instanceId;

    if (typeof instanceId !== 'number') {
      return null;
    }

    return this.nodeMesh.getNodeIdFromInstance(instanceId);
  }
}
