import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/** Motor de partículas de fondo para el login — copos cayendo con viento, sway,
 * destello y capas de profundidad. Adaptado del snippet "CanvasSnow" que compartió
 * Paola (Canvas Code Generator); se conserva la física/dibujo tal cual, solo se
 * tipó para TS y se ajustó el montaje a un componente React + canvas transparente
 * (el original forzaba fondo #000000, acá el canvas queda transparente para
 * convivir con el degradado propio de LoginPage en claro y oscuro). */

interface SnowParams {
  primaryColor: string;
  secondaryColor: string;
  animationSpeed: number;
  snowflakePreset: 'circles' | 'flakes' | 'crystals' | 'stars' | 'mixed';
  snowflakeCount: number;
  snowflakeSize: number;
  sizeVariation: number;
  density: number;
  depthLayers: number;
  windStrength: number;
  swayAmount: number;
  horizontalDrift: number;
  turbulence: number;
  rotationSpeed: number;
  opacity: number;
  glowIntensity: number;
  blur: number;
  sparkleIntensity: number;
  fadeDistance: number;
  enableMouseInteraction: boolean;
  mouseInfluence: number;
}

interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  sizeRandom: number;
  rotation: number;
  rotRandom: number;
  rotPerturbation: number;
  opacity: number;
  type: 'circle' | 'flake' | 'crystal' | 'star';
  windOffset: number;
  fallSpeed: number;
}

class BaseEffect {
  canvas: HTMLCanvasElement | null = null;
  ctx: CanvasRenderingContext2D | null = null;
  width = 0;
  height = 0;
  time = 0;

  init(canvas: HTMLCanvasElement, params: SnowParams) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;
    this.time = 0;
    this.onInit?.(params);
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.onResize?.(width, height);
  }

  destroy() {
    this.onDestroy?.();
    this.canvas = null;
    this.ctx = null;
  }

  onInit?(params: SnowParams): void;
  onResize?(width: number, height: number): void;
  onDestroy?(): void;

  hexToRgb(hex: string): [number, number, number] {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (m) return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
    return [255, 255, 255];
  }
}

class CanvasSnow extends BaseEffect {
  flakes: Flake[] = [];
  t = 0;
  mouse = { x: -9999, y: -9999, active: false };
  private mouseHandlers: { detach: () => void } | null = null;
  private lastPreset = '';

  onInit() {
    this.flakes = [];
    this.t = 0;
    this.attachMouse();
  }

  onDestroy() {
    this.mouseHandlers?.detach();
    this.flakes = [];
  }

  // El canvas es pointer-events-none (para no bloquear clicks del formulario),
  // así que la interacción con el mouse escucha en `window` y proyecta la
  // posición al espacio del canvas — mismo efecto, sin robarle clicks al login.
  private attachMouse() {
    if (!this.canvas) return;
    const move = (e: MouseEvent) => {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - rect.left) * (this.canvas.width / rect.width);
      this.mouse.y = (e.clientY - rect.top) * (this.canvas.height / rect.height);
      this.mouse.active = true;
    };
    const leave = () => {
      this.mouse.active = false;
      this.mouse.x = -9999;
      this.mouse.y = -9999;
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseleave', leave);
    this.mouseHandlers = {
      detach: () => {
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseleave', leave);
      },
    };
  }

  private typeForPreset(preset: SnowParams['snowflakePreset'], idx: number): Flake['type'] {
    switch (preset) {
      case 'circles': return 'circle';
      case 'flakes': return 'flake';
      case 'crystals': return 'crystal';
      case 'stars': return 'star';
      default: return (['circle', 'flake', 'crystal', 'star'] as const)[idx % 4];
    }
  }

  private initFlakes(p: SnowParams, count: number) {
    this.flakes = [];
    for (let i = 0; i < count; i++) {
      this.flakes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: 0,
        vy: 1 + Math.random(),
        sizeRandom: Math.random(),
        rotation: Math.random() * Math.PI * 2,
        rotRandom: Math.random() - 0.5,
        rotPerturbation: 0,
        opacity: 0.5 + Math.random() * 0.5,
        type: this.typeForPreset(p.snowflakePreset, i),
        windOffset: Math.random() * Math.PI * 2,
        fallSpeed: 1 + Math.random(),
      });
    }
  }

  render(ctx: CanvasRenderingContext2D, p: SnowParams, dt: number) {
    const w = this.width, h = this.height;
    if (w <= 0 || h <= 0) return;

    const effectiveCount = Math.round(p.snowflakeCount * p.density);
    if (effectiveCount === 0 || p.opacity === 0) {
      this.flakes = [];
      ctx.clearRect(0, 0, w, h);
      return;
    }

    if (this.flakes.length !== effectiveCount || this.lastPreset !== p.snowflakePreset) {
      this.initFlakes(p, effectiveCount);
      this.lastPreset = p.snowflakePreset;
    }

    this.t += dt * p.animationSpeed;
    ctx.clearRect(0, 0, w, h);

    this.updateFlakes(p, dt);

    if (p.glowIntensity > 0) {
      ctx.shadowBlur = p.glowIntensity * 15;
      ctx.shadowColor = p.primaryColor;
    } else {
      ctx.shadowBlur = 0;
    }
    if (p.blur > 0) ctx.filter = `blur(${p.blur}px)`;

    this.drawFlakes(ctx, p);

    ctx.shadowBlur = 0;
    ctx.filter = 'none';
  }

  private updateFlakes(p: SnowParams, dt: number) {
    for (const f of this.flakes) {
      f.vy = p.animationSpeed * f.fallSpeed;
      const wind = Math.sin(this.t * 0.001 + f.windOffset) * p.windStrength;
      const turb = (Math.random() - 0.5) * p.turbulence;
      const sway = Math.sin(this.t * 0.002 + f.windOffset * 2) * p.swayAmount;
      f.vx = (wind + turb + sway) * p.horizontalDrift;

      if (p.enableMouseInteraction && this.mouse.active && p.mouseInfluence > 0) {
        const dx = this.mouse.x - f.x, dy = this.mouse.y - f.y;
        const dist = Math.hypot(dx, dy);
        const radius = 150;
        if (dist > 0 && dist < radius) {
          const force = (1 - dist / radius) * p.mouseInfluence;
          f.vx -= (dx / dist) * force * 2;
          f.vy -= (dy / dist) * force * 1.5;
          f.rotPerturbation += force * 0.5;
        }
      }

      f.vx *= 0.98;
      f.vy *= 0.99;
      f.x += f.vx * p.animationSpeed * dt;
      f.y += f.vy * p.animationSpeed * dt;

      const baseRot = f.rotRandom * p.rotationSpeed;
      f.rotation += (baseRot + f.rotPerturbation) * p.animationSpeed * 0.01;
      f.rotPerturbation *= 0.985;

      if (f.y > this.height + 50) {
        f.y = -50;
        f.x = Math.random() * this.width;
      }
      if (f.x < -50) f.x = this.width + 50;
      else if (f.x > this.width + 50) f.x = -50;
    }
  }

  private drawFlakes(ctx: CanvasRenderingContext2D, p: SnowParams) {
    const layers = Math.max(1, Math.min(5, p.depthLayers));
    const rgbA = this.hexToRgb(p.primaryColor);
    const rgbB = this.hexToRgb(p.secondaryColor);

    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      const layer = (i % layers) + 1;
      const layerScale = layer / layers;
      const flakeBase = 1 - p.sizeVariation * 0.5 + f.sizeRandom * p.sizeVariation;
      const size = p.snowflakeSize * flakeBase * layerScale;

      let fade = 1;
      if (p.fadeDistance > 0) {
        const ed = Math.min(f.x, this.width - f.x, f.y, this.height - f.y);
        fade = Math.min(1, ed / p.fadeDistance);
      }
      const sparkle = p.sparkleIntensity > 0
        ? 1 + Math.sin(this.t * 0.01 + i * 137) * p.sparkleIntensity * 0.5
        : 1;

      const rgb = i % 2 === 0 ? rgbA : rgbB;
      const alpha = Math.max(0, p.opacity * f.opacity * layerScale * fade * sparkle);

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rotation);
      ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
      ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha * 0.5})`;
      ctx.lineWidth = 1;

      ctx.beginPath();
      switch (f.type) {
        case 'circle':
          ctx.arc(0, 0, size, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'flake':
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
          }
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'crystal':
          ctx.moveTo(-size, 0); ctx.lineTo(size, 0);
          ctx.moveTo(0, -size); ctx.lineTo(0, size);
          ctx.moveTo(-size * 0.7, -size * 0.7); ctx.lineTo(size * 0.7, size * 0.7);
          ctx.moveTo(-size * 0.7, size * 0.7); ctx.lineTo(size * 0.7, -size * 0.7);
          ctx.stroke();
          break;
        case 'star':
          for (let k = 0; k < 5; k++) {
            const oA = (k * 2 * Math.PI) / 5;
            const iA = ((k + 0.5) * 2 * Math.PI) / 5;
            const ox = Math.cos(oA) * size, oy = Math.sin(oA) * size;
            const ix = Math.cos(iA) * size * 0.5, iy = Math.sin(iA) * size * 0.5;
            if (k === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
            ctx.lineTo(ix, iy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
      }
      ctx.restore();
    }
  }
}

/** Convierte el token `--primary` (formato "H S% L%" de index.css) a hex, para que
 * el color de las partículas siga siempre el azul de marca vigente en vez de un
 * hex suelto — si por lo que sea no puede leer la variable, cae al mismo azul que
 * ya coincide con --primary (#28aafb ≈ #29abfb). */
function resolveBrandBlue(): string {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
    const parts = raw.split(/\s+/);
    const h = parseFloat(parts[0]);
    const s = parseFloat(parts[1]) / 100;
    const l = parseFloat(parts[2]) / 100;
    if ([h, s, l].some((n) => Number.isNaN(n))) return '#28aafb';
    const k = (n: number) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    const toHex = (x: number) => Math.round(255 * x).toString(16).padStart(2, '0');
    return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
  } catch {
    return '#28aafb';
  }
}

const BASE_PARAMS: Omit<SnowParams, 'primaryColor'> = {
  secondaryColor: '#ffffff',
  animationSpeed: 0.5,
  snowflakePreset: 'stars',
  snowflakeCount: 300,
  snowflakeSize: 4.5,
  sizeVariation: 0.8,
  density: 1.4,
  depthLayers: 5,
  windStrength: 1.5,
  swayAmount: 0.5,
  horizontalDrift: 1,
  turbulence: 0.5,
  rotationSpeed: 4.3,
  opacity: 0.85,
  glowIntensity: 0,
  blur: 0,
  sparkleIntensity: 0,
  fadeDistance: 50,
  enableMouseInteraction: true,
  mouseInfluence: 2,
};

interface SnowBackgroundProps {
  className?: string;
}

/** Fondo animado de "nieve" (copos en forma de estrella, azul de marca + blanco)
 * detrás del formulario de login — decorativo puro: pointer-events-none, no
 * interfiere con los botones de Google/Microsoft ni con el ThemeToggle. */
export function SnowBackground({ className }: SnowBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const params: SnowParams = { ...BASE_PARAMS, primaryColor: resolveBrandBlue() };

    const fx = new CanvasSnow();

    function fit() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas!.getBoundingClientRect();
      canvas!.width = Math.max(1, Math.round(rect.width * dpr));
      canvas!.height = Math.max(1, Math.round(rect.height * dpr));
      fx.resize(canvas!.width, canvas!.height);
    }

    fit();
    fx.init(canvas, params);
    window.addEventListener('resize', fit);

    let last = 0;
    let frameId = 0;
    const ctx = canvas.getContext('2d')!;
    function tick(ts: number) {
      const dt = last ? Math.min(64, ts - last) / 16 : 1;
      last = ts;
      fx.render(ctx, params, dt);
      frameId = requestAnimationFrame(tick);
    }
    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', fit);
      fx.destroy();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 h-full w-full', className)}
    />
  );
}
