import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const valley = fileURLToPath(new URL('../', import.meta.url));
const checked = await build({
  stdin: {
    resolveDir: valley,
    sourcefile: 'waterfalls-inspection.mts',
    loader: 'ts',
    contents: `
      import assert from 'node:assert/strict';
      import {readFileSync} from 'node:fs';
      import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
      import {Scene} from '@babylonjs/core/scene';
      import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
      import {Vector3} from '@babylonjs/core/Maths/math.vector';
      import {Valley} from './src/world.ts';
      import {Z} from './src/space.ts';
      import {riverLevel} from './src/riverside.ts';
      import {FallsView} from './src/waterfalls.ts';

      export function check(path) {
        const map = JSON.parse(readFileSync(path, 'utf8'));
        const world = new Valley(map);
        const engine = new NullEngine({renderWidth: 1280, renderHeight: 720});
        const scene = new Scene(engine);
        const camera = new FreeCamera('checks', new Vector3(0, 2, -4), scene);
        camera.getViewMatrix(true);
        const view = new FallsView(scene, world);
        const meshPairs = [];
        for (const [i, fall] of map.falls.entries()) {
          assert.ok(fall.pool && fall.outlet?.length > 2, '运行验收前先重建带开凿数据的地图');
          const water = scene.getMeshByName('瀑布水景 ' + (i + 1));
          const spray = scene.getMeshByName('浪花喷雾 ' + (i + 1));
          assert.ok(water && spray);
          assert.ok(!water.isPickable && !spray.isPickable);
          assert.ok(water.getTotalIndices() / 3 > 500 && water.getTotalIndices() / 3 < 1100);
          assert.equal(spray.getTotalIndices() / 3, 76);
          const coordinates = water.getVerticesData('position');
          assert.ok(coordinates.every(Number.isFinite));
          assert.ok(coordinates.some((coordinate, index) => index % 3 === 2 && Math.abs(coordinate + fall.pool.z) < .001));
          // Inspect actual mesh boundaries. The path anchors alone cannot
          // detect an open side or a lip suspended above the receiving river.
          const colors = water.getVerticesData('color');
          const uv = water.getVerticesData('uv');
          const triangles = water.getIndices();
          const firstStream = colors.findIndex((v,k)=>k%4===0&&v===2)/4;
          const firstPool = colors.findIndex((v,k)=>k%4===0&&v===1)/4;
          const boundary = new Map();
          for(let n=0;n<triangles.length;n+=3) {
            for(let j=0;j<3;j++) {
              const a=triangles[n+j],b=triangles[n+(j+1)%3];
              const key=Math.min(a,b)*65536+Math.max(a,b);
              if(boundary.has(key))boundary.delete(key);else boundary.set(key,[a,b]);
            }
          }
          let highest=-Infinity, visible=0;
          for(const [a,b] of boundary.values()){
            if(a<firstPool||b<firstPool)continue;
            for(let j=0;j<=10;j++){
              const sample=k=>coordinates[3*a+k]*(1-j/10)+coordinates[3*b+k]*(j/10);
              const x=sample(0),y=sample(1),z=-sample(2),ground=world.ground(x,z);
              const roof=a>=firstStream?Math.max(ground,riverLevel(x,z,ground)):ground;
              highest=Math.max(highest,y-roof);
            }
          }
          assert.ok(highest<0,'水面边界离地 '+highest+' m');
          for(let k=firstStream;k<coordinates.length/3;k++){
            const x=coordinates[3*k],y=coordinates[3*k+1],z=-coordinates[3*k+2];
            const ground=world.ground(x,z);
            if(Math.abs(z-Z(32))<.44)assert.ok(y<ground,'支流盖住北侧踏石');
            if(uv[2*k]===.5 && y>Math.max(ground,riverLevel(x,z,ground)))visible++;
          }
          assert.ok(visible>=6,'支流主体被掩埋');
          let minimum = Infinity;
          for (let j = 1; j < fall.outlet.length; j++) {
            const a = fall.outlet[j - 1];
            const b = fall.outlet[j];
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const meters = Math.hypot(dx, dz);
            const steps = Math.ceil(meters / .12);
            for (let k = 0; k <= steps; k++) {
              const t = k / steps;
              const x = a.x + dx * t;
              const z = a.z + dz * t;
              const level = a.y + (b.y - a.y) * t;
              const width = a.halfWidth + (b.halfWidth - a.halfWidth) * t;
              for (const offset of [-.8, 0, .8]) {
                const ground = world.ground(x - dz / meters * width * offset, z + dx / meters * width * offset);
                minimum = Math.min(minimum, level - ground);
              }
            }
          }
          assert.ok(minimum > 0, '水道被地形盖住');
          view.update(1, fall.pool, false);
          assert.ok(water.isEnabled() && spray.isEnabled());
          view.update(2, {x: fall.pool.x, z: fall.pool.z - 24}, true);
          assert.ok(water.isEnabled() && !spray.isEnabled());
          view.update(3, {x: 800, z: -800}, false);
          assert.ok(scene.meshes.every(mesh => !mesh.isEnabled()));
          meshPairs.push({triangles: water.getTotalIndices() / 3, sprayTriangles: 76, clearance: +minimum.toFixed(3),
            buriedBy: +(-highest).toFixed(3), visibleCenterSamples: visible});
        }
        assert.equal(scene.meshes.length, map.falls.length * 2);
        assert.equal(scene.materials.filter(material => material.name.startsWith('瀑')).length, 2);
        scene.dispose();
        engine.dispose();
        return meshPairs;
      }
    `
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false
});
const url = 'data:text/javascript;base64,' + Buffer.from(checked.outputFiles[0].contents).toString('base64');
const {check} = await import(url);
console.log(JSON.stringify(check(fileURLToPath(new URL('../../game/assets/valley.json', import.meta.url))), null, 2));
