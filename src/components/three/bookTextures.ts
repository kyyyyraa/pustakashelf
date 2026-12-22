import * as THREE from 'three';

let cachedPaperTexture: THREE.CanvasTexture | null = null;
let cachedWoodTexture: THREE.CanvasTexture | null = null;

function paintFallbackCover(
  canvas: HTMLCanvasElement,
  title: string,
  author: string,
  color: string
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = color || '#253240';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, canvas.width - 64, canvas.height - 64);

  ctx.fillStyle = '#F7F5F0';
  ctx.textAlign = 'center';
  ctx.font = '700 44px "Plus Jakarta Sans", Arial, sans-serif';

  const words = title.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (test.length > 14 && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const startY = 250;
  lines.slice(0, 4).forEach((line, i) => {
    ctx.fillText(line, canvas.width / 2, startY + i * 56);
  });

  ctx.font = '600 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = 'rgba(247,245,240,0.82)';
  ctx.fillText(author.toUpperCase(), canvas.width / 2, 660);
}

function isSameOriginUrl(url: string): boolean {
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

export function createLiveCoverTexture(
  coverUrl: string,
  title: string,
  author: string,
  fallbackColor: string
): { texture: THREE.CanvasTexture; cancel: () => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  paintFallbackCover(canvas, title, author, fallbackColor);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  let cancelled = false;
  const img = new Image();
  if (!isSameOriginUrl(coverUrl)) {
    img.crossOrigin = 'anonymous';
  }

  const drawLoaded = () => {
    if (cancelled) return;
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const natW = img.naturalWidth || 400;
      const natH = img.naturalHeight || 600;
      ctx.fillStyle = fallbackColor || '#222222';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const ratio = Math.max(canvas.width / natW, canvas.height / natH);
      const w = natW * ratio;
      const h = natH * ratio;
      const x = (canvas.width - w) / 2;
      const y = (canvas.height - h) / 2;
      ctx.drawImage(img, x, y, w, h);
      texture.needsUpdate = true;
    } catch {
      // keep fallback artwork if external canvas taints
    }
  };

  img.onload = () => {
    if (typeof img.decode === 'function') {
      img.decode().then(drawLoaded, drawLoaded);
    } else {
      drawLoaded();
    }
  };
  img.src = coverUrl;

  return {
    texture,
    cancel: () => {
      cancelled = true;
      texture.dispose();
    },
  };
}

export function createSpineTexture(title: string, author: string, spineColor: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = spineColor || '#232323';
    ctx.fillRect(0, 0, 128, 768);

    const grad = ctx.createLinearGradient(0, 0, 128, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.28)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.12)');
    grad.addColorStop(0.8, 'rgba(0,0,0,0.04)');
    grad.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 768);

    ctx.save();
    ctx.translate(64, 384);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '700 30px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(title.slice(0, 26), 0, -6);
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '500 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(author.slice(0, 22).toUpperCase(), 0, 26);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBackCoverTexture(
  title: string,
  author: string,
  synopsis: string,
  backColor: string
) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = backColor || '#1E293B';
    ctx.fillRect(0, 0, 512, 768);

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, 440, 696);

    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.font = '700 16px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('RINGKASAN BUKU', 64, 110);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 32px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(title.slice(0, 26), 64, 162);

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '500 19px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(author, 64, 198);

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '400 21px "Plus Jakarta Sans", Arial, sans-serif';
    const words = synopsis.split(/\s+/);
    let line = '';
    let y = 264;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 380) {
        ctx.fillText(line, 64, y);
        line = w;
        y += 32;
        if (y > 600) break;
      } else {
        line = test;
      }
    }
    if (line && y <= 600) ctx.fillText(line, 64, y);

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText('PUSTAKASHELF ARCHIVE', 64, 688);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getPaperPagesTexture(): THREE.CanvasTexture {
  if (cachedPaperTexture) return cachedPaperTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F2ECE0';
    ctx.fillRect(0, 0, 64, 512);
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(120,104,78,0.16)' : 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, y, 64, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedPaperTexture = tex;
  return tex;
}

export function getWoodShelfTexture(): THREE.CanvasTexture {
  if (cachedWoodTexture) return cachedWoodTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const base = ctx.createLinearGradient(0, 0, 0, 256);
    base.addColorStop(0, '#D4B694');
    base.addColorStop(0.22, '#C7A27C');
    base.addColorStop(0.76, '#B58D66');
    base.addColorStop(1, '#9A7450');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 256);

    for (let i = 0; i < 160; i += 1) {
      const y = (i / 160) * 256;
      const alpha = 0.025 + ((i * 37) % 10) * 0.004;
      ctx.strokeStyle =
        i % 4 === 0
          ? `rgba(255, 244, 228, ${alpha * 1.4})`
          : `rgba(92, 60, 32, ${alpha})`;
      ctx.lineWidth = i % 7 === 0 ? 1.4 : 0.7;
      ctx.beginPath();
      ctx.moveTo(0, y);
      const drift1 = Math.sin(i * 0.35) * 3.5;
      const drift2 = Math.cos(i * 0.28) * 3;
      ctx.bezierCurveTo(320, y + drift1, 690, y + drift2, 1024, y - drift1 * 0.5);
      ctx.stroke();
    }

    const highlight = ctx.createLinearGradient(0, 0, 0, 18);
    highlight.addColorStop(0, 'rgba(255, 247, 235, 0.36)');
    highlight.addColorStop(1, 'rgba(255, 247, 235, 0)');
    ctx.fillStyle = highlight;
    ctx.fillRect(0, 0, 1024, 18);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  cachedWoodTexture = tex;
  return tex;
}
