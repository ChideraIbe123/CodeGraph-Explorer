import { createElement } from '../utils/helpers';
import { GLASS_PANEL_CLASS } from '../utils/constants';

export interface SettingsModalCallbacks {
  onClear: () => void;
  onSave: (apiKey: string) => void;
}

export class SettingsModal {
  private readonly input: HTMLInputElement;

  public readonly element: HTMLDivElement;

  public constructor(initialApiKey: string, callbacks: SettingsModalCallbacks) {
    this.element = createElement(
      'div',
      'absolute inset-0 z-[60] hidden items-center justify-center bg-black/65 px-6 backdrop-blur-sm',
    );

    const panel = createElement(
      'div',
      `w-[min(560px,100%)] rounded-[2rem] px-8 py-8 text-white ${GLASS_PANEL_CLASS}`,
    );
    const title = createElement('h2', 'text-3xl font-semibold tracking-tight', 'OpenAI Settings');
    const copy = createElement(
      'p',
      'mt-3 text-sm leading-7 text-white/60',
      'Your API key is stored in localStorage only and sent directly from the browser to OpenAI when you request explanations.',
    );
    this.input = createElement(
      'input',
      'mt-6 h-14 w-full rounded-[1.2rem] border border-white/10 bg-black/25 px-4 text-white outline-none placeholder:text-white/30',
    ) as HTMLInputElement;
    this.input.type = 'password';
    this.input.placeholder = 'sk-...';
    this.input.value = initialApiKey;

    const actions = createElement('div', 'mt-6 flex flex-col gap-3 md:flex-row');
    const saveButton = createElement(
      'button',
      'h-12 rounded-full bg-white px-5 text-xs font-semibold uppercase tracking-[0.24em] text-slate-900',
      'Save Key',
    ) as HTMLButtonElement;
    const clearButton = createElement(
      'button',
      'h-12 rounded-full border border-white/10 bg-white/5 px-5 text-xs font-semibold uppercase tracking-[0.24em] text-white/70',
      'Clear Key',
    ) as HTMLButtonElement;
    const closeButton = createElement(
      'button',
      'h-12 rounded-full border border-white/10 bg-transparent px-5 text-xs font-semibold uppercase tracking-[0.24em] text-white/55',
      'Close',
    ) as HTMLButtonElement;

    saveButton.addEventListener('click', () => callbacks.onSave(this.input.value.trim()));
    clearButton.addEventListener('click', () => callbacks.onClear());
    closeButton.addEventListener('click', () => this.hide());

    actions.append(saveButton, clearButton, closeButton);
    panel.append(title, copy, this.input, actions);
    this.element.append(panel);
  }

  public hide(): void {
    this.element.classList.add('hidden');
    this.element.classList.remove('flex');
  }

  public setValue(value: string): void {
    this.input.value = value;
  }

  public show(): void {
    this.element.classList.remove('hidden');
    this.element.classList.add('flex');
  }
}
