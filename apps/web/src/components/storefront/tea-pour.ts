const unit = (value: number) => Math.max(0, Math.min(1, value));

// Positions are relative to the impact point, with positive Y pointing up.
export function drawPour(canvas: HTMLCanvasElement, time: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const size = Math.min(w / 2, h);
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h * 0.96);
  ctx.scale(1, -1);

  function drop(x: number, y: number, radius: number, stretch = 1, angle = 0) {
    if (!ctx || radius <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(radius, radius * stretch);
    const gloss = ctx.createRadialGradient(-0.32, 0.45, 0, 0, 0, 1);
    gloss.addColorStop(0, "#fff8c9");
    gloss.addColorStop(0.22, "#ffc02f");
    gloss.addColorStop(0.67, "#ff9900");
    gloss.addColorStop(1, "#dd6100");
    ctx.fillStyle = gloss;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // The last fluid leaves the pouch later, then falls under the same gravity.
  const fall = (t: number) => h * 0.56 * (1 - unit(t / 0.23) ** 2);
  const head = fall(time);
  const tail = fall(time - 0.29);
  if (tail > head) {
    const r = size * 0.038 * Math.min(1, (tail - head) / (size * 0.13));
    const stream = ctx.createLinearGradient(-r, 0, r, 0);
    ["#db6300", "#ffae00", "#ffe28b", "#ff9600", "#e77600"].forEach((color, i) =>
      stream.addColorStop(i / 4, color));
    ctx.fillStyle = stream;
    ctx.beginPath();
    ctx.moveTo(-r, tail);
    ctx.quadraticCurveTo(-r * 0.48, (head + tail) / 2, -r, head);
    ctx.lineTo(r, head);
    ctx.quadraticCurveTo(r * 0.72, (head + tail) / 2, r, tail);
    ctx.fill();
    drop(0, head, r * 1.15, 1.35);
  }

  for (const side of [-1, 1]) {
    const age = (time - 0.23) * (side === 1 ? 1 : 0.94);
    if (age <= 0) continue;
    ctx.save();
    ctx.scale(side, 1);
    const spread = unit(age / 0.45);
    const rise = unit((age - 0.27) / 0.46);
    const reach = w * 0.47 * (1 - (1 - spread) ** 1.65);
    const height = h * (side === 1 ? 0.81 : 0.73) * rise * (2 - rise);
    // A thick moving front rolls up at the rim, leaving a thinner film behind.
    const bend = Math.min(1, rise * 4);
    const ribbon = new Path2D();
    for (const edge of [1, -1]) {
      for (let i = 0; i <= 64; i++) {
        const u = edge === 1 ? i / 64 : 1 - i / 64;
        const x = reach * u * (1 + bend * (1 - u));
        const y = height * u ** 4;
        const dx = reach * (1 + bend * (1 - 2 * u));
        const dy = 4 * height * u ** 3;
        const length = Math.hypot(dx, dy) || 1;
        const radius = size * unit(age * 19) * (0.017 + (0.032 + 0.072 * bend) * u ** 4) *
          Math.sqrt(1 - u ** 12) * (1 + 0.13 * Math.sin(u * 23 - age * 19));
        ribbon.lineTo(x - edge * radius * dy / length, y + edge * radius * dx / length);
      }
    }
    ribbon.closePath();
    const nectar = ctx.createLinearGradient(0, -size * 0.05, 0, h * 0.42);
    ["#dd6400", "#ffb000", "#ff8200", "#ffbc00"].forEach((color, i) =>
      nectar.addColorStop(i / 3, color));
    ctx.fillStyle = nectar;
    ctx.fill(ribbon);
    ctx.save();
    ctx.clip(ribbon);
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.moveTo(0, size * (j - 1) * 0.012);
      ctx.bezierCurveTo(reach * 0.67, 0, reach * (0.98 - j * 0.04), height * 0.04, reach, height);
      ctx.lineWidth = size * (j === 2 ? 0.018 : 0.006);
      ctx.strokeStyle = j === 2 ? "#e46a0088" : "#fff1a9bf";
      ctx.stroke();
    }
    ctx.restore();

    // Break the crest into narrowing jets with staggered launch speeds.
    for (let j = 0; j < 4; j++) {
      const t = unit((rise - j * 0.045) * 1.55);
      if (!t) continue;
      const x = reach * (1 - (0.06 + 0.075 * j) * t);
      const y = height * (1.1 - j * 0.17);
      const r = size * (0.012 + j * 0.002) * t;
      ctx.beginPath();
      ctx.moveTo(reach, height * 0.45);
      ctx.quadraticCurveTo(reach, y + t * size * 0.08, x, y);
      ctx.quadraticCurveTo(reach - r * 3, y + t * size * 0.04, reach - size * 0.08 * t, height * 0.4);
      ctx.fillStyle = j % 2 ? "#ffab00" : "#ff9200";
      ctx.fill();
      drop(x, y, r, 1.35, -0.95);
    }

    // Ballistic droplets launch first at impact, then from the rising crest.
    for (let i = 0; i < 18; i++) {
      const rim = i >= 8;
      const t = age - (rim ? 0.32 : 0) - (i % 5) * 0.024;
      if (t <= 0) continue;
      const speed = (i * 7 % 13) / 13;
      const vx = rim ? -0.35 * speed : 0.44 + speed * 0.53;
      const vy = rim ? 2.1 + speed : 0.45 + speed * 0.81;
      const y = (rim ? 0.13 : 0) + t * (vy - 2.7 * t);
      if (y > 0) drop(w * ((rim ? 0.44 : 0) + vx * t), h * y,
        size * (0.007 + (i % 4) * 0.004), 1 + Math.abs(vy - 5.4 * t) * 0.36,
        -Math.atan2(w * vx, h * (vy - 5.4 * t)));
    }
    ctx.restore();
  }
  ctx.restore();
}
