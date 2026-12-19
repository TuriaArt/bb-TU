import {
  type CSSProperties,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  getCurrentAppThemeCss,
  subscribeAppThemeChange,
} from "@/lib/themes";
import {
  buildMeshGradientBackground,
  isAnimatedWallpaperKind,
  parseThemeBuilderConfig,
  type AnimatedWallpaperKind,
  type ThemeBuilderConfig,
} from "@/lib/themes/theme-builder";
import { useThemePerformanceState } from "@/lib/themes/theme-performance";

type CanvasWallpaperKind = "particles" | "matrix" | "waves";
type CssCompositedWallpaperKind = "aurora" | "starfield" | "grid";

function isCssCompositedWallpaperKind(
  kind: AnimatedWallpaperKind,
): kind is CssCompositedWallpaperKind {
  return kind === "aurora" || kind === "starfield" || kind === "grid";
}

// Generate a tiny 64x64 static PNG noise tile ONCE in memory.
// Unlike SVG <feTurbulence> + mix-blend-mode: soft-light, a static PNG tile
// with plain opacity costs 0% GPU/CPU in idle and never re-rasterizes.
let cachedNoiseTileDataUri: string | null = null;
function getStaticNoiseTileDataUri(): string | null {
  if (cachedNoiseTileDataUri !== null) return cachedNoiseTileDataUri;
  if (typeof document === "undefined") return null;
  try {
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const img = ctx.createImageData(size, size);
    const data = img.data;
    // Deterministic LCG so noise is crisp and reproducible without Math.random jitter.
    let state = 0x9e3779b9;
    for (let i = 0; i < data.length; i += 4) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const v = (state >>> 24) & 0xff;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 28;
    }
    ctx.putImageData(img, 0, 0);
    cachedNoiseTileDataUri = `url("${canvas.toDataURL("image/png")}")`;
    return cachedNoiseTileDataUri;
  } catch {
    return null;
  }
}

function useActiveThemeBuilderConfig(): ThemeBuilderConfig | null {
  const css = useSyncExternalStore(
    subscribeAppThemeChange,
    getCurrentAppThemeCss,
    () => "",
  );
  return useMemo(() => parseThemeBuilderConfig(css), [css]);
}

/**
 * Pure CSS GPU-compositor animated wallpapers (aurora, starfield, grid).
 * Runs 100% on the browser compositor thread (transform/opacity only):
 * 0% JS, 0 requestAnimationFrame, ~1-2% GPU even on Intel UHD 630 + Retina.
 */
function CssCompositedWallpaper({
  kind,
  primaryColor,
  foreground,
  opacity,
  density,
  size,
  speed,
  allowAnimation,
}: {
  kind: CssCompositedWallpaperKind;
  primaryColor: string;
  foreground: string;
  opacity: number;
  density: number;
  size: number;
  speed: number;
  allowAnimation: boolean;
}) {
  const playState = allowAnimation && speed > 0 ? "running" : "paused";
  const speedScale = Math.max(0.25, speed || 1);

  if (kind === "aurora") {
    const scale = 0.85 + size * 0.18;
    const d1 = Math.round((26 / speedScale) * 10) / 10;
    const d2 = Math.round((34 / speedScale) * 10) / 10;
    const d3 = Math.round((42 / speedScale) * 10) / 10;
    return (
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          opacity: opacity / 100,
          transform: `scale(${scale})`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: "-22%",
            backgroundImage: `radial-gradient(42% 42% at 28% 32%, ${primaryColor} 0%, transparent 72%)`,
            opacity: 0.3,
            willChange: allowAnimation ? "transform" : "auto",
            animation: `bb-aurora-drift-a ${d1}s ease-in-out infinite alternate`,
            animationPlayState: playState,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: "-22%",
            backgroundImage: `radial-gradient(38% 38% at 74% 66%, ${primaryColor} 0%, transparent 72%)`,
            opacity: 0.2,
            willChange: allowAnimation ? "transform" : "auto",
            animation: `bb-aurora-drift-b ${d2}s ease-in-out infinite alternate`,
            animationPlayState: playState,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: "-22%",
            backgroundImage: `radial-gradient(34% 34% at 52% 24%, ${foreground} 0%, transparent 72%)`,
            opacity: 0.09,
            willChange: allowAnimation ? "transform" : "auto",
            animation: `bb-aurora-drift-c ${d3}s ease-in-out infinite alternate`,
            animationPlayState: playState,
          }}
        />
      </div>
    );
  }

  if (kind === "starfield") {
    const tileNear = Math.max(160, Math.round(320 - density * 1.4));
    const tileFar = Math.round(tileNear * 1.45);
    const rNear = Math.max(1, Math.round(size * 1.15 * 10) / 10);
    const rFar = Math.max(0.75, Math.round(size * 0.75 * 10) / 10);
    const durNear = Math.round((28 / speedScale) * 10) / 10;
    const durFar = Math.round((46 / speedScale) * 10) / 10;

    const farStarStyle = {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      height: `calc(100% + ${tileFar}px)`,
      opacity: 0.55,
      backgroundImage: [
        `radial-gradient(${rFar}px ${rFar}px at 14% 22%, ${foreground} 95%, transparent 100%)`,
        `radial-gradient(${rFar}px ${rFar}px at 47% 68%, ${foreground} 95%, transparent 100%)`,
        `radial-gradient(${rFar}px ${rFar}px at 81% 34%, ${primaryColor} 95%, transparent 100%)`,
        `radial-gradient(${rFar}px ${rFar}px at 66% 86%, ${foreground} 95%, transparent 100%)`,
        `radial-gradient(${rFar}px ${rFar}px at 29% 78%, ${foreground} 95%, transparent 100%)`,
      ].join(", "),
      backgroundSize: `${tileFar}px ${tileFar}px`,
      willChange: allowAnimation ? "transform" : "auto",
      animation: `bb-starfield-scroll ${durFar}s linear infinite`,
      animationPlayState: playState,
      "--bb-star-shift": `-${tileFar}px`,
    } as CSSProperties;

    const nearStarStyle = {
      position: "absolute",
      left: 0,
      right: 0,
      top: 0,
      height: `calc(100% + ${tileNear}px)`,
      opacity: 0.72,
      backgroundImage: [
        `radial-gradient(${rNear}px ${rNear}px at 24% 18%, ${primaryColor} 95%, transparent 100%)`,
        `radial-gradient(${rNear}px ${rNear}px at 72% 52%, ${foreground} 95%, transparent 100%)`,
        `radial-gradient(${rNear}px ${rNear}px at 42% 88%, ${foreground} 95%, transparent 100%)`,
        `radial-gradient(${rNear}px ${rNear}px at 88% 14%, ${foreground} 95%, transparent 100%)`,
      ].join(", "),
      backgroundSize: `${tileNear}px ${tileNear}px`,
      willChange: allowAnimation ? "transform" : "auto",
      animation: `bb-starfield-scroll ${durNear}s linear infinite`,
      animationPlayState: playState,
      "--bb-star-shift": `-${tileNear}px`,
    } as CSSProperties;

    return (
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ opacity: opacity / 100 }}
      >
        <div style={farStarStyle} />
        <div style={nearStarStyle} />
      </div>
    );
  }

  // kind === "grid": Static CSS grid lines (0% repaint) + two softly pulsing accent dot layers.
  const spacing = Math.max(28, Math.round(78 - density * 0.48));
  const dotTile = spacing * 3;
  const dotRadius = Math.max(1.2, Math.round(1.5 * size * 10) / 10);
  const pulseDur = Math.round((6.5 / speedScale) * 10) / 10;

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ opacity: opacity / 100 }}
    >
      {/* Static grid lines — rendered once by the browser, never repainted per frame. */}
      <div
        className="absolute inset-0"
        style={{
          opacity: 0.08,
          backgroundImage: `linear-gradient(to right, ${foreground} 1px, transparent 1px), linear-gradient(to bottom, ${foreground} 1px, transparent 1px)`,
          backgroundSize: `${spacing}px ${spacing}px`,
        }}
      />
      {/* Staggered pulsing intersection nodes — opacity-only GPU compositor animation. */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(${dotRadius}px ${dotRadius}px at 0px 0px, ${primaryColor} 95%, transparent 100%), radial-gradient(${dotRadius}px ${dotRadius}px at ${spacing}px ${spacing * 2}px, ${primaryColor} 95%, transparent 100%)`,
          backgroundSize: `${dotTile}px ${dotTile}px`,
          willChange: allowAnimation ? "opacity" : "auto",
          animation: `bb-grid-pulse ${pulseDur}s ease-in-out infinite alternate`,
          animationPlayState: playState,
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(${dotRadius}px ${dotRadius}px at ${spacing * 2}px ${spacing}px, ${primaryColor} 95%, transparent 100%)`,
          backgroundSize: `${dotTile}px ${dotTile}px`,
          willChange: allowAnimation ? "opacity" : "auto",
          animation: `bb-grid-pulse ${Math.round(pulseDur * 1.3 * 10) / 10}s ease-in-out infinite alternate-reverse`,
          animationPlayState: playState,
        }}
      />
    </div>
  );
}

/**
 * Low-resolution, FPS-capped 2D canvas engine for procedural wallpapers
 * (particles, matrix, waves). Internal buffer is capped (e.g. max 960px wide)
 * and upscaled for free by the GPU bilinear sampler, cutting fill-rate by 10x+.
 */
function AnimatedWallpaperCanvas({
  kind,
  primaryColor,
  foreground,
  opacity,
  density,
  size,
  speed,
  allowAnimation,
  targetFps,
  canvasDpr,
  canvasMaxWidth,
}: {
  kind: CanvasWallpaperKind;
  primaryColor: string;
  foreground: string;
  opacity: number;
  density: number;
  size: number;
  speed: number;
  allowAnimation: boolean;
  targetFps: number;
  canvasDpr: number;
  canvasMaxWidth: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const animate = allowAnimation && targetFps > 0 && speed > 0;
    const minFrameIntervalMs = animate ? 1000 / targetFps : Infinity;
    let animationFrameId = 0;
    let lastDrawTime = -Infinity;
    let width = 0;
    let height = 0;

    const particleCount = Math.max(12, Math.min(72, Math.round(density * 0.72)));
    const particles = Array.from({ length: particleCount }, (_, index) => ({
      x: ((index * 97 + 13) % 1000) / 1000,
      y: ((index * 53 + 173) % 1000) / 1000,
      vx: (((index % 7) - 3) * 0.00028 || 0.00018) * speed,
      vy: ((((index * 3) % 7) - 3) * 0.00028 || -0.00016) * speed,
      radius: (1 + (index % 3) * 0.65) * size,
    }));

    const drawScene = (timeMs: number) => {
      const t = timeMs * 0.001 * speed;
      ctx.clearRect(0, 0, width, height);

      if (kind === "particles") {
        const maxDist = 110 + (100 - density) * 0.6;
        const maxDistSq = maxDist * maxDist;
        for (const p of particles) {
          if (animate) {
            p.x = (p.x + p.vx + 1) % 1;
            p.y = (p.y + p.vy + 1) % 1;
          }
        }

        // Batch connecting lines into 2 alpha buckets to avoid hundreds of stroke calls.
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = Math.max(0.6, size * 0.65);
        const nearLines: number[] = [];
        const farLines: number[] = [];
        const halfDistSq = maxDistSq * 0.35;

        for (let i = 0; i < particles.length; i += 1) {
          const ax = particles[i].x * width;
          const ay = particles[i].y * height;
          for (let j = i + 1; j < particles.length; j += 1) {
            const bx = particles[j].x * width;
            const by = particles[j].y * height;
            const dx = ax - bx;
            const dy = ay - by;
            const distSq = dx * dx + dy * dy;
            if (distSq < maxDistSq) {
              if (distSq < halfDistSq) {
                nearLines.push(ax, ay, bx, by);
              } else {
                farLines.push(ax, ay, bx, by);
              }
            }
          }
        }

        if (farLines.length > 0) {
          ctx.globalAlpha = 0.08;
          ctx.beginPath();
          for (let i = 0; i < farLines.length; i += 4) {
            ctx.moveTo(farLines[i], farLines[i + 1]);
            ctx.lineTo(farLines[i + 2], farLines[i + 3]);
          }
          ctx.stroke();
        }
        if (nearLines.length > 0) {
          ctx.globalAlpha = 0.17;
          ctx.beginPath();
          for (let i = 0; i < nearLines.length; i += 4) {
            ctx.moveTo(nearLines[i], nearLines[i + 1]);
            ctx.lineTo(nearLines[i + 2], nearLines[i + 3]);
          }
          ctx.stroke();
        }

        // Batch particle dots into 2 fills (primaryColor vs foreground).
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = primaryColor;
        ctx.beginPath();
        for (let i = 0; i < particles.length; i += 3) {
          const p = particles[i];
          const px = p.x * width;
          const py = p.y * height;
          ctx.moveTo(px + p.radius, py);
          ctx.arc(px, py, p.radius, 0, Math.PI * 2);
        }
        ctx.fill();

        ctx.fillStyle = foreground;
        ctx.beginPath();
        for (let i = 0; i < particles.length; i += 1) {
          if (i % 3 === 0) continue;
          const p = particles[i];
          const px = p.x * width;
          const py = p.y * height;
          ctx.moveTo(px + p.radius, py);
          ctx.arc(px, py, p.radius, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (kind === "matrix") {
        const spacing = Math.max(24, Math.round(58 - density * 0.32));
        const cols = Math.ceil(width / spacing);
        const rows = Math.ceil(height / spacing);
        const fgDim: number[] = [];
        const fgMid: number[] = [];
        const primaryBright: number[] = [];

        for (let r = 0; r < rows; r += 1) {
          const y = r * spacing + spacing * 0.5;
          for (let c = 0; c < cols; c += 1) {
            const x = c * spacing + spacing * 0.5;
            const wave = !animate
              ? 0.45
              : 0.5 + 0.5 * Math.sin(c * 0.35 + r * 0.25 - t * 1.4);
            const radius = (0.8 + wave * 0.9) * size;
            if (wave > 0.68) {
              primaryBright.push(x, y, radius);
            } else if (wave > 0.36) {
              fgMid.push(x, y, radius);
            } else {
              fgDim.push(x, y, radius);
            }
          }
        }

        const drawCircleBatch = (
          pts: number[],
          color: string,
          alpha: number,
        ) => {
          if (pts.length === 0) return;
          ctx.fillStyle = color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          for (let i = 0; i < pts.length; i += 3) {
            const x = pts[i];
            const y = pts[i + 1];
            const rad = pts[i + 2];
            ctx.moveTo(x + rad, y);
            ctx.arc(x, y, rad, 0, Math.PI * 2);
          }
          ctx.fill();
        };

        drawCircleBatch(fgDim, foreground, 0.14);
        drawCircleBatch(fgMid, foreground, 0.28);
        drawCircleBatch(primaryBright, primaryColor, 0.42);
        ctx.globalAlpha = 1;
      } else if (kind === "waves") {
        const lines = Math.max(4, Math.min(12, Math.round(density * 0.14)));
        ctx.lineWidth = Math.max(0.8, size * 0.85);
        for (let l = 0; l < lines; l += 1) {
          const ratio = l / Math.max(1, lines - 1);
          const baseY = height * (0.15 + ratio * 0.72);
          ctx.beginPath();
          for (let x = 0; x <= width; x += 36) {
            const nx = x / Math.max(1, width);
            const y =
              baseY +
              Math.sin(nx * 5.2 + t * 0.9 + l * 0.65) * (24 + size * 10) +
              Math.cos(nx * 2.4 - t * 0.55 + l * 0.4) * 16;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = l % 2 === 0 ? primaryColor : foreground;
          ctx.globalAlpha = l % 2 === 0 ? 0.28 : 0.11;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    };

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const widthScale = Math.min(canvasDpr, canvasMaxWidth / width);
      const effectiveScale = Math.max(0.25, Math.min(1, widthScale));
      canvas.width = Math.max(1, Math.floor(width * effectiveScale));
      canvas.height = Math.max(1, Math.floor(height * effectiveScale));
      ctx.setTransform(effectiveScale, 0, 0, effectiveScale, 0, 0);
      drawScene(performance.now());
    };

    resize();
    window.addEventListener("resize", resize);

    const tick = (timeMs: number) => {
      if (timeMs - lastDrawTime >= minFrameIntervalMs) {
        lastDrawTime = timeMs;
        drawScene(timeMs);
      }
      animationFrameId = window.requestAnimationFrame(tick);
    };

    if (animate) {
      animationFrameId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener("resize", resize);
      if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId);
      }
    };
  }, [
    kind,
    primaryColor,
    foreground,
    density,
    size,
    speed,
    allowAnimation,
    targetFps,
    canvasDpr,
    canvasMaxWidth,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="h-full w-full"
      style={{ opacity: opacity / 100 }}
    />
  );
}

export function ThemeBackdrop() {
  const config = useActiveThemeBuilderConfig();
  const perf = useThemePerformanceState(config);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const hasActiveWallpaper = Boolean(
    config &&
      config.wallpaperKind !== "none" &&
      ((config.wallpaperKind !== "image" && config.wallpaperKind !== "video") ||
        config.wallpaperUrl),
  );

  // Sync runtime eco / no-blur flags and unified --bb-glass-blur token to <html>
  // so app.css, bento.css, Tailwind backdrop-blur-* utilities, and custom themes
  // all read a single source of truth.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (perf.ecoActive) {
      root.dataset.themeEco = "true";
    } else {
      delete root.dataset.themeEco;
    }
    if (perf.suppressGlobalBlur) {
      root.dataset.themeNoBlur = "true";
    } else {
      delete root.dataset.themeNoBlur;
    }
    root.style.setProperty(
      "--bb-glass-blur",
      perf.disableBackdropBlur ? "0px" : `${perf.effectiveBackdropBlur}px`,
    );
    return () => {
      delete root.dataset.themeEco;
      delete root.dataset.themeNoBlur;
      root.style.removeProperty("--bb-glass-blur");
    };
  }, [perf.ecoActive, perf.suppressGlobalBlur, perf.disableBackdropBlur, perf.effectiveBackdropBlur]);

  // Pause video wallpapers when window is inactive, idle, or in eco mode.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (perf.allowAnimation) {
      void video.play().catch(() => {
        // Autoplay may be blocked; ignore.
      });
    } else {
      video.pause();
    }
  }, [perf.allowAnimation, config?.wallpaperUrl]);

  if (!config || !hasActiveWallpaper) return null;

  const {
    mode,
    background,
    sidebar,
    surface,
    surfaceOpacity,
    backdropBlur,
    wallpaperKind,
    wallpaperUrl,
    wallpaperOpacity,
    accent,
    foreground,
    meshColors,
    meshSeed,
    meshGrain,
    animDensity,
    animSize,
    animSpeed,
    animColor,
  } = config;

  const scrimAlpha = Math.max(0, Math.round(surfaceOpacity * 0.45));
  const boostedSurfaceAlpha = Math.min(96, Math.max(surfaceOpacity, 82));
  const noiseTileUri =
    wallpaperKind === "mesh" && meshGrain > 0 && !perf.disableMeshBlurAndGrain
      ? getStaticNoiseTileDataUri()
      : null;

  const runtimeBlurOverrideCss = perf.disableBackdropBlur
    ? `
        body.bb-app-shell [data-sidebar="panel"],
        body.bb-app-shell [data-secondary-panel-island],
        body.bb-app-shell [data-header-pill],
        body.bb-app-shell .bb-bento-compass,
        body.bb-app-shell .bb-bento-tile,
        body.bb-app-shell .bb-bento-popover,
        body.bb-app-shell [data-composer-box] [data-promptbox],
        body.bb-app-shell [data-promptbox],
        body.bb-app-shell [data-slot="card"],
        body.bb-app-shell [data-slot="popover-content"],
        body.bb-app-shell [data-slot="dialog-content"],
        body.bb-app-shell [data-slot="dropdown-menu-content"],
        body.bb-app-shell [data-user-message-bubble],
        body.bb-app-shell [data-timeline-card],
        body.bb-app-shell [data-code-block] {
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        body.bb-app-shell [data-sidebar="panel"],
        body.bb-app-shell [data-secondary-panel-island] {
          background-color: color-mix(in srgb, ${sidebar} ${boostedSurfaceAlpha}%, transparent) !important;
        }
        body.bb-app-shell .bb-bento-tile,
        body.bb-app-shell .bb-bento-popover,
        body.bb-app-shell .bb-bento-compass {
          background-color: color-mix(in srgb, ${surface} ${boostedSurfaceAlpha}%, transparent) !important;
        }
      `
    : perf.effectiveBackdropBlur > 0 && perf.effectiveBackdropBlur < backdropBlur
      ? `
        body.bb-app-shell [data-sidebar="panel"],
        body.bb-app-shell [data-secondary-panel-island],
        body.bb-app-shell [data-header-pill],
        body.bb-app-shell .bb-bento-compass,
        body.bb-app-shell .bb-bento-tile,
        body.bb-app-shell .bb-bento-popover,
        body.bb-app-shell [data-composer-box] [data-promptbox],
        body.bb-app-shell [data-slot="popover-content"],
        body.bb-app-shell [data-slot="dialog-content"],
        body.bb-app-shell [data-slot="dropdown-menu-content"] {
          backdrop-filter: blur(${perf.effectiveBackdropBlur}px) !important;
          -webkit-backdrop-filter: blur(${perf.effectiveBackdropBlur}px) !important;
        }
      `
      : "";

  const content = (
    <>
      <style>{`
        @keyframes bb-aurora-drift-a {
          0% { transform: translate3d(-4%, -3%, 0) scale(1); }
          100% { transform: translate3d(5%, 4%, 0) scale(1.06); }
        }
        @keyframes bb-aurora-drift-b {
          0% { transform: translate3d(4%, 3%, 0) scale(1.04); }
          100% { transform: translate3d(-5%, -4%, 0) scale(0.98); }
        }
        @keyframes bb-aurora-drift-c {
          0% { transform: translate3d(-3%, 2%, 0) scale(1); }
          100% { transform: translate3d(4%, -3%, 0) scale(1.05); }
        }
        @keyframes bb-starfield-scroll {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(0, var(--bb-star-shift, -240px), 0); }
        }
        @keyframes bb-grid-pulse {
          0% { opacity: 0.12; }
          100% { opacity: 0.52; }
        }
        :root, .light, .dark {
          --accent: color-mix(in oklab, ${accent} 14%, ${surface});
          --sidebar-accent: color-mix(in oklab, ${accent} 14%, ${sidebar});
        }
        body.bb-app-shell .group\\/sidebar-wrapper,
        body.bb-app-shell [data-sidebar="inset"],
        body.bb-app-shell [data-sidebar="inset"]::before,
        body.bb-app-shell [data-sidebar="content"] {
          background-color: transparent !important;
          background-image: none !important;
        }
        body.bb-app-shell [data-secondary-panel-island] > div,
        body.bb-app-shell [data-secondary-panel-island] [data-sidebar-split-container],
        body.bb-app-shell [data-secondary-panel-island] section {
          background-color: transparent !important;
        }
        body.bb-app-shell [data-thread-chat-island] {
          margin: 0;
          height: 100% !important;
          border: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
          background: linear-gradient(
            90deg,
            transparent 0%,
            color-mix(in srgb, ${background} 74%, transparent) 16%,
            color-mix(in srgb, ${background} 90%, transparent) 30%,
            color-mix(in srgb, ${background} 90%, transparent) 70%,
            color-mix(in srgb, ${background} 74%, transparent) 84%,
            transparent 100%
          ) !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        body.bb-app-shell [data-thread-chat-island] [data-user-message-bubble] {
          background-color: color-mix(in oklab, var(--ink) ${mode === "dark" ? 5.5 : 4.5}%, transparent) !important;
          border-color: transparent !important;
          box-shadow: none !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        body.bb-app-shell [data-thread-composer-footer] {
          background: transparent !important;
        }
        body.bb-app-shell [data-timeline-card],
        body.bb-app-shell [data-code-block] {
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
        ${runtimeBlurOverrideCss}
      `}</style>
      <div
        data-theme-backdrop
        data-theme-eco={perf.ecoActive ? "true" : undefined}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        style={{ contain: "strict" }}
      >
        {wallpaperKind === "mesh" && (
          <>
            {/* Naturally smooth multi-stop radial gradients: ZERO full-screen filter:blur() needed. */}
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: meshColors[0],
                backgroundImage: buildMeshGradientBackground(
                  meshColors,
                  meshSeed,
                ),
                opacity: wallpaperOpacity / 100,
              }}
            />
            {noiseTileUri && (
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: noiseTileUri,
                  backgroundRepeat: "repeat",
                  backgroundSize: "64px 64px",
                  opacity: Math.min(0.45, (meshGrain / 100) * 0.65),
                }}
              />
            )}
          </>
        )}
        {wallpaperKind === "image" && wallpaperUrl && (
          <img
            src={wallpaperUrl}
            alt=""
            className="h-full w-full object-cover"
            style={{ opacity: wallpaperOpacity / 100 }}
          />
        )}
        {wallpaperKind === "video" && wallpaperUrl && (
          <video
            ref={videoRef}
            src={wallpaperUrl}
            autoPlay={perf.allowAnimation}
            loop
            muted
            playsInline
            className="h-full w-full object-cover"
            style={{ opacity: wallpaperOpacity / 100 }}
          />
        )}
        {isAnimatedWallpaperKind(wallpaperKind) &&
          (isCssCompositedWallpaperKind(wallpaperKind) ? (
            <CssCompositedWallpaper
              kind={wallpaperKind}
              primaryColor={animColor ?? accent}
              foreground={foreground}
              opacity={wallpaperOpacity}
              density={animDensity}
              size={animSize}
              speed={animSpeed}
              allowAnimation={perf.allowAnimation}
            />
          ) : (
            <AnimatedWallpaperCanvas
              kind={wallpaperKind}
              primaryColor={animColor ?? accent}
              foreground={foreground}
              opacity={wallpaperOpacity}
              density={animDensity}
              size={animSize}
              speed={animSpeed}
              allowAnimation={perf.allowAnimation}
              targetFps={perf.targetFps}
              canvasDpr={perf.canvasDpr}
              canvasMaxWidth={perf.canvasMaxWidth}
            />
          ))}
        {scrimAlpha > 0 && (
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: background,
              opacity: scrimAlpha / 100,
            }}
          />
        )}
      </div>
    </>
  );

  if (typeof document === "undefined") return null;
  return createPortal(content, document.body);
}
