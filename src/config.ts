/**
 * [INPUT]: Environment variables (BEATAPI_API_KEY, BEATAPI_BASE_URL) and verified BeatAPI HappyWan pricing/specs
 * [OUTPUT]: Server constants, HAPPYWAN_PRICING, HAPPYWAN_SPECS, estimateHappyWanCost(), and runtime config resolver
 * [POS]: Single source of truth for BeatAPI HappyWan limits, pricing, and gateway URL resolution
 * [PROTOCOL]: Update this header on change
 */
export const SERVER_NAME = 'beatapi-happywan-mcp';
export const SERVER_VERSION = '1.0.0';
export const DEFAULT_BASE_URL = 'https://api.beatapi.io';
export const DEFAULT_POLL_INTERVAL_SECONDS = 8;
export const DEFAULT_POLL_TIMEOUT_SECONDS = 600;

export type HappyWanResolution = '480p' | '720p' | '1080p';
export type HappyWanAspectRatio = '16:9' | '9:16' | '1:1' | '4:3' | '3:4' | '21:9' | 'adaptive';
export type HappyWanTaskType = 'auto' | 'reference' | 'edit' | 'extend';

export const HAPPYWAN_PRICING: Record<
  HappyWanResolution,
  { beatapiPerSecUsd: number; officialPerSecUsd: number; clip8sBeatapiUsd: number; discountPct: number }
> = {
  '480p': {
    beatapiPerSecUsd: 0.0353,
    officialPerSecUsd: 0.0441,
    clip8sBeatapiUsd: 0.2824,
    discountPct: 20,
  },
  '720p': {
    beatapiPerSecUsd: 0.0706,
    officialPerSecUsd: 0.0882,
    clip8sBeatapiUsd: 0.5648,
    discountPct: 20,
  },
  '1080p': {
    beatapiPerSecUsd: 0.1412,
    officialPerSecUsd: 0.1765,
    clip8sBeatapiUsd: 1.1296,
    discountPct: 20,
  },
};

export const HAPPYWAN_SPECS = {
  model: 'happywan',
  maker: 'Alibaba (ATH lab, uniting Tongyi Wanxiang / Wan and HappyHorse teams)',
  arenaRank: '#1 on Higgsfield Arena (Black Falcon · 1194±7 Elo · 66.4% win rate across 130,060 blind votes)',
  endpoint: 'POST /v1/videos/tasks',
  pollEndpoint: 'GET /v1/tasks/{task_id}',
  uploadEndpoint: 'POST /v1/files',
  durationSeconds: { min: 4, max: 45, default: 5, integerOnly: true },
  resolutions: ['480p', '720p', '1080p'] as const,
  aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'] as const,
  promptMaxChars: 20000,
  maxReferences: {
    reference_images: 50,
    reference_videos: 10,
    reference_audios: 10,
    total: 70,
  },
  billingRules: [
    '20% off Alibaba Cloud Model Studio official list rates.',
    'Pay-as-you-go funded USD balance (signup free credits do not cover HappyWan).',
    'Image references, audio references, aspect ratio, seed, and generate_audio add $0.',
    'Reference videos (including edit/extend) add their rounded-up duration in seconds at the same resolution rate.',
    'Failed or moderation-blocked tasks refund 100% automatically.',
  ],
  docsUrl: 'https://beatapi.io/happywan-api',
  promptsUrl: 'https://beatapi.io/happywan-prompts',
  apiKeysUrl: 'https://beatapi.io/dashboard/api-keys',
} as const;

export function estimateHappyWanCost(params: {
  resolution: HappyWanResolution;
  durationSeconds: number;
  referenceVideoSeconds?: number;
}) {
  const tier = HAPPYWAN_PRICING[params.resolution];
  const outputSec = Math.ceil(params.durationSeconds);
  const refVideoSec = Math.ceil(params.referenceVideoSeconds ?? 0);
  const billedSeconds = outputSec + refVideoSec;
  const beatapiUsd = Number((billedSeconds * tier.beatapiPerSecUsd).toFixed(4));
  const officialUsd = Number((billedSeconds * tier.officialPerSecUsd).toFixed(4));
  return {
    resolution: params.resolution,
    output_seconds: outputSec,
    reference_video_seconds_billed: refVideoSec,
    total_billed_seconds: billedSeconds,
    rate_per_second_usd: tier.beatapiPerSecUsd,
    estimated_cost_usd: beatapiUsd,
    official_list_cost_usd: officialUsd,
    estimated_savings_usd: Number((officialUsd - beatapiUsd).toFixed(4)),
    discount_pct: tier.discountPct,
  };
}

export function resolveBaseUrl(override?: string): string {
  const raw = (override ?? process.env.BEATAPI_BASE_URL ?? DEFAULT_BASE_URL).trim();
  return raw.replace(/\/+$/, '');
}

export function resolveApiKey(override?: string): string | undefined {
  const candidate = (override ?? process.env.BEATAPI_API_KEY ?? '').trim();
  return candidate.length > 0 ? candidate : undefined;
}
