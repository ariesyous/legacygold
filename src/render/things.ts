import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { ground } from '../sim/town';
import type { World } from '../sim/types';
import { Geo, Kind } from './geo';
import { T } from './textures';

const MOST = 24;
/** Small things that come and go: vegetables in flight, and gold on the ground. */
export class Things {
  readonly meshes: Mesh[]; private at: Float32Array[];
  constructor(scene: Scene, mat: ShaderMaterial) {
    const cabbage = new Geo(), turnip = new Geo(), egg = new Geo(), gold = new Geo();
    cabbage.ball(0, 0, 0, 0.15, 0.13, 0.15, { c: 0x7d9a52, t: T.cloth }, { n: 7, rough: 0.3 }); turnip.ball(0, 0, 0, 0.11, 0.11, 0.11, { c: 0xb06a7a, t: T.skin }, { n: 7 }); turnip.cyl(0, 0.14, 0, 0.03, 0.05, 0.12, 5, { c: 0x6f8a4a }); egg.ball(0, 0, 0, 0.06, 0.08, 0.06, { c: 0xe0d8c4, t: T.skin }, { n: 6 });
    gold.box(0.03, 0, 0, 0.19, 0.14, 0.15, { c: 0xf6b81c, k: Kind.gold }, { ry: 0.6, rz: 0.4 }); gold.box(-0.12, -0.03, 0.08, 0.11, 0.1, 0.1, { c: 0xf6b81c, k: Kind.gold }, { ry: 1.2 });
    this.meshes = [cabbage, turnip, egg, gold].map((g, i) => { const m = g.build('thing' + i, scene); m.material = mat; return m; });
    this.at = this.meshes.map((m) => { const a = new Float32Array(MOST * 16); m.thinInstanceSetBuffer('matrix', a, 16, false); return a; });
  }
  update(w: World, time: number) {
    const put = (kind: number, list: { x: number; y: number; z: number; spin: number }[]) => {
      const a = this.at[kind]; a.fill(0); list.slice(0, MOST).forEach((q, i) => { const s = Math.sin(q.spin), c = Math.cos(q.spin); a.set([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, q.x, q.y, q.z, 1], i * 16); });
      this.meshes[kind].thinInstanceBufferUpdated('matrix');
    };
    for (let k = 0; k < 3; k++) put(k, w.thrown.filter((t) => t.kind === k).map((t) => ({ ...t, spin: Math.floor(time * 12) * 0.8 })));
    put(3, w.nuggets.filter((n) => n.back <= 0).map((n) => ({ x: n.x, z: n.z, y: ground(n.x, n.z) + n.y, spin: 0 })));
  }
}
