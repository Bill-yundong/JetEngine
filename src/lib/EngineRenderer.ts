import * as THREE from 'three';
import type { BladeStrain, EngineParameters } from '../types';

export class EngineRenderer {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private engineGroup: THREE.Group;
  private blades: THREE.Mesh[] = [];
  private animationId: number | null = null;

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a1a);

    this.camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / container.clientHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 2, 8);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(this.renderer.domElement);

    this.engineGroup = new THREE.Group();
    this.scene.add(this.engineGroup);

    this.addLights();
    this.createEngine();

    window.addEventListener('resize', () => this.onResize(container));
    this.animate();
  }

  private addLights(): void {
    const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(5, 5, 5);
    this.scene.add(directionalLight);

    const pointLight = new THREE.PointLight(0xff6600, 1, 20);
    pointLight.position.set(0, 0, 0);
    this.scene.add(pointLight);
  }

  private createEngine(): void {
    const casingGeometry = new THREE.CylinderGeometry(2, 2, 6, 32, 1, true);
    const casingMaterial = new THREE.MeshStandardMaterial({
      color: 0x333344,
      metalness: 0.8,
      roughness: 0.3,
      side: THREE.DoubleSide
    });
    const casing = new THREE.Mesh(casingGeometry, casingMaterial);
    casing.rotation.x = Math.PI / 2;
    this.engineGroup.add(casing);

    const shaftGeometry = new THREE.CylinderGeometry(0.3, 0.3, 6, 16);
    const shaftMaterial = new THREE.MeshStandardMaterial({
      color: 0x666666,
      metalness: 0.9,
      roughness: 0.2
    });
    const shaft = new THREE.Mesh(shaftGeometry, shaftMaterial);
    shaft.rotation.x = Math.PI / 2;
    this.engineGroup.add(shaft);

    this.createTurbineBlades();
    this.createCompressorBlades();
    this.createCrossSection();
  }

  private createTurbineBlades(): void {
    const bladeCount = 12;
    const turbineZ = 1.5;

    for (let i = 0; i < bladeCount; i++) {
      const angle = (i / bladeCount) * Math.PI * 2;
      const blade = this.createBlade(0.8, 0.15, 0.5, 0xff4400);
      blade.position.set(
        Math.cos(angle) * 1.2,
        0,
        turbineZ + Math.sin(angle) * 0.1
      );
      blade.rotation.z = angle + Math.PI / 2;
      this.engineGroup.add(blade);
      this.blades.push(blade);
    }
  }

  private createCompressorBlades(): void {
    const bladeCount = 16;
    const compressorZ = -1.5;

    for (let i = 0; i < bladeCount; i++) {
      const angle = (i / bladeCount) * Math.PI * 2;
      const blade = this.createBlade(0.6, 0.12, 0.4, 0x4488ff);
      blade.position.set(
        Math.cos(angle) * 1.0,
        0,
        compressorZ + Math.sin(angle) * 0.1
      );
      blade.rotation.z = angle + Math.PI / 2;
      this.engineGroup.add(blade);
      this.blades.push(blade);
    }
  }

  private createBlade(width: number, thickness: number, height: number, color: number): THREE.Mesh {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(width * 0.3, height * 0.3, width * 0.5, height * 0.5);
    shape.quadraticCurveTo(width * 0.7, height * 0.7, width, height);
    shape.quadraticCurveTo(width * 0.7, height * 0.3, width * 0.5, 0);
    shape.quadraticCurveTo(width * 0.3, -height * 0.1, 0, 0);

    const extrudeSettings = {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2
    };

    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    const material = new THREE.MeshStandardMaterial({
      color: color,
      metalness: 0.9,
      roughness: 0.15
    });

    const blade = new THREE.Mesh(geometry, material);
    blade.rotation.x = -Math.PI / 2;
    blade.rotation.y = Math.PI;
    return blade;
  }

  private createCrossSection(): void {
    const planeGeometry = new THREE.PlaneGeometry(4.5, 6.5);
    const planeMaterial = new THREE.MeshBasicMaterial({
      color: 0x1a1a2e,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide
    });
    const plane = new THREE.Mesh(planeGeometry, planeMaterial);
    plane.position.x = 0.01;
    this.engineGroup.add(plane);
  }

  public updateBladeStrain(bladeData: BladeStrain[]): void {
    bladeData.forEach((data, index) => {
      if (index < this.blades.length) {
        const blade = this.blades[index];
        const material = blade.material as THREE.MeshStandardMaterial;
        
        const strainFactor = Math.min(data.strain / 1000, 1);
        const tempFactor = Math.min(data.temperature / 1500, 1);
        
        const color = new THREE.Color();
        color.setHSL(0.05 - strainFactor * 0.05, 0.8, 0.4 + tempFactor * 0.3);
        material.color = color;
        
        material.emissive = new THREE.Color(tempFactor * 0.3, tempFactor * 0.1, 0);
        material.needsUpdate = true;
        
        const scale = 1 + strainFactor * 0.1;
        blade.scale.set(scale, scale, scale);
      }
    });
  }

  public updateEngineParameters(params: EngineParameters): void {
    const rpmFactor = params.rpm / 10000;
    this.engineGroup.rotation.z += 0.02 * rpmFactor;
  }

  private onResize(container: HTMLElement): void {
    this.camera.aspect = container.clientWidth / container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(container.clientWidth, container.clientHeight);
  }

  private animate(): void {
    this.animationId = requestAnimationFrame(() => this.animate());
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    this.renderer.dispose();
  }
}
