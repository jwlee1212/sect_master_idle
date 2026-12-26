import { useEffect, useRef } from 'react';
import { Application, Assets, Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import type { BattleEngine } from '../engine/battleEngine';
import type { EnemyKey } from '../engine/waves';
import party from '../engine/party';
import balance from '../data/balance.json';
import stagesData from '../data/stages.json';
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
const WORLD_ZOOM = 0.72; // Simulation coordinate space stays identical to v0.2.0

interface DebrisPiece {
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: number;
  inkOnly?: boolean;
}

interface DeathBurst {
  id: number;
  x: number;
  y: number;
  rowIdx: number;
  size: number;
  t: number;
  dur: number;
  spr: Sprite;
  pieces: DebrisPiece[];
}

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

function getSafeCameraOffsetY(screenHeight: number): number {
  if (screenHeight < 340) return -22;
  if (screenHeight < 400) return -14;
  return -4;
}

function computeSquash(
  atkAnim: number,
  atkTotal: number,
  ultAnim: number,
  hitFlash: number,
  hitMax: number,
  reduced: boolean
): { sx: number; sy: number } {
  if (reduced) return { sx: 1, sy: 1 };
  if (hitFlash > 0) {
    const hf = Math.min(1, hitFlash / hitMax);
    return { sx: 1 + 0.14 * hf, sy: 1 - 0.12 * hf };
  }
  if (ultAnim > 0) {
    const uf = Math.min(1, ultAnim / 0.48);
    return { sx: 1 - 0.07 * uf, sy: 1 + 0.11 * uf };
  }
  if (atkAnim > 0) {
    const frac = atkAnim / Math.max(0.01, atkTotal || 0.22);
    if (frac > 0.56) {
      const w = (frac - 0.56) / 0.44;
      return { sx: 1 + 0.1 * w, sy: 1 - 0.09 * w };
    }
    const p = frac / 0.56;
    return { sx: 1 + 0.11 * p, sy: 1 - 0.07 * p };
  }
  return { sx: 1, sy: 1 };
}

function buildDebrisPieces(kind: EnemyKey | undefined): DebrisPiece[] {
  if (kind === 'shield') {
    // 솥뚜껑 방패병: 금 간 무쇠 솥뚜껑 파편 + 불꽃 + 먹물 점
    return [
      { vx: 58, vy: -96, w: 8, h: 6, color: 0x5c667a },
      { vx: 26, vy: -118, w: 7, h: 5, color: 0x8d99b0 },
      { vx: -38, vy: -88, w: 7, h: 5, color: 0x5c667a },
      { vx: 82, vy: -72, w: 5, h: 5, color: 0xffbe43 },
      { vx: 44, vy: -54, w: 4, h: 4, color: 0x292334, inkOnly: true },
      { vx: -18, vy: -64, w: 4, h: 4, color: 0x292334, inkOnly: true }
    ];
  }
  if (kind === 'boss15' || kind === 'boss110') {
    // 산적 두목·산채주: 주홍 깃발/갑주 파편 + 금빛 조각 + 먹물 점
    return [
      { vx: 72, vy: -112, w: 9, h: 6, color: 0xd94b3d },
      { vx: -48, vy: -104, w: 8, h: 6, color: 0xffbe43 },
      { vx: 34, vy: -128, w: 8, h: 5, color: 0x96613d },
      { vx: 92, vy: -78, w: 7, h: 5, color: 0xd94b3d },
      { vx: 52, vy: -60, w: 5, h: 5, color: 0x292334, inkOnly: true },
      { vx: -26, vy: -70, w: 5, h: 5, color: 0x292334, inkOnly: true }
    ];
  }
  // 일반 산적·약초꾼: 나무 조각 + 대나무 잎 + 먹물 점
  return [
    { vx: 54, vy: -92, w: 7, h: 4, color: 0x96613d },
    { vx: 22, vy: -108, w: 6, h: 4, color: 0xc28858 },
    { vx: -30, vy: -84, w: 6, h: 4, color: 0x54b99a },
    { vx: 74, vy: -66, w: 4, h: 4, color: 0x292334, inkOnly: true },
    { vx: -14, vy: -58, w: 4, h: 4, color: 0x292334, inkOnly: true }
  ];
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
        const [bgTex, heroSheet, enemySheet, escortSheet, trailSheet] = await Promise.all([
          Assets.load<Texture>('./assets/sprites/bamboo.png'),
          Assets.load<Texture>('./assets/sprites/heroes_v2.png'),
          Assets.load<Texture>('./assets/sprites/enemies_v2.png'),
          Assets.load<Texture>('./assets/sprites/doyun.png'),
          Assets.load<Texture>('./assets/sprites/trail_props.png')
        ]);
        await document.fonts.ready;
        if (destroyed) return;
        app.resize();
        syncWorldBounds(false);
        const { current, patrolMode } = useGameStore.getState().stage;
        engine.startStage(current, patrolMode);

        heroSheet.source.scaleMode = 'nearest';
        enemySheet.source.scaleMode = 'nearest';
        escortSheet.source.scaleMode = 'nearest';
        trailSheet.source.scaleMode = 'nearest';

        const signpostTex = new Texture({ source: trailSheet.source, frame: new Rectangle(0, 0, 64, 64) });
        const boulderTex = new Texture({ source: trailSheet.source, frame: new Rectangle(64, 0, 64, 64) });
        const fgBambooTex = new Texture({ source: trailSheet.source, frame: new Rectangle(128, 0, 64, 128) });

        const heroFrames = party.map(({ discipleId }) =>
          Array.from(
            { length: COLS },
            (_, col) =>
              new Texture({
                source: discipleId === 5 ? escortSheet.source : heroSheet.source,
                frame: new Rectangle(col * CELL, (discipleId === 5 ? 0 : discipleId) * CELL, CELL, CELL)
              })
          )
        );
        const enemyFrames = frames(enemySheet, 4);

        // ---------------------------------------------------------
        // Layer 1: Seamless 3-Tile Bamboo Trail + Roadside Signposts
        // ---------------------------------------------------------
        const trailBgLayer = new Container();
        app.stage.addChild(trailBgLayer);

        // Mirrored middle tile [A][B-mirrored][C] removes horizontal seam completely
        const bgTiles = [0, 1, 2].map((idx) => {
          const spr = new Sprite(bgTex);
          if (idx === 1) spr.anchor.set(1, 0);
          trailBgLayer.addChild(spr);
          return spr;
        });

        const trailPropsLayer = new Container();
        trailBgLayer.addChild(trailPropsLayer);

        const signposts = [0, 1, 2].map(() => {
          const c = new Container();
          const shadow = new Graphics();
          shadow.ellipse(0, 2, 16, 5).fill({ color: 0x292334, alpha: 0.3 });
          const spr = new Sprite(signpostTex);
          spr.anchor.set(0.5, 58 / 64);
          spr.width = 48;
          spr.height = 48;
          const plaque = new Graphics();
          const label = new Text({
            text: '',
            style: {
              fontFamily: 'Galmuri11, Jua, system-ui, sans-serif',
              fontSize: 10,
              fontWeight: '700',
              fill: '#FFF3D1'
            }
          });
          label.anchor.set(0.5, 0.5);
          label.y = 11;
          c.addChild(shadow, spr, plaque, label);
          trailPropsLayer.addChild(c);
          return { c, plaque, label };
        });

        const boulders = [0, 1, 2].map(() => {
          const spr = new Sprite(boulderTex);
          spr.anchor.set(0.5, 58 / 64);
          spr.width = 44;
          spr.height = 44;
          trailPropsLayer.addChild(spr);
          return spr;
        });

        const fitBg = () => {
          const tileW = app.screen.width + 12;
          const tileH = app.screen.height + 12;
          bgTiles.forEach((spr, idx) => {
            spr.width = tileW;
            spr.height = tileH;
            if (idx === 1) {
              spr.scale.x = -Math.abs(spr.scale.x);
            }
            spr.x = -6 + idx * tileW;
            spr.y = -6;
          });
        };
        fitBg();

        // ---------------------------------------------------------
        // Layer 2: Ultimate 22% Background Dimming (300ms, below actors & telegraphs)
        // ---------------------------------------------------------
        const ultDimGfx = new Graphics();
        app.stage.addChild(ultDimGfx);

        // ---------------------------------------------------------
        // Layer 3: Combat World Layer (Zoom 0.72)
        // ---------------------------------------------------------
        const worldLayer = new Container();
        worldLayer.scale.set(WORLD_ZOOM);
        worldLayer.y = camOffsetYRef.current;
        app.stage.addChild(worldLayer);

        const groundGfx = new Graphics();
        worldLayer.addChild(groundGfx);

        const actorLayer = new Container();
        actorLayer.sortableChildren = true;
        worldLayer.addChild(actorLayer);

        const vfxGfx = new Graphics();
        vfxGfx.blendMode = 'add';
        worldLayer.addChild(vfxGfx);

        const overlayGfx = new Graphics();
        worldLayer.addChild(overlayGfx);

        // CRITICAL: Boss slam telegraph & rally flag ALWAYS sit ABOVE dimming, actors & VFX
        const telegraphTopGfx = new Graphics();
        worldLayer.addChild(telegraphTopGfx);

        const stampLayer = new Container();
        worldLayer.addChild(stampLayer);

        const floatLayer = new Container();
        worldLayer.addChild(floatLayer);

        // ---------------------------------------------------------
        // Layer 4: Foreground Parallax Bamboo Silhouettes (1.4x scroll)
        // ---------------------------------------------------------
        const fgLayer = new Container();
        app.stage.addChild(fgLayer);
        const fgStalks = [0, 1, 2, 3].map((i) => {
          const spr = new Sprite(fgBambooTex);
          spr.width = 40;
          spr.height = 104;
          spr.alpha = 0.9;
          if (i % 2 === 1) {
            spr.anchor.set(1, 0);
            spr.scale.x = -Math.abs(spr.scale.x);
          }
          fgLayer.addChild(spr);
          return spr;
        });

        // ---------------------------------------------------------
        // Actor Nodes + Pure White 33ms Hit-Flash Overlays + Pools
        // ---------------------------------------------------------
        const heroNodes = party.map(({ id }) => {
          const c = new Container();
          const shadow = new Graphics();
          shadow.ellipse(0, -1, 22, 7).fill({ color: 0x292334, alpha: 0.34 });
          const spr = new Sprite(heroFrames[id][0]);
          spr.anchor.set(0.5, FOOT_ANCHOR_Y);
          spr.width = HERO_RENDER_SIZE;
          spr.height = HERO_RENDER_SIZE;
          const flash = new Sprite(heroFrames[id][0]);
          flash.anchor.set(0.5, FOOT_ANCHOR_Y);
          flash.blendMode = 'add';
          flash.visible = false;
          const bar = new Graphics();
          c.addChild(shadow, spr, flash, bar);
          actorLayer.addChild(c);
          return { c, spr, flash, bar };
        });

        const enemyNodes = new Map<number, { c: Container; spr: Sprite; flash: Sprite; bar: Graphics }>();

        // Pooled 220ms parabolic death knockback sprites (max 10 simultaneous)
        const deathSpritePool: Sprite[] = Array.from({ length: 10 }, () => {
          const spr = new Sprite(enemyFrames[0][7]);
          spr.anchor.set(0.5, FOOT_ANCHOR_Y);
          spr.visible = false;
          actorLayer.addChild(spr);
          return spr;
        });
        const deathBursts: DeathBurst[] = [];
        const seenDeathIds = new Set<number>();
        let lastStageSeen = engine.stageId;
        let lastWaveSeen = engine.waveIdx;

        // Pooled 400ms Wuxia calligraphy ultimate seal stamps
        const stampPool = Array.from({ length: 4 }, () => {
          const c = new Container();
          const bg = new Graphics();
          const txt = new Text({
            text: '',
            style: {
              fontFamily: 'Jua, Galmuri11, system-ui, sans-serif',
              fontSize: 19,
              fontWeight: '700',
              fill: '#FFF3D1',
              stroke: { color: '#292334', width: 4 }
            }
          });
          txt.anchor.set(0.5, 0.5);
          c.addChild(bg, txt);
          c.visible = false;
          stampLayer.addChild(c);
          return { c, bg, txt };
        });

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

          // Reset seen VFX IDs cleanly when stage restarts
          if (engine.stageId !== lastStageSeen || (engine.waveIdx === 0 && lastWaveSeen > 0)) {
            seenDeathIds.clear();
          }
          lastStageSeen = engine.stageId;
          lastWaveSeen = engine.waveIdx;

          // Simulation ALWAYS runs cleanly at fixed dt — visual hitstop & camera scroll never alter combat math!
          engine.step(dt, rawDt);

          // Spawn pooled 220ms parabolic knockback + themed debris for newly defeated enemies
          for (const v of engine.vfx) {
            if (v.type === 'death_puff' && v.id !== undefined && !seenDeathIds.has(v.id)) {
              seenDeathIds.add(v.id);
              const freeSpr = deathSpritePool.find((s) => !s.visible);
              if (freeSpr) {
                const rowIdx = v.rowIdx ?? 0;
                const sz = v.size ?? 1;
                freeSpr.texture = enemyFrames[rowIdx]?.[7] ?? enemyFrames[0][7];
                freeSpr.width = ENEMY_SIZE * sz;
                freeSpr.height = ENEMY_SIZE * sz;
                freeSpr.visible = true;
                deathBursts.push({
                  id: v.id,
                  x: v.x,
                  y: v.y,
                  rowIdx,
                  size: sz,
                  t: 0,
                  dur: 0.38,
                  spr: freeSpr,
                  pieces: buildDebrisPieces(v.enemyType)
                });
              }
            }
          }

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

          // ---------------------------------------------------------
          // Camera Scroll & Bamboo Trail Props (stops early at 85% before encounter!)
          // ---------------------------------------------------------
          const stgDef = stagesData[engine.stageId - 1];
          const hasRoute = Boolean(stgDef && 'route' in stgDef && stgDef.route);
          const stopRatio = balance.combat.travel.cameraStopRatio;
          let camRoad = engine.travelSegment;
          if (engine.isTraveling) {
            const cp = Math.min(1, engine.travelProgress / stopRatio);
            const eased = cp < 0.5 ? 2 * cp * cp : 1 - Math.pow(-2 * cp + 2, 2) / 2;
            camRoad = engine.travelSegment + eased;
          }
          const segShift = (app.screen.width + 12) * 0.54;
          const scrollX = hasRoute ? camRoad * segShift : 0;
          const idleSway = !reducedMotionRef.current && !engine.isTraveling ? Math.sin(elapsed * 0.45) * 2.5 : 0;
          trailBgLayer.x = Math.round(-scrollX + idleSway);

          trailPropsLayer.visible = hasRoute;
          fgLayer.visible = hasRoute;
          if (hasRoute) {
            const landmarks = ('landmarks' in stgDef && Array.isArray(stgDef.landmarks) ? stgDef.landmarks : []) as string[];
            const compact = app.screen.height < 340;
            const signBaseY = compact
              ? Math.max(158, app.screen.height - 66)
              : Math.max(140, Math.round(app.screen.height * 0.27));
            const signOffsetX = compact ? 0.44 : 0.66;
            for (let seg = 0; seg < 3; seg++) {
              const sp = signposts[seg];
              sp.c.scale.set(compact ? 0.86 : 1);
              sp.c.x = Math.round(seg * segShift + app.screen.width * signOffsetX);
              sp.c.y = signBaseY;
              const text = landmarks[seg] ?? `${stgDef.code} 길목`;
              if (sp.label.text !== text) {
                sp.label.text = text;
                const pw = Math.max(48, Math.ceil(sp.label.width) + 12);
                sp.plaque.clear();
                sp.plaque
                  .roundRect(-pw / 2, 2, pw, 17, 4)
                  .fill({ color: 0x153e3b, alpha: 0.92 })
                  .stroke({ color: 0x292334, width: 1.5 });
              }

              const rock = boulders[seg];
              rock.scale.set(compact ? (0.82 * 44) / 64 : 44 / 64);
              rock.x = Math.round(
                seg * segShift + app.screen.width * (compact ? 0.19 : seg % 2 === 0 ? 0.23 : 0.48)
              );
              rock.y = compact
                ? Math.max(154, app.screen.height - 58)
                : seg % 2 === 0
                  ? Math.max(166, Math.round(app.screen.height * 0.33))
                  : app.screen.height - 62;
            }

            // Foreground parallax bamboo silhouettes along left/right screen margins (1.42x depth)
            const fgSpan = app.screen.width + 180;
            const fgScroll = scrollX * 1.42;
            fgStalks.forEach((fg, idx) => {
              const rightSide = idx % 2 === 1;
              if (!engine.isTraveling && idx >= 2) {
                fg.visible = false;
                return;
              }
              fg.visible = true;
              if (!engine.isTraveling) {
                fg.x = rightSide ? app.screen.width + 3 : -3;
                fg.y = rightSide ? Math.round(app.screen.height * 0.54) : Math.round(app.screen.height * 0.46);
              } else {
                const rawX = (((idx * (fgSpan / 2) - fgScroll) % fgSpan) + fgSpan) % fgSpan - 64;
                fg.x = Math.round(rawX);
                fg.y = idx % 2 === 0 ? Math.round(app.screen.height * 0.42) : Math.round(app.screen.height * 0.56);
              }
            });
          }

          // Ultimate 22% background dimming (300ms duration, strictly behind worldLayer!)
          ultDimGfx.clear();
          if (!reducedMotionRef.current) {
            let dimAlpha = 0;
            for (const v of engine.vfx) {
              if (v.type === 'ult_stamp' && v.t < 0.3) {
                const fade = v.t < 0.22 ? 1 : (0.3 - v.t) / 0.08;
                dimAlpha = Math.max(dimAlpha, 0.22 * fade);
              }
            }
            if (dimAlpha > 0.005) {
              ultDimGfx.rect(0, 0, app.screen.width, app.screen.height).fill({ color: 0x14111b, alpha: dimAlpha });
            }
          }

          const baseY = camOffsetYRef.current;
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

          // 1. Ground rally marker & running boot dust puffs
          groundGfx.clear();
          if (engine.isTraveling && !reducedMotionRef.current) {
            const p = engine.travelProgress;
            const gather = Math.sin(p * Math.PI);
            engine.heroes.forEach((h, i) => {
              if (h.dead) return;
              const form = engine.getFormationPos(h.id);
              const hx = h.x + (form.x + 18 - h.x) * gather * 0.72;
              const hy = h.y + (form.y - h.y) * gather * 0.72;
              for (let d = 0; d < 2; d++) {
                const cycle = (elapsed * 4.2 + i * 0.37 + d * 0.5) % 1;
                const dx = hx - 10 - cycle * 26;
                const dy = hy - 2 - Math.sin(cycle * Math.PI) * 5;
                groundGfx.circle(dx, dy, (1 - cycle) * 4.5 + 1.5).fill({
                  color: 0xf6e4b6,
                  alpha: (1 - cycle) * 0.52
                });
              }
            });
          }

          // 2. Sync heroes (8-frame sheets + squash/stretch + 33ms white flash + travel run)
          const traveling = engine.isTraveling;
          const travelGather = traveling ? Math.sin(engine.travelProgress * Math.PI) : 0;
          engine.heroes.forEach((h, i) => {
            const node = heroNodes[i];
            node.c.visible = !h.dead;
            if (h.dead) return;
            const atkFrac = !traveling && h.atkAnim > 0 ? h.atkAnim / Math.max(0.01, h.atkTotal || 0.22) : 0;
            const runCycle = elapsed * 11 + i * 0.85;
            const frame = traveling
              ? Math.floor(runCycle) % 2
                ? 2
                : 3
              : h.hitFlash > 0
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
            const pureWhiteFlash = !traveling && !reducedMotionRef.current && h.hitFlash >= 0.14 - 0.034;
            node.spr.tint = !traveling && h.hitFlash > 0 ? 0xffc8c8 : !traveling && h.ultAnim > 0 ? 0xfff5d6 : 0xffffff;

            const bounce =
              visualHitstop > 0
                ? 0
                : traveling
                  ? (reducedMotionRef.current ? 0 : Math.abs(Math.sin(runCycle * 1.35)) * 4.5)
                  : h.walkPhase > 0
                    ? Math.abs(Math.sin(h.walkPhase)) * 3.5
                    : 0;
            const facing = traveling ? 1 : h.facing;
            const lunge = !traveling && h.atkAnim > 0 && atkFrac <= 0.56 ? 9 * facing : !traveling && h.hitFlash > 0 ? -4 * facing : 0;
            const sq = traveling
              ? { sx: 1.03, sy: 0.98 }
              : computeSquash(h.atkAnim, h.atkTotal, h.ultAnim, h.hitFlash, 0.14, reducedMotionRef.current);
            const baseScale = HERO_RENDER_SIZE / CELL;
            node.spr.scale.x = baseScale * sq.sx * (facing < 0 ? -1 : 1);
            node.spr.scale.y = baseScale * sq.sy;
            node.spr.y = -bounce;

            node.flash.visible = pureWhiteFlash;
            if (pureWhiteFlash) {
              node.flash.texture = node.spr.texture;
              node.flash.scale.copyFrom(node.spr.scale);
              node.flash.y = node.spr.y;
              node.flash.alpha = 0.92;
            }

            let vx = h.x + lunge;
            let vy = h.y;
            if (traveling) {
              const form = engine.getFormationPos(h.id);
              vx = h.x + (form.x + 18 - h.x) * travelGather * 0.72;
              vy = h.y + (form.y - h.y) * travelGather * 0.72;
            }
            node.c.x = vx;
            node.c.y = vy;
            node.c.zIndex = Math.round(vy);

            const pct = Math.max(0, Math.min(1, h.hp / Math.max(1, h.maxHp)));
            node.bar.clear();
            if (h.shieldHp > 0)
              node.bar.rect(-19, -80, 38 * Math.min(1, h.shieldHp / (h.maxHp * 0.15)), 3).fill(0x78e4ff);
            node.bar.rect(-20, -76, 40, 6).fill(0x292334);
            node.bar.rect(-19, -75, 38 * pct, 4).fill(0x65ce75);
          });

          // 3. Sync enemies (8-frame sheets + squash/stretch + 33ms pure white hit flash)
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
              const flash = new Sprite(enemyFrames[e.rowIdx][0]);
              flash.anchor.set(0.5, FOOT_ANCHOR_Y);
              flash.blendMode = 'add';
              flash.visible = false;
              const bar = new Graphics();
              c.addChild(shadow, spr, flash, bar);
              actorLayer.addChild(c);
              node = { c, spr, flash, bar };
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
            const pureWhiteFlash = !reducedMotionRef.current && e.hitFlash >= 0.15 - 0.034;
            node.spr.tint = e.hitFlash > 0 ? 0xffc4c4 : 0xffffff;

            const bounce = visualHitstop > 0 ? 0 : e.walkPhase > 0 ? Math.abs(Math.sin(e.walkPhase)) * 3.5 : 0;
            const hitRecoil = e.hitFlash > 0 ? -5 * e.facing : e.atkAnim > 0 ? 7 * e.facing : 0;
            const sq = computeSquash(e.atkAnim, 0.24, 0, e.hitFlash, 0.15, reducedMotionRef.current);
            const baseScale = (ENEMY_SIZE * e.size) / CELL;
            node.spr.scale.x = baseScale * sq.sx * (e.facing > 0 ? -1 : 1);
            node.spr.scale.y = baseScale * sq.sy;
            node.spr.y = -bounce;

            node.flash.visible = pureWhiteFlash;
            if (pureWhiteFlash) {
              node.flash.texture = node.spr.texture;
              node.flash.scale.copyFrom(node.spr.scale);
              node.flash.y = node.spr.y;
              node.flash.alpha = 0.94;
            }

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

          // 4. Skill-Distinct VFX + 220ms Parabolic Death Knockback + Themed Pixel Debris
          vfxGfx.clear();
          overlayGfx.clear();

          // Update pooled death bursts (220ms parabolic knockback + 380ms themed debris)
          for (let i = deathBursts.length - 1; i >= 0; i--) {
            const b = deathBursts[i];
            b.t += dt;
            if (b.t >= b.dur) {
              b.spr.visible = false;
              b.spr.rotation = 0;
              b.spr.alpha = 1;
              deathBursts.splice(i, 1);
              continue;
            }
            if (!reducedMotionRef.current && b.t < 0.22) {
              const k = b.t / 0.22;
              const baseScale = (ENEMY_SIZE * b.size) / CELL;
              b.spr.x = b.x + 36 * k;
              b.spr.y = b.y - Math.sin(k * Math.PI) * 24 + 4 * k;
              b.spr.scale.set(baseScale * (1 - 0.1 * k), baseScale * (1 - 0.08 * k));
              b.spr.rotation = 0.45 * k;
              b.spr.alpha = k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4);
              b.spr.zIndex = Math.round(b.y);
            } else {
              b.spr.visible = false;
            }

            const df = Math.min(1, b.t / b.dur);
            const alpha = Math.max(0, 1 - df);
            // Smoke puff
            for (let k = 0; k < 4; k++) {
              const ang = (k / 4) * Math.PI * 2 + 0.4;
              const px = b.x + 14 * df + Math.cos(ang) * df * 20;
              const py = b.y - 12 + Math.sin(ang) * df * 14 - df * 8;
              overlayGfx.circle(px, py, 5.5 * alpha + 1.5).fill({ color: 0xfff3d1, alpha: alpha * 0.7 });
            }
            // Crisp 2px-outlined themed pixel debris (솥뚜껑 조각, 나무 파편, 먹물 점)
            if (!reducedMotionRef.current) {
              const gravity = 340;
              for (const pc of b.pieces) {
                const px = b.x + pc.vx * b.t;
                const rawY = b.y - 16 + pc.vy * b.t + 0.5 * gravity * b.t * b.t;
                const py = rawY > b.y ? b.y - (rawY - b.y) * 0.3 : rawY;
                if (pc.inkOnly) {
                  overlayGfx.rect(px - pc.w / 2, py - pc.h / 2, pc.w, pc.h).fill({ color: pc.color, alpha });
                } else {
                  overlayGfx
                    .rect(px - pc.w / 2 - 1.5, py - pc.h / 2 - 1.5, pc.w + 3, pc.h + 3)
                    .fill({ color: 0x292334, alpha });
                  overlayGfx.rect(px - pc.w / 2, py - pc.h / 2, pc.w, pc.h).fill({ color: pc.color, alpha });
                }
              }
            }
          }

          let stampIdx = 0;
          for (const v of engine.vfx) {
            const f = Math.min(1, v.t / v.dur);
            const alpha = Math.max(0, 1 - f);
            const col = parseInt(v.color.replace('#', ''), 16);

            if (v.type === 'ult_stamp' && v.label) {
              const slot = stampPool[stampIdx];
              if (slot) {
                stampIdx++;
                slot.c.visible = true;
                if (slot.txt.text !== v.label) {
                  slot.txt.text = v.label;
                  const w = Math.max(58, Math.ceil(slot.txt.width) + 18);
                  slot.bg.clear();
                  slot.bg
                    .roundRect(-w / 2, -15, w, 30, 5)
                    .fill({ color: 0xd94b3d })
                    .stroke({ color: 0x292334, width: 2.5 });
                  slot.bg.roundRect(-w / 2 + 3, -12, w - 6, 24, 3).stroke({ color: 0xffbe43, width: 1.5 });
                }
                const sc = reducedMotionRef.current
                  ? 1
                  : f < 0.22
                    ? 1.32 - (f / 0.22) * 0.36
                    : f < 0.4
                      ? 0.96 + ((f - 0.22) / 0.18) * 0.04
                      : 1;
                slot.c.x = Math.max(44, Math.min(engine.width - 44, v.x));
                slot.c.y = Math.max(96, v.y - f * 8);
                slot.c.scale.set(sc);
                slot.c.alpha = f < 0.75 ? 1 : Math.max(0, (1 - f) / 0.25);
              }
            } else if (v.type === 'combo_link' && v.tx !== undefined && v.ty !== undefined) {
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
          for (let i = stampIdx; i < stampPool.length; i++) {
            stampPool[i].c.visible = false;
          }

          // 5. Boss telegraphs & rally flag ALWAYS ON TOP above dimming, actors & VFX
          telegraphTopGfx.clear();
          for (const e of engine.enemies) {
            if (!e.dead && e.boss && e.slamTelegraph > 0) {
              const total = e.typeKey === 'boss110' ? 2.0 : 1.5;
              const frac = 1 - e.slamTelegraph / total;
              telegraphTopGfx
                .circle(e.slamX, e.slamY, e.slamRadius)
                .fill({ color: 0xd94b3d, alpha: 0.24 })
                .stroke({ color: 0x292334, width: 4.5 });
              telegraphTopGfx.circle(e.slamX, e.slamY, e.slamRadius).stroke({ color: 0xd94b3d, width: 2.5 });
              telegraphTopGfx.circle(e.slamX, e.slamY, e.slamRadius * frac).fill({ color: 0xd94b3d, alpha: 0.38 });
            }
          }
          if (engine.rallyTarget && engine.rallyTimer > 0) {
            const { x, y } = engine.rallyTarget;
            telegraphTopGfx.circle(x, y, 30).stroke({ color: 0xffbe43, width: 3 });
            telegraphTopGfx.rect(x - 1.5, y - 34, 3, 34).fill(0x292334);
            telegraphTopGfx
              .rect(x + 1.5, y - 34, 22, 13)
              .fill(0x287b67)
              .stroke({ color: 0x292334, width: 1.5 });
          }

          // Ambient plum petals & bamboo leaves (accelerate slightly during travel!)
          if (!reducedMotionRef.current) {
            const windX = engine.isTraveling ? -120 : 24;
            for (const p of petals) {
              const spanW = engine.width + 24;
              const px = (((p.x * engine.width + elapsed * windX * p.s) % spanW) + spanW) % spanW - 12;
              const py = ((p.y * engine.height + elapsed * 30 * p.s) % (engine.height + 24)) - 12;
              if (p.kind === 'petal') {
                overlayGfx.rect(px, py, 5, 3).fill({ color: hasRoute ? 0x54b99a : 0xffc2d1, alpha: 0.82 });
              } else {
                overlayGfx.circle(px, py, 2).fill({ color: 0xffe896, alpha: 0.45 });
              }
            }
          }

          // Crisp scaled floating damage numbers (21px normal, 33px crit/combo)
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
