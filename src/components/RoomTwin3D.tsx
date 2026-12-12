import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import type { AppPhase, HazardCategory, HazardSeverity } from '../types';

export type TwinCategoryState = HazardSeverity | 'safe';

interface RoomTwin3DProps {
  phase: AppPhase;
  categoryStates: Partial<Record<HazardCategory, TwinCategoryState>>;
  categoryLabels: Record<HazardCategory, string>;
  scanningLabel: string;
  twinLabel: string;
  twinHint: string;
  compact: boolean;
}

const COLOR_HIGH = new THREE.Color('#C2410C');
const COLOR_MEDIUM = new THREE.Color('#B7791F');
const COLOR_SAFE = new THREE.Color('#2F7D46');
const _tmpColor = new THREE.Color();

const TRACKED_CATEGORIES: HazardCategory[] = [
  'floor',
  'lighting',
  'support',
  'furniture',
  'clutter',
  'wet',
];

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

export default function RoomTwin3D({
  phase,
  categoryStates,
  categoryLabels,
  scanningLabel,
  twinLabel,
  twinHint,
  compact,
}: RoomTwin3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [webglSupported, setWebglSupported] = useState(true);

  const phaseRef = useRef<AppPhase>(phase);
  const categoryStatesRef =
    useRef<Partial<Record<HazardCategory, TwinCategoryState>>>(categoryStates);

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const scanPlaneRef = useRef<THREE.Mesh | null>(null);
  const scanTweenRef = useRef<gsap.core.Tween | null>(null);
  const reducedMotionRef = useRef<boolean>(false);

  useEffect(() => {
    phaseRef.current = phase;
    categoryStatesRef.current = categoryStates;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    reducedMotionRef.current = reducedMotion;

    const cam = cameraRef.current;
    if (cam) {
      const targetPos =
        phase === 'results'
          ? { x: 5.85, y: 4.95, z: 5.85 }
          : { x: 5.5, y: 4.75, z: 5.5 };
      const lookTargetY = phase === 'results' ? 0.78 : 0.72;
      if (reducedMotion) {
        cam.position.set(targetPos.x, targetPos.y, targetPos.z);
        cam.lookAt(0, lookTargetY, 0);
      } else {
        gsap.to(cam.position, {
          x: targetPos.x,
          y: targetPos.y,
          z: targetPos.z,
          duration: 0.9,
          ease: 'power2.out',
          onUpdate: () => cam.lookAt(0, lookTargetY, 0),
        });
      }
    }

    const scanPlane = scanPlaneRef.current;
    if (scanPlane) {
      if (scanTweenRef.current) {
        scanTweenRef.current.kill();
        scanTweenRef.current = null;
      }
      if (phase === 'scanning') {
        scanPlane.visible = true;
        if (reducedMotion) {
          scanPlane.position.z = 0;
        } else {
          scanPlane.position.z = -1.75;
          scanTweenRef.current = gsap.to(scanPlane.position, {
            z: 1.75,
            duration: 1.3,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
        }
      } else {
        scanPlane.visible = false;
      }
    }
  }, [phase, categoryStates]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    const outer = containerRef.current;
    if (!mount || !outer) return;

    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      setWebglSupported(false);
      return;
    }

    const reducedMotion =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    reducedMotionRef.current = reducedMotion;

    const width = Math.max(280, mount.clientWidth || 560);
    const height = Math.max(160, mount.clientHeight || 280);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('data-testid', 'room-twin-canvas');
    renderer.domElement.setAttribute('aria-hidden', 'true');

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(33, width / height, 0.1, 50);
    camera.position.set(5.5, 4.75, 5.5);
    camera.lookAt(0, 0.72, 0);
    cameraRef.current = camera;

    // Warm sunlit architectural maquette lighting against deep graphite backdrop
    const hemi = new THREE.HemisphereLight(0xfff6e9, 0x5c5347, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffeed4, 1.55);
    keyLight.position.set(4.5, 7.5, 3.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -3.2;
      keyLight.shadow.camera.right = 3.2;
      keyLight.shadow.camera.top = 3.2;
      keyLight.shadow.camera.bottom = -3.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xcbe0eb, 0.5);
    rimLight.position.set(-4.2, 3.2, -3.2);
    scene.add(rimLight);

    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposableGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposableMats.push(m);
      return m;
    };

    // Subtle grounding shadow on the dark diorama floor
    const contactPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(4.3, 4.3)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x0f1113,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
        }),
      ),
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = -0.14;
    roomGroup.add(contactPlane);

    // 1. Floor platform (warm honey oak)
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd5b892,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );
    const floorMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.6, 0.18, 3.6)),
      floorMat,
    );
    floorMesh.position.y = -0.09;
    floorMesh.receiveShadow = true;
    roomGroup.add(floorMesh);

    // 2. Two Walls (warm off-white plaster) + baseboards + window pane detail
    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xefe7d8,
        roughness: 0.88,
        metalness: 0.0,
      }),
    );
    const trimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbf8f1,
        roughness: 0.6,
        metalness: 0.05,
      }),
    );

    const backWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.6, 2.25, 0.14)),
      wallMat,
    );
    backWall.position.set(0, 1.125, -1.73);
    backWall.receiveShadow = true;
    roomGroup.add(backWall);

    const backBaseboard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.6, 0.14, 0.16)),
      trimMat,
    );
    backBaseboard.position.set(0, 0.07, -1.72);
    roomGroup.add(backBaseboard);

    // Architectural window recess on back wall
    const windowFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.1, 0.95, 0.04)),
      trimMat,
    );
    windowFrame.position.set(0.65, 1.32, -1.65);
    roomGroup.add(windowFrame);

    const windowGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb7d4e0,
        roughness: 0.25,
        metalness: 0.1,
        emissive: 0xffe4b5,
        emissiveIntensity: 0.15,
      }),
    );
    const windowGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.96, 0.8, 0.05)),
      windowGlassMat,
    );
    windowGlass.position.set(0.65, 1.32, -1.645);
    roomGroup.add(windowGlass);

    const leftWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 2.25, 3.46)),
      wallMat,
    );
    leftWall.position.set(-1.73, 1.125, 0.07);
    leftWall.receiveShadow = true;
    roomGroup.add(leftWall);

    const leftBaseboard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.14, 3.46)),
      trimMat,
    );
    leftBaseboard.position.set(-1.72, 0.07, 0.07);
    roomGroup.add(leftBaseboard);

    // Category material registry
    interface CategoryEntry {
      materials: THREE.MeshStandardMaterial[];
      baseColors: THREE.Color[];
    }
    const categoryRegistry = new Map<HazardCategory, CategoryEntry>();

    const registerCategoryMesh = (
      category: HazardCategory,
      mat: THREE.MeshStandardMaterial,
    ) => {
      const existing = categoryRegistry.get(category) ?? {
        materials: [],
        baseColors: [],
      };
      existing.materials.push(mat);
      existing.baseColors.push(mat.color.clone());
      categoryRegistry.set(category, existing);
    };

    // 3. Rug ("floor" category)
    const rugGroup = new THREE.Group();
    const rugMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb45b40,
        roughness: 0.9,
        metalness: 0.0,
      }),
    );
    const rugTrimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe3cba6,
        roughness: 0.85,
        metalness: 0.0,
      }),
    );
    const rugBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.55, 0.032, 1.15)),
      rugMat,
    );
    rugBase.position.set(0.1, 0.025, 0.25);
    rugBase.receiveShadow = true;
    rugBase.castShadow = true;
    rugGroup.add(rugBase);

    const rugBorder = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.64, 0.02, 1.24)),
      rugTrimMat,
    );
    rugBorder.position.set(0.1, 0.02, 0.25);
    rugGroup.add(rugBorder);

    const rugCurl = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.22)),
      rugMat,
    );
    rugCurl.position.set(0.77, 0.05, 0.72);
    rugCurl.rotation.z = 0.26;
    rugGroup.add(rugCurl);

    roomGroup.add(rugGroup);
    registerCategoryMesh('floor', rugMat);

    // 4. Floor Lamp ("lighting" category)
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-1.18, 0, -1.15);
    const lampMetalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x373c42,
        roughness: 0.38,
        metalness: 0.72,
      }),
    );
    const lampShadeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbf2dd,
        roughness: 0.65,
        metalness: 0.04,
        emissive: 0xffd082,
        emissiveIntensity: 0.35,
      }),
    );
    const lampBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 16)),
      lampMetalMat,
    );
    lampBase.position.y = 0.025;
    lampBase.castShadow = true;
    lampGroup.add(lampBase);

    const lampPole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.03, 0.035, 1.45, 12)),
      lampMetalMat,
    );
    lampPole.position.y = 0.75;
    lampPole.castShadow = true;
    lampGroup.add(lampPole);

    const lampShade = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.17, 0.28, 0.34, 16)),
      lampShadeMat,
    );
    lampShade.position.y = 1.54;
    lampShade.castShadow = true;
    lampGroup.add(lampShade);

    const lampBulb = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.075, 12, 10)),
      lampShadeMat,
    );
    lampBulb.position.y = 1.44;
    lampGroup.add(lampBulb);

    roomGroup.add(lampGroup);
    registerCategoryMesh('lighting', lampShadeMat);

    // 5. Chair ("furniture" category)
    const chairGroup = new THREE.Group();
    chairGroup.position.set(0.88, 0, -0.8);
    chairGroup.rotation.y = -0.38;
    const chairWoodMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c593c,
        roughness: 0.68,
        metalness: 0.05,
      }),
    );
    const chairCushionMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c7565,
        roughness: 0.85,
        metalness: 0.0,
      }),
    );

    const legGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.025, 0.42, 8));
    const legOffsets: [number, number][] = [
      [-0.22, -0.22],
      [0.22, -0.22],
      [-0.22, 0.22],
      [0.22, 0.22],
    ];
    for (const [lx, lz] of legOffsets) {
      const leg = new THREE.Mesh(legGeo, chairWoodMat);
      leg.position.set(lx, 0.21, lz);
      leg.castShadow = true;
      chairGroup.add(leg);
    }

    const chairSeat = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.56, 0.09, 0.54)),
      chairCushionMat,
    );
    chairSeat.position.y = 0.45;
    chairSeat.castShadow = true;
    chairGroup.add(chairSeat);

    const chairBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.56, 0.52, 0.09)),
      chairCushionMat,
    );
    chairBack.position.set(0, 0.74, -0.23);
    chairBack.castShadow = true;
    chairGroup.add(chairBack);

    const armGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.06, 0.48));
    const leftArm = new THREE.Mesh(armGeo, chairWoodMat);
    leftArm.position.set(-0.26, 0.62, 0);
    chairGroup.add(leftArm);
    const rightArm = new THREE.Mesh(armGeo, chairWoodMat);
    rightArm.position.set(0.26, 0.62, 0);
    chairGroup.add(rightArm);

    roomGroup.add(chairGroup);
    registerCategoryMesh('furniture', chairCushionMat);

    // 6. Wall Grab-Bar Spot ("support" category)
    const grabBarGroup = new THREE.Group();
    grabBarGroup.position.set(-1.64, 0.94, 0.35);
    const grabBarMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9aa6b2,
        roughness: 0.28,
        metalness: 0.75,
      }),
    );
    const flangeGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12));
    const flangeA = new THREE.Mesh(flangeGeo, grabBarMat);
    flangeA.rotation.z = Math.PI / 2;
    flangeA.position.set(-0.01, 0, -0.34);
    grabBarGroup.add(flangeA);

    const flangeB = new THREE.Mesh(flangeGeo, grabBarMat);
    flangeB.rotation.z = Math.PI / 2;
    flangeB.position.set(-0.01, 0, 0.34);
    grabBarGroup.add(flangeB);

    const grabRail = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 12)),
      grabBarMat,
    );
    grabRail.rotation.x = Math.PI / 2;
    grabRail.position.set(0.08, 0, 0);
    grabRail.castShadow = true;
    grabBarGroup.add(grabRail);

    roomGroup.add(grabBarGroup);
    registerCategoryMesh('support', grabBarMat);

    // 7. Clutter Boxes + trailing cable ("clutter" category)
    const clutterGroup = new THREE.Group();
    const boxMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc99c63,
        roughness: 0.85,
        metalness: 0.0,
      }),
    );
    const box1 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.36, 0.26, 0.32)),
      boxMat,
    );
    box1.position.set(-0.95, 0.13, 0.95);
    box1.rotation.y = 0.28;
    box1.castShadow = true;
    clutterGroup.add(box1);

    const box2 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.26, 0.22, 0.24)),
      boxMat,
    );
    box2.position.set(-0.92, 0.37, 0.96);
    box2.rotation.y = -0.18;
    box2.castShadow = true;
    clutterGroup.add(box2);

    const box3 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.22)),
      boxMat,
    );
    box3.position.set(-0.56, 0.08, 1.08);
    box3.rotation.y = 0.55;
    box3.castShadow = true;
    clutterGroup.add(box3);

    roomGroup.add(clutterGroup);
    registerCategoryMesh('clutter', boxMat);

    // 8. Flat Puddle Disc ("wet" category)
    const puddleGroup = new THREE.Group();
    const puddleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5ca4c4,
        roughness: 0.12,
        metalness: 0.18,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const puddleDisc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.42, 0.45, 0.02, 24)),
      puddleMat,
    );
    puddleDisc.position.set(1.02, 0.025, 0.96);
    puddleDisc.scale.set(1.15, 1, 0.85);
    puddleGroup.add(puddleDisc);

    roomGroup.add(puddleGroup);
    registerCategoryMesh('wet', puddleMat);

    // 9. Translucent Emissive Scan Plane (visible during scanning)
    const scanPlaneMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe8642c,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const scanPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(3.75, 2.35)),
      scanPlaneMat,
    );
    scanPlane.position.set(0, 1.08, 0);
    scanPlane.visible = phaseRef.current === 'scanning';
    scene.add(scanPlane);
    scanPlaneRef.current = scanPlane;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let isVisibleInViewport = true;
    let isTabVisible = !document.hidden;
    let disposed = false;
    let frameId = 0;
    const startMs = performance.now();
    let prevMs = startMs;

    const observer = new IntersectionObserver(
      (entries) => {
        isVisibleInViewport = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    observer.observe(outer);

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) {
        prevMs = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let syncedWidth = width;
    let syncedHeight = height;

    const syncCanvasSize = () => {
      if (!mount || disposed) return;
      const w = Math.max(200, Math.round(mount.clientWidth));
      const h = Math.max(120, Math.round(mount.clientHeight));
      if (w === syncedWidth && h === syncedHeight) return;
      syncedWidth = w;
      syncedHeight = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    const mountResizeObserver = new ResizeObserver(() => {
      syncCanvasSize();
      renderer.render(scene, camera);
    });
    mountResizeObserver.observe(mount);
    window.addEventListener('resize', syncCanvasSize);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const updateRoomState = (elapsed: number, delta: number) => {
      if (!reducedMotionRef.current) {
        const targetRot =
          phaseRef.current === 'results'
            ? Math.sin(elapsed * 0.35) * 0.14
            : Math.sin(elapsed * 0.4) * 0.22;
        roomGroup.rotation.y = THREE.MathUtils.damp(
          roomGroup.rotation.y,
          targetRot,
          3.2,
          delta,
        );
      }

      const states = categoryStatesRef.current;
      const currentPhase = phaseRef.current;

      for (const [cat, entry] of categoryRegistry.entries()) {
        const catState = currentPhase === 'results' ? states[cat] : undefined;

        for (let i = 0; i < entry.materials.length; i++) {
          const mat = entry.materials[i];
          const base = entry.baseColors[i];

          if (!catState) {
            mat.color.lerp(base, reducedMotionRef.current ? 1 : Math.min(1, delta * 5));
            mat.emissive.setHex(cat === 'lighting' ? 0xffd082 : 0x000000);
            mat.emissiveIntensity = cat === 'lighting' ? 0.35 : 0;
            continue;
          }

          if (catState === 'safe') {
            _tmpColor.copy(base).lerp(COLOR_SAFE, 0.72);
            mat.color.lerp(_tmpColor, reducedMotionRef.current ? 1 : Math.min(1, delta * 6));
            mat.emissive.lerp(COLOR_SAFE, reducedMotionRef.current ? 1 : Math.min(1, delta * 6));
            mat.emissiveIntensity = 0.32;
          } else {
            const targetTint = catState === 'high' ? COLOR_HIGH : COLOR_MEDIUM;
            const pulse = reducedMotionRef.current
              ? 0.55
              : 0.38 + 0.38 * (0.5 + 0.5 * Math.sin(elapsed * (catState === 'high' ? 4.5 : 2.8)));
            _tmpColor.copy(base).lerp(targetTint, 0.72);
            mat.color.lerp(_tmpColor, reducedMotionRef.current ? 1 : Math.min(1, delta * 6));
            mat.emissive.copy(targetTint);
            mat.emissiveIntensity = pulse;
          }
        }
      }
    };

    const tick = () => {
      if (disposed) return;

      if (!isVisibleInViewport || !isTabVisible) {
        frameId = window.setTimeout(tick, 250);
        return;
      }

      const now = performance.now();
      const delta = Math.min(0.1, Math.max(0.001, (now - prevMs) / 1000));
      const elapsed = (now - startMs) / 1000;
      prevMs = now;
      syncCanvasSize();
      updateRoomState(elapsed, delta);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (scanTweenRef.current) {
        scanTweenRef.current.kill();
        scanTweenRef.current = null;
      }
      observer.disconnect();
      mountResizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', syncCanvasSize);

      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      mount.innerHTML = '';
    };
  }, []);

  const activeCategories = TRACKED_CATEGORIES.filter(
    (cat) => categoryStates[cat] !== undefined,
  );

  return (
    <div
      ref={containerRef}
      data-testid="room-twin-container"
      data-phase={phase}
      className="relative w-full flex flex-col overflow-hidden border border-[#1B1F23] bg-[#202326]"
      style={{
        height: compact ? '300px' : '350px',
        transition: 'height 260ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Header strip on dark architectural stage */}
      <div className="shrink-0 px-4 py-2.5 border-b border-white/10 bg-[#1B1F23] flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#F6F1E7]">
            {twinLabel}
          </p>
          {!compact && (
            <p className="text-xs text-[#C7C0B4] mt-0.5 leading-snug">
              {twinHint}
            </p>
          )}
        </div>
      </div>

      <div className="relative flex-1 min-h-0 w-full">
        {webglSupported ? (
          <div ref={canvasMountRef} className="w-full h-full" />
        ) : (
          <StaticRoomSvgFallback categoryStates={categoryStates} phase={phase} />
        )}

        {/* Scanning prompt overlay */}
        {phase === 'scanning' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4">
            <p className="bg-[#C2410C] text-[#F6F1E7] px-4 py-1.5 text-sm font-semibold">
              {scanningLabel}
            </p>
          </div>
        )}
      </div>

      {/* Unboxed category sync ledger strip in results view */}
      {phase === 'results' && activeCategories.length > 0 && (
        <div className="shrink-0 px-4 py-2 border-t border-white/10 bg-[#1B1F23] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#E5DFD3]">
          {activeCategories.map((cat) => {
            const st = categoryStates[cat];
            const swatch =
              st === 'safe'
                ? '#2F7D46'
                : st === 'high'
                  ? '#C2410C'
                  : '#B7791F';
            return (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 inline-block shrink-0"
                  style={{ backgroundColor: swatch }}
                  aria-hidden="true"
                />
                <span>{categoryLabels[cat]}</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StaticRoomSvgFallback({
  categoryStates,
  phase,
}: {
  categoryStates: Partial<Record<HazardCategory, TwinCategoryState>>;
  phase: AppPhase;
}) {
  const colorFor = (cat: HazardCategory, fallback: string) => {
    if (phase !== 'results') return fallback;
    const st = categoryStates[cat];
    if (st === 'high') return '#C2410C';
    if (st === 'medium' || st === 'low') return '#B7791F';
    if (st === 'safe') return '#2F7D46';
    return fallback;
  };

  return (
    <svg
      viewBox="0 0 400 220"
      className="w-full h-full"
      role="img"
      aria-label="Isometric room illustration"
    >
      <polygon points="200,195 60,130 200,70 340,130" fill="#D5B892" />
      <polygon points="60,130 60,40 200,10 200,70" fill="#EFE7D8" />
      <polygon points="200,70 200,10 340,40 340,130" fill="#E6DEC9" />
      <polygon
        points="200,165 135,135 200,105 265,135"
        fill={colorFor('floor', '#B45B40')}
      />
      <rect
        x="105"
        y="48"
        width="12"
        height="58"
        fill={colorFor('lighting', '#373C42')}
      />
      <rect
        x="245"
        y="80"
        width="30"
        height="34"
        fill={colorFor('furniture', '#5C7565')}
      />
      <rect
        x="75"
        y="78"
        width="36"
        height="8"
        fill={colorFor('support', '#9AA6B2')}
      />
      <rect
        x="110"
        y="142"
        width="24"
        height="18"
        fill={colorFor('clutter', '#C99C63')}
      />
      <ellipse
        cx="270"
        cy="152"
        rx="24"
        ry="10"
        fill={colorFor('wet', '#5CA4C4')}
      />
    </svg>
  );
}
