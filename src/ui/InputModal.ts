import { DEMO_REPO_URL } from '../utils/constants';
import { createElement } from '../utils/helpers';

export interface InputModalCallbacks {
  onDemo: () => void;
  onSubmitUrl: (url: string) => void;
  onZipFile: (file: File) => void;
}

export class InputModal {
  private readonly input: HTMLInputElement;

  private readonly heroCanvas: HTMLCanvasElement;

  private animationFrame = 0;

  public readonly element: HTMLDivElement;

  public constructor(callbacks: InputModalCallbacks) {
    this.ensureStyles();

    this.element = createElement('div', 'cgx-hero absolute inset-0 z-50 overflow-hidden');

    const shell = createElement('div', 'cgx-hero__shell');

    const brand = createElement('div', 'cgx-hero__brand');
    brand.innerHTML = `
      <span class="cgx-hero__logo-dot"></span>
      <span>CodeGraph <span class="cgx-hero__logo-accent">Explorer</span></span>
    `;

    const main = createElement('div', 'cgx-hero__main');
    const content = createElement('div', 'cgx-hero__content');

    const title = createElement('h1', 'cgx-hero__title');
    title.innerHTML = `See a codebase as a<br/><span class="cgx-hero__title-grad">living 3D system.</span>`;

    const copy = createElement(
      'p',
      'cgx-hero__copy',
      'Paste a GitHub URL or drop a ZIP. Functions, files, and call paths become a navigable map.',
    );

    const inputWrap = createElement('div', 'cgx-hero__input-wrap');
    this.input = createElement('input', 'cgx-hero__input') as HTMLInputElement;
    this.input.placeholder = 'https://github.com/expressjs/express';
    this.input.value = DEMO_REPO_URL;
    this.input.spellcheck = false;

    const submitButton = createElement('button', 'cgx-hero__submit') as HTMLButtonElement;
    submitButton.innerHTML = 'Map repo <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>';

    inputWrap.append(this.input, submitButton);

    const secondary = createElement('div', 'cgx-hero__secondary');
    const demoButton = createElement('button', 'cgx-hero__link') as HTMLButtonElement;
    demoButton.textContent = 'Try the demo';
    const divider = createElement('span', 'cgx-hero__sep', '·');
    const zipButton = createElement('label', 'cgx-hero__link') as HTMLLabelElement;
    zipButton.textContent = 'Upload ZIP';
    const fileInput = createElement('input') as HTMLInputElement;
    fileInput.type = 'file';
    fileInput.accept = '.zip';
    fileInput.style.display = 'none';
    zipButton.append(fileInput);
    secondary.append(demoButton, divider, zipButton);

    content.append(title, copy, inputWrap, secondary);

    const visual = createElement('div', 'cgx-hero__visual');
    this.heroCanvas = createElement('canvas', 'cgx-hero__canvas') as HTMLCanvasElement;
    const visualGlow = createElement('div', 'cgx-hero__visual-glow');
    visual.append(visualGlow, this.heroCanvas);

    main.append(content, visual);
    shell.append(brand, main);
    this.element.append(shell);

    submitButton.addEventListener('click', () => callbacks.onSubmitUrl(this.input.value.trim()));
    demoButton.addEventListener('click', () => callbacks.onDemo());
    this.input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        callbacks.onSubmitUrl(this.input.value.trim());
      }
    });
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];

      if (file) {
        callbacks.onZipFile(file);
      }
    });
    this.element.addEventListener('dragover', (event) => {
      event.preventDefault();
      this.element.classList.add('cgx-hero--drag');
    });
    this.element.addEventListener('dragleave', () => {
      this.element.classList.remove('cgx-hero--drag');
    });
    this.element.addEventListener('drop', (event) => {
      event.preventDefault();
      this.element.classList.remove('cgx-hero--drag');
      const file = event.dataTransfer?.files?.[0];

      if (file && file.name.endsWith('.zip')) {
        callbacks.onZipFile(file);
      }
    });

    this.startHeroAnimation();
  }

  public hide(): void {
    this.element.style.display = 'none';
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = 0;
    }
  }

  public show(): void {
    this.element.style.display = 'block';
    if (!this.animationFrame) {
      this.startHeroAnimation();
    }
  }

  private startHeroAnimation(): void {
    const canvas = this.heroCanvas;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      return;
    }

    interface HeroNode {
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      r: number;
      hue: number;
    }

    const nodes: HeroNode[] = [];
    const nodeCount = 46;

    for (let i = 0; i < nodeCount; i += 1) {
      nodes.push({
        x: (Math.random() - 0.5) * 2,
        y: (Math.random() - 0.5) * 2,
        z: (Math.random() - 0.5) * 2,
        vx: (Math.random() - 0.5) * 0.0015,
        vy: (Math.random() - 0.5) * 0.0015,
        vz: (Math.random() - 0.5) * 0.0015,
        r: 1.8 + Math.random() * 2.6,
        hue: 200 + Math.random() * 80,
      });
    }

    const edges: Array<[number, number]> = [];

    for (let i = 0; i < nodes.length; i += 1) {
      const connections = 1 + Math.floor(Math.random() * 2);
      for (let c = 0; c < connections; c += 1) {
        const j = Math.floor(Math.random() * nodes.length);
        if (j !== i) {
          edges.push([i, j]);
        }
      }
    }

    let cssWidth = 0;
    let cssHeight = 0;

    const resize = (): void => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssWidth = rect.width;
      cssHeight = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener('resize', resize);
    resize();

    let angle = 0;

    const render = (): void => {
      if (cssWidth === 0 || cssHeight === 0) {
        resize();
        this.animationFrame = requestAnimationFrame(render);
        return;
      }
      const w = cssWidth;
      const h = cssHeight;

      ctx.clearRect(0, 0, w, h);

      angle += 0.0025;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const scale = Math.min(w, h) * 0.32;

      const projected = nodes.map((n) => {
        n.x += n.vx;
        n.y += n.vy;
        n.z += n.vz;
        if (Math.abs(n.x) > 1) n.vx *= -1;
        if (Math.abs(n.y) > 1) n.vy *= -1;
        if (Math.abs(n.z) > 1) n.vz *= -1;

        const rx = n.x * cosA - n.z * sinA;
        const rz = n.x * sinA + n.z * cosA;
        const perspective = 2 / (2 + rz);
        return {
          sx: cx + rx * scale * perspective,
          sy: cy + n.y * scale * perspective,
          depth: rz,
          size: n.r * perspective,
          hue: n.hue,
        };
      });

      ctx.lineWidth = 1;
      for (const [a, b] of edges) {
        const pa = projected[a];
        const pb = projected[b];
        const avgDepth = (pa.depth + pb.depth) / 2;
        const alpha = 0.08 + (1 - (avgDepth + 1) / 2) * 0.22;
        ctx.strokeStyle = `hsla(${pa.hue}, 85%, 70%, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(pa.sx, pa.sy);
        ctx.lineTo(pb.sx, pb.sy);
        ctx.stroke();
      }

      const ordered = projected
        .map((p, i) => ({ p, i }))
        .sort((a, b) => a.p.depth - b.p.depth);

      for (const { p } of ordered) {
        const glow = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, p.size * 7);
        glow.addColorStop(0, `hsla(${p.hue}, 95%, 72%, 0.45)`);
        glow.addColorStop(1, `hsla(${p.hue}, 95%, 72%, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, p.size * 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `hsl(${p.hue}, 95%, 82%)`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      this.animationFrame = requestAnimationFrame(render);
    };

    this.animationFrame = requestAnimationFrame(render);
  }

  private ensureStyles(): void {
    if (document.getElementById('cgx-hero-styles')) {
      return;
    }

    const style = document.createElement('style');
    style.id = 'cgx-hero-styles';
    style.textContent = `
      .cgx-hero {
        color: #f5f7fb;
        background:
          radial-gradient(ellipse at 70% 30%, rgba(91, 140, 255, 0.22), transparent 55%),
          radial-gradient(ellipse at 20% 85%, rgba(168, 85, 247, 0.18), transparent 55%),
          #05070f;
        font-family: 'Space Grotesk', system-ui, sans-serif;
      }
      .cgx-hero__shell {
        position: relative;
        height: 100%;
        max-width: 1280px;
        margin: 0 auto;
        padding: 40px 40px 60px;
        display: flex;
        flex-direction: column;
      }
      .cgx-hero__main {
        flex: 1;
        display: grid;
        grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
        gap: 48px;
        align-items: center;
      }
      @media (max-width: 900px) {
        .cgx-hero__main { grid-template-columns: 1fr; gap: 24px; }
        .cgx-hero__visual { order: -1; aspect-ratio: 4 / 3; }
      }
      .cgx-hero__visual {
        position: relative;
        aspect-ratio: 1 / 1;
        width: 100%;
        overflow: visible;
      }
      .cgx-hero__visual-glow {
        position: absolute;
        inset: -25%;
        pointer-events: none;
        background:
          radial-gradient(circle at 50% 50%, rgba(168, 85, 247, 0.28), transparent 55%),
          radial-gradient(circle at 70% 40%, rgba(91, 140, 255, 0.22), transparent 60%);
        filter: blur(24px);
      }
      .cgx-hero__canvas {
        position: absolute;
        inset: -20%;
        width: 140%;
        height: 140%;
        display: block;
        -webkit-mask-image: radial-gradient(ellipse at center, #000 45%, transparent 72%);
                mask-image: radial-gradient(ellipse at center, #000 45%, transparent 72%);
      }
      .cgx-hero__brand {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        font-weight: 600;
        font-size: 15px;
        color: rgba(255,255,255,0.92);
        letter-spacing: 0.01em;
      }
      .cgx-hero__logo-dot {
        width: 10px; height: 10px; border-radius: 3px;
        background: linear-gradient(135deg, #5b8cff, #a855f7);
        box-shadow: 0 0 18px rgba(91, 140, 255, 0.6);
      }
      .cgx-hero__logo-accent { color: rgba(255,255,255,0.55); font-weight: 500; }
      .cgx-hero__content {
        display: flex;
        flex-direction: column;
        justify-content: center;
        max-width: 560px;
      }
      .cgx-hero__title {
        margin: 0;
        font-size: clamp(2.8rem, 6.2vw, 5.4rem);
        line-height: 0.98;
        letter-spacing: -0.03em;
        font-weight: 600;
        color: #ffffff;
      }
      .cgx-hero__title-grad {
        background: linear-gradient(110deg, #7aa2ff 0%, #a855f7 55%, #ec4899 100%);
        background-size: 200% 200%;
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        animation: cgx-grad 8s ease infinite;
      }
      @keyframes cgx-grad {
        0%, 100% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
      }
      .cgx-hero__copy {
        margin: 22px 0 0;
        max-width: 520px;
        font-size: 1.1rem;
        line-height: 1.6;
        color: rgba(235, 240, 255, 0.65);
      }
      .cgx-hero__input-wrap {
        margin-top: 36px;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 6px 6px 20px;
        border-radius: 16px;
        background: rgba(10, 14, 26, 0.72);
        border: 1px solid rgba(255,255,255,0.12);
        backdrop-filter: blur(18px);
        box-shadow: 0 20px 60px rgba(0,0,0,0.4);
        max-width: 560px;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      .cgx-hero__input-wrap:focus-within {
        border-color: rgba(122, 162, 255, 0.5);
        box-shadow: 0 20px 60px rgba(0,0,0,0.4), 0 0 0 3px rgba(122, 162, 255, 0.15);
      }
      .cgx-hero__input {
        flex: 1;
        border: none;
        background: transparent;
        color: #ffffff;
        font-size: 1rem;
        padding: 14px 4px;
        outline: none;
        font-family: inherit;
        min-width: 0;
      }
      .cgx-hero__input::placeholder { color: rgba(255,255,255,0.35); }
      .cgx-hero__submit {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 12px 20px;
        border-radius: 11px;
        border: none;
        font-family: inherit;
        font-weight: 600;
        font-size: 0.95rem;
        color: #ffffff;
        cursor: pointer;
        background: linear-gradient(110deg, #5b8cff 0%, #a855f7 100%);
        box-shadow: 0 8px 24px rgba(91, 140, 255, 0.35);
        transition: transform 0.15s ease, box-shadow 0.2s ease;
        white-space: nowrap;
      }
      .cgx-hero__submit svg { width: 14px; height: 14px; }
      .cgx-hero__submit:hover {
        transform: translateY(-1px);
        box-shadow: 0 12px 30px rgba(168, 85, 247, 0.45);
      }
      .cgx-hero__secondary {
        margin-top: 20px;
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 0.92rem;
        color: rgba(255,255,255,0.55);
      }
      .cgx-hero__link {
        background: transparent;
        border: none;
        padding: 0;
        color: rgba(255,255,255,0.8);
        cursor: pointer;
        font-family: inherit;
        font-size: inherit;
        text-decoration: none;
        border-bottom: 1px solid rgba(255,255,255,0.2);
        padding-bottom: 1px;
        transition: color 0.15s ease, border-color 0.15s ease;
      }
      .cgx-hero__link:hover {
        color: #ffffff;
        border-color: rgba(255,255,255,0.6);
      }
      .cgx-hero__sep { color: rgba(255,255,255,0.25); }
      .cgx-hero--drag .cgx-hero__input-wrap {
        border-color: rgba(122, 162, 255, 0.7);
        box-shadow: 0 20px 60px rgba(0,0,0,0.4), 0 0 0 4px rgba(122, 162, 255, 0.25);
      }
      @media (max-width: 640px) {
        .cgx-hero__shell { padding: 28px 24px 40px; }
        .cgx-hero__input-wrap { padding-left: 16px; }
      }
    `;
    document.head.append(style);
  }
}
