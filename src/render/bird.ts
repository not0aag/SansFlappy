import type { SkinId } from "../data/categories";

const SKIN_COLORS: Record<
  SkinId,
  { body: string; wing: string; belly: string; beak: string; accent: string }
> = {
  default: { body: "#d9a441", wing: "#b57a28", belly: "#f4e2b0", beak: "#c45c26", accent: "#8b3a2a" },
  garuda: { body: "#e0c36a", wing: "#c9a227", belly: "#f7ecc0", beak: "#b33a2b", accent: "#7a1f1f" },
  owl: { body: "#8a6a45", wing: "#6b4e32", belly: "#e6d3b0", beak: "#c9a227", accent: "#2c1810" },
  pigeon: { body: "#8a93a8", wing: "#5d6780", belly: "#d5d8e0", beak: "#c4845a", accent: "#3d5a80" },
  crow: { body: "#2a2a32", wing: "#1a1a22", belly: "#3d3d48", beak: "#4a4a55", accent: "#111118" },
};

export function drawBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skin: SkinId,
  time: number,
  flap: boolean,
): void {
  const colors = SKIN_COLORS[skin];
  const wing = Math.sin(time * (flap ? 18 : 8)) * (flap ? 10 : 5);
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);

  ctx.fillStyle = colors.wing;
  ctx.beginPath();
  ctx.ellipse(-4, 2 + wing * 0.15, 16, 8, -0.4 + wing * 0.03, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.42, h * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.belly;
  ctx.beginPath();
  ctx.ellipse(2, 4, w * 0.26, h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.moveTo(-w * 0.38, 0);
  ctx.lineTo(-w * 0.62, -6);
  ctx.lineTo(-w * 0.58, 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = colors.beak;
  ctx.beginPath();
  ctx.moveTo(w * 0.28, -2);
  ctx.lineTo(w * 0.52, 2);
  ctx.lineTo(w * 0.28, 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fff8ea";
  ctx.beginPath();
  ctx.arc(10, -6, skin === "owl" ? 6 : 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a120c";
  ctx.beginPath();
  ctx.arc(11, -6, skin === "owl" ? 3 : 2.1, 0, Math.PI * 2);
  ctx.fill();

  if (skin === "garuda") {
    ctx.strokeStyle = "#b33a2b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, -14);
    ctx.lineTo(4, -20);
    ctx.lineTo(10, -14);
    ctx.stroke();
  }

  ctx.restore();
}
