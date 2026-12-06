import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface ModelSlotInfo {
  key: string;
  label: string;
  category: 'Hero' | 'Super Boss';
}

export interface ManifestModelConfig {
  url: string;
  colorMap?: string;
  normalMap?: string;
  roughnessMap?: string;
  textureMap?: Record<string, string>;
  emissiveColor?: string;
  emissiveIntensity?: number;
  metalness?: number;
  roughness?: number;
  rotationX?: number;
  rotationY?: number;
}

const DUMMY_TRANSPARENT_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const FLAT_NORMAL_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAANSURBVBhXY2ho+P8fAAaCAv+ce/dzAAAAAElFTkSuQmCC';

export const MODEL_SLOTS: ModelSlotInfo[] = [
  { key: 'sniper', label: 'Sniper', category: 'Hero' },
  { key: 'crystal_maiden', label: 'Crystal Maiden', category: 'Hero' },
  { key: 'sven', label: 'Sven', category: 'Hero' },
  { key: 'venomancer', label: 'Venomancer', category: 'Hero' },
  { key: 'lina', label: 'Lina', category: 'Hero' },
  { key: 'earthshaker', label: 'Earthshaker', category: 'Hero' },
  { key: 'drow_ranger', label: 'Drow Ranger', category: 'Hero' },
  { key: 'zeus', label: 'Zeus', category: 'Hero' },
  { key: 'terrorblade_boss', label: 'Terrorblade (Super Boss)', category: 'Super Boss' },
  { key: 'medusa_boss', label: 'Medusa (Super Boss)', category: 'Super Boss' },
  { key: 'void_boss', label: 'Faceless Void (Super Boss)', category: 'Super Boss' },
  { key: 'pudge_boss', label: 'Pudge (Super Boss)', category: 'Super Boss' },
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
  rotationX?: number;
  rotationY?: number;
}

class ModelLibrary {
  private gltfLoader = new GLTFLoader();
  private fbxLoader: FBXLoader;
  private textureLoader = new THREE.TextureLoader();
  private models = new Map<string, LoadedModelEntry>();
  private onChange: (() => void) | null = null;
  private initialized = false;

  constructor() {
    this.fbxLoader = new FBXLoader(this.createFbxManager());
  }

  private createFbxManager(textureMap?: Record<string, string>): THREE.LoadingManager {
    const normalizedMap = new Map<string, string>();
    if (textureMap) {
      for (const [k, v] of Object.entries(textureMap)) {
        normalizedMap.set(k.toLowerCase(), v);
      }
    }

    const manager = new THREE.LoadingManager();
    manager.setURLModifier((reqUrl) => {
      const baseName = (reqUrl.split(/[\\/]/).pop() ?? '').split('?')[0].toLowerCase();
      const mapped = normalizedMap.get(baseName);
      if (mapped) {
        return mapped;
      }
      if (baseName.endsWith('.tga')) {
        return baseName.includes('normal') ? FLAT_NORMAL_PNG : DUMMY_TRANSPARENT_PNG;
      }
      return reqUrl;
    });
    return manager;
  }

  public async init(onChange: () => void): Promise<void> {
    this.onChange = onChange;
    if (this.initialized) return;
    this.initialized = true;

    try {
      const res = await fetch('/models/manifest.json');
      if (!res.ok) return;
      const data = (await res.json()) as {
        models?: Record<string, string | ManifestModelConfig>;
      };
      if (!data.models) return;

      const entries = Object.entries(data.models);
      await Promise.all(
        entries.map(async ([key, rawCfg]) => {
          if (!rawCfg) return;
          const cfg: ManifestModelConfig =
            typeof rawCfg === 'string' ? { url: rawCfg } : rawCfg;
          if (!cfg.url) return;
          try {
            const loaded = await this.loadAsset(
              cfg.url,
              cfg.url.split('/').pop() ?? cfg.url,
              cfg
            );
            this.models.set(key, loaded);
          } catch (err) {
            console.warn(`Failed to load model "${key}" from ${cfg.url}:`, err);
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

  private async loadAsset(
    url: string,
    fileName: string,
    config?: ManifestModelConfig
  ): Promise<LoadedModelEntry> {
    const isFbx = fileName.toLowerCase().endsWith('.fbx') || url.toLowerCase().includes('.fbx');
    let scene: THREE.Group;
    let animations: THREE.AnimationClip[] = [];

    if (isFbx) {
      const loader = config?.textureMap
        ? new FBXLoader(this.createFbxManager(config.textureMap))
        : this.fbxLoader;
      const group = await loader.loadAsync(url);
      scene = group;
      animations = group.animations ?? [];
    } else {
      const gltf = await this.gltfLoader.loadAsync(url);
      scene = gltf.scene;
      animations = gltf.animations ?? [];
    }

    if (config && (config.colorMap || config.normalMap || config.roughnessMap)) {
      const [map, normalMap, roughnessMap] = await Promise.all([
        config.colorMap ? this.textureLoader.loadAsync(config.colorMap) : Promise.resolve(null),
        config.normalMap ? this.textureLoader.loadAsync(config.normalMap) : Promise.resolve(null),
        config.roughnessMap
          ? this.textureLoader.loadAsync(config.roughnessMap)
          : Promise.resolve(null),
      ]);

      if (map) {
        map.colorSpace = THREE.SRGBColorSpace;
      }

      const pbrMat = new THREE.MeshStandardMaterial({
        map: map ?? undefined,
        normalMap: normalMap ?? undefined,
        roughnessMap: roughnessMap ?? undefined,
        metalness: config.metalness ?? 0.3,
        roughness: config.roughness ?? 0.55,
        emissive: new THREE.Color(config.emissiveColor ?? '#000000'),
        emissiveIntensity: config.emissiveIntensity ?? 0,
        side: THREE.DoubleSide,
      });

      scene.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.material = pbrMat;
        }
      });
    } else if (isFbx && config?.textureMap) {
      const toPbr = (m: THREE.Material): THREE.Material => {
        const src = m as THREE.MeshPhongMaterial | THREE.MeshLambertMaterial;
        const oldMap = src.map ?? null;
        const oldNormal = 'normalMap' in src ? src.normalMap ?? null : null;
        if (oldMap) {
          oldMap.colorSpace = THREE.SRGBColorSpace;
        }
        return new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: oldMap ?? undefined,
          normalMap: oldNormal ?? undefined,
          roughness: config.roughness ?? 0.52,
          metalness: config.metalness ?? 0.22,
          emissive: new THREE.Color(config.emissiveColor ?? '#000000'),
          emissiveIntensity: config.emissiveIntensity ?? 0,
          side: THREE.DoubleSide,
        });
      };

      scene.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map(toPbr)
          : toPbr(mesh.material);
      });
    }

    return {
      scene,
      animations,
      fileName,
      rotationX: config?.rotationX,
      rotationY: config?.rotationY,
    };
  }

  public async loadFromFile(key: string, file: File): Promise<void> {
    const url = URL.createObjectURL(file);
    try {
      const loaded = await this.loadAsset(url, file.name);
      this.models.set(key, loaded);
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
    targetHeight: number,
    options?: { tintColor?: number; opacity?: number }
  ): { object: THREE.Object3D; mixer?: THREE.AnimationMixer } | null {
    const entry = this.models.get(key);
    if (!entry) return null;

    const cloned = SkeletonUtils.clone(entry.scene);
    const pivot = new THREE.Group();
    pivot.add(cloned);
    if (entry.rotationX) pivot.rotation.x = entry.rotationX;
    if (entry.rotationY) pivot.rotation.y = entry.rotationY;
    pivot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(pivot);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const height = Math.max(0.01, size.y);
    const scale = targetHeight / height;

    const wrapper = new THREE.Group();
    pivot.scale.setScalar(scale);
    pivot.position.set(
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale
    );

    const hasOverride =
      options?.tintColor !== undefined || options?.opacity !== undefined;

    cloned.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      if (hasOverride && mesh.material) {
        const cloneMat = (m: THREE.Material): THREE.Material => {
          const clonedM = m.clone();
          if (clonedM instanceof THREE.MeshStandardMaterial) {
            if (options?.tintColor !== undefined) {
              clonedM.color.lerp(new THREE.Color(options.tintColor), 0.55);
              clonedM.emissive.setHex(options.tintColor);
              clonedM.emissiveIntensity = Math.max(clonedM.emissiveIntensity, 0.55);
            }
            if (options?.opacity !== undefined && options.opacity < 1) {
              clonedM.transparent = true;
              clonedM.opacity = options.opacity;
            }
          }
          return clonedM;
        };
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map(cloneMat)
          : cloneMat(mesh.material);
      }
    });

    wrapper.add(pivot);

    let mixer: THREE.AnimationMixer | undefined;
    const validClips = entry.animations.filter(
      (c) => c.duration > 0.05 && c.tracks.length > 0
    );
    if (validClips.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      const action = mixer.clipAction(validClips[0]);
      action.play();
    }

    return { object: wrapper, mixer };
  }
}

export const modelLibrary = new ModelLibrary();
