// Fixed trajectories keep the resting frame identical on replay and in reduced motion.
export function drawDust(canvas: HTMLCanvasElement, progress: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = canvas.parentElement?.querySelector("img");
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  if (!progress) return;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  let seed = 520;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    if (image?.naturalWidth) {
      for (let layer = 0; layer < 3; layer++) {
        const age = Math.max(0, (progress - 0.08 * layer) / (1 - 0.08 * layer));
        const reach = 1 - (1 - age) ** 3;
        const depth = 1 - (1 - age) ** 2;
        const length = width * reach * [0.42, 0.34, 0.29][layer];
        const thickness = height * depth * [0.43, 0.32, 0.38][layer];
        ctx.save();
        ctx.globalAlpha = Math.min(1, age * 6) * [0.93, 0.75, 0.54][layer];
        ctx.scale(1, layer === 1 ? -1 : 1);
        ctx.rotate((side * 0.05 + [0.03, -0.12, -0.31][layer]) * depth);
        ctx.drawImage(image, 0, -thickness * 0.8, length, thickness);
        ctx.restore();
      }
    }

    // Fine grains decelerate faster than the heavier fragments.
    for (let i = 0; i < 1450; i++) {
      const mass = random() ** 5;
      const age = Math.max(0, progress - random() * 0.13);
      const travel = 1 - (1 - age) ** (4 - mass * 2);
      const x = (0.16 + random() * 0.33) * width * travel;
      const y = (random() + random() - 1) * height * 0.49 * travel;
      const r = 0.55 + mass * 2.3;
      ctx.fillStyle = i % 3 ? "#d41331" : "#ff5263";
      ctx.globalAlpha = (0.28 + random() * 0.64) * Math.min(1, age * 6);
      ctx.beginPath();
      ctx.arc(x, y + mass * 45 * age ** 2, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
