import { useEffect, useRef } from 'react';
import { Application, Assets, Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import type { BattleEngine } from '../engine/battleEngine';
import party from '../engine/party';
import { useGameStore } from '../store/gameStore';

interface BattleStageProps {
  engine: BattleEngine;
  onRally: (ok: boolean) => void;
  onHudTick: () => void;
  reducedMotion?: boolean;
}

const CELL = 256;

const COLS = 8;
const FOOT_ANCHOR_Y = 240 / CELL;
// 390px viewport visual presence: heroes ~60px screen height, regular enemies ~55px, bosses ~98-108px
const HERO_RENDER_SIZE = 84;
const ENEMY_SIZE = 89;
const frames = (sheet: Texture, rows: number) =>
  Array.from({ length: rows }, (_, row) =>
    Array.from(
      { length: COLS },
      (_, col) =>
        new Texture({
          source: sheet.source,
          frame: new Rectangle(col * CELL, row * CELL, CELL, CELL)
        })
    )
  );

const WORLD_ZOOM = 0.72; // Simulation coordinate space stays identical to v0.2.0

/**
 * Purely visual vertical camera offset so compact screens (e.g. 320x640) frame all 5 heroes
 * cleanly in the open courtyard above floating bottom battle-controls without altering simulation math.
 */
function getSafeCameraOffsetY(screenHeight: number): number {
  if (screenHeight < 400) return Math.round((400 - screenHeight) * 0.22) - 4;
  return -4;
}

export function BattleStage({ engine, onRally, onHudTick, reducedMotion = false }: BattleStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const reducedMotionRef = useRef(reducedMotion);
  const camOffsetYRef = useRef(0);
  reducedMotionRef.current = reducedMotion;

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
        const syncWorldBounds = (rescaleActors = false) => {
          const prevW = engine.width;
          const prevH = engine.height;
          engine.setBounds(app.screen.width / WORLD_ZOOM, app.screen.height / WORLD_ZOOM);
          camOffsetYRef.current = getSafeCameraOffsetY(app.screen.height);
          if (rescaleActors && prevW > 0 && prevH > 0) {
            const rx = engine.width / prevW;
            const ry = engine.height / prevH;
            for (const h of engine.heroes) {
              h.x = Math.max(24, Math.min(engine.width - 24, h.x * rx));
              h.y = Math.max(90, Math.min(engine.height - 28, h.y * ry));
            }
            for (const e of engine.enemies) {
              e.x = e.x * rx;
              e.y = Math.max(90, Math.min(engine.height - 28, e.y * ry));
            }
          }
        };
        const [bgTex, heroSheet, enemySheet, escortSheet] = await Promise.all([
          Assets.load<Texture>('./assets/sprites/bamboo.png'),
          Assets.load<Texture>('./assets/sprites/heroes_v2.png'),
          Assets.load<Texture>('./assets/sprites/enemies_v2.png'),
          Assets.load<Texture>('./assets/sprites/doyun.png')
        ]);
        // The local HUD fonts change the available height. Measure the arena once layout has settled.
        await document.fonts.ready;
        if (destroyed) return;
        app.resize();
        syncWorldBounds(false);
        const { current, patrolMode } = useGameStore.getState().stage;
        engine.startStage(current, patrolMode);

        heroSheet.source.scaleMode = 'nearest';
        enemySheet.source.scaleMode = 'nearest';

        escortSheet.source.scaleMode = 'nearest';
        const heroFrames = party.map(({ discipleId }) =>
          Array.from({ length: COLS }, (_, col) => new Texture({
            source: discipleId === 5 ? escortSheet.source : heroSheet.source,
            frame: new Rectangle(col * CELL, (discipleId === 5 ? 0 : discipleId) * CELL, CELL, CELL)
          }))
        );
        const enemyFrames = frames(enemySheet, 4);

        const bgSprite = new Sprite(bgTex);
        const fitBg = () => {
          bgSprite.width = app.screen.width + 12;
          bgSprite.height = app.screen.height + 12;
          bgSprite.x = -6;
          bgSprite.y = -6;
        };
        fitBg();
        app.stage.addChild(bgSprite);

        const worldLayer = new Container();
        worldLayer.scale.set(WORLD_ZOOM);
        worldLayer.y = camOffsetYRef.current;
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

        const heroNodes = party.map(({ id }) => {
          const c = new Container();
          const shadow = new Graphics();
          shadow.ellipse(0, -1, 22, 7).fill({ color: 0x292334, alpha: 0.34 });
          const spr = new Sprite(heroFrames[id][0]);
          spr.anchor.set(0.5, FOOT_ANCHOR_Y);
          spr.width = HERO_RENDER_SIZE;
          spr.height = HERO_RENDER_SIZE;
          const bar = new Graphics();
          c.addChild(shadow, spr, bar);
          actorLayer.addChild(c);
          return { c, spr, bar };
        });

        const enemyNodes = new Map<number, { c: Container; spr: Sprite; bar: Graphics }>();
        const floatPool: Text[] = [];
        for (let i = 0; i < 32; i++) {
          const t = new Text({
            text: '',
            style: {
              fontFamily: 'Jua, Galmuri11, system-ui, sans-serif',
              fontSize: 22,
              fontWeight: '700',
              fill: '#FFF3D1',
              stroke: { color: '#292334', width: 4.5 }
            }
          });
          t.anchor.set(0.5, 1);
          t.visible = false;
          floatLayer.addChild(t);
          floatPool.push(t);
        }

        const petals = Array.from({ length: 22 }, () => ({
          x: Math.random(),
          y: Math.random(),
          s: 0.55 + Math.random() * 0.85,
          kind: Math.random() > 0.35 ? 'petal' : 'mote'
        }));

        let uiAccum = 0;
        let elapsed = 0;
        let shakeTimer = 0;
        let shakeMag = 0;
        let visualHitstop = 0;
        let lastComboTotal = 0;
        let lastBigFloatCount = 0;

        app.canvas.dataset.ready = 'true';
        app.ticker.add((ticker) => {
          const rawDt = Math.min(0.05, ticker.deltaMS / 1000);
          elapsed += rawDt;
          const speed = useGameStore.getState().speed;
          const dt = rawDt * speed;

          const targetW = app.screen.width / WORLD_ZOOM;
          const targetH = app.screen.height / WORLD_ZOOM;
          if (Math.abs(targetW - engine.width) > 1 || Math.abs(targetH - engine.height) > 1) {
            syncWorldBounds(true);
            fitBg();
          }

          // Simulation ALWAYS runs cleanly at fixed dt — visual hitstop never alters combat math!
          engine.step(dt, rawDt);

          // Detect visual-only impact triggers (combos, crits, slams)
          const comboTotal = engine.comboCount;
          if (comboTotal < lastComboTotal) lastComboTotal = 0;
          if (comboTotal > lastComboTotal) {
            lastComboTotal = comboTotal;
            if (!reducedMotionRef.current) {
              shakeTimer = 0.22;
              shakeMag = 6;
              visualHitstop = 0.048;
            }
          }
          const bigCount = engine.floats.filter((f) => f.big && f.life > f.maxLife - 0.06).length;
          if (bigCount > lastBigFloatCount && !reducedMotionRef.current) {
            shakeTimer = Math.max(shakeTimer, 0.11);
            shakeMag = Math.max(shakeMag, 3.2);
            visualHitstop = Math.max(visualHitstop, 0.042);
          }
          lastBigFloatCount = bigCount;

          if (visualHitstop > 0) {
            visualHitstop = Math.max(0, visualHitstop - rawDt);
          }

          const baseY = camOffsetYRef.current;
          // Camera shake + gentle ambient background parallax
          if (shakeTimer > 0 && !reducedMotionRef.current) {
            shakeTimer = Math.max(0, shakeTimer - rawDt);
            const sx = (Math.random() - 0.5) * 2 * shakeMag;
            const sy = (Math.random() - 0.5) * 2 * shakeMag;
            worldLayer.x = sx;
            worldLayer.y = baseY + sy;
          } else {
            worldLayer.x = 0;
            worldLayer.y = baseY;
          }
          if (!reducedMotionRef.current) {
            bgSprite.x = -6 + Math.sin(elapsed * 0.45) * 3;
          }

          // 1. Boss telegraphs & rally flag
          telegraphGfx.clear();
          for (const e of engine.enemies) {
            if (!e.dead && e.boss && e.slamTelegraph > 0) {
              const total = e.typeKey === 'boss110' ? 2.0 : 1.5;
              const frac = 1 - e.slamTelegraph / total;
              telegraphGfx
                .circle(e.slamX, e.slamY, e.slamRadius)
                .fill({ color: 0xd94b3d, alpha: 0.22 })
                .stroke({ color: 0xd94b3d, width: 3 });
              telegraphGfx.circle(e.slamX, e.slamY, e.slamRadius * frac).fill({ color: 0xd94b3d, alpha: 0.38 });
            }
          }
          if (engine.rallyTarget && engine.rallyTimer > 0) {
            const { x, y } = engine.rallyTarget;
            telegraphGfx.circle(x, y, 30).stroke({ color: 0xffbe43, width: 3 });
            telegraphGfx.rect(x - 1.5, y - 34, 3, 34).fill(0x292334);
            telegraphGfx
              .rect(x + 1.5, y - 34, 22, 13)
              .fill(0x287b67)
              .stroke({ color: 0x292334, width: 1.5 });
          }

          // 2. Sync heroes (8-frame heroes_v2.png + crisp foot anchor y=240)
          engine.heroes.forEach((h, i) => {
            const node = heroNodes[i];
            node.c.visible = !h.dead;
            if (h.dead) return;
            const atkFrac = h.atkAnim > 0 ? h.atkAnim / Math.max(0.01, h.atkTotal || 0.22) : 0;
            const frame =
              h.hitFlash > 0
                ? 7
                : h.ultAnim > 0
                  ? 6
                  : h.atkAnim > 0
                    ? atkFrac > 0.56
                      ? 4
                      : 5
                    : h.walkPhase > 0
                      ? Math.floor(h.walkPhase) % 2
                        ? 2
                        : 3
                      : reducedMotionRef.current
                        ? 0
                        : Math.floor(elapsed * 2.4 + i * 0.7) % 2
                          ? 1
                          : 0;
            node.spr.texture = heroFrames[i][frame];
            node.spr.tint = h.hitFlash > 0 ? 0xffc8c8 : h.ultAnim > 0 ? 0xfff5d6 : 0xffffff;
            const bounce = visualHitstop > 0 ? 0 : h.walkPhase > 0 ? Math.abs(Math.sin(h.walkPhase)) * 3.5 : 0;
            const lunge = h.atkAnim > 0 && atkFrac <= 0.56 ? 9 * h.facing : h.hitFlash > 0 ? -4 * h.facing : 0;
            const scaleX = (HERO_RENDER_SIZE / CELL) * (h.facing < 0 ? -1 : 1);
            node.spr.scale.x = scaleX;
            node.spr.y = -bounce;
            node.c.x = h.x + lunge;
            node.c.y = h.y;
            node.c.zIndex = Math.round(h.y);

            const pct = Math.max(0, Math.min(1, h.hp / Math.max(1, h.maxHp)));
            node.bar.y = party[i].trait === 'escort' ? -7 : 0;
            node.bar.clear();
            if (h.shieldHp > 0) node.bar.rect(-19, -80, 38 * Math.min(1, h.shieldHp / (h.maxHp * .15)), 3).fill(0x78e4ff);
            node.bar.rect(-20, -76, 40, 6).fill(0x292334);
            node.bar.rect(-19, -75, 38 * pct, 4).fill(0x65ce75);
          });

          // 3. Sync enemies (8-frame enemies_v2.png + armor-break cracked shield)
          const activeUids = new Set<number>();
          for (const e of engine.enemies) {
            if (e.dead) continue;
            activeUids.add(e.uid);
            let node = enemyNodes.get(e.uid);
            if (!node) {
              const c = new Container();
              const shadow = new Graphics();
              shadow.ellipse(0, -1, 22 * e.size, 7 * e.size).fill({ color: 0x292334, alpha: 0.34 });
              const spr = new Sprite(enemyFrames[e.rowIdx][0]);
              spr.anchor.set(0.5, FOOT_ANCHOR_Y);
              spr.width = ENEMY_SIZE * e.size;
              spr.height = ENEMY_SIZE * e.size;
              const bar = new Graphics();
              c.addChild(shadow, spr, bar);
              actorLayer.addChild(c);
              node = { c, spr, bar };
              enemyNodes.set(e.uid, node);
            }
            const frame =
              e.hitFlash > 0
                ? e.hitFlash > 0.07
                  ? 6
                  : 7
                : e.atkAnim > 0
                  ? e.atkAnim > 0.12
                    ? 4
                    : 5
                  : e.walkPhase > 0
                    ? 2 + (Math.floor(e.walkPhase) % 2)
                    : reducedMotionRef.current
                      ? 0
                      : Math.floor(elapsed * 2 + e.uid) % 2;
            node.spr.texture = enemyFrames[e.rowIdx][frame];
            node.spr.tint = e.hitFlash > 0 ? 0xffc4c4 : 0xffffff;
            const bounce = visualHitstop > 0 ? 0 : e.walkPhase > 0 ? Math.abs(Math.sin(e.walkPhase)) * 3.5 : 0;
            const hitRecoil = e.hitFlash > 0 ? -5 * e.facing : e.atkAnim > 0 ? 7 * e.facing : 0;
            node.spr.scale.x = ((ENEMY_SIZE * e.size) / CELL) * (e.facing > 0 ? -1 : 1);
            node.spr.y = -bounce;
            node.c.x = e.x + hitRecoil;
            node.c.y = e.y;
            node.c.zIndex = Math.round(e.y);

            const bw = 40 * e.size;
            const bhY = -74 * e.size;
            const pct = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
            node.bar.clear();
            if (e.wounds.length) node.bar.rect(-bw / 2, bhY + 7, Math.min(bw, e.wounds.length * 4), 3).fill(0xb887ff);
            node.bar.rect(-bw / 2 - 1, bhY, bw + 2, 6).fill(0x292334);
            node.bar.rect(-bw / 2, bhY + 1, bw * pct, 4).fill(0xd94b3d);

            if (engine.isEnemyArmorBroken(e)) {
              const sy = bhY - 13;
              node.bar
                .poly([0, sy - 8, 8, sy - 4, 6, sy + 5, 0, sy + 8, -6, sy + 5, -8, sy - 4])
                .fill(0xd94b3d)
                .stroke({ color: 0x292334, width: 1.5 });
              node.bar
                .moveTo(0, sy - 6)
                .lineTo(-2.5, sy)
                .lineTo(2.5, sy + 5)
                .stroke({ color: 0xffe896, width: 1.8 });
            }
          }
          for (const [uid, node] of enemyNodes) {
            if (!activeUids.has(uid)) {
              actorLayer.removeChild(node.c);
              node.c.destroy({ children: true });
              enemyNodes.delete(uid);
            }
          }

          // 4. Skill-Distinct VFX + Combo Link + Death Puff + Coin Arc to Top HUD
          vfxGfx.clear();
          overlayGfx.clear();
          for (const v of engine.vfx) {
            const f = Math.min(1, v.t / v.dur);
            const alpha = Math.max(0, 1 - f);
            const col = parseInt(v.color.replace('#', ''), 16);

            if (v.type === 'combo_link' && v.tx !== undefined && v.ty !== undefined) {
              vfxGfx
                .moveTo(v.x, v.y)
                .lineTo(v.tx, v.ty)
                .stroke({ color: col, width: 8 * alpha + 2, alpha: alpha * 0.9 });
              vfxGfx
                .moveTo(v.x, v.y)
                .lineTo(v.tx, v.ty)
                .stroke({ color: 0xffffff, width: 3 * alpha, alpha });
            } else if (v.type === 'slash' && v.tx !== undefined && v.ty !== undefined) {
              const cx = v.x + (v.tx - v.x) * f;
              const cy = v.y + (v.ty - v.y) * f;
              if (v.skillId === 'maehwa') {
                vfxGfx.arc(cx, cy, 24 + f * 22, -1.1, 1.1).stroke({ color: 0xff8ec8, width: 7 * alpha, alpha });
                vfxGfx.arc(cx, cy, 18 + f * 16, -0.9, 0.9).stroke({ color: 0xfff3d1, width: 2.5, alpha });
                for (let k = 0; k < 4; k++) {
                  const ang = k * 1.57 + f * 3.5;
                  const px = cx + Math.cos(ang) * (14 + f * 24);
                  const py = cy + Math.sin(ang) * (14 + f * 24);
                  overlayGfx.rect(px - 3, py - 2, 6, 4).fill({ color: 0xffb3d9, alpha });
                }
              } else if (v.skillId === 'samjae') {
                vfxGfx
                  .moveTo(v.x, v.y)
                  .lineTo(v.tx, v.ty)
                  .stroke({ color: 0x54b99a, width: 5 * alpha, alpha: alpha * 0.85 });
                vfxGfx.arc(cx, cy, 22 + f * 20, -0.95, 0.95).stroke({ color: col, width: 6 * alpha, alpha });
              } else {
                vfxGfx.arc(cx, cy, 22 + f * 18, -0.95, 0.95).stroke({ color: col, width: 6 * (1 - f * 0.4), alpha });
                vfxGfx.arc(cx, cy, 17 + f * 13, -0.8, 0.8).stroke({ color: 0xffffff, width: 2.5, alpha: alpha * 0.8 });
              }
            } else if (v.type === 'dart' && v.tx !== undefined && v.ty !== undefined) {
              const cx = v.x + (v.tx - v.x) * f;
              const cy = v.y + (v.ty - v.y) * f;
              const count = v.skillId === 'chuhon_combo' ? 4 : v.skillId === 'chuhon' ? 3 : 1;
              for (let k = 0; k < count; k++) {
                const off = (k - (count - 1) / 2) * 7;
                vfxGfx
                  .moveTo(cx - (v.tx - v.x) * 0.22, cy + off - (v.ty - v.y) * 0.22)
                  .lineTo(cx, cy + off)
                  .stroke({ color: k === count - 1 && count === 4 ? 0xffe896 : col, width: count > 1 ? 4 : 3, alpha });
              }
            } else if (v.type === 'impact') {
              vfxGfx.circle(v.x, v.y, 14 + f * 44).stroke({ color: col, width: 6 * alpha, alpha });
              vfxGfx.circle(v.x, v.y, 8 + f * 24).fill({ color: 0xffe896, alpha: alpha * 0.48 });
              for (let k = 0; k < 6; k++) {
                const ang = (k / 6) * Math.PI * 2 + 0.3;
                const sx = v.x + Math.cos(ang) * (10 + f * 32);
                const sy = v.y + Math.sin(ang) * (10 + f * 32);
                overlayGfx.rect(sx - 2.5, sy - 2.5, 5, 5).fill({ color: 0xffbe43, alpha });
              }
            } else if (v.type === 'lotus') {
              vfxGfx.ellipse(v.x, v.y, 20 + f * 22, 8 + f * 7).stroke({ color: 0x65ce75, width: 4, alpha });
              vfxGfx.circle(v.x, v.y - 12 - f * 26, 4).fill({ color: 0xb7ffd0, alpha });
            } else if (v.type === 'slam' && v.r) {
              overlayGfx.circle(v.x, v.y, v.r).fill({ color: 0xd94b3d, alpha: alpha * 0.5 });
            } else if (v.type === 'death_puff') {
              for (let k = 0; k < 5; k++) {
                const ang = (k / 5) * Math.PI * 2;
                const px = v.x + Math.cos(ang) * f * 22;
                const py = v.y + Math.sin(ang) * f * 16 - f * 10;
                overlayGfx.circle(px, py, 6 * alpha + 2).fill({ color: 0xfff3d1, alpha: alpha * 0.75 });
              }
            } else if (v.type === 'coin') {
              const targetX = engine.width * 0.72;
              const targetY = 12;
              const ease = f * f;
              const cx = v.x + (targetX - v.x) * ease;
              const cy = v.y + (targetY - v.y) * ease - Math.sin(f * Math.PI) * 34;
              overlayGfx
                .circle(cx, cy, 5.5)
                .fill({ color: 0xffbe43, alpha: Math.min(1, (1 - f) * 2.2) })
                .stroke({ color: 0x292334, width: 1.5, alpha: Math.min(1, (1 - f) * 2.2) });
            }
          }

          // Ambient plum petals & warm light motes
          if (!reducedMotionRef.current) {
            for (const p of petals) {
              const px = ((p.x * engine.width + elapsed * 24 * p.s) % (engine.width + 24)) - 12;
              const py = ((p.y * engine.height + elapsed * 30 * p.s) % (engine.height + 24)) - 12;
              if (p.kind === 'petal') {
                overlayGfx.rect(px, py, 5, 3).fill({ color: 0xffc2d1, alpha: 0.8 });
              } else {
                overlayGfx.circle(px, py, 2).fill({ color: 0xffe896, alpha: 0.45 });
              }
            }
          }

          // Crisp scaled floating damage numbers (20~26px normal, 32~36px crit)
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
            txt.style.fontSize = fl.big ? 33 : 21;
            const popScale = f < 0.16 ? 0.8 + (f / 0.16) * 0.42 : Math.max(1, 1.22 - (f - 0.16) * 0.55);
            txt.scale.set(fl.big ? popScale : 1);
            txt.x = fl.x;
            txt.y = fl.y - f * 36;
            txt.alpha = Math.min(1, fl.life * 3.2);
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
        const worldY = (e.clientY - rect.top - camOffsetYRef.current) / WORLD_ZOOM;
        const ok = engine.triggerRally(worldX, worldY);
        onRally(ok);
      }}
    />
  );
}
