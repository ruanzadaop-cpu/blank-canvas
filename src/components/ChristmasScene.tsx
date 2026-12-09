import { useEffect, useRef } from "react";

type ChristmasSceneProps = { showCoin: boolean };

const THREE_MODULE_URL = "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

export default function ChristmasScene({ showCoin }: ChristmasSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const showCoinRef = useRef(showCoin);
  const coinGroupRef = useRef<any>(null);
  showCoinRef.current = showCoin;

  useEffect(() => {
    if (coinGroupRef.current) coinGroupRef.current.visible = showCoin;
  }, [showCoin]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let frame = 0;
    let lastFrameAt = 0;
    let renderer: any;
    let scene: any;
    let camera: any;
    let coinGroup: any;
    let snow: any;
    let resizeObserver: ResizeObserver | undefined;
    let pmrem: any;
    let environment: any;
    let environmentTarget: any;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile = window.matchMedia("(max-width: 700px)").matches;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.6);

    const build = async () => {
      try {
        // Load Three.js only while the optional Christmas theme is active.
        const THREE: any = await import(/* @vite-ignore */ THREE_MODULE_URL);
        if (disposed || !host) return;

        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: !mobile,
          powerPreference: "low-power",
          premultipliedAlpha: false,
        });
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(host.clientWidth, host.clientHeight, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.18;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.domElement.setAttribute("aria-hidden", "true");
        host.appendChild(renderer.domElement);

        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(34, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 80);
        camera.position.set(0, 0, 8.4);
        camera.lookAt(0, 0, 0);

        // A compact procedural studio cube-map gives the metal a real reflection environment.
        const faces = Array.from({ length: 6 }, (_, faceIndex) => {
          const canvas = document.createElement("canvas");
          canvas.width = 256;
          canvas.height = 256;
          const ctx = canvas.getContext("2d");
          if (!ctx) return canvas;
          const gradient = ctx.createLinearGradient(0, 0, 256, 256);
          gradient.addColorStop(0, "#a9a18c");
          gradient.addColorStop(0.35, faceIndex % 2 ? "#252b22" : "#68604a");
          gradient.addColorStop(1, "#080b09");
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, 256, 256);
          const strips = faceIndex === 0 || faceIndex === 1 ? [42, 128, 214] : [76, 188];
          strips.forEach((x, index) => {
            const glow = ctx.createLinearGradient(x - 20, 0, x + 20, 0);
            glow.addColorStop(0, "rgba(255,238,190,0)");
            glow.addColorStop(0.5, index === 1 ? "rgba(255,245,214,.92)" : "rgba(232,190,104,.52)");
            glow.addColorStop(1, "rgba(255,238,190,0)");
            ctx.fillStyle = glow;
            ctx.fillRect(x - 20, 0, 40, 256);
          });
          return canvas;
        });
        environment = new THREE.CubeTexture(faces);
        environment.colorSpace = THREE.SRGBColorSpace;
        environment.needsUpdate = true;
        pmrem = new THREE.PMREMGenerator(renderer);
        environmentTarget = pmrem.fromCubemap(environment);
        scene.environment = environmentTarget.texture;

        scene.add(new THREE.AmbientLight(0xffe9bd, 1.0));
        const key = new THREE.DirectionalLight(0xffe7ae, 4.2);
        key.position.set(-3.5, 4.5, 5);
        key.castShadow = !mobile;
        key.shadow.mapSize.set(mobile ? 256 : 512, mobile ? 256 : 512);
        scene.add(key);
        const rim = new THREE.DirectionalLight(0x6eaa7d, 2.0);
        rim.position.set(4, 1.5, -3);
        scene.add(rim);
        const redBounce = new THREE.PointLight(0x8e1727, 13, 7, 2);
        redBounce.position.set(-3, -1.6, 1);
        scene.add(redBounce);
        const goldBounce = new THREE.PointLight(0xffc65b, 17, 8, 2);
        goldBounce.position.set(2.5, 2.2, 2);
        scene.add(goldBounce);

        const ground = new THREE.Mesh(
          new THREE.PlaneGeometry(30, 30),
          new THREE.MeshStandardMaterial({ color: 0x050a07, roughness: 0.96, metalness: 0.02 }),
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.set(0, -2.42, -1);
        ground.receiveShadow = true;
        scene.add(ground);

        const gold = new THREE.MeshStandardMaterial({
          color: 0xd6a63e, metalness: 1, roughness: 0.2, envMapIntensity: 1.65,
        });
        const goldBright = new THREE.MeshStandardMaterial({
          color: 0xffdf82, metalness: 1, roughness: 0.16, envMapIntensity: 1.9,
        });
        const goldDark = new THREE.MeshStandardMaterial({
          color: 0x9c671d, metalness: 0.94, roughness: 0.28, envMapIntensity: 1.35,
        });
        const red = new THREE.MeshStandardMaterial({
          color: 0x8d1422, roughness: 0.68, metalness: 0.04,
        });
        const velvet = new THREE.MeshStandardMaterial({
          color: 0x5c0b17, roughness: 0.82, metalness: 0.02,
        });
        const fur = new THREE.MeshStandardMaterial({
          color: 0xf4eee0, roughness: 0.94, metalness: 0,
        });
        const evergreen = new THREE.MeshStandardMaterial({
          color: 0x09271a, roughness: 0.88, metalness: 0.02,
        });
        const emerald = new THREE.MeshStandardMaterial({
          color: 0x123d29, roughness: 0.76, metalness: 0.04,
        });

        const makeTree = (x: number, y: number, z: number, scale: number) => {
          const tree = new THREE.Group();
          tree.position.set(x, y, z);
          tree.scale.setScalar(scale);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.42, 10), goldDark);
          trunk.position.y = -0.42;
          tree.add(trunk);
          [0.34, 0.72, 1.08].forEach((height, i) => {
            const tier = new THREE.Mesh(new THREE.ConeGeometry(0.55 - i * 0.105, 0.88, 28, 1), i === 1 ? emerald : evergreen);
            tier.position.y = height - 0.24;
            tier.castShadow = !mobile;
            tree.add(tier);
          });
          const baubles = [
            [-0.28, 0.15, 0.2], [0.25, 0.48, 0.16], [-0.13, 0.83, 0.2], [0.12, -0.02, 0.32],
          ];
          baubles.forEach(([bx, by, bz], i) => {
            const ball = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), i % 2 ? red : goldBright);
            ball.position.set(bx, by, bz);
            tree.add(ball);
          });
          scene.add(tree);
        };

        makeTree(-2.0, -0.55, -1.8, mobile ? 0.72 : 0.92);
        makeTree(2.0, -0.62, -2.1, mobile ? 0.66 : 0.88);

        const makeGift = (x: number, y: number, z: number, scale: number, material: any) => {
          const gift = new THREE.Group();
          gift.position.set(x, y, z);
          gift.scale.setScalar(scale);
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.58, 0.58), material);
          box.castShadow = !mobile;
          gift.add(box);
          const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.6), goldBright);
          gift.add(ribbon);
          const ribbonTop = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.1, 0.62), goldBright);
          ribbonTop.position.y = 0.3;
          gift.add(ribbonTop);
          const bowLeft = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 18, Math.PI * 1.65), goldBright);
          bowLeft.position.set(-0.12, 0.39, 0);
          bowLeft.rotation.z = 0.5;
          gift.add(bowLeft);
          const bowRight = bowLeft.clone();
          bowRight.position.x = 0.12;
          bowRight.rotation.z = -0.5;
          gift.add(bowRight);
          scene.add(gift);
        };
        makeGift(-1.24, -2.05, -0.8, 0.62, red);
        makeGift(1.28, -2.02, -1.0, 0.52, emerald);

        // Real coin body: capped cylinder, raised rim, and an extruded B glyph.
        coinGroup = new THREE.Group();
        coinGroup.position.set(0, 1.02, 0);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.13, 112, 1, false), gold);
        body.rotation.x = Math.PI / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        coinGroup.add(body);
        const frontRim = new THREE.Mesh(new THREE.TorusGeometry(0.665, 0.035, 12, 112), goldBright);
        frontRim.position.z = 0.078;
        coinGroup.add(frontRim);
        const innerRim = new THREE.Mesh(new THREE.TorusGeometry(0.59, 0.012, 8, 112), goldDark);
        innerRim.position.z = 0.081;
        coinGroup.add(innerRim);

        const glyph = new THREE.Shape();
        glyph.moveTo(-0.22, -0.38);
        glyph.lineTo(0.02, -0.38);
        glyph.bezierCurveTo(0.35, -0.38, 0.4, -0.05, 0.18, 0.02);
        glyph.bezierCurveTo(0.45, 0.11, 0.39, 0.39, 0.04, 0.39);
        glyph.lineTo(-0.22, 0.39);
        glyph.closePath();
        const lowerCut = new THREE.Path();
        lowerCut.moveTo(-0.04, -0.22);
        lowerCut.lineTo(0.05, -0.22);
        lowerCut.bezierCurveTo(0.22, -0.22, 0.24, -0.08, 0.05, -0.08);
        lowerCut.lineTo(-0.04, -0.08);
        lowerCut.closePath();
        const upperCut = new THREE.Path();
        upperCut.moveTo(-0.04, 0.08);
        upperCut.lineTo(0.05, 0.08);
        upperCut.bezierCurveTo(0.23, 0.08, 0.22, 0.23, 0.05, 0.23);
        upperCut.lineTo(-0.04, 0.23);
        upperCut.closePath();
        glyph.holes.push(lowerCut, upperCut);
        const glyphMesh = new THREE.Mesh(
          new THREE.ExtrudeGeometry(glyph, { depth: 0.035, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.018, bevelThickness: 0.014, curveSegments: 24 }),
          goldBright,
        );
        glyphMesh.position.set(0.015, 0, 0.083);
        glyphMesh.castShadow = true;
        coinGroup.add(glyphMesh);
        const barMaterial = goldBright;
        [-0.22, 0.22].forEach((y) => {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.9, 0.04), barMaterial);
          bar.position.set(-0.18, y, 0.1);
          coinGroup.add(bar);
        });

        // Santa hat is made of actual meshes and lives in the same rotating coin group.
        const hat = new THREE.Group();
        hat.position.set(-0.38, 0.56, 0.105);
        hat.rotation.z = -0.34;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.52, 48, 12), red);
        cone.position.set(-0.02, 0.25, 0);
        cone.rotation.z = 0.2;
        cone.castShadow = true;
        hat.add(cone);
        const brim = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.075, 16, 56), fur);
        brim.position.set(0, 0.02, 0.01);
        brim.scale.y = 0.72;
        hat.add(brim);
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.105, 24, 18), fur);
        pom.position.set(-0.16, 0.52, 0.015);
        pom.castShadow = true;
        hat.add(pom);
        coinGroup.add(hat);
        coinGroup.visible = showCoinRef.current;
        coinGroupRef.current = coinGroup;
        scene.add(coinGroup);

        // A few metallic baubles float at the edge of the composition, not over the form.
        const ornaments = new THREE.Group();
        [
          [-2.1, 0.92, -0.5, 0.12, red],
          [2.12, 0.7, -0.65, 0.1, goldBright],
          [1.75, -1.25, 0.15, 0.075, red],
        ].forEach(([x, y, z, radius, material]: any) => {
          const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), material);
          ball.position.set(x, y, z);
          ornaments.add(ball);
        });
        scene.add(ornaments);

        const snowCount = mobile ? 44 : 84;
        const snowPositions = new Float32Array(snowCount * 3);
        for (let i = 0; i < snowCount; i++) {
          snowPositions[i * 3] = (Math.random() - 0.5) * 6.5;
          snowPositions[i * 3 + 1] = (Math.random() - 0.5) * 5.5;
          snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 3.5 - 0.4;
        }
        const snowGeometry = new THREE.BufferGeometry();
        snowGeometry.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
        snow = new THREE.Points(
          snowGeometry,
          new THREE.PointsMaterial({ color: 0xfff1d1, size: mobile ? 0.025 : 0.032, transparent: true, opacity: 0.48, depthWrite: false, sizeAttenuation: true }),
        );
        scene.add(snow);

        const resize = () => {
          if (!host || !renderer || !camera) return;
          const width = Math.max(1, host.clientWidth);
          const height = Math.max(1, host.clientHeight);
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        };
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(host);

        const clock = new THREE.Clock();
        const animate = (now: number) => {
          if (disposed) return;
          frame = window.requestAnimationFrame(animate);
          const frameInterval = mobile ? 1000 / 30 : 1000 / 45;
          if (now - lastFrameAt < frameInterval) return;
          lastFrameAt = now;
          const elapsed = clock.getElapsedTime();
          if (coinGroup && showCoinRef.current && !prefersReducedMotion) {
            coinGroup.rotation.y = elapsed * 0.19;
            coinGroup.rotation.x = Math.sin(elapsed * 0.32) * 0.045;
            coinGroup.position.y = 1.02 + Math.sin(elapsed * 0.8) * 0.045;
          }
          if (snow && !prefersReducedMotion) {
            const positions = snow.geometry.attributes.position.array as Float32Array;
            for (let i = 0; i < positions.length / 3; i++) {
              positions[i * 3 + 1] -= 0.0018 + (i % 5) * 0.00035;
              positions[i * 3] += Math.sin(elapsed * 0.35 + i) * 0.0007;
              if (positions[i * 3 + 1] < -2.8) positions[i * 3 + 1] = 2.8;
            }
            snow.geometry.attributes.position.needsUpdate = true;
          }
          renderer.render(scene, camera);
        };
        if (prefersReducedMotion) renderer.render(scene, camera);
        else animate(performance.now());
      } catch {
        // The page remains fully usable if WebGL or the optional Three.js CDN is unavailable.
        if (renderer) renderer.dispose();
      }
    };

    void build();
    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      coinGroupRef.current = null;
      if (scene) {
        scene.traverse((object: any) => {
          object.geometry?.dispose?.();
          if (Array.isArray(object.material)) object.material.forEach((material: any) => material.dispose?.());
          else object.material?.dispose?.();
        });
      }
      if (renderer) {
        renderer.dispose();
        renderer.domElement?.remove();
      }
      environmentTarget?.dispose?.();
      pmrem?.dispose?.();
      environment?.dispose?.();
    };
  }, []);

  return <div ref={hostRef} className="christmas-3d-scene" aria-hidden="true" />;
}
