import { BLOCKS, GRID, type Design, type Report, type Scenario } from "./model";

/** Draw a blueprint-style PNG of the design. Pure 2D canvas, so it works without WebGL. */
export function renderBlueprint(design: Design, report: Report, scenario: Scenario): HTMLCanvasElement {
  const W = 1400, H = 900;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0a0b12";
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(61,220,203,0.07)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  ctx.fillStyle = "#ece8e1";
  ctx.font = "600 38px 'Space Grotesk Variable', system-ui, sans-serif";
  ctx.fillText("System design from chandrakantdubey.vercel.app", 60, 80);
  ctx.fillStyle = "#8f93a8";
  ctx.font = "22px 'JetBrains Mono Variable', monospace";
  ctx.fillText(`${scenario.name}: ${scenario.avg} rps average, ${Math.round(scenario.avg * scenario.burst)} rps peak`, 60, 118);

  const left = 80, top = 190, cw = (W - 2 * left - 300) / (GRID.cols - 1), ch = (H - top - 160) / (GRID.rows - 1);
  const px = (x: number) => left + x * cw * 0.98;
  const py = (z: number) => top + z * ch;
  const byId = new Map(design.nodes.map((n) => [n.id, n]));

  ctx.lineWidth = 3;
  for (const [a, b] of design.edges) {
    const na = byId.get(a), nb = byId.get(b);
    if (!na || !nb) continue;
    const x1 = px(na.x) + 60, y1 = py(na.z), x2 = px(nb.x) - 60, y2 = py(nb.z);
    ctx.strokeStyle = (report.nodes[b]?.dropped ?? 0) > 0 ? "#ff5d73" : "#3ddccb";
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 14 * Math.cos(ang - 0.4), y2 - 14 * Math.sin(ang - 0.4));
    ctx.lineTo(x2 - 14 * Math.cos(ang + 0.4), y2 - 14 * Math.sin(ang + 0.4));
    ctx.closePath(); ctx.fillStyle = ctx.strokeStyle as string; ctx.fill();
  }
  for (const n of design.nodes) {
    const color = n.type === "users" ? "#6fb1ff" : BLOCKS[n.type].color;
    const x = px(n.x), y = py(n.z);
    ctx.fillStyle = "#12141f";
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x - 60, y - 28, 120, 56, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = "600 20px 'Space Grotesk Variable', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(n.type === "users" ? "Users" : BLOCKS[n.type].label, x, y + 7);
    ctx.textAlign = "left";
  }

  // Result card
  ctx.fillStyle = "#12141f";
  ctx.strokeStyle = "#2a2f4a";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(W - 300, 40, 240, 150, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffb454";
  ctx.font = "700 92px 'Space Grotesk Variable', system-ui, sans-serif";
  ctx.fillText(report.grade, W - 270, 140);
  ctx.fillStyle = "#ece8e1";
  ctx.font = "22px 'JetBrains Mono Variable', monospace";
  ctx.fillText(`${report.score}/100`, W - 170, 112);

  ctx.fillStyle = "#ece8e1";
  ctx.font = "24px 'JetBrains Mono Variable', monospace";
  ctx.fillText(`${(report.availability * 100).toFixed(1)}% served   ~${report.p99} ms p99   $${report.cost}/month`, 60, H - 80);
  ctx.fillStyle = "#8f93a8";
  ctx.font = "italic 22px 'Space Grotesk Variable', system-ui, sans-serif";
  ctx.fillText(report.verdict, 60, H - 40);
  return canvas;
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, "image/png");
}
