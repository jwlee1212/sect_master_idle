import { useEffect, useRef } from 'react';
import { Application, Assets, Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import type { BattleEngine } from '../engine/battleEngine';
import { useGameStore } from '../store/gameStore';

interface BattleStageProps {
  engine: BattleEngine;
  onRally: (ok: boolean) => void;
  onHudTick: () => void;
}

const HERO_X = [144, 393, 636, 869, 1116];
const HERO_Y = [246, 485, 726, 967, 1201];
const ENEMY_X = [164, 467, 768, 1093];
const ENEMY_Y = [291, 591, 905, 1192];
const WORLD_ZOOM = 0.72; // 넓은 전장 시야 (battle-v6 비율 유지, 캐릭터 키 화면 높이 약 5~6%)

export function BattleStage({ engine, onRally, onHudTick }: BattleStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let destroyed = false;
    const app = new Application();
    let unsubscribe: (() => void) | undefined;
    let initialized = false;

    app
      .init({
        resizeTo: host,
        background: '#D9B87A',
        antialias: false,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true
      })
      .then(async () => {
        if (destroyed) {
          app.destroy(true);
          return;
        }
        initialized = true;
        host.appendChild(app.canvas);
        const syncTicker = () => {
          if (useGameStore.getState().paused) app.stop();
          else app.start();
        };
        syncTicker();
        unsubscribe = useGameStore.subscribe((s, prev) => {
          if (s.paused !== prev.paused) syncTicker();
        });
        const syncWorldBounds = () => {
          engine.setBounds(app.screen.width / WORLD_ZOOM, app.screen.height / WORLD_ZOOM);
        };
        syncWorldBounds();
        const { current, patrolMode } = useGameStore.getState().stage;
        engine.startStage(current, patrolMode);

        const [bgTex, heroSheet, enemySheet] = await Promise.all([
          Assets.load<Texture>('./assets/sprites/bamboo.png'),
          Assets.load<Texture>('./assets/sprites/heroes.png'),
          Assets.load<Texture>('./assets/sprites/enemies.png')
        ]);
        if (destroyed) return;

        heroSheet.source.scaleMode = 'nearest';
        enemySheet.source.scaleMode = 'nearest';

        const heroFrames: Texture[][] = HERO_Y.map((by) =>
          HERO_X.map((cx) => {
            const x = Math.max(0, Math.min(heroSheet.width - 235, Math.round(cx - 117.5)));
            const y = Math.max(0, Math.min(heroSheet.height - 225, Math.round(by - 225)));
            return new Texture({ source: heroSheet.source, frame: new Rectangle(x, y, 235, 225) });
          })
        );

        const enemyFrames: Texture[][] = ENEMY_Y.map((by) =>
          ENEMY_X.map((cx) => {
            const x = Math.max(0, Math.min(enemySheet.width - 312, Math.round(cx - 156)));
            const y = Math.max(0, Math.min(enemySheet.height - 270, Math.round(by - 270)));
            return new Texture({ source: enemySheet.source, frame: new Rectangle(x, y, 312, 270) });
          })
        );

        const bgSprite = new Sprite(bgTex);
        const fitBg = () => {
          bgSprite.width = app.screen.width;
          bgSprite.height = app.screen.height;
        };
        fitBg();
        app.stage.addChild(bgSprite);

        const worldLayer = new Container();
        worldLayer.scale.set(WORLD_ZOOM);
        app.stage.addChild(worldLayer);

        const telegraphGfx = new Graphics();
        worldLayer.addChild(telegraphGfx);

        const actorLayer = new Container();
        actorLayer.sortableChildren = true;
        worldLayer.addChild(actorLayer);

        const vfxGfx = new Graphics();
        vfxGfx.blendMode = 'add';
        worldLayer.addChild(vfxGfx);

        const overlayGfx = new Graphics();
        worldLayer.addChild(overlayGfx);

        const floatLayer = new Container();
        worldLayer.addChild(floatLayer);

        const heroNodes = [0, 1, 2, 3, 4].map((id) => {
          const c = new Container();
          const shadow = new Graphics();
          shadow.ellipse(0, -2, 18, 6).fill({ color: 0x452818, alpha: 0.3 });
          const spr = new Sprite(heroFrames[id][0]);
          spr.anchor.set(0.5, 0.96);
          spr.width = 62;
          spr.height = 60;
          const bar = new Graphics();
          c.addChild(shadow, spr, bar);
          actorLayer.addChild(c);
          return { c, spr, bar };
        });

        const enemyNodes = new Map<number, { c: Container; spr: Sprite; bar: Graphics }>();
        const floatPool: Text[] = [];
        for (let i = 0; i < 24; i++) {
          const t = new Text({
            text: '',
            style: {
              fontFamily: 'system-ui, sans-serif',
              fontSize: 16,
              fontWeight: '900',
              fill: '#FFF8D8',
              stroke: { color: '#262633', width: 4 }
            }
          });
          t.anchor.set(0.5, 1);
          t.visible = false;
          floatLayer.addChild(t);
          floatPool.push(t);
        }

        const petals = Array.from({ length: 24 }, () => ({
          x: Math.random(),
          y: Math.random(),
          s: 0.5 + Math.random() * 0.8
        }));

        let uiAccum = 0;
        let elapsed = 0;

        app.ticker.add((ticker) => {
          const rawDt = Math.min(0.05, ticker.deltaMS / 1000);
          elapsed += rawDt;
          const speed = useGameStore.getState().speed;
          const dt = rawDt * speed;

          const targetW = app.screen.width / WORLD_ZOOM;
          const targetH = app.screen.height / WORLD_ZOOM;
          if (Math.abs(targetW - engine.width) > 1 || Math.abs(targetH - engine.height) > 1) {
            syncWorldBounds();
            fitBg();
          }

          engine.step(dt, rawDt);

          // 1. Boss telegraphs & rally flag
          telegraphGfx.clear();
          for (const e of engine.enemies) {
            if (!e.dead && e.boss && e.slamTelegraph > 0) {
              const total = e.typeKey === 'boss110' ? 2.0 : 1.5;
              const frac = 1 - e.slamTelegraph / total;
              telegraphGfx
                .circle(e.slamX, e.slamY, e.slamRadius)
                .fill({ color: 0xe85648, alpha: 0.22 })
                .stroke({ color: 0xe85648, width: 2.5 });
              telegraphGfx.circle(e.slamX, e.slamY, e.slamRadius * frac).fill({ color: 0xe85648, alpha: 0.34 });
            }
          }
          if (engine.rallyTarget && engine.rallyTimer > 0) {
            const { x, y } = engine.rallyTarget;
            telegraphGfx.circle(x, y, 28).stroke({ color: 0xffcb66, width: 2.5 });
            telegraphGfx.rect(x - 1, y - 30, 3, 30).fill(0x262633);
            telegraphGfx
              .rect(x + 2, y - 30, 18, 12)
              .fill(0x31857b)
              .stroke({ color: 0x262633, width: 1.5 });
          }

          // 2. Sync heroes
          engine.heroes.forEach((h, i) => {
            const node = heroNodes[i];
            node.c.visible = !h.dead;
            if (h.dead) return;
            const frame =
              h.hitFlash > 0 ? 4 : h.atkAnim > 0 ? 3 : h.walkPhase > 0 ? (Math.floor(h.walkPhase) % 2 ? 1 : 2) : 0;
            node.spr.texture = heroFrames[i][frame];
            node.spr.tint = h.hitFlash > 0 ? 0xffcccc : 0xffffff;
            const bounce = h.walkPhase > 0 ? Math.abs(Math.sin(h.walkPhase)) * 3.5 : 0;
            const lunge = h.atkAnim > 0 ? 7 * h.facing : 0;
            node.spr.scale.x = (62 / 235) * (h.facing < 0 ? -1 : 1);
            node.spr.y = -bounce;
            node.c.x = h.x + lunge;
            node.c.y = h.y;
            node.c.zIndex = Math.round(h.y);

            const pct = Math.max(0, Math.min(1, h.hp / Math.max(1, h.maxHp)));
            node.bar.clear();
            node.bar.rect(-17, -62, 34, 5).fill(0x262633);
            node.bar.rect(-16, -61, 32 * pct, 3).fill(0x5cd685);
          });

          // 3. Sync enemies
          const activeUids = new Set<number>();
          for (const e of engine.enemies) {
            if (e.dead) continue;
            activeUids.add(e.uid);
            let node = enemyNodes.get(e.uid);
            if (!node) {
              const c = new Container();
              const shadow = new Graphics();
              shadow.ellipse(0, -2, 19 * e.size, 6 * e.size).fill({ color: 0x452818, alpha: 0.3 });
              const spr = new Sprite(enemyFrames[e.rowIdx][0]);
              spr.anchor.set(0.5, 0.94);
              spr.width = 72 * e.size;
              spr.height = 62 * e.size;
              const bar = new Graphics();
              c.addChild(shadow, spr, bar);
              actorLayer.addChild(c);
              node = { c, spr, bar };
              enemyNodes.set(e.uid, node);
            }
            const frame = e.hitFlash > 0 ? 3 : e.atkAnim > 0 ? 2 : e.walkPhase > 0 ? Math.floor(e.walkPhase) % 2 : 0;
            node.spr.texture = enemyFrames[e.rowIdx][frame];
            node.spr.tint = e.hitFlash > 0 ? 0xffdddd : 0xffffff;
            const bounce = e.walkPhase > 0 ? Math.abs(Math.sin(e.walkPhase)) * 3.5 : 0;
            node.spr.scale.x = ((72 * e.size) / 312) * (e.facing > 0 ? -1 : 1);
            node.spr.y = -bounce;
            node.c.x = e.x + (e.atkAnim > 0 ? 6 * e.facing : 0);
            node.c.y = e.y;
            node.c.zIndex = Math.round(e.y);

            const bw = 34 * e.size;
            const bhY = -64 * e.size;
            const pct = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
            node.bar.clear();
            node.bar.rect(-bw / 2 - 1, bhY, bw + 2, 5).fill(0x262633);
            node.bar.rect(-bw / 2, bhY + 1, bw * pct, 3).fill(0xe85648);

            if (engine.isEnemyArmorBroken(e)) {
              const sy = bhY - 12;
              node.bar
                .poly([0, sy - 7, 7, sy - 4, 5, sy + 4, 0, sy + 7, -5, sy + 4, -7, sy - 4])
                .fill(0xe85648)
                .stroke({ color: 0x262633, width: 1.5 });
              node.bar
                .moveTo(0, sy - 5)
                .lineTo(-2, sy)
                .lineTo(2, sy + 4)
                .stroke({ color: 0xfff2ce, width: 1.5 });
            }
          }
          for (const [uid, node] of enemyNodes) {
            if (!activeUids.has(uid)) {
              actorLayer.removeChild(node.c);
              node.c.destroy({ children: true });
              enemyNodes.delete(uid);
            }
          }

          // 4. ADD-blended GPU VFX
          vfxGfx.clear();
          overlayGfx.clear();
          for (const v of engine.vfx) {
            const f = Math.min(1, v.t / v.dur);
            const alpha = Math.max(0, 1 - f);
            const col = parseInt(v.color.replace('#', ''), 16);
            if (v.type === 'slash' && v.tx !== undefined && v.ty !== undefined) {
              const cx = v.x + (v.tx - v.x) * f;
              const cy = v.y + (v.ty - v.y) * f;
              vfxGfx.arc(cx, cy, 22 + f * 18, -0.95, 0.95).stroke({ color: col, width: 6 * (1 - f * 0.4), alpha });
              vfxGfx.arc(cx, cy, 18 + f * 14, -0.8, 0.8).stroke({ color: 0xffffff, width: 2.5, alpha: alpha * 0.8 });
            } else if (v.type === 'dart' && v.tx !== undefined && v.ty !== undefined) {
              const cx = v.x + (v.tx - v.x) * f;
              const cy = v.y + (v.ty - v.y) * f;
              vfxGfx
                .moveTo(cx - (v.tx - v.x) * 0.18, cy - (v.ty - v.y) * 0.18)
                .lineTo(cx, cy)
                .stroke({ color: col, width: 3.5, alpha });
            } else if (v.type === 'impact') {
              vfxGfx.circle(v.x, v.y, 12 + f * 38).stroke({ color: col, width: 5 * alpha, alpha });
              vfxGfx.circle(v.x, v.y, 6 + f * 20).fill({ color: 0xffeb99, alpha: alpha * 0.45 });
            } else if (v.type === 'lotus') {
              vfxGfx.ellipse(v.x, v.y, 18 + f * 18, 7 + f * 6).stroke({ color: 0x6ff0a5, width: 3.5, alpha });
            } else if (v.type === 'slam' && v.r) {
              overlayGfx.circle(v.x, v.y, v.r).fill({ color: 0xe85648, alpha: alpha * 0.48 });
            } else if (v.type === 'coin') {
              overlayGfx
                .circle(v.x, v.y - f * 26, 5)
                .fill({ color: 0xffcb66, alpha })
                .stroke({ color: 0x262633, width: 1.5, alpha });
            }
          }

          for (const p of petals) {
            const px = ((p.x * engine.width + elapsed * 22 * p.s) % (engine.width + 24)) - 12;
            const py = ((p.y * engine.height + elapsed * 30 * p.s) % (engine.height + 24)) - 12;
            overlayGfx.rect(px, py, 5, 3).fill({ color: 0xffc2d1, alpha: 0.85 });
          }

          for (let i = 0; i < floatPool.length; i++) {
            const fl = engine.floats[i];
            const txt = floatPool[i];
            if (!fl) {
              txt.visible = false;
              continue;
            }
            const f = 1 - fl.life / fl.maxLife;
            txt.visible = true;
            txt.text = fl.text;
            txt.style.fill = fl.color;
            txt.style.fontSize = fl.big ? 20 : 15;
            txt.x = fl.x;
            txt.y = fl.y - f * 30;
            txt.alpha = Math.min(1, fl.life * 3);
          }

          uiAccum += rawDt;
          if (uiAccum >= 0.1) {
            uiAccum = 0;
            onHudTick();
          }
        });
      });

    return () => {
      destroyed = true;
      unsubscribe?.();
      if (initialized) app.destroy(true, { children: true });
    };
  }, [engine, onHudTick]);

  return (
    <div
      ref={hostRef}
      className="battle-stage"
      onPointerDown={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const worldX = (e.clientX - rect.left) / WORLD_ZOOM;
        const worldY = (e.clientY - rect.top) / WORLD_ZOOM;
        const ok = engine.triggerRally(worldX, worldY);
        onRally(ok);
      }}
    />
  );
}
