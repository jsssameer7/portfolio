import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';

declare global {
  interface Window {
    __EMBEDDED_DOTS_B64__?: string;
    __EMBEDDED_PHOTO_B64__?: string;
  }
}

interface ParsedDots {
  count: number;
  positions: Float32Array;
  normals: Float32Array;
  rands: Float32Array;
  brights: Float32Array;
  headWeights: Float32Array;
}

function decodeDotsBinary(buffer: ArrayBuffer): ParsedDots {
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== 0x31544f44) {
    throw new Error('Invalid dots binary magic header');
  }
  const count = view.getUint32(4, true);
  const minX = view.getFloat32(8, true);
  const maxX = view.getFloat32(12, true);
  const minY = view.getFloat32(16, true);
  const maxY = view.getFloat32(20, true);
  const minZ = view.getFloat32(24, true);
  const maxZ = view.getFloat32(28, true);

  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const spanZ = maxZ - minZ || 1;

  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const rands = new Float32Array(count);
  const brights = new Float32Array(count);
  const headWeights = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const off = 32 + i * 12;
    const qx = view.getUint16(off + 0, true) / 65535;
    const qy = view.getUint16(off + 2, true) / 65535;
    const qz = view.getUint16(off + 4, true) / 65535;
    positions[i * 3 + 0] = minX + qx * spanX;
    positions[i * 3 + 1] = minY + qy * spanY;
    positions[i * 3 + 2] = minZ + qz * spanZ;

    const nx = view.getInt8(off + 6) / 127;
    const ny = view.getInt8(off + 7) / 127;
    const nz = view.getInt8(off + 8) / 127;
    const nl = Math.hypot(nx, ny, nz) || 1;
    normals[i * 3 + 0] = nx / nl;
    normals[i * 3 + 1] = ny / nl;
    normals[i * 3 + 2] = nz / nl;

    rands[i] = view.getUint8(off + 9) / 255;
    brights[i] = view.getUint8(off + 10) / 255;
    headWeights[i] = view.getUint8(off + 11) / 255;
  }

  return { count, positions, normals, rands, brights, headWeights };
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function fetchWithProgress(
  url: string,
  onProgress: (loaded: number, total: number) => void
): Promise<ArrayBuffer> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to fetch ${url}: ${resp.status}`);
  const total = Number(resp.headers.get('content-length')) || 0;
  if (!resp.body || !total) {
    const buf = await resp.arrayBuffer();
    onProgress(buf.byteLength, buf.byteLength);
    return buf;
  }
  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress(loaded, total);
    }
  }
  const out = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out.buffer;
}

function createBannerTexture(): THREE.CanvasTexture {
  const w = 2048;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const text = 'DEVELOPER';
  let fontSize = 360;
  ctx.font = `400 ${fontSize}px "Anton", Impact, "Arial Black", sans-serif`;
  const measured = ctx.measureText(text).width;
  fontSize = Math.floor(fontSize * ((w * 0.96) / Math.max(1, measured)));
  ctx.font = `400 ${fontSize}px "Anton", Impact, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, w / 2, h * 0.52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const PHOTO_ASPECT = 16 / 9;
const PORTRAIT_SCALE = 1.12; // ~12% larger than fit-to-height
const CAM_Y = 0.024;
const RING_RADIUS_PX = 58;

export const WebGLPortraitHero: React.FC<{ onScrollDown?: () => void }> = ({ onScrollDown }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [percent, setPercent] = useState<number>(0);
  const [ready, setReady] = useState<boolean>(false);
  const [revealed, setRevealed] = useState<boolean>(false);
  const [transitioning, setTransitioning] = useState<boolean>(false);

  const stateRef = useRef<{
    targetMode: 'dots' | 'photo';
    animPhase: 'idle' | 'easeToFront' | 'sweeping';
    sweepProgress: number;
    setRevealedCb: (v: boolean) => void;
    setTransitioningCb: (v: boolean) => void;
  }>({
    targetMode: 'dots',
    animPhase: 'idle',
    sweepProgress: 0,
    setRevealedCb: setRevealed,
    setTransitioningCb: setTransitioning,
  });

  stateRef.current.setRevealedCb = setRevealed;
  stateRef.current.setTransitioningCb = setTransitioning;

  const handleToggleReveal = useCallback(() => {
    const st = stateRef.current;
    if (!ready) return;
    if (st.targetMode === 'dots') {
      st.targetMode = 'photo';
      st.animPhase = 'easeToFront';
      st.setTransitioningCb(true);
    } else {
      st.targetMode = 'dots';
      st.animPhase = 'sweeping';
      st.setTransitioningCb(true);
    }
  }, [ready]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;

    // Three.js renderer + orthographic scene
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x070608, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const smoothstep = (e0: number, e1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

    const getCamBounds = (w: number, h: number) => {
      const vpAspect = w / Math.max(1, h);
      const baseHalfH = 0.5 / PORTRAIT_SCALE;
      const mBlend = smoothstep(0.92, 0.52, vpAspect);
      const mobileHalfH = 0.43 / Math.max(0.32, vpAspect);
      const halfH = lerp(baseHalfH, Math.max(baseHalfH, mobileHalfH), mBlend);
      const halfW = halfH * vpAspect;
      // Anchor bust bottom cleanly at screen bottom on portrait phones
      const camY = lerp(CAM_Y, -0.5 + halfH, mBlend);
      const bannerW = halfW * 2;
      const bannerH = lerp(0.72, Math.max(0.32, bannerW * 0.44), mBlend);
      const bannerY = lerp(CAM_Y + 0.04, 0.44, mBlend);
      const pointScale = Math.max(0.5, Math.min(1.0, baseHalfH / halfH));
      return { halfW, halfH, vpAspect, camY, bannerW, bannerH, bannerY, pointScale };
    };

    let bounds = getCamBounds(container.clientWidth, container.clientHeight);
    let { halfW, halfH, camY } = bounds;
    const camera = new THREE.OrthographicCamera(
      -halfW,
      halfW,
      camY + halfH,
      camY - halfH,
      -5,
      5
    );
    camera.position.set(0, 0, 2);

    // 1. Background [DEVELOPER] Anton banner plane (behind bust & photo)
    const bannerTex = createBannerTexture();
    document.fonts?.ready?.then(() => {
      if (disposed) return;
      const fresh = createBannerTexture();
      bannerMat.uniforms.uTextTex.value = fresh;
      bannerTex.dispose();
    });

    const bannerGeo = new THREE.PlaneGeometry(bounds.bannerW, bounds.bannerH);
    const bannerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTextTex: { value: bannerTex },
        uAspect: { value: container.clientWidth / Math.max(1, container.clientHeight) },
        uBandY: { value: 0.65 },
        uReveal: { value: 0.0 },
        uAssembly: { value: 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec2 vWorldXY;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXY = wp.xy;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTextTex;
        uniform float uBandY;
        uniform float uReveal;
        uniform float uAssembly;
        varying vec2 vUv;
        varying vec2 vWorldXY;

        void main() {
          float mask = texture2D(uTextTex, vUv).a;
          if (mask < 0.01) discard;

          // Grey fading smoothly into dark background (#070608) as it goes down
          float vGrad = smoothstep(0.04, 0.96, vUv.y);
          vec3 bg = vec3(0.0275, 0.0235, 0.0314);
          vec3 greyCol = mix(bg, vec3(0.42, 0.42, 0.45), pow(vGrad, 1.15));

          // Crimson fading to near-black in step with the reveal band
          vec3 crimsonCol = mix(bg, vec3(0.68, 0.045, 0.075), pow(vGrad, 1.05));

          // Band sweep transition (above uBandY -> crimson)
          float bandMask = smoothstep(uBandY - 0.055, uBandY + 0.055, vWorldXY.y) * step(0.001, uReveal);
          vec3 col = mix(greyCol, crimsonCol, bandMask);

          // Dim where it sits behind the bust silhouette
          float bustHead = length(vec2(vWorldXY.x / 0.22, (vWorldXY.y - 0.14) / 0.34));
          float bustTorso = length(vec2(vWorldXY.x / 0.52, (vWorldXY.y + 0.26) / 0.32));
          float behindBust = max(
            1.0 - smoothstep(0.55, 1.35, bustHead),
            1.0 - smoothstep(0.65, 1.35, bustTorso)
          );
          float dim = 1.0 - behindBust * 0.62 * smoothstep(0.2, 1.0, uAssembly);

          float alpha = mask * mix(0.18, 0.86, uAssembly) * dim;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const bannerMesh = new THREE.Mesh(bannerGeo, bannerMat);
    bannerMesh.position.set(0, bounds.bannerY, -0.8);
    scene.add(bannerMesh);

    // 2. Cut-out photo quad (same orthographic bounds as dots!)
    const photoGeo = new THREE.PlaneGeometry(PHOTO_ASPECT, 1.0);
    const dummyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    dummyTex.needsUpdate = true;

    const photoMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uPhotoTex: { value: dummyTex },
        uBandY: { value: 0.65 },
        uReveal: { value: 0.0 },
        uGridCount: { value: 72.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec2 vWorldXY;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXY = wp.xy;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uPhotoTex;
        uniform float uBandY;
        uniform float uReveal;
        uniform float uGridCount;
        varying vec2 vUv;
        varying vec2 vWorldXY;

        void main() {
          if (uReveal <= 0.001) discard;
          vec4 tex = texture2D(uPhotoTex, vUv);
          if (tex.a < 0.01) discard;

          // Above the sweeping band, open through a grid of tiny circles that grow until they join
          float bandSpan = 0.22;
          float t = clamp((vWorldXY.y - uBandY) / bandSpan, 0.0, 1.0);
          if (t <= 0.001) discard;

          vec2 gridUV = vec2(vUv.x * ${PHOTO_ASPECT.toFixed(6)}, vUv.y) * uGridCount;
          vec2 cellF = fract(gridUV) - 0.5;
          float dist = length(cellF);
          // Radius grows from 0 to 0.75 (> sqrt(0.5)=0.7071) so circles join seamlessly
          float rad = smoothstep(0.0, 1.0, t) * 0.76;
          float circleAlpha = 1.0 - smoothstep(rad - 0.04, rad + 0.04, dist);

          float alpha = tex.a * circleAlpha;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(tex.rgb, alpha);
          #include <colorspace_fragment>
        }
      `,
    });
    const photoMesh = new THREE.Mesh(photoGeo, photoMat);
    photoMesh.position.set(0, 0, -0.05);
    scene.add(photoMesh);

    // 3. Drifting atmospheric dust particles
    const dustCount = 240;
    const dustPos = new Float32Array(dustCount * 3);
    const dustSeed = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3 + 0] = (Math.random() - 0.5) * 2.2;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 1.2 + CAM_Y;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
      dustSeed[i * 3 + 0] = Math.random() * 6.283;
      dustSeed[i * 3 + 1] = 0.2 + Math.random() * 0.6;
      dustSeed[i * 3 + 2] = 0.4 + Math.random() * 0.9;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 3));
    const dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uDpr: { value: renderer.getPixelRatio() },
        uOpacity: { value: 1.0 },
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uDpr;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.18 * aSeed.y + aSeed.x) * 0.06;
          p.y += mod(uTime * 0.018 * aSeed.y + aSeed.z, 1.2) - 0.6;
          vAlpha = 0.14 + 0.12 * sin(uTime * 0.8 + aSeed.x);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (1.6 + aSeed.z * 1.8) * uDpr;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        uniform float uOpacity;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.05, d) * vAlpha * uOpacity;
          gl_FragColor = vec4(0.68, 0.08, 0.12, a);
        }
      `,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    dustPoints.position.y = camY - CAM_Y;
    scene.add(dustPoints);

    // 4. Main 78,000-dot Bust Points (created once dots.bin finishes loading)
    let bustPoints: THREE.Points | null = null;
    let bustMat: THREE.ShaderMaterial | null = null;

    // 5. Screen-space subtle film grain overlay mesh
    const grainGeo = new THREE.PlaneGeometry(4, 4);
    const grainMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }
        void main() {
          float n = hash12(gl_FragCoord.xy + fract(uTime * 23.7) * 500.0);
          float grain = (n - 0.5) * 0.045;
          gl_FragColor = vec4(vec3(max(0.0, grain)), 1.0);
        }
      `,
    });
    const grainMesh = new THREE.Mesh(grainGeo, grainMat);
    grainMesh.renderOrder = 999;
    scene.add(grainMesh);

    // Pointer tracking state
    let hasMoved = false;
    let targetCursorX = 0;
    let targetCursorY = 0;
    let smoothCursorX = 0;
    let smoothCursorY = 0;
    let currentYaw = 0;
    let currentPitch = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      targetCursorX = Math.max(-1, Math.min(1, nx));
      targetCursorY = Math.max(-1, Math.min(1, ny));
      hasMoved = true;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      bounds = getCamBounds(w, h);
      halfW = bounds.halfW;
      halfH = bounds.halfH;
      camY = bounds.camY;
      camera.left = -halfW;
      camera.right = halfW;
      camera.top = camY + halfH;
      camera.bottom = camY - halfH;
      camera.updateProjectionMatrix();

      // Re-fit banner width & proportions to viewport
      bannerMesh.geometry.dispose();
      bannerMesh.geometry = new THREE.PlaneGeometry(bounds.bannerW, bounds.bannerH);
      bannerMesh.position.set(0, bounds.bannerY, -0.8);
      bannerMat.uniforms.uAspect.value = bounds.vpAspect;
      if (bustMat) {
        bustMat.uniforms.uDpr.value = renderer.getPixelRatio();
        bustMat.uniforms.uPointScale.value = bounds.pointScale;
        bustMat.uniforms.uCamY.value = camY;
        bustMat.uniforms.uRingRadius.value = (RING_RADIUS_PX / Math.max(1, h)) * (halfH * 2);
      }
      dustMat.uniforms.uDpr.value = renderer.getPixelRatio();
      dustPoints.position.y = camY - CAM_Y;
    };
    window.addEventListener('resize', onResize);

    // Load dots.bin and photo-cutout.png with real download percentage
    let assemblyStart = -1;
    let introSweepStart = -1;

    async function loadAssets() {
      try {
        let dotsBuf: ArrayBuffer;
        let photoUrl: string;

        if (window.__EMBEDDED_DOTS_B64__ && window.__EMBEDDED_PHOTO_B64__) {
          // Embedded standalone mode: chunked progress animation while decoding
          const total = window.__EMBEDDED_DOTS_B64__.length;
          for (let p = 15; p <= 85; p += 18) {
            if (disposed) return;
            setPercent(p);
            await new Promise((r) => setTimeout(r, 45));
          }
          dotsBuf = base64ToArrayBuffer(window.__EMBEDDED_DOTS_B64__);
          photoUrl = window.__EMBEDDED_PHOTO_B64__;
          setPercent(100);
        } else {
          // Real network download tracking across dots.bin (~913KB) + 4K photo-cutout.png (~2.59MB)
          let dotsLoaded = 0, dotsTotal = 934820;
          let photoLoaded = 0, photoTotal = 2720000;
          const updatePct = () => {
            if (disposed) return;
            const tot = dotsTotal + photoTotal;
            const pct = Math.min(99, Math.floor(((dotsLoaded + photoLoaded) / tot) * 100));
            setPercent(pct);
          };

          const [dBuf, pBuf] = await Promise.all([
            fetchWithProgress('./dots.bin', (l, t) => {
              dotsLoaded = l;
              if (t > 0) dotsTotal = t;
              updatePct();
            }),
            fetchWithProgress('./photo-cutout.png', (l, t) => {
              photoLoaded = l;
              if (t > 0) photoTotal = t;
              updatePct();
            }),
          ]);
          dotsBuf = dBuf;
          const blob = new Blob([pBuf], { type: 'image/png' });
          photoUrl = URL.createObjectURL(blob);
          if (!disposed) setPercent(100);
        }

        if (disposed) return;

        // Upload photo texture
        const img = new Image();
        img.src = photoUrl;
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = (e) => rej(e);
        });
        if (disposed) return;

        const photoTex = new THREE.Texture(img);
        photoTex.colorSpace = THREE.SRGBColorSpace;
        photoTex.generateMipmaps = true;
        photoTex.minFilter = THREE.LinearMipmapLinearFilter;
        photoTex.magFilter = THREE.LinearFilter;
        photoTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        photoTex.needsUpdate = true;
        photoMat.uniforms.uPhotoTex.value = photoTex;

        // Parse binary dot cloud
        const dots = decodeDotsBinary(dotsBuf);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(dots.positions, 3));
        geo.setAttribute('aNormal', new THREE.BufferAttribute(dots.normals, 3));
        geo.setAttribute('aRand', new THREE.BufferAttribute(dots.rands, 1));
        geo.setAttribute('aBright', new THREE.BufferAttribute(dots.brights, 1));
        geo.setAttribute('aHeadW', new THREE.BufferAttribute(dots.headWeights, 1));

        const ringRadiusWorld = (RING_RADIUS_PX / Math.max(1, container!.clientHeight)) * (halfH * 2);

        bustMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uPhotoTex: { value: photoTex },
            uDpr: { value: renderer.getPixelRatio() },
            uPointScale: { value: bounds.pointScale },
            uAssembly: { value: 0.0 },
            uRingRadius: { value: ringRadiusWorld },
            uCamY: { value: camY },
            uIntroBandY: { value: 0.65 },
            uIntroActive: { value: 0.0 },
            uYaw: { value: 0.0 },
            uPitch: { value: 0.0 },
            uCursorPos: { value: new THREE.Vector3(0, 0.1, 0.45) },
            uCursorStrength: { value: 0.0 },
            uRevealBandY: { value: 0.65 },
            uReveal: { value: 0.0 },
          },
          vertexShader: `
            attribute vec3 aNormal;
            attribute float aRand;
            attribute float aBright;
            attribute float aHeadW;

            uniform sampler2D uPhotoTex;
            uniform float uDpr;
            uniform float uPointScale;
            uniform float uAssembly;
            uniform float uRingRadius;
            uniform float uCamY;
            uniform float uIntroBandY;
            uniform float uIntroActive;
            uniform float uYaw;
            uniform float uPitch;
            uniform vec3 uCursorPos;
            uniform float uCursorStrength;
            uniform float uRevealBandY;
            uniform float uReveal;

            varying vec3 vColor;
            varying float vAlpha;

            mat3 rotY(float a) {
              float c = cos(a), s = sin(a);
              return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
            }
            mat3 rotX(float a) {
              float c = cos(a), s = sin(a);
              return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
            }

            void main() {
              // 1. Preloader ring origin -> fly into 3D bust position
              float angle = aRand * 6.2831853 + position.y * 2.1;
              float ringR = uRingRadius * (0.94 + 0.12 * fract(aRand * 17.3));
              vec3 ringPos = vec3(cos(angle) * ringR, uCamY + sin(angle) * ringR, 0.0);

              float stagger = aRand * 0.34;
              float tAsm = clamp((uAssembly - stagger) / (1.0 - stagger + 0.001), 0.0, 1.0);
              float easeAsm = 1.0 - pow(1.0 - tAsm, 3.0);

              // Subtle spiral arc during flight from ring to bust
              vec3 bustPos = position;
              float arc = sin(easeAsm * 3.14159265) * 0.08 * (aRand - 0.5);
              vec3 pos = mix(ringPos, bustPos, easeAsm) + vec3(arc, arc * 0.5, 0.0);

              // 2. Cursor tracking / idle rotation around neck pivot (0, -0.05, 0)
              // Head turns up to ~30 deg, shoulders follow slightly via aHeadW
              float follow = mix(0.18, 1.0, aHeadW);
              mat3 R = rotY(uYaw * follow) * rotX(uPitch * follow);
              vec3 pivot = vec3(0.0, -0.05, 0.0);
              pos = pivot + R * (pos - pivot);
              vec3 nrm = normalize(R * aNormal);

              // 3. Reveal sweep top-to-bottom: above band, dots press flat onto photo, take its colours & fade
              float revealPass = 0.0;
              if (uReveal > 0.001) {
                revealPass = clamp((pos.y - uRevealBandY) / 0.14, 0.0, 1.0);
                pos.z *= (1.0 - smoothstep(0.0, 0.65, revealPass));
              }

              gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);

              // Point size: varies subtly with brightness & randomness
              float baseSize = mix(1.35, 3.35, aBright) * (0.78 + 0.44 * fract(aRand * 13.7));
              float bandFlare = exp(-pow((pos.y - uRevealBandY) / 0.032, 2.0)) * step(0.001, uReveal);
              gl_PointSize = (baseSize + bandFlare * 1.4) * uDpr * uPointScale;

              // Shading: mostly even + key light + rim + cursor point light
              vec3 keyDir = normalize(vec3(0.42, 0.55, 0.72));
              float diffKey = max(0.0, dot(nrm, keyDir));
              float rim = pow(max(0.0, 1.0 - abs(nrm.z)), 2.5) * 0.30;

              vec3 toCursor = uCursorPos - pos;
              float cDist = length(toCursor);
              vec3 cDir = toCursor / max(cDist, 0.001);
              float cursorLight = max(0.0, dot(nrm, cDir)) * exp(-cDist * 2.1) * 0.85 * uCursorStrength;

              // Intro sweep band of light once after assembly
              float introPulse = 0.0;
              if (uIntroActive > 0.5) {
                introPulse = exp(-pow((pos.y - uIntroBandY) / 0.065, 2.0)) * 0.95;
              }

              float even = 0.58;
              float shade = even + 0.34 * diffKey + rim + cursorLight + introPulse;

              // Dim flat underside under chin slightly so additive overlap doesn't band
              float chinUnderside = (pos.y > -0.15 && pos.y < 0.02 && nrm.y < -0.35)
                ? (1.0 - 0.72 * smoothstep(-0.35, -0.78, nrm.y))
                : 1.0;

              // Back-facing attenuation for clean front legibility
              float frontVis = mix(0.24, 1.0, smoothstep(-0.35, 0.25, nrm.z));

              vec3 crimson = vec3(0.64, 0.035, 0.055);
              vec3 highlight = vec3(0.96, 0.22, 0.24);
              vec3 dotCol = mix(crimson, highlight, clamp(cursorLight * 0.75 + introPulse * 0.8 + bandFlare * 0.9, 0.0, 1.0));
              dotCol *= shade * (0.28 + 1.05 * aBright) * 1.35;

              // Sample photo color when revealed (photoTex is linear because of SRGBColorSpace;
              // keep dot transition visually consistent)
              vec2 photoUv = vec2(pos.x / ${PHOTO_ASPECT.toFixed(6)} + 0.5, pos.y + 0.5);
              vec4 pCol = texture2D(uPhotoTex, clamp(photoUv, 0.0, 1.0));
              vec3 pColSrgb = pow(max(pCol.rgb, vec3(0.0)), vec3(1.0 / 2.2));
              vec3 finalCol = mix(dotCol, pColSrgb * 1.12, smoothstep(0.05, 0.55, revealPass));

              float fadeReveal = 1.0 - smoothstep(0.32, 1.0, revealPass);
              float alpha = frontVis * chinUnderside * fadeReveal * smoothstep(0.0, 0.12, easeAsm + 0.08);
              if (uAssembly < 0.001) alpha = 0.0;

              vColor = finalCol;
              vAlpha = clamp(alpha, 0.0, 1.0);
            }
          `,
          fragmentShader: `
            varying vec3 vColor;
            varying float vAlpha;
            void main() {
              if (vAlpha <= 0.005) discard;
              float d = length(gl_PointCoord - 0.5);
              float soft = smoothstep(0.5, 0.06, d);
              float a = soft * vAlpha;
              if (a <= 0.005) discard;
              gl_FragColor = vec4(vColor * a, a);
            }
          `,
        });

        bustPoints = new THREE.Points(geo, bustMat);
        scene.add(bustPoints);

        // Kick off assembly animation immediately!
        assemblyStart = performance.now();
        setReady(true);
      } catch (err) {
        console.error('Error loading WebGL portrait hero assets:', err);
      }
    }

    loadAssets();

    const clockStart = performance.now();
    let prevTime = clockStart;

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;
      const elapsed = (now - clockStart) / 1000;

      dustMat.uniforms.uTime.value = elapsed;
      grainMat.uniforms.uTime.value = elapsed;

      if (bustMat && assemblyStart > 0) {
        // 1. Assembly flight from ring -> bust (1.45s)
        const asmT = Math.min(1, (now - assemblyStart) / 1450);
        bustMat.uniforms.uAssembly.value = asmT;
        bannerMat.uniforms.uAssembly.value = asmT;

        if (asmT >= 1 && introSweepStart < 0) {
          introSweepStart = now;
        }
        // 2. Single downward band of light after assembly (1.15s)
        if (introSweepStart > 0) {
          const swT = (now - introSweepStart) / 1150;
          if (swT <= 1.0) {
            bustMat.uniforms.uIntroActive.value = 1.0;
            bustMat.uniforms.uIntroBandY.value = 0.58 - swT * 1.16;
          } else {
            bustMat.uniforms.uIntroActive.value = 0.0;
          }
        }

        // 3. Cursor tracking + idle drift + Reveal / Back-to-dots state machine
        const st = stateRef.current;
        const maxYaw = (30 * Math.PI) / 180;
        const maxPitch = (8 * Math.PI) / 180;

        if (st.targetMode === 'photo') {
          if (st.animPhase === 'easeToFront') {
            currentYaw += (0 - currentYaw) * Math.min(1, dt * 8.5);
            currentPitch += (0 - currentPitch) * Math.min(1, dt * 8.5);
            bustMat.uniforms.uCursorStrength.value +=
              (0 - bustMat.uniforms.uCursorStrength.value) * Math.min(1, dt * 8.5);
            if (Math.abs(currentYaw) < 0.005 && Math.abs(currentPitch) < 0.005) {
              currentYaw = 0;
              currentPitch = 0;
              bustMat.uniforms.uCursorStrength.value = 0;
              st.animPhase = 'sweeping';
            }
          } else if (st.animPhase === 'sweeping') {
            st.sweepProgress = Math.min(1, st.sweepProgress + dt / 3.6);
            if (st.sweepProgress >= 1) {
              st.animPhase = 'idle';
              st.setRevealedCb(true);
              st.setTransitioningCb(false);
            }
          }
        } else {
          // Mode = 'dots'
          if (st.animPhase === 'sweeping') {
            st.sweepProgress = Math.max(0, st.sweepProgress - dt / 3.0);
            if (st.sweepProgress <= 0) {
              st.animPhase = 'idle';
              st.setRevealedCb(false);
              st.setTransitioningCb(false);
            }
          }

          // Active tracking only when fully in dots mode (not revealed)
          if (st.sweepProgress < 0.05) {
            if (!hasMoved) {
              // Gentle organic idle drift before first cursor move
              const idleX = Math.sin(elapsed * 0.65) * 0.28 + Math.sin(elapsed * 0.31) * 0.1;
              const idleY = Math.cos(elapsed * 0.48) * 0.18;
              smoothCursorX += (idleX - smoothCursorX) * Math.min(1, dt * 2.5);
              smoothCursorY += (idleY - smoothCursorY) * Math.min(1, dt * 2.5);
              bustMat.uniforms.uCursorStrength.value +=
                (0.45 - bustMat.uniforms.uCursorStrength.value) * Math.min(1, dt * 2.5);
            } else {
              smoothCursorX += (targetCursorX - smoothCursorX) * Math.min(1, dt * 5.0);
              smoothCursorY += (targetCursorY - smoothCursorY) * Math.min(1, dt * 5.0);
              bustMat.uniforms.uCursorStrength.value +=
                (1.0 - bustMat.uniforms.uCursorStrength.value) * Math.min(1, dt * 4.5);
            }
            const tYaw = smoothCursorX * maxYaw;
            const tPitch = -smoothCursorY * maxPitch;
            currentYaw += (tYaw - currentYaw) * Math.min(1, dt * 5.5);
            currentPitch += (tPitch - currentPitch) * Math.min(1, dt * 5.5);
          }
        }

        bustMat.uniforms.uYaw.value = currentYaw;
        bustMat.uniforms.uPitch.value = currentPitch;
        bustMat.uniforms.uCursorPos.value.set(
          smoothCursorX * halfW * 0.85,
          camY + smoothCursorY * halfH * 0.85,
          0.42
        );

        // Reveal sweep band: top of banner/portrait down to bottom (-0.76)
        const bandTop = Math.max(0.60, bounds.bannerY + bounds.bannerH * 0.5 + 0.08);
        const bandY = bandTop - st.sweepProgress * (bandTop + 0.76);
        bustMat.uniforms.uReveal.value = st.sweepProgress;
        bustMat.uniforms.uRevealBandY.value = bandY;
        photoMat.uniforms.uReveal.value = st.sweepProgress;
        photoMat.uniforms.uBandY.value = bandY;
        bannerMat.uniforms.uReveal.value = st.sweepProgress;
        bannerMat.uniforms.uBandY.value = bandY;
        dustMat.uniforms.uOpacity.value = 1.0 - st.sweepProgress * 0.7;
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      if (bustPoints) {
        bustPoints.geometry.dispose();
        bustMat?.dispose();
      }
      bannerGeo.dispose();
      bannerMat.dispose();
      bannerTex.dispose();
      photoGeo.dispose();
      photoMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      grainGeo.dispose();
      grainMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const ringRadius = 52;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - percent / 100);

  return (
    <section
      id="hero"
      className="relative w-full h-[100dvh] min-h-[560px] bg-[#070608] overflow-hidden select-none"
    >
      {/* Full-screen Three.js Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Preloader: dark red ring with ONLY the real download percentage */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-500 ${
          ready ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="relative flex items-center justify-center w-32 h-32">
          <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
            <circle
              cx="60"
              cy="60"
              r={ringRadius}
              fill="none"
              stroke="rgba(140, 12, 22, 0.22)"
              strokeWidth="2.5"
            />
            <circle
              cx="60"
              cy="60"
              r={ringRadius}
              fill="none"
              stroke="#9e0914"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringOffset}
              style={{
                filter: 'drop-shadow(0 0 8px rgba(163, 9, 22, 0.7))',
                transition: 'stroke-dashoffset 80ms linear',
              }}
            />
          </svg>
          <span className="absolute text-sm font-mono tracking-wider text-rose-200/90 tabular-nums">
            {percent}%
          </span>
        </div>
      </div>

      {/* Single Reveal / Back to dots button */}
      {ready && (
        <div className="absolute bottom-8 sm:bottom-8 pb-[env(safe-area-inset-bottom)] inset-x-0 z-20 flex items-center justify-center gap-3 px-4">
          <button
            type="button"
            onClick={handleToggleReveal}
            className="whitespace-nowrap shrink-0 px-5 sm:px-6 py-2.5 rounded-full text-[11px] sm:text-xs font-mono uppercase tracking-[0.18em] sm:tracking-[0.22em] text-zinc-100 bg-black/60 hover:bg-[#8a0c16]/85 border border-rose-900/60 hover:border-rose-500/70 backdrop-blur-md transition-all duration-300 shadow-[0_0_24px_rgba(163,9,22,0.28)] cursor-pointer"
          >
            {revealed || (transitioning && stateRef.current.targetMode === 'photo')
              ? 'Back to dots'
              : 'Reveal'}
          </button>

          {onScrollDown && (
            <button
              type="button"
              onClick={onScrollDown}
              aria-label="Scroll to portfolio"
              className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-white bg-black/55 hover:bg-zinc-900/80 border border-white/10 backdrop-blur-md transition-all duration-300 cursor-pointer"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          )}
        </div>
      )}
    </section>
  );
};
