import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_MODELS, ProviderConfig } from './types';
import { SYSTEM_PRINCIPLES } from './prompts';

export interface LLMResponse {
  raw: string;
}

const VALID_MODEL_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/;
const MAX_CLI_STDOUT_BYTES = 10 * 1024 * 1024;
const MAX_CLI_STDERR_BYTES = 64 * 1024;
const CLI_TIMEOUT_MS = 195_000;

/**
 * Resolves the local Antigravity CLI (`agy`) binary path safely.
 */
export function resolveAntigravityBinary(): string {
  const envOverride = process.env.ANTIGRAVITY_CLI_PATH?.trim();
  if (envOverride) return envOverride;

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA;
    if (localAppData) {
      const candidate = path.join(localAppData, 'agy', 'bin', 'agy.exe');
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }

  return 'agy';
}

/**
 * Extracts the final model text response from `agy --output-format stream-json` NDJSON output.
 */
export function extractAntigravityStreamResponse(ndjsonStdout: string): string {
  const lines = ndjsonStdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let resultResponse: string | null = null;
  let resultError: string | null = null;
  let deltaAccumulator = '';

  for (const line of lines) {
    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(line);
    } catch {
      continue;
    }

    if (!parsedRaw || typeof parsedRaw !== 'object' || Array.isArray(parsedRaw)) {
      continue;
    }
    const parsed = parsedRaw as Record<string, unknown>;

    if (parsed.event === 'result' && parsed.result && typeof parsed.result === 'object') {
      const resultObj = parsed.result as Record<string, unknown>;
      const status = typeof resultObj.status === 'string' ? resultObj.status : '';
      const explicitError =
        typeof resultObj.error === 'string' && resultObj.error.trim()
          ? resultObj.error.trim()
          : '';
      if (explicitError || (status && status !== 'SUCCESS')) {
        resultError = explicitError || `Antigravity CLI finished with status "${status}".`;
      } else if (typeof resultObj.response === 'string' && resultObj.response.trim()) {
        resultResponse = resultObj.response.trim();
      }
    } else if (
      parsed.event === 'error' &&
      typeof parsed.error === 'string' &&
      parsed.error.trim()
    ) {
      resultError = parsed.error.trim();
    } else if (
      parsed.event === 'step_update' &&
      parsed.step_update &&
      typeof parsed.step_update === 'object'
    ) {
      const step = parsed.step_update as Record<string, unknown>;
      if (step.step_type === 'agent_response' && typeof step.text_delta === 'string') {
        deltaAccumulator += step.text_delta;
      }
    }
  }

  if (resultError) {
    throw new Error(`Antigravity CLI error: ${resultError}`);
  }
  if (resultResponse) {
    return resultResponse;
  }
  if (deltaAccumulator.trim()) {
    return deltaAccumulator.trim();
  }
  throw new Error('Antigravity CLI returned an empty response.');
}

/**
 * Calls the local Antigravity CLI (`agy`) in official headless stream-json mode.
 * Prompts are streamed over stdin so large research papers never hit OS CLI arg limits.
 */
async function callAntigravityCLI(
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<LLMResponse> {
  if (process.env.VERCEL === '1') {
    throw new Error(
      'Antigravity CLI provider is only available when running PaperPass locally (not on Vercel).'
    );
  }
  if (!VALID_MODEL_ID_RE.test(model)) {
    throw new Error(`Invalid Antigravity model ID: "${model}".`);
  }

  const binary = resolveAntigravityBinary();
  const combinedPrompt = [
    systemPrompt,
    'IMPORTANT: Return ONLY valid JSON matching the requested schema. Do NOT call any tools, run commands, browse the web, or read/write files.',
    userPrompt,
  ].join('\n\n---\n\n');

  const inputLine = `${JSON.stringify({
    event: 'user',
    message: { content: combinedPrompt },
  })}\n`;

  const stdout = await new Promise<string>((resolve, reject) => {
    const child = spawn(
      /*turbopackIgnore: true*/ binary,
      [
        '--input-format',
        'stream-json',
        '--output-format',
        'stream-json',
        '--model',
        model,
        '--disable-slash-commands',
        '--print-timeout',
        '180s',
      ],
      {
        cwd: os.tmpdir(),
        shell: false,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      }
    );

    const outChunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    let outBytes = 0;
    let errBytes = 0;
    let settled = false;

    const cleanupStreams = () => {
      child.stdout?.destroy();
      child.stderr?.destroy();
    };

    const finishReject = (error: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    };

    const finishResolve = (value: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };

    const timer = setTimeout(() => {
      child.kill();
      cleanupStreams();
      finishReject(new Error('Antigravity CLI timed out after 195 seconds.'));
    }, CLI_TIMEOUT_MS);

    child.stdout.on('data', (chunk: Buffer) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      outBytes += buf.length;
      if (outBytes > MAX_CLI_STDOUT_BYTES) {
        child.kill();
        cleanupStreams();
        finishReject(new Error('Antigravity CLI output exceeded maximum size limit.'));
        return;
      }
      outChunks.push(buf);
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (settled || errBytes >= MAX_CLI_STDERR_BYTES) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      const remaining = MAX_CLI_STDERR_BYTES - errBytes;
      errChunks.push(buf.length > remaining ? buf.subarray(0, remaining) : buf);
      errBytes += Math.min(buf.length, remaining);
    });

    child.on('error', (spawnErr: NodeJS.ErrnoException) => {
      if (spawnErr.code === 'ENOENT') {
        finishReject(
          new Error(
            'Antigravity CLI ("agy") was not found on this machine. Install and sign in with `agy` first, or set ANTIGRAVITY_CLI_PATH.'
          )
        );
      } else {
        finishReject(new Error(`Failed to launch Antigravity CLI: ${spawnErr.message}`));
      }
    });

    child.on('close', (code) => {
      const outText = Buffer.concat(outChunks).toString('utf8');
      const errText = Buffer.concat(errChunks).toString('utf8');
      if (code !== 0) {
        const trimmedErr = errText.trim();
        const trimmedOut = outText.trim();
        const detail = trimmedErr || trimmedOut.slice(-300);
        finishReject(
          new Error(
            `Antigravity CLI exited with code ${String(code)}${detail ? `: ${detail.slice(0, 300)}` : ''}`
          )
        );
      } else {
        finishResolve(outText);
      }
    });

    child.stdin.on('error', () => {
      // Child may close stdin early on error; handled by close/error listeners.
    });
    child.stdin.write(inputLine, 'utf8');
    child.stdin.end();
  });

  return { raw: extractAntigravityStreamResponse(stdout) };
}

/**
 * Repairs common LLM JSON formatting slips inside verbatim-quote payloads:
 * - unescaped double quotes inside string literals (e.g., verbatim `"recheck"` in paper quotes),
 * - raw unescaped newlines/tabs inside string literals,
 * - trailing commas before `}` or `]`.
 */
export function repairModelJson(input: string): string {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (!inString) {
      if (ch === '"') {
        inString = true;
      }
      out += ch;
      continue;
    }

    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }

    if (ch === '\\') {
      out += ch;
      escaped = true;
      continue;
    }

    if (ch === '\n') {
      out += '\\n';
      continue;
    }
    if (ch === '\r') {
      out += '\\r';
      continue;
    }
    if (ch === '\t') {
      out += '\\t';
      continue;
    }

    if (ch === '"') {
      // Look ahead to next non-whitespace character to determine whether this quote closes the string.
      let j = i + 1;
      while (j < input.length && /\s/.test(input[j])) j++;
      const next = j < input.length ? input[j] : '';
      let isStructuralClose =
        next === '' || next === ',' || next === '}' || next === ']' || next === ':';

      // Guard against quotes inside verbatim prose followed by a comma/colon (e.g., `"recheck", which` or `"flaky": see`).
      if (isStructuralClose && (next === ',' || next === ':')) {
        let k = j + 1;
        while (k < input.length && /\s/.test(input[k])) k++;
        const after = k < input.length ? input[k] : '';
        if (next === ',') {
          // Valid JSON after a string-value comma must start another value, key, or closing bracket.
          if (
            after !== '' &&
            after !== '"' &&
            after !== '{' &&
            after !== '[' &&
            after !== '}' &&
            after !== ']' &&
            !/[-0-9tfn]/.test(after)
          ) {
            isStructuralClose = false;
          } else if (/[a-z]/i.test(after) && !/^(true|false|null)\b/.test(input.slice(k, k + 6))) {
            isStructuralClose = false;
          }
        } else if (next === ':') {
          // Valid JSON value after a key colon must start with ", {, [, -, digit, true, false, or null.
          if (
            after !== '"' &&
            after !== '{' &&
            after !== '[' &&
            !/[-0-9]/.test(after) &&
            !/^(true|false|null)\b/.test(input.slice(k, k + 6))
          ) {
            isStructuralClose = false;
          }
        }
      }

      if (isStructuralClose) {
        inString = false;
        out += '"';
      } else {
        out += '\\"';
      }
      continue;
    }

    out += ch;
  }

  // Strip trailing commas before closing } or ] ONLY outside string literals
  let finalOut = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    if (inStr) {
      finalOut += ch;
      if (esc) {
        esc = false;
      } else if (ch === '\\') {
        esc = true;
      } else if (ch === '"') {
        inStr = false;
      }
      continue;
    }
    if (ch === '"') {
      inStr = true;
      finalOut += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < out.length && /\s/.test(out[j])) j++;
      if (j < out.length && (out[j] === '}' || out[j] === ']')) {
        continue;
      }
    }
    finalOut += ch;
  }

  return finalOut;
}

/**
 * Strips optional markdown code fences and parses a JSON payload from model output,
 * falling back to safe structural repair for common LLM escaping issues in verbatim quotes.
 */
export function parseModelJson<T>(raw: string): T {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonSlice =
    firstBrace !== -1 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;

  try {
    return JSON.parse(jsonSlice) as T;
  } catch (strictErr) {
    try {
      return JSON.parse(repairModelJson(jsonSlice)) as T;
    } catch {
      throw strictErr;
    }
  }
}

/**
 * Multi-provider LLM caller (Local Antigravity CLI, Gemini, OpenAI, Anthropic).
 * BYOK keys are passed per-request in memory and never persisted or logged.
 */
export async function callBYOKModel(
  config: ProviderConfig,
  userPrompt: string,
  systemPrompt: string = SYSTEM_PRINCIPLES
): Promise<LLMResponse> {
  if (config.provider === 'demo') {
    throw new Error('Demo mode should be handled without external API calls.');
  }

  if (config.provider === 'antigravity') {
    const model = config.model?.trim() || DEFAULT_MODELS.antigravity;
    return callAntigravityCLI(model, systemPrompt, userPrompt);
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
