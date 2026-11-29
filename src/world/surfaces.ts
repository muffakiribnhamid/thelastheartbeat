import * as T from 'three';

export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function canvasTexture(canvas: HTMLCanvasElement) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Each map covers two metres. World-space UVs keep the grout aligned across wall sections.
export function surface(
  kind: 'floor' | 'wall' | 'tile' | 'steel' | 'linen',
  base: number[],
) {
  const canvas = document.createElement('canvas');
  const size = (canvas.width = canvas.height = 256);
  const ctx = canvas.getContext('2d')!;
  const pixels = ctx.createImageData(size, size);
  const rand = seeded(52 + base[0]);
  const field = Array.from({ length: 1024 }, () => rand());
  function cloud(x: number, y: number, step: number) {
    const a = Math.floor(x / step),
      b = Math.floor(y / step),
      k = 256 / step;
    const v = (i: number, j: number) => field[(i % k) + (j % k) * 32];
    const u = x / step - a,
      w = y / step - b;
    return (
      (v(a, b) * (1 - u) + v(a + 1, b) * u) * (1 - w) +
      (v(a, b + 1) * (1 - u) + v(a + 1, b + 1) * u) * w
    );
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const blotch = cloud(x, y, 32) - 0.5;
      let g = blotch * 33 + (cloud(x, y, 8) - 0.5) * 14 + (rand() - 0.5) * 20;
      if (kind === 'tile' || kind === 'floor') {
        const tile = kind === 'floor' ? 64 : 32;
        const edge = Math.min(x % tile, y % tile);
        g += field[Math.floor(x / tile) + Math.floor(y / tile) * 10] * 14;
        if (edge < 2) g -= 43;
        if (edge === 2) g += 13;
      }
      if (kind === 'linen') g += ((x % 2) + (y % 2)) * 3;
      const offset = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) pixels.data[offset + c] = base[c] + g;
      const corrosion = kind === 'steel' ? Math.max(0, (blotch - 0.09) * 5) : 0;
      const damp =
        kind === 'wall' ? Math.max(0, (cloud(x, y, 64) - 0.51) * 3) : 0;
      pixels.data[offset] -= damp * 47 + corrosion * 12;
      pixels.data[offset + 1] -= damp * 46 + corrosion * 36;
      pixels.data[offset + 2] -= damp * 38 + corrosion * 48;
      pixels.data[offset + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  if (kind !== 'linen')
    for (let i = 0; i < 110; i++) {
      const x = rand() * 256,
        y = rand() * 256,
        length = rand() * 30;
      ctx.strokeStyle = 'rgba(21,27,20,' + (0.05 + rand() * 0.18) + ')';
      ctx.lineWidth = rand() * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (kind === 'floor' ? length : rand() * 2), y + length);
      ctx.stroke();
    }
  if (kind === 'wall' || kind === 'tile') {
    for (let k = 0; k < 3; k++) {
      let x = rand() * size,
        y = rand() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = 0; i < 8; i++) {
        x += (rand() - 0.44) * 9;
        y += 1 + rand() * 5;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(42,40,30,.39)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    for (let i = 0; i < 84; i++) {
      const x = rand() * 256,
        y = rand() * 256,
        sz = 1 + rand() * 3;
      ctx.fillStyle = kind === 'wall' ? '#715e454b' : '#333e354a';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + sz * 2, y + 1);
      ctx.lineTo(x + sz * 0.4, y + sz);
      ctx.fill();
    }
  }
  const map = canvasTexture(canvas);
  map.magFilter = T.NearestFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return new T.MeshStandardMaterial({
    map,
    roughness: kind === 'floor' ? 0.52 : 0.88,
    metalness: kind === 'steel' ? 0.38 : 0,
  });
}

export function sign(
  text: string,
  width: number,
  height: number,
  bg: string,
  fg: string,
  size = 0.73,
) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.max(32, Math.round((512 * height) / width));
  const g = c.getContext('2d')!;
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font =
    'bold ' +
    Math.floor(c.height * size) +
    'px "Arial Narrow", Arial, sans-serif';
  g.fillText(text, c.width / 2, c.height * 0.53, c.width * 0.94);
  return new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({
      map: canvasTexture(c),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
}
