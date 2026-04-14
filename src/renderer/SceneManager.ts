import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { GraphData, GraphSelectionState } from '../graph/types';
import { createForceLayout, type ForceLayoutController } from '../graph/ForceLayout';
import { createAnimationLoop, type AnimationLoopController } from './AnimationLoop';
import { BloomPassController } from './BloomPass';
import { EdgeMesh } from './EdgeMesh';
import { LabelRenderer } from './LabelRenderer';
import { NodeMesh } from './NodeMesh';
import { SelectionManager, type SelectionManagerCallbacks } from './SelectionManager';
import { lerp } from '../utils/helpers';

export interface SceneManagerOptions {
  container: HTMLElement;
  graphData: GraphData;
  onClear: SelectionManagerCallbacks['onClear'];
  onHover: SelectionManagerCallbacks['onHover'];
  onSelect: SelectionManagerCallbacks['onSelect'];
  onZoom: SelectionManagerCallbacks['onZoom'];
}

export class SceneManager {
  private readonly bloomController: BloomPassController;

  private readonly camera: THREE.PerspectiveCamera;

  private readonly container: HTMLElement;

  private readonly controls: OrbitControls;

  private readonly edgeMesh: EdgeMesh;

  private graphData: GraphData;

  private readonly layout: ForceLayoutController;

  private readonly labelRenderer: LabelRenderer;

  private readonly loop: AnimationLoopController;

  private readonly nodeMesh: NodeMesh;

  private readonly renderer: THREE.WebGPURenderer;

  private readonly scene: THREE.Scene;

  private selectionManager: SelectionManager | null = null;

  private selectionState: GraphSelectionState = {
    hoveredNodeId: null,
    selectedNodeIds: [],
    highlightedNodeIds: [],
    activePathNodeIds: [],
    faded: false,
  };

  public constructor(options: SceneManagerOptions) {
    this.container = options.container;
    this.graphData = options.graphData;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f6f8fc');
    this.scene.fog = new THREE.FogExp2('#eef3fb', 0.024);

    this.camera = new THREE.PerspectiveCamera(
      60,
      this.container.clientWidth / Math.max(1, this.container.clientHeight),
      0.1,
      500,
    );
    this.camera.position.set(0, 12, 28);

    this.renderer = new THREE.WebGPURenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      forceWebGL: !('gpu' in navigator),
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.domElement.className = 'absolute inset-0 h-full w-full';
    this.container.append(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxDistance = 120;
    this.controls.minDistance = 4;
    this.controls.screenSpacePanning = true;
    this.controls.zoomToCursor = true;

    this.addEnvironment();

    this.nodeMesh = new NodeMesh(this.graphData);
    this.edgeMesh = new EdgeMesh(this.graphData);
    this.scene.add(this.edgeMesh.object);
    this.scene.add(this.nodeMesh.mesh);

    this.labelRenderer = new LabelRenderer(this.camera, this.graphData);
    this.container.append(this.labelRenderer.element);

    this.bloomController = new BloomPassController(this.scene);
    this.layout = createForceLayout(this.graphData);
    this.loop = createAnimationLoop();

    this.layout.subscribe(({ graphData }) => {
      this.graphData = graphData;
    });

    this.loop.subscribe((timeMs) => {
      this.controls.update();
      this.nodeMesh.update(this.selectionState, timeMs);
      this.edgeMesh.update(this.selectionState, timeMs);
      this.labelRenderer.update(this.selectionState);

      const positions = new Map<string, THREE.Vector3>();

      for (const nodeId of this.selectionState.selectedNodeIds) {
        const worldPosition = this.nodeMesh.getWorldPosition(nodeId);

        if (worldPosition) {
          positions.set(nodeId, worldPosition);
        }
      }

      this.bloomController.sync(this.selectionState.selectedNodeIds, positions, timeMs);
      void this.renderer.render(this.scene, this.camera);
    });

    this.selectionManager = new SelectionManager(
      this.renderer.domElement,
      this.camera,
      this.nodeMesh,
      {
        onClear: options.onClear,
        onHover: options.onHover,
        onSelect: options.onSelect,
        onZoom: options.onZoom,
      },
    );

    window.addEventListener('resize', this.handleResize);
  }

  public async initialize(): Promise<void> {
    await this.renderer.init();
  }

  public dispose(): void {
    this.selectionManager?.dispose();
    this.loop.dispose();
    this.layout.dispose();
    this.bloomController.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    this.labelRenderer.element.remove();
    window.removeEventListener('resize', this.handleResize);
  }

  public getRendererModeLabel(): string {
    return 'gpu' in navigator ? 'WebGPU enabled' : 'WebGL fallback';
  }

  public focusNode(nodeId: string): void {
    const node = this.graphData.nodes.find((candidate) => candidate.id === nodeId);

    if (!node) {
      return;
    }

    const target = new THREE.Vector3(node.position[0], node.position[1], node.position[2]);
    const start = this.controls.target.clone();
    const startCamera = this.camera.position.clone();
    const destination = target.clone().add(new THREE.Vector3(5, 4, 7));
    const startedAt = performance.now();

    const animate = (timeMs: number): void => {
      const progress = Math.min(1, (timeMs - startedAt) / 700);
      const eased = 1 - Math.pow(1 - progress, 3);

      this.controls.target.set(
        lerp(start.x, target.x, eased),
        lerp(start.y, target.y, eased),
        lerp(start.z, target.z, eased),
      );
      this.camera.position.set(
        lerp(startCamera.x, destination.x, eased),
        lerp(startCamera.y, destination.y, eased),
        lerp(startCamera.z, destination.z, eased),
      );

      if (progress < 1) {
        window.requestAnimationFrame(animate);
      }
    };

    window.requestAnimationFrame(animate);
  }

  public setGraphData(graphData: GraphData): void {
    this.graphData = graphData;
    this.layout.setGraphData(graphData);
    this.nodeMesh.setGraphData(graphData);
    this.edgeMesh.setGraphData(graphData);
    this.labelRenderer.setGraphData(graphData);
  }

  public setSelection(selectionState: GraphSelectionState): void {
    this.selectionState = selectionState;
  }

  private readonly handleResize = (): void => {
    this.camera.aspect = this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
  };

  private addEnvironment(): void {
    const ambient = new THREE.AmbientLight('#ffffff', 1.1);
    const keyLight = new THREE.DirectionalLight('#d9e9ff', 1.45);
    keyLight.position.set(10, 12, 8);
    const fillLight = new THREE.PointLight('#7eb6ff', 24, 120);
    fillLight.position.set(-12, -4, -10);

    this.scene.add(ambient, keyLight, fillLight);

    const grid = new THREE.GridHelper(120, 60, '#cfe0f7', '#e5edf8');
    grid.position.y = -8;
    this.scene.add(grid);

    const starsGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(400 * 3);

    for (let index = 0; index < 400; index += 1) {
      starPositions[index * 3] = (Math.random() - 0.5) * 220;
      starPositions[index * 3 + 1] = (Math.random() - 0.5) * 120;
      starPositions[index * 3 + 2] = (Math.random() - 0.5) * 220;
    }

    starsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));

    const stars = new THREE.Points(
      starsGeometry,
      new THREE.PointsMaterial({
        color: '#95bdf3',
        size: 0.35,
        transparent: true,
        opacity: 0.28,
      }),
    );
    this.scene.add(stars);
  }
}
