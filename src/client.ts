/**
 * [INPUT]: Resolved BeatAPI credentials/base URL and HappyWanVideoRequest payloads matching docs/openapi.yaml
 * [OUTPUT]: BeatApiClient with createHappyWanTask, getTask, pollTaskUntilDone, and uploadLocalFile
 * [POS]: Sole HTTP transport layer communicating with https://api.beatapi.io
 * [PROTOCOL]: Update this header on change
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_POLL_INTERVAL_SECONDS,
  DEFAULT_POLL_TIMEOUT_SECONDS,
  type HappyWanAspectRatio,
  type HappyWanResolution,
  type HappyWanTaskType,
  resolveApiKey,
  resolveBaseUrl,
} from './config.js';

export interface HappyWanTaskRequest {
  model: 'happywan';
  prompt: string;
  images?: string[];
  reference_images?: string[];
  reference_videos?: string[];
  reference_audios?: string[];
  duration?: number;
  aspect_ratio?: HappyWanAspectRatio;
  resolution?: HappyWanResolution;
  generate_audio?: boolean;
  seed?: number;
  task_type?: HappyWanTaskType;
  callback_url?: string;
}

export interface BeatApiTaskData {
  id: string;
  status: string;
  stage?: string;
  model?: string;
  poll_after_seconds?: number;
  output?: {
    url?: string;
    media?: Array<{ url?: string; type?: string }>;
    [key: string]: unknown;
  } | null;
  usage?: {
    billable_duration_seconds?: number;
    credits_reserved?: number;
    credits_charged?: number;
    [key: string]: unknown;
  };
  error?: { code?: string; message?: string; retryable?: boolean } | null;
  error_code?: string | null;
  error_message?: string | null;
  [key: string]: unknown;
}

const MIME_BY_EXT: Record<string, { mime: string; maxBytes: number }> = {
  '.png': { mime: 'image/png', maxBytes: 50 * 1024 * 1024 },
  '.jpg': { mime: 'image/jpeg', maxBytes: 50 * 1024 * 1024 },
  '.jpeg': { mime: 'image/jpeg', maxBytes: 50 * 1024 * 1024 },
  '.webp': { mime: 'image/webp', maxBytes: 50 * 1024 * 1024 },
  '.mp3': { mime: 'audio/mpeg', maxBytes: 50 * 1024 * 1024 },
  '.wav': { mime: 'audio/wav', maxBytes: 50 * 1024 * 1024 },
  '.aac': { mime: 'audio/aac', maxBytes: 50 * 1024 * 1024 },
  '.m4a': { mime: 'audio/mp4', maxBytes: 50 * 1024 * 1024 },
  '.mp4': { mime: 'video/mp4', maxBytes: 100 * 1024 * 1024 },
  '.mov': { mime: 'video/quicktime', maxBytes: 100 * 1024 * 1024 },
};

export class BeatApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
    public readonly errorCode?: string,
  ) {
    super(message);
    this.name = 'BeatApiError';
  }
}

export class BeatApiClient {
  private readonly baseUrl: string;
  private readonly apiKeyOverride?: string;

  constructor(options?: { apiKey?: string; baseUrl?: string }) {
    this.apiKeyOverride = options?.apiKey;
    this.baseUrl = resolveBaseUrl(options?.baseUrl);
  }

  private requireKey(): string {
    const key = resolveApiKey(this.apiKeyOverride);
    if (!key) {
      throw new BeatApiError(
        'BEATAPI_API_KEY is not set. Create a Bearer API key at https://beatapi.io/dashboard/api-keys and pass it in your MCP server env (BEATAPI_API_KEY).',
        401,
        'missing_api_key',
      );
    }
    return key;
  }

  private async requestJson<T>(
    method: 'GET' | 'POST',
    endpoint: string,
    body?: unknown,
    extraHeaders?: Record<string, string>,
  ): Promise<T> {
    const key = this.requireKey();
    const res = await fetch(`${this.baseUrl}${endpoint}`, {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        'User-Agent': 'beatapi-happywan-mcp/1.0.0',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...extraHeaders,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsed = { raw: text.slice(0, 500) };
    }

    if (!res.ok) {
      const errObj = (parsed.error ?? parsed) as Record<string, unknown>;
      const msg =
        (typeof errObj.message === 'string' && errObj.message) ||
        (typeof parsed.message === 'string' && parsed.message) ||
        `BeatAPI request failed with HTTP ${res.status}`;
      const code = typeof errObj.code === 'string' ? errObj.code : undefined;
      throw new BeatApiError(msg, res.status, code);
    }

    return parsed as T;
  }

  async createHappyWanTask(
    payload: HappyWanTaskRequest,
    idempotencyKey?: string,
  ): Promise<BeatApiTaskData> {
    const res = await this.requestJson<{ data: BeatApiTaskData }>(
      'POST',
      '/v1/videos/tasks',
      payload,
      { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    );
    return res.data;
  }

  async getTask(taskId: string): Promise<BeatApiTaskData> {
    const safeId = encodeURIComponent(taskId.trim());
    const res = await this.requestJson<{ data: BeatApiTaskData }>('GET', `/v1/tasks/${safeId}`);
    return res.data;
  }

  async pollTaskUntilDone(
    taskId: string,
    timeoutSeconds: number = DEFAULT_POLL_TIMEOUT_SECONDS,
  ): Promise<BeatApiTaskData> {
    const deadline = Date.now() + Math.max(15, Math.min(1800, timeoutSeconds)) * 1000;
    let latest = await this.getTask(taskId);
    while (latest.status !== 'succeeded' && latest.status !== 'failed' && latest.status !== 'canceled') {
      if (Date.now() >= deadline) {
        return {
          ...latest,
          poll_timed_out: true,
          note: `Task is still ${latest.status} after ${timeoutSeconds}s. Call happywan_get_task again with task_id="${taskId}".`,
        };
      }
      const waitSec = Math.max(4, Math.min(20, Number(latest.poll_after_seconds) || DEFAULT_POLL_INTERVAL_SECONDS));
      await new Promise((r) => setTimeout(r, waitSec * 1000));
      latest = await this.getTask(taskId);
    }
    return latest;
  }

  async uploadLocalFile(filePath: string): Promise<Record<string, unknown>> {
    const key = this.requireKey();
    const resolved = path.resolve(filePath);
    const ext = path.extname(resolved).toLowerCase();
    const spec = MIME_BY_EXT[ext];
    if (!spec) {
      throw new BeatApiError(
        `Unsupported file extension "${ext}". Supported: ${Object.keys(MIME_BY_EXT).join(', ')}.`,
        400,
        'unsupported_file_type',
      );
    }

    const bytes = await fs.readFile(resolved);
    if (bytes.byteLength === 0) {
      throw new BeatApiError('File is empty.', 400, 'empty_file');
    }
    if (bytes.byteLength > spec.maxBytes) {
      const limitMb = Math.round(spec.maxBytes / (1024 * 1024));
      throw new BeatApiError(
        `File exceeds BeatAPI's ${limitMb} MB limit for ${ext} files (${(bytes.byteLength / (1024 * 1024)).toFixed(1)} MB).`,
        400,
        'file_too_large',
      );
    }

    const res = await fetch(`${this.baseUrl}/v1/files`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': spec.mime,
        'Content-Length': String(bytes.byteLength),
        'User-Agent': 'beatapi-happywan-mcp/1.0.0',
      },
      body: bytes,
    });

    const text = await res.text();
    const parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    if (!res.ok) {
      const errObj = (parsed.error ?? parsed) as Record<string, unknown>;
      throw new BeatApiError(
        (typeof errObj.message === 'string' && errObj.message) || `Upload failed with HTTP ${res.status}`,
        res.status,
        typeof errObj.code === 'string' ? errObj.code : undefined,
      );
    }
    return (parsed.data ?? parsed) as Record<string, unknown>;
  }
}

export function extractVideoUrl(task: BeatApiTaskData): string | null {
  if (!task.output) return null;
  if (typeof task.output.url === 'string' && task.output.url.length > 0) return task.output.url;
  const media = task.output.media;
  if (Array.isArray(media)) {
    const first = media.find((m) => typeof m?.url === 'string' && m.url.length > 0);
    if (first?.url) return first.url;
  }
  return null;
}
