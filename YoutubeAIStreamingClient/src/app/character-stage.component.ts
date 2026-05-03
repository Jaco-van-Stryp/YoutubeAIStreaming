import {
  Component, AfterViewInit, OnDestroy,
  ElementRef, ViewChild, NgZone,
} from '@angular/core';
import * as THREE from 'three';

interface Rig {
  group: THREE.Group;
  headPivot: THREE.Group;
  mouth: THREE.Mesh;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  skinMats: THREE.MeshStandardMaterial[];
  pointLight: THREE.PointLight;
  particles: THREE.Points;
  color: THREE.Color;
  idlePhase: number;
  side: number;
}

@Component({
  selector: 'app-character-stage',
  standalone: true,
  template: `<canvas #cvs></canvas>`,
  styles: [`:host{display:block;width:100%;height:100%} canvas{width:100%!important;height:100%!important;display:block}`],
})
export class CharacterStageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('cvs') canvasRef!: ElementRef<HTMLCanvasElement>;

  // Set directly by the parent — no Angular change detection involved
  private _speaker: string | null = null;

  setSpeaker(name: string | null): void {
    this._speaker = name;
  }

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private rafId = 0;
  private clock = new THREE.Clock();
  private rigs: Record<string, Rig> = {};

  constructor(private zone: NgZone) {}

  ngAfterViewInit(): void {
    this.init();
    this.zone.runOutsideAngular(() => this.loop());
  }

  private init(): void {
    const canvas = this.canvasRef.nativeElement;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
    this.camera.position.set(0, 0.8, 7.5);
    this.camera.lookAt(0, 0.5, 0);

    this.resize();

    this.scene.add(new THREE.AmbientLight(0x101018, 5));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(1, 4, 3);
    this.scene.add(key);

    this.rigs['Jim'] = this.buildRig(-1.9, new THREE.Color('#00d4ff'), 0x221206, 0x1a3268, false);
    this.rigs['Sam'] = this.buildRig( 1.9, new THREE.Color('#b44fff'), 0x520870, 0x380858, true);

    window.addEventListener('resize', this.resize);
  }

  private buildRig(x: number, color: THREE.Color, hairHex: number, bodyHex: number, isSam: boolean): Rig {
    const group = new THREE.Group();
    group.position.set(x, 0, 0);
    group.rotation.y = isSam ? -0.35 : 0.35;

    const skinColor = isSam ? 0xf5c8a0 : 0xf0c090;
    const skinMats: THREE.MeshStandardMaterial[] = [];
    const newSkin = () => {
      const m = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.85 });
      skinMats.push(m);
      return m;
    };
    const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.9 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.8 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 1.1, 10), bodyMat);
    body.position.y = -0.75;
    group.add(body);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.28, 8), newSkin());
    neck.position.y = -0.08;
    group.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.y = 0.68;
    group.add(headPivot);

    headPivot.add(new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.0, 0.76), newSkin()));

    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(isSam ? 1.05 : 0.96, isSam ? 0.52 : 0.4, 0.82), hairMat);
    hair.position.y = isSam ? 0.54 : 0.5;
    headPivot.add(hair);

    if (isSam) {
      for (const sx of [-0.56, 0.56]) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.72, 0.17), hairMat);
        s.position.set(sx, 0.12, 0);
        headPivot.add(s);
      }
    }

    const eyeGeo = new THREE.BoxGeometry(0.14, 0.1, 0.06);
    const leftEye  = new THREE.Mesh(eyeGeo, new THREE.MeshStandardMaterial({ color: 0x111118 }));
    const rightEye = new THREE.Mesh(eyeGeo, new THREE.MeshStandardMaterial({ color: 0x111118 }));
    leftEye.position.set(-0.21, 0.12, 0.39);
    rightEye.position.set( 0.21, 0.12, 0.39);
    headPivot.add(leftEye, rightEye);

    if (!isSam) {
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x8899aa, metalness: 0.7, roughness: 0.3 });
      for (const gx of [-0.21, 0.21]) {
        const g = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.13, 0.02), glassMat);
        g.position.set(gx, 0.12, 0.41);
        headPivot.add(g);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.02), glassMat);
      bridge.position.set(0, 0.12, 0.41);
      headPivot.add(bridge);
    }

    const mouthMat = new THREE.MeshStandardMaterial({
      color: isSam ? 0xd06080 : 0xb84e40,
      roughness: 0.8,
      emissive: new THREE.Color(isSam ? 0xd06080 : 0xb84e40),
      emissiveIntensity: 0.3,
    });
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.07), mouthMat);
    mouth.position.set(0, -0.18, 0.39);
    headPivot.add(mouth);

    const pointLight = new THREE.PointLight(color, 0, 6);
    pointLight.position.set(0, 0.7, 1.8);
    group.add(pointLight);

    const count = 100;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.random() * Math.PI;
      const r     = 0.85 + Math.random() * 0.6;
      pos[i * 3]     = Math.sin(phi) * Math.cos(theta) * r;
      pos[i * 3 + 1] = 0.65 + Math.cos(phi) * r * 0.75;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r * 0.5;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({
      color, size: 0.06, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    group.add(particles);

    this.scene.add(group);
    return { group, headPivot, mouth, leftEye, rightEye, skinMats, pointLight, particles, color, idlePhase: Math.random() * Math.PI * 2, side: isSam ? 1 : -1 };
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const t   = this.clock.getElapsedTime();
    const spk = this._speaker; // plain property — always current

    for (const [name, rig] of Object.entries(this.rigs)) {
      const isSpeaking  = name === spk;
      const isListening = !isSpeaking && spk !== null;

      // Group lean + face-toward-partner rotation
      const targetZ    = isSpeaking ? 0.4 : 0;
      const targetRotY = isSpeaking ? rig.side * -0.58
                       : isListening ? rig.side * -0.18
                       : rig.side * -0.35;
      rig.group.position.z += (targetZ    - rig.group.position.z) * 0.07;
      rig.group.rotation.y += (targetRotY - rig.group.rotation.y) * 0.07;

      // Head nod (much more pronounced when speaking)
      if (isSpeaking) {
        rig.headPivot.rotation.x = Math.sin(t * 6)   * 0.22 + Math.sin(t * 2.7) * 0.1;
        rig.headPivot.rotation.z = Math.sin(t * 3.5) * 0.07;
        rig.headPivot.position.y = 0.68 + Math.sin(t * 4) * 0.1;
      } else {
        rig.headPivot.rotation.x += (0 - rig.headPivot.rotation.x) * 0.08;
        rig.headPivot.rotation.z += (0 - rig.headPivot.rotation.z) * 0.08;
        const breathe = Math.sin(t * 0.9 + rig.idlePhase) * 0.008;
        rig.headPivot.position.y += (0.68 + breathe - rig.headPivot.position.y) * 0.08;
      }

      // Mouth open/close
      const mouthTarget = isSpeaking
        ? 1 + Math.abs(Math.sin(t * 11) * Math.sin(t * 6.7)) * 7
        : 1;
      rig.mouth.scale.y += (mouthTarget - rig.mouth.scale.y) * 0.35;
      rig.mouth.scale.x += ((isSpeaking ? 1.35 : 1) - rig.mouth.scale.x) * 0.2;

      // Skin emissive tint — whole face glows with character colour
      const skinGlow = isSpeaking ? 0.28 + Math.sin(t * 5) * 0.07 : 0;
      for (const mat of rig.skinMats) {
        mat.emissive.copy(rig.color);
        mat.emissiveIntensity += (skinGlow - mat.emissiveIntensity) * 0.1;
      }

      // Eye glow
      for (const eyeMesh of [rig.leftEye, rig.rightEye]) {
        const em = eyeMesh.material as THREE.MeshStandardMaterial;
        em.emissive.copy(rig.color);
        em.emissiveIntensity += ((isSpeaking ? 1.5 : 0) - em.emissiveIntensity) * 0.12;
      }

      // Point light
      rig.pointLight.intensity += ((isSpeaking ? 5 + Math.sin(t * 5) : 0) - rig.pointLight.intensity) * 0.12;

      // Particles
      const pMat = rig.particles.material as THREE.PointsMaterial;
      pMat.opacity += ((isSpeaking ? 0.9 : 0) - pMat.opacity) * 0.09;
      if (isSpeaking) {
        rig.particles.rotation.y = t * 0.9;
        rig.particles.rotation.x = Math.sin(t * 0.5) * 0.35;
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  private resize = (): void => {
    const canvas = this.canvasRef.nativeElement;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  };

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    this.renderer?.dispose();
  }
}
