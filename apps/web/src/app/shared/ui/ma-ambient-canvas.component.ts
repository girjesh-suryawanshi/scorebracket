import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  inject,
  input,
  OnDestroy,
  PLATFORM_ID,
  ViewChild,
} from '@angular/core';

interface ShuttleFlight {
  progress: number;
  speed: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  peakHeight: number;
  scale: number;
  color: string;
}

interface CricketDelivery {
  progress: number;
  speed: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  peakHeight: number;
  radius: number;
  spin: number;
}

interface FloatingEmblem {
  kind: 'RACKET' | 'SHUTTLE' | 'WICKET' | 'BALL';
  xRatio: number;
  yRatio: number;
  phase: number;
  speed: number;
  scale: number;
  rotBase: number;
}

/**
 * Sports-themed 60fps background canvas for MatchArena Landing & Auth screens:
 * draws stadium floodlight cones, subtle court & crease geometry, flying feathered
 * badminton shuttlecocks along parabolic rally arcs, and spinning cricket ball trajectories.
 */
@Component({
  selector: 'app-ma-ambient-canvas',
  standalone: true,
  template: `
    <canvas
      #canvas
      class="pointer-events-none absolute inset-0 h-full w-full"
      [style.opacity]="opacity()"
      aria-hidden="true"
    ></canvas>
  `,
})
export class MaAmbientCanvasComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') private canvasRef?: ElementRef<HTMLCanvasElement>;
  private readonly platformId = inject(PLATFORM_ID);

  readonly opacity = input<number>(0.85);
  readonly density = input<number>(28);

  private rafId: number | null = null;
  private resizeObserver?: ResizeObserver;

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 1440;
    let height = 760;
    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect?.width ?? window.innerWidth));
      height = Math.max(300, Math.floor(rect?.height ?? 680));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(resize);
      this.resizeObserver.observe(canvas.parentElement);
    }

    const shuttles: ShuttleFlight[] = [
      { progress: 0.12, speed: 0.0028, startX: 0.06, startY: 0.72, endX: 0.56, endY: 0.62, peakHeight: 210, scale: 1.05, color: '20, 184, 166' },
      { progress: 0.64, speed: 0.0024, startX: 0.92, startY: 0.68, endX: 0.42, endY: 0.78, peakHeight: 190, scale: 0.92, color: '94, 234, 212' },
      { progress: 0.38, speed: 0.0021, startX: 0.18, startY: 0.36, endX: 0.78, endY: 0.30, peakHeight: 135, scale: 0.82, color: '56, 189, 248' },
    ];

    const cricketBalls: CricketDelivery[] = [
      { progress: 0.25, speed: 0.0022, startX: 0.88, startY: 0.26, endX: 0.24, endY: 0.56, peakHeight: 145, radius: 7, spin: 0 },
      { progress: 0.75, speed: 0.0019, startX: 0.10, startY: 0.84, endX: 0.72, endY: 0.42, peakHeight: 165, radius: 6, spin: 1.2 },
    ];

    const emblems: FloatingEmblem[] = [
      { kind: 'RACKET', xRatio: 0.14, yRatio: 0.22, phase: 0.2, speed: 0.015, scale: 1.05, rotBase: -0.45 },
      { kind: 'WICKET', xRatio: 0.86, yRatio: 0.76, phase: 1.7, speed: 0.012, scale: 0.95, rotBase: 0.08 },
      { kind: 'SHUTTLE', xRatio: 0.52, yRatio: 0.20, phase: 2.9, speed: 0.018, scale: 0.9, rotBase: 0.35 },
      { kind: 'RACKET', xRatio: 0.78, yRatio: 0.22, phase: 4.1, speed: 0.014, scale: 0.85, rotBase: 0.55 },
      { kind: 'BALL', xRatio: 0.26, yRatio: 0.82, phase: 0.9, speed: 0.016, scale: 1.0, rotBase: 0 },
    ];

    let tick = 0;

    const evalArc = (
      sx: number,
      sy: number,
      ex: number,
      ey: number,
      peak: number,
      t: number,
    ) => {
      const x = sx + (ex - sx) * t;
      const linearY = sy + (ey - sy) * t;
      const parabola = 4 * t * (1 - t) * peak;
      const y = linearY - parabola;
      const dx = ex - sx;
      const dy = ey - sy - 4 * (1 - 2 * t) * peak;
      const angle = Math.atan2(dy, dx);
      return { x, y, angle };
    };

    const drawShuttlecock = (x: number, y: number, angle: number, sc: number, alpha: number, rgb: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(sc, sc);
      ctx.globalAlpha = alpha;

      // Cork head
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(8, 0, 4.2, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.lineTo(4, 4.2);
      ctx.lineTo(4, -4.2);
      ctx.closePath();
      ctx.fill();

      // Teal collar ring
      ctx.fillStyle = `rgb(${rgb})`;
      ctx.fillRect(2.5, -4.2, 2.2, 8.4);

      // Feathered cone ribs
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(3, -4);
      ctx.lineTo(-14, -10.5);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-14, 10.5);
      ctx.lineTo(3, 4);
      ctx.moveTo(3, -1.6);
      ctx.lineTo(-15, -4.5);
      ctx.moveTo(3, 1.6);
      ctx.lineTo(-15, 4.5);
      ctx.moveTo(-8, -7.8);
      ctx.lineTo(-8, 7.8);
      ctx.stroke();

      ctx.restore();
    };

    const drawCricketBall = (x: number, y: number, r: number, spinAngle: number, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spinAngle);
      ctx.globalAlpha = alpha;

      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
      grad.addColorStop(0, '#FB7185');
      grad.addColorStop(0.65, '#DC2626');
      grad.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Crisp stitched cricket seam
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([1.8, 1.4]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, -Math.PI * 0.38, Math.PI * 0.38);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, Math.PI * 0.62, Math.PI * 1.38);
      ctx.stroke();

      ctx.restore();
    };

    const drawRacketSilhouette = (x: number, y: number, rot: number, sc: number, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(sc, sc);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#5EEAD4';
      ctx.lineWidth = 1.6;

      // Oval head
      ctx.beginPath();
      ctx.ellipse(0, -18, 13, 17, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Racket strings
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
      ctx.beginPath();
      for (let gx = -8; gx <= 8; gx += 4) {
        ctx.moveTo(gx, -32);
        ctx.lineTo(gx, -4);
      }
      for (let gy = -30; gy <= -6; gy += 5) {
        ctx.moveTo(-11, gy);
        ctx.lineTo(11, gy);
      }
      ctx.stroke();

      // Shaft & grip
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.lineTo(0, 22);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.lineTo(0, 34);
      ctx.stroke();

      ctx.restore();
    };

    const drawWicketSilhouette = (x: number, y: number, rot: number, sc: number, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(sc, sc);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      // 3 stumps
      ctx.moveTo(-9, -18);
      ctx.lineTo(-9, 16);
      ctx.moveTo(0, -18);
      ctx.lineTo(0, 16);
      ctx.moveTo(9, -18);
      ctx.lineTo(9, 16);
      // Bails
      ctx.moveTo(-10, -19);
      ctx.lineTo(-1, -21);
      ctx.moveTo(1, -21);
      ctx.lineTo(10, -19);
      ctx.stroke();
      ctx.restore();
    };

    const drawStadiumCourtFloor = () => {
      // Top stadium floodlight beams
      const beamLeft = ctx.createLinearGradient(0, 0, width * 0.45, height * 0.8);
      beamLeft.addColorStop(0, 'rgba(37, 99, 235, 0.14)');
      beamLeft.addColorStop(1, 'rgba(37, 99, 235, 0)');
      ctx.fillStyle = beamLeft;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(width * 0.36, 0);
      ctx.lineTo(width * 0.56, height);
      ctx.lineTo(0, height * 0.72);
      ctx.closePath();
      ctx.fill();

      const beamRight = ctx.createLinearGradient(width, 0, width * 0.5, height * 0.85);
      beamRight.addColorStop(0, 'rgba(20, 184, 166, 0.13)');
      beamRight.addColorStop(1, 'rgba(20, 184, 166, 0)');
      ctx.fillStyle = beamRight;
      ctx.beginPath();
      ctx.moveTo(width, 0);
      ctx.lineTo(width * 0.64, 0);
      ctx.lineTo(width * 0.42, height);
      ctx.lineTo(width, height * 0.74);
      ctx.closePath();
      ctx.fill();

      // Subtle stadium oval boundary + badminton court perspective floor lines
      ctx.save();
      ctx.strokeStyle = 'rgba(20, 184, 166, 0.10)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(width * 0.5, height * 0.84, width * 0.46, height * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Perspective badminton court rectangle
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.moveTo(width * 0.22, height * 0.66);
      ctx.lineTo(width * 0.78, height * 0.66);
      ctx.lineTo(width * 0.90, height * 0.94);
      ctx.lineTo(width * 0.10, height * 0.94);
      ctx.closePath();
      // Center line & service net divider
      ctx.moveTo(width * 0.5, height * 0.66);
      ctx.lineTo(width * 0.5, height * 0.94);
      ctx.moveTo(width * 0.16, height * 0.79);
      ctx.lineTo(width * 0.84, height * 0.79);
      ctx.stroke();
      ctx.restore();
    };

    const drawFrame = (animate: boolean) => {
      ctx.clearRect(0, 0, width, height);
      if (animate) tick += 1;

      drawStadiumCourtFloor();

      // Gently drifting sports silhouettes (rackets, stumps, floating shuttles)
      for (const em of emblems) {
        const bobY = animate ? Math.sin(tick * em.speed + em.phase) * 11 : 0;
        const swayRot = animate ? Math.cos(tick * em.speed * 0.8 + em.phase) * 0.07 : 0;
        const px = em.xRatio * width;
        const py = em.yRatio * height + bobY;
        if (em.kind === 'RACKET') {
          drawRacketSilhouette(px, py, em.rotBase + swayRot, em.scale, 0.14);
        } else if (em.kind === 'WICKET') {
          drawWicketSilhouette(px, py, em.rotBase + swayRot * 0.5, em.scale, 0.12);
        } else if (em.kind === 'SHUTTLE') {
          drawShuttlecock(px, py, em.rotBase + swayRot, em.scale, 0.16, '20, 184, 166');
        } else {
          drawCricketBall(px, py, 8 * em.scale, tick * 0.03, 0.16);
        }
      }

      // Flying Badminton Shuttlecocks along glowing rally arcs
      for (const s of shuttles) {
        if (animate) {
          s.progress = (s.progress + s.speed) % 1;
        }
        const sx = s.startX * width;
        const sy = s.startY * height;
        const ex = s.endX * width;
        const ey = s.endY * height;
        const cur = evalArc(sx, sy, ex, ey, s.peakHeight, s.progress);
        const fade = Math.sin(s.progress * Math.PI);

        // Luminous flight arc trail behind shuttlecock
        const trailSteps = 14;
        const trailSpan = 0.22;
        ctx.save();
        for (let k = 0; k < trailSteps; k++) {
          const t0 = Math.max(0, s.progress - (trailSpan * (k + 1)) / trailSteps);
          const t1 = Math.max(0, s.progress - (trailSpan * k) / trailSteps);
          if (t1 <= t0) continue;
          const p0 = evalArc(sx, sy, ex, ey, s.peakHeight, t0);
          const p1 = evalArc(sx, sy, ex, ey, s.peakHeight, t1);
          const segAlpha = (1 - k / trailSteps) * 0.45 * fade;
          ctx.strokeStyle = `rgba(${s.color}, ${segAlpha.toFixed(3)})`;
          ctx.lineWidth = 2.2 * (1 - k / (trailSteps * 1.4));
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();

        drawShuttlecock(cur.x, cur.y, cur.angle, s.scale, 0.72 * fade, s.color);
      }

      // Spinning Cricket Ball deliveries along lofted trajectories
      for (const c of cricketBalls) {
        if (animate) {
          c.progress = (c.progress + c.speed) % 1;
          c.spin += 0.08;
        }
        const sx = c.startX * width;
        const sy = c.startY * height;
        const ex = c.endX * width;
        const ey = c.endY * height;
        const cur = evalArc(sx, sy, ex, ey, c.peakHeight, c.progress);
        const fade = Math.sin(c.progress * Math.PI);

        // Faint golden-amber trajectory arc
        ctx.save();
        ctx.strokeStyle = `rgba(251, 191, 36, ${(0.22 * fade).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        const tStart = Math.max(0, c.progress - 0.18);
        const pStart = evalArc(sx, sy, ex, ey, c.peakHeight, tStart);
        ctx.moveTo(pStart.x, pStart.y);
        for (let st = 1; st <= 8; st++) {
          const tt = tStart + ((c.progress - tStart) * st) / 8;
          const pt = evalArc(sx, sy, ex, ey, c.peakHeight, tt);
          ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.restore();

        drawCricketBall(cur.x, cur.y, c.radius, c.spin, 0.65 * fade);
      }

      if (animate) {
        this.rafId = window.requestAnimationFrame(() => drawFrame(true));
      }
    };

    if (prefersReduced) {
      drawFrame(false);
    } else {
      drawFrame(true);
    }
  }

  ngOnDestroy(): void {
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
    }
    this.resizeObserver?.disconnect();
  }
}
