import type { SkinId } from "../data/categories";
import type { WorldDef } from "../data/schema";
import {
  BIRD_H,
  BIRD_W,
  WORLD_H,
  WORLD_W,
  worldSizeForViewport,
  type GameSession,
} from "../game/session";
import { drawBird } from "./bird";

interface Floater {
  x: number;
  y: number;
  s: number;
  v: number;
  kind: "petal" | "firefly";
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private floaters: Floater[] = [];
  private reducedMotion = false;
  worldW = WORLD_W;
  worldH = WORLD_H;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable");
    this.ctx = ctx;
    this.resize();
    for (let i = 0; i < 28; i += 1) {
      this.floaters.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        s: 2 + Math.random() * 4,
        v: 12 + Math.random() * 24,
        kind: i % 3 === 0 ? "firefly" : "petal",
      });
    }
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = this.canvas.parentElement ?? document.body;
    const width = parent.clientWidth;
    const height = parent.clientHeight;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const size = worldSizeForViewport(width, height);
    this.worldW = size.worldW;
    this.worldH = size.worldH;
  }

  private view(): { scale: number; ox: number; oy: number; cssW: number; cssH: number } {
    const cssW = this.canvas.clientWidth;
    const cssH = this.canvas.clientHeight;
    const scale = Math.max(cssW / this.worldW, cssH / this.worldH);
    const ox = (cssW - this.worldW * scale) / 2;
    const oy = (cssH - this.worldH * scale) / 2;
    return { scale, ox, oy, cssW, cssH };
  }

  drawIdle(world: WorldDef, time: number, skin: SkinId): void {
    const { ctx } = this;
    const { scale, ox, oy, cssW, cssH } = this.view();
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    this.drawWorld(world, time * 20, time, true);
    drawBird(
      ctx,
      this.worldW * 0.42,
      this.worldH * 0.42 + Math.sin(time * 2) * 8,
      BIRD_W,
      BIRD_H,
      skin,
      time,
      false,
    );
    ctx.restore();
  }

  draw(session: GameSession, skin: SkinId, colorblind: boolean): void {
    const { ctx } = this;
    const { scale, ox, oy, cssW, cssH } = this.view();
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    if (session.shake > 0 && !this.reducedMotion) {
      ctx.translate((Math.random() - 0.5) * session.shake * 10, (Math.random() - 0.5) * session.shake * 8);
    }
    this.worldW = session.worldW;
    this.worldH = session.worldH;
    this.drawWorld(session.world, session.scroll, session.time, session.world.id === "sky");
    this.drawGates(session, colorblind);
    drawBird(
      ctx,
      session.birdX,
      session.birdY,
      BIRD_W,
      BIRD_H,
      skin,
      session.time,
      session.velocity < 0,
    );
    this.drawParticles(session);
    ctx.restore();
  }

  private drawWorld(world: WorldDef, scroll: number, time: number, night: boolean): void {
    const { ctx } = this;
    const g = ctx.createLinearGradient(0, 0, 0, this.worldH);
    g.addColorStop(0, world.palette.skyTop);
    g.addColorStop(1, world.palette.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.worldW, this.worldH);

    if (night) {
      ctx.fillStyle = "rgba(255,244,210,0.85)";
      for (let i = 0; i < 40; i += 1) {
        const x = (i * 97 + scroll * 0.05) % this.worldW;
        const y = (i * 53) % 220;
        ctx.globalAlpha = 0.4 + ((i * 13) % 10) / 20;
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = "rgba(255,248,230,0.55)";
      ctx.beginPath();
      ctx.arc(780, 78, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    this.silhouette(scroll * 0.15, this.worldH * 0.46, world.palette.mist, 0.55, 70);
    this.silhouette(scroll * 0.35, this.worldH * 0.57, world.palette.pillar, 0.35, 90);
    this.drawTempleRow(scroll * 0.5, world);

    ctx.fillStyle = world.palette.ground;
    ctx.fillRect(0, this.worldH - 36, this.worldW, 36);
    ctx.fillStyle = "rgba(255,236,200,0.18)";
    for (let x = -((scroll * 0.8) % 40); x < this.worldW; x += 40) {
      ctx.fillRect(x, this.worldH - 36, 18, 6);
    }

    if (!this.reducedMotion) {
      for (const f of this.floaters) {
        f.x -= f.v * 0.016;
        f.y += Math.sin(time + f.x * 0.01) * 0.3;
        if (f.x < -10) f.x = this.worldW + 10;
        if (f.kind === "petal") {
          ctx.fillStyle = night ? "rgba(224,195,106,0.55)" : "rgba(212,106,138,0.7)";
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, f.s, f.s * 0.55, 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = night ? "rgba(255,230,140,0.9)" : "rgba(255,220,120,0.45)";
          ctx.beginPath();
          ctx.arc(f.x, f.y, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  private silhouette(offset: number, base: number, color: string, alpha: number, amp: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, this.worldH);
    for (let x = 0; x <= this.worldW; x += 16) {
      const y = base + Math.sin((x + offset) * 0.01) * amp * 0.25 + Math.sin((x + offset) * 0.023) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(this.worldW, this.worldH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawTempleRow(offset: number, world: WorldDef): void {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = world.palette.pillar;
    for (let i = 0; i < 8; i += 1) {
      const x = ((i * 160 - offset) % (this.worldW + 160)) - 40;
      const base = this.worldH - 240;
      ctx.fillRect(x, base, 18, 204);
      ctx.beginPath();
      ctx.moveTo(x - 8, base);
      ctx.lineTo(x + 9, base - 22);
      ctx.lineTo(x + 26, base);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawGates(session: GameSession, colorblind: boolean): void {
    const { ctx } = this;
    for (const gate of session.gates) {
      this.drawPillar(gate.x, 0, gate.width, gate.gapY, session.world, true);
      this.drawPillar(
        gate.x,
        gate.gapY + gate.gapH,
        gate.width,
        this.worldH - (gate.gapY + gate.gapH) - 36,
        session.world,
        false,
      );
      for (const orb of gate.orbs) {
        if (orb.taken) continue;
        ctx.beginPath();
        ctx.fillStyle = orb.correct
          ? colorblind
            ? "#f4e2b0"
            : "#f7e7b8"
          : colorblind
            ? "#d9c7a4"
            : "#efe0c0";
        ctx.strokeStyle = orb.correct ? session.world.palette.accent : "#6b5340";
        ctx.lineWidth = orb.correct ? 3 : 2;
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (colorblind && orb.correct) {
          ctx.beginPath();
          ctx.strokeStyle = session.world.palette.accent;
          ctx.arc(orb.x, orb.y, orb.r + 4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = "#2c1810";
        ctx.font = "700 20px 'Noto Sans Devanagari', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(orb.letter, orb.x, orb.y + 1);
      }
    }
  }

  private drawPillar(
    x: number,
    y: number,
    w: number,
    h: number,
    world: WorldDef,
    fromTop: boolean,
  ): void {
    if (h <= 0) return;
    const { ctx } = this;
    const grd = ctx.createLinearGradient(x, y, x + w, y);
    grd.addColorStop(0, world.palette.pillar);
    grd.addColorStop(0.5, "#c4a574");
    grd.addColorStop(1, world.palette.pillar);
    ctx.fillStyle = grd;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(44,24,16,0.18)";
    for (let yy = y + 10; yy < y + h; yy += 18) {
      ctx.fillRect(x + 8, yy, w - 16, 3);
    }
    ctx.fillStyle = world.palette.accent;
    if (fromTop) {
      ctx.fillRect(x - 8, y + h - 14, w + 16, 14);
      ctx.beginPath();
      ctx.moveTo(x - 10, y + h);
      ctx.lineTo(x + w / 2, y + h + 16);
      ctx.lineTo(x + w + 10, y + h);
      ctx.fill();
    } else {
      ctx.fillRect(x - 8, y, w + 16, 14);
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x + w / 2, y - 16);
      ctx.lineTo(x + w + 10, y);
      ctx.fill();
    }
  }

  private drawParticles(session: GameSession): void {
    const { ctx } = this;
    for (const p of session.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
