import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type Status = 'clear' | 'recalled-since' | 'recalled-outdated' | 'updated';
export interface Cert { id: string; name: string; course: string; date: string; status: Status }

const INK = '#1b2a3a';
const BACK: Record<string, [string, string, string]> = {
  'recalled-since': ['#f0a81c', '#1b1405', 'Changed after'],
  'recalled-outdated': ['#c8302a', '#ffffff', 'Out of date then'],
};

function paint(c: Cert, face: 'front' | 'back'): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 224;
  const g = cv.getContext('2d')!;
  const fit = (text: string, y: number, size: number, weight: number) => {
    do g.font = `${weight} ${size}px "Archivo Variable", sans-serif`; while (g.measureText(text).width > 276 && --size > 12);
    g.fillText(text, 160, y);
  };
  g.textAlign = 'center';
  if (face === 'back') {
    const [bg, fg, why] = BACK[c.status] ?? BACK['recalled-since'];
    g.fillStyle = bg; g.fillRect(0, 0, 320, 224);
    g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(12, 12, 296, 200);
    g.fillStyle = fg; fit('Recalled', 76, 52, 800); fit(c.name, 132, 30, 650); fit(why, 178, 26, 500);
  } else if (c.status === 'updated') {
    g.fillStyle = '#1f7a4d'; g.fillRect(0, 0, 320, 224);
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(12, 12, 296, 200);
    g.fillStyle = '#fff'; fit('Up to date', 82, 48, 800); fit(c.name, 136, 30, 650);
    g.lineWidth = 9; g.beginPath(); g.moveTo(136, 174); g.lineTo(154, 192); g.lineTo(188, 158); g.stroke();
  } else {
    g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 320, 224);
    g.strokeStyle = '#2c4a66'; g.lineWidth = 3; g.strokeRect(10, 10, 300, 204);
    g.lineWidth = 1; g.strokeRect(17, 17, 286, 190);
    g.fillStyle = INK; fit('Certificate', 58, 30, 750);
    fit(c.name, 108, 34, 600);
    g.fillStyle = '#5b6b7b'; fit(c.course, 140, 19, 500); fit(c.date, 190, 19, 500);
    g.beginPath(); g.arc(266, 178, 22, 0, Math.PI * 2); g.fillStyle = '#b9973e'; g.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

interface Item { mesh: THREE.Mesh; mats: THREE.MeshStandardMaterial[]; status: Status; key: string; from: number; to: number; start: number }

/** The certificate wall. Cards turn over when recalled and turn back, sealed green, once the person is up to date. */
export default function Wall({ certs, onPick }: { certs: Cert[]; onPick: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ update: (c: Cert[]) => void }>(null);
  const pick = useRef(onPick); pick.current = onPick;

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { el.textContent = 'This browser cannot draw the 3D wall. Use the list view below.'; return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 500);
    scene.add(new THREE.HemisphereLight('#ffffff', '#31465c', 1.15));
    const sun = new THREE.DirectionalLight('#fff3df', 1.0);
    sun.position.set(-9, 14, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 80 });
    scene.add(sun);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.32 }));
    back.position.z = -0.45; back.receiveShadow = true; scene.add(back);
    const geo = new THREE.BoxGeometry(1.32, 0.924, 0.05);
    const edge = new THREE.MeshStandardMaterial({ color: '#d9d6cc' });
    const items = new Map<string, Item>();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let size = { w: 1, h: 1, cols: 1, rows: 1 }, frame = 0, order: string[] = [];
    const tilt = { x: 0, y: 0 };

    const draw = () => {
      frame = 0;
      const now = performance.now(); let moving = false;
      for (const it of items.values()) {
        const p = Math.min(1, Math.max(0, (now - it.start) / 700));
        const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
        it.mesh.rotation.y = it.from + (it.to - it.from) * e;
        it.mesh.position.z = Math.sin(p * Math.PI) * 1.1;
        if (p < 1) moving = true;
      }
      const dist = Math.max((size.rows * 1.08 + 1) / 2, (size.cols * 1.46 + 1) / 2 / camera.aspect) / Math.tan(THREE.MathUtils.degToRad(16));
      camera.position.set(tilt.x * dist * 0.07, -dist * 0.09 - tilt.y * dist * 0.04, dist); camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      if (moving) request();
    };
    const request = () => { frame ||= requestAnimationFrame(draw); };

    const layout = () => {
      size.w = el.clientWidth || 1; size.h = el.clientHeight || 1;
      renderer.setSize(size.w, size.h); camera.aspect = size.w / size.h; camera.updateProjectionMatrix();
      size.cols = Math.max(1, Math.round(Math.sqrt(order.length * camera.aspect * 0.74)));
      size.rows = Math.ceil(order.length / size.cols) || 1;
      order.forEach((id, i) => items.get(id)!.mesh.position.set((i % size.cols - (size.cols - 1) / 2) * 1.46, ((size.rows - 1) / 2 - Math.floor(i / size.cols)) * 1.08, 0));
      request();
    };

    const dispose = (it: Item) => it.mats.forEach(m => { m.map?.dispose(); m.dispose(); });
    api.current = {
      update(list) {
        const changedSet = list.length !== order.length || list.some((c, i) => c.id !== order[i]);
        const ids = new Set(list.map(c => c.id));
        for (const [id, it] of items) if (!ids.has(id)) { scene.remove(it.mesh); dispose(it); items.delete(id); }
        let turned = 0;
        const now = performance.now();
        for (const c of list) {
          const key = `${c.name}|${c.course}|${c.date}|${c.status}`;
          let it = items.get(c.id);
          if (!it) {
            const mats = [new THREE.MeshStandardMaterial({ roughness: 0.75 }), new THREE.MeshStandardMaterial({ roughness: 0.6 })];
            const mesh = new THREE.Mesh(geo, [edge, edge, edge, edge, mats[0], mats[1]]);
            mesh.castShadow = true; mesh.userData.id = c.id; scene.add(mesh);
            it = { mesh, mats, status: 'clear', key: '', from: 0, to: 0, start: 0 }; items.set(c.id, it);
          }
          if (it.key === key) continue;
          const recalled = c.status.startsWith('recalled');
          const paintFace = (i: number, face: 'front' | 'back') => { it!.mats[i].map?.dispose(); const m = it!.mats[i]; m.map = paint(c, face); m.emissiveMap = m.map; m.emissive.set('#ffffff'); m.emissiveIntensity = 0.42; m.needsUpdate = true; };
          if (recalled) paintFace(1, 'back'); else paintFace(0, 'front');
          if (!it.key && recalled) paintFace(0, 'front');
          const to = recalled ? Math.PI : 0;
          if (to !== it.to) { it.from = it.mesh.rotation.y; it.to = to; it.start = reduce ? 0 : now + Math.min(1600, turned++ * 11); }
          it.key = key; it.status = c.status;
        }
        order = list.map(c => c.id);
        if (changedSet) layout(); else request();
      },
    };

    const ray = new THREE.Raycaster();
    const hit = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      return ray.intersectObjects([...items.values()].map(i => i.mesh))[0]?.object.userData.id as string | undefined;
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      if (!reduce) { tilt.x = (e.clientX - r.left) / r.width - 0.5; tilt.y = (e.clientY - r.top) / r.height - 0.5; }
      const id = hit(e); renderer.domElement.style.cursor = id && items.get(id)!.status.startsWith('recalled') ? 'pointer' : 'default';
      request();
    };
    const click = (e: PointerEvent) => { const id = hit(e); if (id) pick.current(id); };
    el.addEventListener('pointermove', move); el.addEventListener('click', click as EventListener);
    const ro = new ResizeObserver(layout); ro.observe(el);
    return () => {
      ro.disconnect(); cancelAnimationFrame(frame); el.removeEventListener('pointermove', move); el.removeEventListener('click', click as EventListener);
      items.forEach(dispose); geo.dispose(); edge.dispose(); renderer.dispose(); renderer.domElement.remove(); api.current = null;
    };
  }, []);

  useEffect(() => { void document.fonts.load('600 30px "Archivo Variable"').finally(() => api.current?.update(certs)); }, [certs]);

  const n = certs.filter(c => c.status.startsWith('recalled')).length;
  return <div className="wall" ref={host} role="img" aria-label={`Wall of ${certs.length} certificates, ${n} recalled. The list view holds the same information as text.`} />;
}
