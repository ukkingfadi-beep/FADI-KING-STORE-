/**
 * Client-side automatic studio background remover for product photos.
 * Uses perimeter-seeded flood-fill + local gradient edge detection + alpha feathering
 * so interior product details (screens, white badges, dark ports) stay intact and
 * transparent PNG output is produced with zero external network calls or large WASM downloads.
 */

function loadHtmlImage(src: string, crossOrigin = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image for background removal.'));
    img.src = src;
  });
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(blob);
  });
}

function colorDistWeighted(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db
  ) * 0.48;
}

export async function removeImageBackground(
  source: File | Blob | string,
  options?: { maxDim?: number; tolerance?: number }
): Promise<File> {
  const maxDim = options?.maxDim ?? 960;
  const baseTolerance = options?.tolerance ?? 36;

  let img: HTMLImageElement;
  let baseName = 'product-cutout';

  if (typeof source === 'string') {
    const isDataOrLocal =
      source.startsWith('data:') || source.startsWith('blob:') || source.startsWith('/');
    img = await loadHtmlImage(source, !isDataOrLocal);
  } else {
    if ('name' in source && source.name) {
      baseName = source.name.replace(/\.[^.]+$/, '') || 'product-cutout';
    }
    const dataUrl = await readBlobAsDataUrl(source);
    img = await loadHtmlImage(dataUrl, false);
  }

  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) {
    throw new Error('Image has invalid dimensions.');
  }

  const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
  const w = Math.max(2, Math.round(naturalW * scale));
  const h = Math.max(2, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  ctx.drawImage(img, 0, 0, w, h);

  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, w, h);
  } catch {
    throw new Error(
      'External image server blocked pixel editing (CORS). Upload photo from Gallery for automatic background removal.'
    );
  }

  const data = imgData.data;
  const totalPixels = w * h;

  // 1. Check if image already has a transparent outer perimeter
  let transparentPerimeter = 0;
  let perimeterTotal = 0;
  for (let x = 0; x < w; x++) {
    perimeterTotal += 2;
    if (data[x * 4 + 3] < 32) transparentPerimeter++;
    if (data[((h - 1) * w + x) * 4 + 3] < 32) transparentPerimeter++;
  }
  for (let y = 1; y < h - 1; y++) {
    perimeterTotal += 2;
    if (data[y * w * 4 + 3] < 32) transparentPerimeter++;
    if (data[(y * w + (w - 1)) * 4 + 3] < 32) transparentPerimeter++;
  }

  const alreadyTransparent =
    perimeterTotal > 0 && transparentPerimeter / perimeterTotal > 0.22;

  if (!alreadyTransparent) {
    // 2. Collect edge color palette from outer 2px border ring
    const edgeSamples: [number, number, number][] = [];
    const addSample = (idx: number) => {
      const off = idx * 4;
      if (data[off + 3] < 32) return;
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];
      for (let i = 0; i < edgeSamples.length; i++) {
        const s = edgeSamples[i];
        if (colorDistWeighted(r, g, b, s[0], s[1], s[2]) < 14) {
          return;
        }
      }
      if (edgeSamples.length < 28) {
        edgeSamples.push([r, g, b]);
      }
    };

    const stepX = Math.max(1, Math.floor(w / 40));
    const stepY = Math.max(1, Math.floor(h / 40));
    for (let x = 0; x < w; x += stepX) {
      addSample(x);
      addSample(w + x);
      addSample((h - 1) * w + x);
      addSample(Math.max(0, h - 2) * w + x);
    }
    for (let y = 0; y < h; y += stepY) {
      addSample(y * w);
      addSample(y * w + 1);
      addSample(y * w + (w - 1));
      addSample(y * w + Math.max(0, w - 2));
    }

    // Estimate dominant corner backdrop average for spill cleanup
    const cornerIdxs = [0, w - 1, (h - 1) * w, (h - 1) * w + (w - 1)];
    let avgBgR = 0;
    let avgBgG = 0;
    let avgBgB = 0;
    for (const cIdx of cornerIdxs) {
      avgBgR += data[cIdx * 4];
      avgBgG += data[cIdx * 4 + 1];
      avgBgB += data[cIdx * 4 + 2];
    }
    avgBgR /= cornerIdxs.length;
    avgBgG /= cornerIdxs.length;
    avgBgB /= cornerIdxs.length;

    const minDistToEdgePalette = (r: number, g: number, b: number): number => {
      let best = 9999;
      for (let i = 0; i < edgeSamples.length; i++) {
        const s = edgeSamples[i];
        const d = colorDistWeighted(r, g, b, s[0], s[1], s[2]);
        if (d < best) best = d;
      }
      return best;
    };

    // 3. Perimeter-seeded 4-connected BFS flood-fill
    const bgMask = new Uint8Array(totalPixels);
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let head = 0;
    let tail = 0;

    const trySeed = (idx: number) => {
      if (visited[idx]) return;
      visited[idx] = 1;
      const off = idx * 4;
      if (data[off + 3] < 24) {
        bgMask[idx] = 1;
        queue[tail++] = idx;
        return;
      }
      const d = minDistToEdgePalette(data[off], data[off + 1], data[off + 2]);
      if (d <= baseTolerance * 1.15) {
        bgMask[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      trySeed(x);
      trySeed((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      trySeed(y * w);
      trySeed(y * w + (w - 1));
    }

    const strictBgDist = baseTolerance * 0.72;
    const maxBgDist = baseTolerance * 1.42;
    const maxStepDist = 26;

    while (head < tail) {
      const cur = queue[head++];
      const curOff = cur * 4;
      const cr = data[curOff];
      const cg = data[curOff + 1];
      const cb = data[curOff + 2];

      const cx = cur % w;
      const cy = (cur - cx) / w;

      const neighbors: number[] = [];
      if (cx > 0) neighbors.push(cur - 1);
      if (cx < w - 1) neighbors.push(cur + 1);
      if (cy > 0) neighbors.push(cur - w);
      if (cy < h - 1) neighbors.push(cur + w);

      for (let i = 0; i < neighbors.length; i++) {
        const nIdx = neighbors[i];
        if (visited[nIdx]) continue;
        visited[nIdx] = 1;

        const nOff = nIdx * 4;
        if (data[nOff + 3] < 24) {
          bgMask[nIdx] = 1;
          queue[tail++] = nIdx;
          continue;
        }

        const nr = data[nOff];
        const ng = data[nOff + 1];
        const nb = data[nOff + 2];

        const paletteDist = minDistToEdgePalette(nr, ng, nb);
        const stepDist = colorDistWeighted(cr, cg, cb, nr, ng, nb);

        if (paletteDist <= strictBgDist || (paletteDist <= maxBgDist && stepDist <= maxStepDist)) {
          bgMask[nIdx] = 1;
          queue[tail++] = nIdx;
        }
      }
    }

    // 4. Clear background pixels & apply soft anti-aliased edge feathering + halo decontamination
    for (let i = 0; i < totalPixels; i++) {
      if (bgMask[i]) {
        data[i * 4 + 3] = 0;
      }
    }

    // Smooth 1px edge band touching background
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (bgMask[idx]) continue;

        let bgNeighbors = 0;
        if (bgMask[idx - 1]) bgNeighbors++;
        if (bgMask[idx + 1]) bgNeighbors++;
        if (bgMask[idx - w]) bgNeighbors++;
        if (bgMask[idx + w]) bgNeighbors++;
        if (bgMask[idx - w - 1]) bgNeighbors += 0.5;
        if (bgMask[idx - w + 1]) bgNeighbors += 0.5;
        if (bgMask[idx + w - 1]) bgNeighbors += 0.5;
        if (bgMask[idx + w + 1]) bgNeighbors += 0.5;

        if (bgNeighbors > 0) {
          const off = idx * 4;
          const dist = minDistToEdgePalette(data[off], data[off + 1], data[off + 2]);
          if (dist < maxBgDist * 1.15) {
            const feather = Math.max(0.18, 1 - bgNeighbors / 5.5);
            data[off + 3] = Math.round(data[off + 3] * feather);
            // Gently de-spill dominant studio backdrop color from semi-transparent edge pixels
            data[off] = Math.min(255, Math.max(0, Math.round(data[off] + (data[off] - avgBgR) * 0.25)));
            data[off + 1] = Math.min(255, Math.max(0, Math.round(data[off + 1] + (data[off + 1] - avgBgG) * 0.25)));
            data[off + 2] = Math.min(255, Math.max(0, Math.round(data[off + 2] + (data[off + 2] - avgBgB) * 0.25)));
          } else if (bgNeighbors >= 1.5) {
            data[off + 3] = Math.round(data[off + 3] * 0.85);
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // 5. Find tight non-transparent bounding box & pad cleanly (~6% studio margin)
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Guard: if overly aggressive removal wiped everything, return original canvas unchanged
  if (minX >= maxX || minY >= maxY) {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    minX = 0;
    minY = 0;
    maxX = w - 1;
    maxY = h - 1;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const pad = Math.round(Math.max(cropW, cropH) * 0.06);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW + pad * 2;
  outCanvas.height = cropH + pad * 2;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Could not create output PNG canvas.');
  }

  outCtx.drawImage(canvas, minX, minY, cropW, cropH, pad, pad, cropW, cropH);

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode transparent PNG.'));
    }, 'image/png');
  });

  return new File([pngBlob], `${baseName}-nobg.png`, { type: 'image/png' });
}
