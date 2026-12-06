/** Pack multiple PNG buffers into a single multi-resolution .ico Blob. */
export async function buildIcoFromCanvas(src: HTMLCanvasElement): Promise<Blob> {
  const sizes = [16, 32, 48, 256];
  const pngs: Array<{ size: number; bytes: Uint8Array }> = [];

  for (const s of sizes) {
    const c = document.createElement("canvas");
    c.width = s;
    c.height = s;
    const ctx = c.getContext("2d");
    if (!ctx) continue;
    ctx.drawImage(src, 0, 0, s, s);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
    if (!blob) continue;
    pngs.push({ size: s, bytes: new Uint8Array(await blob.arrayBuffer()) });
  }

  const headerSize = 6;
  const dirSize = 16 * pngs.length;
  const totalBytes = headerSize + dirSize + pngs.reduce((a, p) => a + p.bytes.length, 0);
  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);

  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, pngs.length, true);

  let dataOffset = headerSize + dirSize;
  pngs.forEach((p, idx) => {
    const entry = headerSize + idx * 16;
    const dim = p.size === 256 ? 0 : p.size;
    out[entry] = dim;
    out[entry + 1] = dim;
    out[entry + 2] = 0;
    out[entry + 3] = 0;
    view.setUint16(entry + 4, 1, true);
    view.setUint16(entry + 6, 32, true);
    view.setUint32(entry + 8, p.bytes.length, true);
    view.setUint32(entry + 12, dataOffset, true);
    out.set(p.bytes, dataOffset);
    dataOffset += p.bytes.length;
  });

  return new Blob([out], { type: "image/x-icon" });
}

/** Extract top dominant hex colors from a canvas by quantized histogram. */
export function extractPalette(canvas: HTMLCanvasElement, count = 6): string[] {
  const sample = document.createElement("canvas");
  sample.width = 48;
  sample.height = 48;
  const ctx = sample.getContext("2d");
  if (!ctx) return [];
  ctx.drawImage(canvas, 0, 0, 48, 48);
  const data = ctx.getImageData(0, 0, 48, 48).data;
  const buckets = new Map<string, number>();

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = Math.round(data[i] / 24) * 24;
    const g = Math.round(data[i + 1] / 24) * 24;
    const b = Math.round(data[i + 2] / 24) * 24;
    const hex = `#${[r, g, b].map((v) => Math.min(255, v).toString(16).padStart(2, "0")).join("")}`;
    buckets.set(hex, (buckets.get(hex) ?? 0) + 1);
  }

  return Array.from(buckets.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([hex]) => hex.toUpperCase());
}

/** Convert a canvas into ASCII art at the specified character width. */
export function canvasToAscii(canvas: HTMLCanvasElement, cols = 72): string {
  const ramp = " .:-=+*#%@";
  const rows = Math.max(10, Math.round((cols * canvas.height) / (canvas.width * 2)));
  const c = document.createElement("canvas");
  c.width = cols;
  c.height = rows;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(canvas, 0, 0, cols, rows);
  const data = ctx.getImageData(0, 0, cols, rows).data;

  const lines: string[] = [];
  for (let y = 0; y < rows; y++) {
    let line = "";
    for (let x = 0; x < cols; x++) {
      const idx = (y * cols + x) * 4;
      const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
      line += ramp[Math.min(ramp.length - 1, Math.floor(lum * ramp.length))];
    }
    lines.push(line);
  }
  return lines.join("\n");
}
