import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const dir = 'public/assets/sprites/';
const source = PNG.sync.read(readFileSync(dir + 'enemies.png'));
const atlas = new PNG({ width: 2048, height: 1024 });
const xs = [0, 320, 607, 950, source.width];
const ys = [0, 330, 620, 940, source.height];
// Source pose, vertical scale and shoulder shift for each keyframe.
// Idle/breathe, stride/pass, wind-up/strike, recoil/recovery.
const poses = [[0,1,0],[0,.97,2],[1,1,0],[1,.94,-8],[0,.94,13],[2,1,0],[3,1,0],[3,.91,10]];
for (let row = 0; row < 4; row++) {
  for (const [col, [pose, scale, lean]] of poses.entries()) {
    const points = [];
    let left = source.width, right = 0, foot = 0;
    for (let y = ys[row]; y < ys[row+1]; y++) {
      for (let x = xs[pose]; x < xs[pose+1]; x++) {
        const i = (y * source.width + x) * 4;
        if (source.data[i+3] < 32) continue;
        points.push([x,y,i]);
        left = Math.min(left,x);
        right = Math.max(right,x);
        foot = Math.max(foot,y);
      }
    }
    for (const [x,y,i] of points) {
      const height = (foot-y)*.8;
      const dx = 128 + Math.round((x-(left+right)/2)*.8 + lean*height/180);
      const dy = 239 - Math.round(height*scale);
      if (dx<0 || dx>=256 || dy<0) throw Error('Sprite overflow');
      source.data.copy(atlas.data, ((row*256+dy)*atlas.width+col*256+dx)*4, i, i+4);
    }
  }
}
writeFileSync(dir+'enemies_v2.png', PNG.sync.write(atlas));
