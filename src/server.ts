/**
 * [INPUT]: @modelcontextprotocol/sdk McpServer, zod schemas, BeatApiClient, and HAPPYWAN_SPECS
 * [OUTPUT]: createHappyWanMcpServer() factory registering 8 HappyWan tools + 1 read-only specs resource
 * [POS]: Protocol layer mapping MCP tool calls cleanly onto BeatAPI HappyWan gateway endpoints
 * [PROTOCOL]: Update this header on change
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { BeatApiClient, BeatApiError, type BeatApiTaskData, type HappyWanTaskRequest, extractVideoUrl } from './client.js';
import {
  DEFAULT_POLL_TIMEOUT_SECONDS,
  HAPPYWAN_PRICING,
  HAPPYWAN_SPECS,
  SERVER_NAME,
  SERVER_VERSION,
  estimateHappyWanCost,
} from './config.js';

const resolutionSchema = z
  .enum(['480p', '720p', '1080p'])
  .default('720p')
  .describe('Output resolution tier: 480p ($0.0353/s), 720p ($0.0706/s, default), or 1080p ($0.1412/s).');

const fixedRatioSchema = z
  .enum(['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'])
  .default('16:9')
  .describe('Output aspect ratio (default 16:9).');

const fullRatioSchema = z
  .enum(['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'])
  .optional()
  .describe('Output aspect ratio. Use "adaptive" (or omit with reference_videos) to match the source video frame.');

const httpsUrl = z.string().url().startsWith('https://', { message: 'Must be a public HTTPS URL (use happywan_upload_file for local files).' });

const commonGenFields = {
  duration: z
    .number()
    .int()
    .min(4)
    .max(45)
    .default(5)
    .describe('Output clip duration in whole seconds, from 4 to 45 (default 5).'),
  resolution: resolutionSchema,
  generate_audio: z
    .boolean()
    .default(true)
    .describe('Generate synchronized dialogue, foley, and background music (default true; same price on or off).'),
  seed: z
    .number()
    .int()
    .min(0)
    .max(2147483647)
    .optional()
    .describe('Optional integer seed (0–2147483647) for reproducible iterations.'),
  callback_url: httpsUrl.optional().describe('Optional HTTPS webhook URL for task.succeeded / task.failed events.'),
  wait_until_done: z
    .boolean()
    .default(false)
    .describe('If true, polls until the video succeeds or fails (recommended to leave false for 30–45s renders and call happywan_get_task).'),
  timeout_seconds: z
    .number()
    .int()
    .min(15)
    .max(1800)
    .default(DEFAULT_POLL_TIMEOUT_SECONDS)
    .describe('Max seconds to wait when wait_until_done is true (default 600).'),
};

function okJson(payload: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
  };
}

function errResult(err: unknown) {
  if (err instanceof BeatApiError) {
    return {
      isError: true,
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(
            {
              error: err.message,
              status_code: err.statusCode,
              error_code: err.errorCode,
              docs: HAPPYWAN_SPECS.docsUrl,
            },
            null,
            2,
          ),
        },
      ],
    };
  }
  const msg = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: JSON.stringify({ error: msg }, null, 2) }],
  };
}

function formatTaskSummary(task: BeatApiTaskData) {
  return {
    task_id: task.id,
    status: task.status,
    stage: task.stage,
    model: task.model ?? 'happywan',
    video_url: extractVideoUrl(task),
    poll_after_seconds: task.poll_after_seconds ?? 8,
    usage: task.usage,
    error: task.error ?? (task.error_message ? { code: task.error_code, message: task.error_message } : null),
    raw: task,
  };
}

async function submitAndMaybeWait(
  client: BeatApiClient,
  payload: HappyWanTaskRequest,
  waitUntilDone: boolean,
  timeoutSeconds: number,
) {
  const created = await client.createHappyWanTask(payload);
  if (!waitUntilDone) {
    return okJson({
      ...formatTaskSummary(created),
      next_step: `Call happywan_get_task with task_id="${created.id}" to check status and fetch the MP4 URL.`,
    });
  }
  const finished = await client.pollTaskUntilDone(created.id, timeoutSeconds);
  return okJson(formatTaskSummary(finished));
}

export function createHappyWanMcpServer(options?: { apiKey?: string; baseUrl?: string; localUploads?: boolean }): McpServer {
  const client = new BeatApiClient(options);
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  // Read-only specs resource (discoverable with zero API key)
  server.resource('happywan-specs', 'happywan://specs', async (uri) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: 'application/json',
        text: JSON.stringify({ specs: HAPPYWAN_SPECS, pricing: HAPPYWAN_PRICING }, null, 2),
      },
    ],
  }));

  // 1. Text to Video
  server.tool(
    'happywan_text_to_video',
    'Generate a 4–45 second 480p/720p/1080p AI video with native synchronized audio from a text script (up to 20,000 characters) using Alibaba HappyWan on BeatAPI (20% off official list).',
    {
      prompt: z
        .string()
        .min(1)
        .max(20000)
        .describe('Detailed scene script, camera moves, dialogue, and sound cues (up to 20,000 characters).'),
      aspect_ratio: fixedRatioSchema,
      ...commonGenFields,
    },
    async (args) => {
      try {
        return await submitAndMaybeWait(
          client,
          {
            model: 'happywan',
            prompt: args.prompt,
            duration: args.duration,
            resolution: args.resolution,
            aspect_ratio: args.aspect_ratio,
            generate_audio: args.generate_audio,
            ...(args.seed !== undefined ? { seed: args.seed } : {}),
            ...(args.callback_url ? { callback_url: args.callback_url } : {}),
          },
          args.wait_until_done,
          args.timeout_seconds,
        );
      } catch (err) {
        return errResult(err);
      }
    },
  );

  // 2. Image to Video (First Frame or First + Last Frame)
  server.tool(
    'happywan_image_to_video',
    'Animate a starting keyframe image (first_frame_url) or interpolate smoothly between a first and last frame (last_frame_url) with HappyWan (4–45s, 480p/720p/1080p, native audio).',
    {
      prompt: z.string().min(1).max(20000).describe('Motion, action, camera, and audio instructions.'),
      first_frame_url: httpsUrl.describe('Public HTTPS URL of the opening frame image (240–8000 px, ≤30 MB).'),
      last_frame_url: httpsUrl.optional().describe('Optional public HTTPS URL of the closing frame image.'),
      aspect_ratio: fixedRatioSchema,
      ...commonGenFields,
    },
    async (args) => {
      try {
        const images = args.last_frame_url
          ? [args.first_frame_url, args.last_frame_url]
          : [args.first_frame_url];
        return await submitAndMaybeWait(
          client,
          {
            model: 'happywan',
            prompt: args.prompt,
            images,
            duration: args.duration,
            resolution: args.resolution,
            aspect_ratio: args.aspect_ratio,
            generate_audio: args.generate_audio,
            ...(args.seed !== undefined ? { seed: args.seed } : {}),
            ...(args.callback_url ? { callback_url: args.callback_url } : {}),
          },
          args.wait_until_done,
          args.timeout_seconds,
        );
      } catch (err) {
        return errResult(err);
      }
    },
  );

  // 3. Omni-Modal Reference to Video (up to 70 inputs!)
  server.tool(
    'happywan_reference_to_video',
    'Generate a consistent 4–45s HappyWan video guided by up to 70 omni-modal reference files: up to 50 reference_images, 10 reference_videos, and 10 reference_audios. Cite inputs in order as @image1, @video1, and @audio1.',
    {
      prompt: z
        .string()
        .min(1)
        .max(20000)
        .describe('Script referencing inputs by 1-based position, e.g. "@image1 walks into @image2 with voice @audio1".'),
      reference_images: z
        .array(httpsUrl)
        .min(1)
        .max(50)
        .optional()
        .describe('Up to 50 public HTTPS image URLs (characters, outfits, products, sets). $0 extra.'),
      reference_videos: z
        .array(httpsUrl)
        .min(1)
        .max(10)
        .optional()
        .describe('Up to 10 public HTTPS MP4/MOV clips (2–45s each). Their rounded-up seconds are billed at the output rate.'),
      reference_audios: z
        .array(httpsUrl)
        .min(1)
        .max(10)
        .optional()
        .describe('Up to 10 public HTTPS audio URLs (voice/music). Requires at least one reference_images or reference_videos entry. $0 extra.'),
      aspect_ratio: fullRatioSchema,
      ...commonGenFields,
    },
    async (args) => {
      try {
        const hasImages = (args.reference_images?.length ?? 0) > 0;
        const hasVideos = (args.reference_videos?.length ?? 0) > 0;
        const hasAudios = (args.reference_audios?.length ?? 0) > 0;

        if (!hasImages && !hasVideos) {
          throw new BeatApiError(
            'happywan_reference_to_video requires at least one entry in reference_images or reference_videos (reference_audios alone is rejected by HappyWan).',
            400,
            'missing_visual_reference',
          );
        }
        if (args.aspect_ratio === 'adaptive' && !hasVideos) {
          throw new BeatApiError(
            'aspect_ratio "adaptive" requires at least one clip in reference_videos.',
            400,
            'adaptive_requires_reference_video',
          );
        }

        return await submitAndMaybeWait(
          client,
          {
            model: 'happywan',
            task_type: 'reference',
            prompt: args.prompt,
            ...(hasImages ? { reference_images: args.reference_images } : {}),
            ...(hasVideos ? { reference_videos: args.reference_videos } : {}),
            ...(hasAudios ? { reference_audios: args.reference_audios } : {}),
            duration: args.duration,
            resolution: args.resolution,
            ...(args.aspect_ratio ? { aspect_ratio: args.aspect_ratio } : {}),
            generate_audio: args.generate_audio,
            ...(args.seed !== undefined ? { seed: args.seed } : {}),
            ...(args.callback_url ? { callback_url: args.callback_url } : {}),
          },
          args.wait_until_done,
          args.timeout_seconds,
        );
      } catch (err) {
        return errResult(err);
      }
    },
  );

  // 4. Video Edit (task_type: "edit")
  server.tool(
    'happywan_video_edit',
    'Edit wardrobe, objects, lighting, or style of an existing video clip while preserving original motion using HappyWan (task_type: "edit").',
    {
      prompt: z
        .string()
        .min(1)
        .max(20000)
        .describe('Editing instructions referring to the source video as @video1 (and optional @image1 / @audio1).'),
      video_url: httpsUrl.describe('Public HTTPS URL of the source MP4/MOV video (2–45s, ≤200 MB).'),
      reference_images: z
        .array(httpsUrl)
        .min(1)
        .max(50)
        .optional()
        .describe('Optional reference images for replacement outfits, products, or style.'),
      reference_audios: z
        .array(httpsUrl)
        .min(1)
        .max(10)
        .optional()
        .describe('Optional reference audio tracks.'),
      aspect_ratio: fullRatioSchema,
      ...commonGenFields,
    },
    async (args) => {
      try {
        return await submitAndMaybeWait(
          client,
          {
            model: 'happywan',
            task_type: 'edit',
            prompt: args.prompt,
            reference_videos: [args.video_url],
            ...(args.reference_images?.length ? { reference_images: args.reference_images } : {}),
            ...(args.reference_audios?.length ? { reference_audios: args.reference_audios } : {}),
            duration: args.duration,
            resolution: args.resolution,
            aspect_ratio: args.aspect_ratio ?? 'adaptive',
            generate_audio: args.generate_audio,
            ...(args.seed !== undefined ? { seed: args.seed } : {}),
            ...(args.callback_url ? { callback_url: args.callback_url } : {}),
          },
          args.wait_until_done,
          args.timeout_seconds,
        );
      } catch (err) {
        return errResult(err);
      }
    },
  );

  // 5. Video Extend (task_type: "extend")
  server.tool(
    'happywan_video_extend',
    'Continue and extend an existing video clip by 4–45 fresh seconds with consistent framing, physics, and audio using HappyWan (task_type: "extend").',
    {
      prompt: z
        .string()
        .min(1)
        .max(20000)
        .describe('Instructions for how the scene continues after @video1.'),
      video_url: httpsUrl.describe('Public HTTPS URL of the source MP4/MOV clip to continue (2–45s, ≤200 MB).'),
      reference_images: z.array(httpsUrl).min(1).max(50).optional().describe('Optional reference images to keep characters/props locked.'),
      aspect_ratio: fullRatioSchema,
      ...commonGenFields,
    },
    async (args) => {
      try {
        return await submitAndMaybeWait(
          client,
          {
            model: 'happywan',
            task_type: 'extend',
            prompt: args.prompt,
            reference_videos: [args.video_url],
            ...(args.reference_images?.length ? { reference_images: args.reference_images } : {}),
            duration: args.duration,
            resolution: args.resolution,
            aspect_ratio: args.aspect_ratio ?? 'adaptive',
            generate_audio: args.generate_audio,
            ...(args.seed !== undefined ? { seed: args.seed } : {}),
            ...(args.callback_url ? { callback_url: args.callback_url } : {}),
          },
          args.wait_until_done,
          args.timeout_seconds,
        );
      } catch (err) {
        return errResult(err);
      }
    },
  );

  // 6. Get / Poll Task Result
  server.tool(
    'happywan_get_task',
    'Fetch the current status, output MP4 URL, and billed duration of a BeatAPI HappyWan task by task_id. Set wait_until_done=true to poll until completion.',
    {
      task_id: z.string().min(1).describe('The task_id returned by a HappyWan generation tool.'),
      wait_until_done: z
        .boolean()
        .default(false)
        .describe('Keep polling every poll_after_seconds (default 8s) until succeeded or failed.'),
      timeout_seconds: z
        .number()
        .int()
        .min(15)
        .max(1800)
        .default(DEFAULT_POLL_TIMEOUT_SECONDS)
        .describe('Polling timeout in seconds when wait_until_done is true (default 600).'),
    },
    async (args) => {
      try {
        const task = args.wait_until_done
          ? await client.pollTaskUntilDone(args.task_id, args.timeout_seconds)
          : await client.getTask(args.task_id);
        return okJson(formatTaskSummary(task));
      } catch (err) {
        return errResult(err);
      }
    },
  );

  // 7. Upload Local Media File to BeatAPI /v1/files
  if (options?.localUploads !== false) {
    server.tool(
      'happywan_upload_file',
      'Upload a local image (png/jpg/webp ≤50MB), audio (mp3/wav/aac/m4a ≤50MB), or video (mp4/mov ≤100MB) file to BeatAPI POST /v1/files and get back a public HTTPS URL for HappyWan inputs.',
      {
        file_path: z.string().min(1).describe('Absolute or relative path to the local media file to upload.'),
      },
      async (args) => {
        try {
          const uploaded = await client.uploadLocalFile(args.file_path);
          return okJson(uploaded);
        } catch (err) {
          return errResult(err);
        }
      },
    );
  }

  // 8. Pricing, Cost Estimator & Specs (works with ZERO API key — great for pre-flight checks & directory inspection)
  server.tool(
    'happywan_pricing_and_specs',
    'Inspect HappyWan API limits, supported modes, BeatAPI pricing (20% off official list), and estimate exact USD cost before running a generation. Works without an API key.',
    {
      resolution: z.enum(['480p', '720p', '1080p']).optional().describe('Optional resolution to compute a cost estimate.'),
      duration_seconds: z.number().int().min(4).max(45).optional().describe('Optional output duration (4–45s) for cost estimation.'),
      reference_video_seconds: z
        .number()
        .min(0)
        .max(450)
        .optional()
        .describe('Optional total duration of reference_videos in seconds (billed at the same per-second rate, rounded up).'),
    },
    async (args) => {
      const estimate =
        args.resolution && args.duration_seconds
          ? estimateHappyWanCost({
              resolution: args.resolution,
              durationSeconds: args.duration_seconds,
              referenceVideoSeconds: args.reference_video_seconds,
            })
          : null;
      return okJson({
        pricing: HAPPYWAN_PRICING,
        ...(estimate ? { estimate } : {}),
        specs: HAPPYWAN_SPECS,
      });
    },
  );

  return server;
}
