import { STORAGE_KEYS } from '../utils/constants';

export interface ChatMessage {
  content: string;
  role: 'system' | 'user' | 'assistant';
}

interface ChatCompletionChunkChoice {
  delta?: {
    content?: string;
  };
}

interface ChatCompletionChunk {
  choices?: ChatCompletionChunkChoice[];
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

export class CodexClient {
  private apiKey: string | null = localStorage.getItem(STORAGE_KEYS.apiKey);

  public clearApiKey(): void {
    this.apiKey = null;
    localStorage.removeItem(STORAGE_KEYS.apiKey);
  }

  public getApiKey(): string | null {
    return this.apiKey;
  }

  public hasApiKey(): boolean {
    return Boolean(this.apiKey);
  }

  public setApiKey(apiKey: string): void {
    this.apiKey = apiKey.trim();
    localStorage.setItem(STORAGE_KEYS.apiKey, this.apiKey);
  }

  public async complete(messages: ChatMessage[], signal?: AbortSignal): Promise<string> {
    if (!this.apiKey) {
      throw new Error('Missing OpenAI API key.');
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        max_tokens: 1000,
        temperature: 0.3,
        messages,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || `OpenAI request failed (${response.status})`);
    }

    const data = (await response.json()) as ChatCompletionResponse;
    return data.choices?.[0]?.message?.content?.trim() ?? '';
  }

  public async stream(
    messages: ChatMessage[],
    onDelta: (delta: string) => void,
    signal?: AbortSignal,
  ): Promise<string> {
    if (!this.apiKey) {
      throw new Error('Missing OpenAI API key.');
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        max_tokens: 1000,
        temperature: 0.3,
        stream: true,
        messages,
      }),
    });

    if (!response.ok || !response.body) {
      const text = await response.text();
      throw new Error(text || `OpenAI request failed (${response.status})`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let output = '';

    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();

        if (!line.startsWith('data:')) {
          continue;
        }

        const payload = line.slice(5).trim();

        if (payload === '[DONE]') {
          return output;
        }

        try {
          const parsed = JSON.parse(payload) as ChatCompletionChunk;
          const delta = parsed.choices?.[0]?.delta?.content ?? '';

          if (delta) {
            output += delta;
            onDelta(delta);
          }
        } catch {
          continue;
        }
      }
    }

    return output;
  }
}
