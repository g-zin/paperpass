import { DEFAULT_MODELS, ProviderConfig } from './types';
import { SYSTEM_PRINCIPLES } from './prompts';

export interface LLMResponse {
  raw: string;
}

/**
 * Strips optional markdown code fences and parses a JSON payload from model output.
 */
export function parseModelJson<T>(raw: string): T {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
  }

  return JSON.parse(candidate) as T;
}

/**
 * Multi-provider BYOK LLM caller (Gemini, OpenAI, Anthropic).
 * Keys are passed per-request in memory and never persisted or logged.
 */
export async function callBYOKModel(
  config: ProviderConfig,
  userPrompt: string,
  systemPrompt: string = SYSTEM_PRINCIPLES
): Promise<LLMResponse> {
  if (config.provider === 'demo') {
    throw new Error('Demo mode should be handled without external API calls.');
  }
  const apiKey = config.apiKey?.trim();
  if (!apiKey) {
    throw new Error(`Missing API key for provider "${config.provider}".`);
  }

  const model = config.model?.trim() || DEFAULT_MODELS[config.provider];

  if (config.provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!text) throw new Error('Gemini returned an empty response.');
    return { raw: text };
  }

  if (config.provider === 'openai') {
    const isReasoningModel = /^o\d/i.test(model);
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        model,
        ...(isReasoningModel ? {} : { temperature: 0.2 }),
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content ?? '';
    if (!text) throw new Error('OpenAI returned an empty response.');
    return { raw: text };
  }

  if (config.provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        temperature: 0.2,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Anthropic API error (${res.status}): ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    const text = data.content?.filter((b) => b.type === 'text').map((b) => b.text ?? '').join('') ?? '';
    if (!text) throw new Error('Anthropic returned an empty response.');
    return { raw: text };
  }

  throw new Error(`Unsupported provider: ${String(config.provider)}`);
}
