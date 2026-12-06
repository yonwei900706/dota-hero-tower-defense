import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface ModelSlotInfo {
  key: string;
  label: string;
  category: 'Hero' | 'Super Boss';
}

export const MODEL_SLOTS: ModelSlotInfo[] = [
  { key: 'sniper', label: 'Sniper', category: 'Hero' },
  { key: 'crystal_maiden', label: 'Crystal Maiden', category: 'Hero' },
  { key: 'sven', label: 'Sven', category: 'Hero' },
  { key: 'venomancer', label: 'Venomancer', category: 'Hero' },
  { key: 'lina', label: 'Lina', category: 'Hero' },
  { key: 'earthshaker', label: 'Earthshaker', category: 'Hero' },
  { key: 'drow_ranger', label: 'Drow Ranger', category: 'Hero' },
  { key: 'zeus', label: 'Zeus', category: 'Hero' },
  { key: 'pudge_boss', label: 'Pudge (Super Boss)', category: 'Super Boss' },
  { key: 'medusa_boss', label: 'Medusa (Super Boss)', category: 'Super Boss' },
  { key: 'void_boss', label: 'Faceless Void (Super Boss)', category: 'Super Boss' },
  { key: 'terrorblade_boss', label: 'Terrorblade (Super Boss)', category: 'Super Boss' },
  { key: 'pa_boss', label: 'Phantom Assassin (Super Boss)', category: 'Super Boss' },
  { key: 'juggernaut_boss', label: 'Juggernaut (Super Boss)', category: 'Super Boss' },
  { key: 'techies_boss', label: 'Techies (Super Boss)', category: 'Super Boss' },
  { key: 'invoker_boss', label: 'Invoker (Super Boss)', category: 'Super Boss' },
  { key: 'roshan', label: 'Roshan (Final / Super Boss)', category: 'Super Boss' },
];

interface LoadedModelEntry {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  fileName: string;
}

class ModelLibrary {
  private loader = new GLTFLoader();
  private models = new Map<string, LoadedModelEntry>();
  private onChange: (() => void) | null = null;
  private initialized = false;

  public async init(onChange: () => void): Promise<void> {
    this.onChange = onChange;
    if (this.initialized) return;
    this.initialized = true;

    try {
      const res = await fetch('/models/manifest.json');
      if (!res.ok) return;
      const data = (await res.json()) as { models?: Record<string, string> };
      if (!data.models) return;

      const entries = Object.entries(data.models);
      await Promise.all(
        entries.map(async ([key, url]) => {
          if (!url) return;
          try {
            const gltf = await this.loader.loadAsync(url);
            this.models.set(key, {
              scene: gltf.scene,
              animations: gltf.animations ?? [],
              fileName: url.split('/').pop() ?? url,
            });
          } catch {
            // Gracefully fall back to built-in 3D model
          }
        })
      );
      if (this.models.size > 0) {
        this.onChange?.();
      }
    } catch {
      // No manifest or network issue -> built-in 3D models active
    }
  }

  public async loadFromFile(key: string, file: File): Promise<void> {
    const url = URL.createObjectURL(file);
    try {
      const gltf = await this.loader.loadAsync(url);
      this.models.set(key, {
        scene: gltf.scene,
        animations: gltf.animations ?? [],
        fileName: file.name,
      });
      this.onChange?.();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  public clearModel(key: string): void {
    if (this.models.delete(key)) {
      this.onChange?.();
    }
  }

  public getLoadedFileName(key: string): string | null {
    return this.models.get(key)?.fileName ?? null;
  }

  public getLoadedEntries(): { key: string; fileName: string }[] {
    return Array.from(this.models.entries()).map(([key, v]) => ({
      key,
      fileName: v.fileName,
    }));
  }

  public cloneNormalized(
    key: string,
    targetHeight: number
  ): { object: THREE.Object3D; mixer?: THREE.AnimationMixer } | null {
    const entry = this.models.get(key);
    if (!entry) return null;

    const cloned = SkeletonUtils.clone(entry.scene);
    cloned.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const height = Math.max(0.01, size.y);
    const scale = targetHeight / height;

    const wrapper = new THREE.Group();
    cloned.scale.multiplyScalar(scale);
    cloned.position.set(
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale
    );
    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    wrapper.add(cloned);

    let mixer: THREE.AnimationMixer | undefined;
    if (entry.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      const action = mixer.clipAction(entry.animations[0]);
      action.play();
    }

    return { object: wrapper, mixer };
  }
}

export const modelLibrary = new ModelLibrary();
