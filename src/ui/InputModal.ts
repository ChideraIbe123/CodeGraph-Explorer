import { DEMO_REPO_URL, GLASS_PANEL_CLASS } from '../utils/constants';
import { createElement } from '../utils/helpers';

export interface InputModalCallbacks {
  onDemo: () => void;
  onSubmitUrl: (url: string) => void;
  onZipFile: (file: File) => void;
}

export class InputModal {
  private readonly input: HTMLInputElement;

  public readonly element: HTMLDivElement;

  public constructor(callbacks: InputModalCallbacks) {
    this.element = createElement(
      'div',
      'absolute inset-0 z-50 overflow-y-auto bg-[radial-gradient(circle_at_top,rgba(79,143,247,0.18),transparent_38%),radial-gradient(circle_at_bottom_right,rgba(247,79,143,0.14),transparent_34%),linear-gradient(135deg,rgba(4,7,14,0.94),rgba(7,10,18,0.88))] px-4 py-6 md:px-6 md:py-8',
    );

    const shell = createElement(
      'div',
      'mx-auto flex min-h-full w-[min(1040px,100%)] items-start justify-center py-4 md:py-8',
    );

    const panel = createElement(
      'div',
      `relative w-full overflow-hidden rounded-[2.5rem] px-6 py-6 md:px-10 md:py-10 xl:px-12 xl:py-12 ${GLASS_PANEL_CLASS}`,
    );

    const eyebrow = createElement('p', 'text-xs uppercase tracking-[0.4em] text-sky-200/70', 'OpenAI Codex Creator Challenge');
    const title = createElement(
      'h1',
      'mt-4 max-w-4xl text-4xl font-semibold tracking-tight text-white md:text-5xl 2xl:text-6xl',
      'Turn any repo into a glowing 3D architecture map.',
    );
    const copy = createElement(
      'p',
      'mt-5 max-w-3xl text-base leading-7 text-white/68 md:text-lg',
      'Paste a GitHub URL or drop a ZIP. CodeGraph Explorer parses the codebase in-browser, builds a knowledge graph, and layers AI explanations over the architecture.',
    );

    this.input = createElement(
      'input',
      'mt-8 h-16 w-full rounded-[1.6rem] border border-white/12 bg-black/35 px-6 text-lg text-white outline-none ring-0 placeholder:text-white/35',
    ) as HTMLInputElement;
    this.input.placeholder = 'https://github.com/expressjs/express';
    this.input.value = DEMO_REPO_URL;

    const actions = createElement('div', 'mt-5 flex flex-col gap-3 md:flex-row');
    const submitButton = createElement(
      'button',
      'h-14 rounded-full bg-white px-6 text-sm font-semibold tracking-[0.22em] text-slate-900 transition hover:scale-[1.01]',
      'Map Repository',
    ) as HTMLButtonElement;
    const demoButton = createElement(
      'button',
      'h-14 rounded-full border border-white/12 bg-white/6 px-6 text-sm font-semibold tracking-[0.22em] text-white transition hover:bg-white/10',
      'Launch Instant Demo',
    ) as HTMLButtonElement;

    const contentGrid = createElement('div', 'mt-8 grid gap-6 xl:grid-cols-[1.18fr_0.82fr]');
    const primaryColumn = createElement('div', 'space-y-6');
    const dropZone = createElement(
      'label',
      'flex min-h-[230px] cursor-pointer flex-col items-center justify-center rounded-[2rem] border border-dashed border-white/14 bg-black/25 p-8 text-center transition hover:border-sky-300/40 hover:bg-black/35',
    ) as HTMLLabelElement;
    dropZone.innerHTML = `
      <div class="text-sm uppercase tracking-[0.32em] text-white/45">ZIP Import</div>
      <div class="mt-4 text-2xl font-semibold text-white">Drop a repository archive here</div>
      <div class="mt-4 max-w-md text-sm leading-6 text-white/55">Everything stays client-side. Archives are extracted in the browser and parsed without a backend.</div>
      <div class="mt-6 inline-flex items-center rounded-full border border-white/12 px-4 py-2 text-xs uppercase tracking-[0.28em] text-sky-200/80">Choose ZIP</div>
    `;
    const fileInput = createElement('input') as HTMLInputElement;
    fileInput.type = 'file';
    fileInput.accept = '.zip';
    fileInput.className = 'hidden';
    dropZone.append(fileInput);

    const quickStart = createElement('div', 'rounded-[2rem] border border-white/10 bg-black/22 p-6');
    quickStart.innerHTML = `
      <div class="text-xs uppercase tracking-[0.3em] text-sky-200/72">What You Can Demo</div>
      <div class="mt-4 space-y-4">
        <div class="rounded-[1.4rem] border border-white/8 bg-white/[0.03] p-4">
          <div class="text-sm font-semibold text-white">Click-to-explain</div>
          <div class="mt-2 text-sm leading-6 text-white/56">Select any symbol and get source context plus an AI summary.</div>
        </div>
        <div class="rounded-[1.4rem] border border-white/8 bg-white/[0.03] p-4">
          <div class="text-sm font-semibold text-white">Natural-language questions</div>
          <div class="mt-2 text-sm leading-6 text-white/56">Ask things like “how does middleware chaining work?” and highlight the relevant subgraph.</div>
        </div>
        <div class="rounded-[1.4rem] border border-white/8 bg-white/[0.03] p-4">
          <div class="text-sm font-semibold text-white">Architecture hotspots</div>
          <div class="mt-2 text-sm leading-6 text-white/56">Large nodes surface complexity, while clusters reveal subsystem boundaries at a glance.</div>
        </div>
      </div>
    `;

    const examplesWrap = createElement('div', 'rounded-[2rem] border border-white/10 bg-black/18 p-5');
    const examplesLabel = createElement(
      'div',
      'text-xs uppercase tracking-[0.3em] text-white/48',
      'Try a Repo',
    );
    const examples = createElement('div', 'mt-4 flex flex-wrap gap-3');
    [
      'https://github.com/expressjs/express',
      'https://github.com/pallets/flask',
      'https://github.com/tokio-rs/tokio',
    ].forEach((url) => {
      const pill = createElement(
        'button',
        'rounded-full border border-white/10 bg-white/4 px-4 py-2 text-sm text-white/72 transition hover:border-white/20 hover:bg-white/10',
        url.replace('https://github.com/', 'try: '),
      ) as HTMLButtonElement;
      pill.addEventListener('click', () => {
        this.input.value = url;
      });
      examples.append(pill);
    });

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
    });
    this.element.addEventListener('drop', (event) => {
      event.preventDefault();
      const file = event.dataTransfer?.files?.[0];

      if (file && file.name.endsWith('.zip')) {
        callbacks.onZipFile(file);
      }
    });

    actions.append(submitButton, demoButton);
    examplesWrap.append(examplesLabel, examples);
    primaryColumn.append(this.input, actions, dropZone, examplesWrap);
    contentGrid.append(primaryColumn, quickStart);
    panel.append(eyebrow, title, copy, contentGrid);
    shell.append(panel);
    this.element.append(shell);
  }

  public hide(): void {
    this.element.style.display = 'none';
  }

  public show(): void {
    this.element.style.display = 'flex';
  }
}
