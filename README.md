<p align="center">
  <a href="https://beatapi.io/happywan-api?utm_source=github&utm_medium=referral&utm_campaign=happywan-mcp">
    <img src="assets/banner.svg" alt="HappyWan / Black Falcon MCP Server by BeatAPI" width="100%" />
  </a>
</p>

# HappyWan / Black Falcon API MCP Server — Claude, Cursor & Windsurf (by BeatAPI)

> **Call Alibaba's HappyWan (`happywan`, #1 on Higgsfield Arena as Black Falcon) directly from Claude Desktop, Claude Code, Cursor, Windsurf, Cline, or any MCP client** — **4–45s 1080p AI video**, **up to 70 omni-modal reference files**, **native synchronized audio**, and **same-endpoint video edit & extend** at **20% off Alibaba Cloud list rates** (from **$0.0353/sec**).

[![CI](https://github.com/BeatAPI/happywan-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/BeatAPI/happywan-mcp/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/BeatAPI/happywan-mcp?style=flat-square&color=1258ff)](https://github.com/BeatAPI/happywan-mcp/releases)
[![Powered by BeatAPI](https://img.shields.io/badge/Powered%20by-BeatAPI-1258ff?style=flat-square)](https://beatapi.io/happywan-api)
[![MCP Compatible](https://img.shields.io/badge/MCP-1.0%20Compatible-22c55e?style=flat-square)](https://modelcontextprotocol.io)
[![Official MCP Registry](https://img.shields.io/badge/Official%20MCP%20Registry-Listed-6366f1?style=flat-square)](https://registry.modelcontextprotocol.io/v0/servers?search=io.github.BeatAPI%2Fhappywan-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

**[HappyWan API](https://beatapi.io/happywan-api?utm_source=github&utm_medium=referral&utm_campaign=happywan-mcp) · [200+ Prompts Gallery (Web)](https://beatapi.io/happywan-prompts?utm_source=github&utm_medium=referral&utm_campaign=happywan-mcp) · [Prompt Gallery (GitHub)](https://github.com/BeatAPI/awesome-happywan-prompts) · [API Starter Kit](https://github.com/BeatAPI/happywan-api) · [ComfyUI Nodes](https://github.com/BeatAPI/happywan-comfyui) · [n8n Node](https://github.com/BeatAPI/n8n-nodes-happywan)**

[![HappyWan API Pricing Compared: $6.35 vs $9.00 for 45s 1080p](https://img.youtube.com/vi/Qnx6AUbfR9Y/maxresdefault.jpg)](https://www.youtube.com/watch?v=Qnx6AUbfR9Y)

**Watch & Listen:** [YouTube Video](https://www.youtube.com/watch?v=Qnx6AUbfR9Y) · [Listen on Spotify (EP03)](https://open.spotify.com/episode/2kii9XG2Zqzkv6Bv00CXoa) · [200+ Live Prompts Gallery](https://beatapi.io/happywan-prompts?utm_source=github&utm_medium=referral&utm_campaign=happywan-mcp)

**[Connect to Hosted MCP](https://beatapi.io/mcp)** in any Streamable HTTP client with a private Bearer credential, or run this local MCP server for model-specific tools and offline pricing inspection. [Client setup guide](https://beatapi.io/docs/integrations/mcp)

- **HappyWan API Page & Playground:** [beatapi.io/happywan-api](https://beatapi.io/happywan-api?utm_source=github&utm_medium=referral&utm_campaign=happywan-mcp)
- **200+ Real HappyWan Prompts & 45s Examples:** [beatapi.io/happywan-prompts](https://beatapi.io/happywan-prompts?utm_source=github&utm_medium=referral&utm_campaign=happywan-mcp) · [BeatAPI/awesome-happywan-prompts](https://github.com/BeatAPI/awesome-happywan-prompts)
- **Get a BeatAPI API Key:** [beatapi.io/dashboard/apikeys](https://beatapi.io/dashboard/apikeys?utm_source=github&utm_medium=referral&utm_campaign=happywan-mcp)

---

## Architecture

```mermaid
flowchart LR
  A["Claude / Cursor / Windsurf / Cline"] --> B["BeatAPI HappyWan MCP Server"]
  B -->|"Optional local media"| C["POST /v1/files"]
  C -->|"Public HTTPS URL"| B
  B -->|"Idempotency-Key + model=happywan"| D["POST /v1/videos/tasks"]
  D -->|"task_id"| E["Poll GET /v1/tasks/{id}"]
  E -->|"succeeded"| F["MP4 Video URL + Usage Receipt"]
  E -->|"failed / moderated"| G["100% Automatic Refund"]
```

---

## Why BeatAPI for HappyWan MCP?

| Feature | BeatAPI HappyWan MCP | Alibaba Official List | Typical Third-Party Wrappers |
| --- | --- | --- | --- |
| **480p / 720p / 1080p per sec** | **$0.0353 / $0.0706 / $0.1412** (20% off) | $0.0441 / $0.0882 / $0.1765 | $0.05 / $0.10 / $0.20+ |
| **Max Single Clip** | **4–45s** in one pass | 4–45s | Often capped or split |
| **Omni-Modal Reference Ceiling** | **70 files** (50 images · 10 videos · 10 audio) | 70 files | Often capped at 10–20 |
| **Native Audio & Image/Audio Refs** | **$0 extra** | $0 extra | Often extra or gated |
| **Failed / Moderated Jobs** | **100% automatic refund** | Varies | Varies |
| **Billing Model** | **Pay-as-you-go** (no subscription) | Cloud billing | Monthly seat / credits |

---

## Tools (8 Tools + 1 Read-Only Resource)

| Tool | BeatAPI Endpoint | Description |
| --- | --- | --- |
| `happywan_text_to_video` | `POST /v1/videos/tasks` | Generate 4–45s 480p/720p/1080p video with native sound from a script up to 20,000 characters. |
| `happywan_image_to_video` | `POST /v1/videos/tasks` | Animate a first frame (`first_frame_url`) or interpolate first + last frames (`last_frame_url`). |
| `happywan_reference_to_video` | `POST /v1/videos/tasks` | Guide generation with up to **50 `reference_images`**, **10 `reference_videos`**, and **10 `reference_audios`** (`@image1`, `@video1`, `@audio1`). |
| `happywan_video_edit` | `POST /v1/videos/tasks` (`task_type: "edit"`) | Edit wardrobe, props, lighting, or style of an existing clip while preserving motion. |
| `happywan_video_extend` | `POST /v1/videos/tasks` (`task_type: "extend"`) | Continue an existing video by 4–45 new seconds with `adaptive` framing. |
| `happywan_get_task` | `GET /v1/tasks/{task_id}` | Fetch task status, final MP4 URL, and billed duration (optional `wait_until_done: true`). |
| `happywan_upload_file` | `POST /v1/files` | Upload a local image, audio, or video file to get a public HTTPS URL for HappyWan inputs. |
| `happywan_pricing_and_specs` | *(local, no API key needed)* | Estimate exact USD cost before running and inspect HappyWan limits/pricing. |

**Resource:** `happywan://specs` — machine-readable HappyWan pricing and contract metadata.

---

## Quick Start

Get your API key at [beatapi.io/dashboard/apikeys](https://beatapi.io/dashboard/apikeys). HappyWan requires a funded USD balance (signup welcome credits do not cover HappyWan).

### Claude Desktop / Cursor / Windsurf / Cline (`mcp.json`)

```json
{
  "mcpServers": {
    "happywan": {
      "command": "npx",
      "args": ["-y", "github:BeatAPI/happywan-mcp"],
      "env": {
        "BEATAPI_API_KEY": "sk-your-beatapi-key"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add happywan -e BEATAPI_API_KEY=sk-your-beatapi-key -- npx -y github:BeatAPI/happywan-mcp
```

### Run Locally from Source

```bash
git clone https://github.com/BeatAPI/happywan-mcp.git
cd happywan-mcp
npm install
npm run build
export BEATAPI_API_KEY=sk-your-beatapi-key
npm start          # stdio MCP server (default)
npm run start:http # Streamable HTTP MCP at http://localhost:8000/mcp
```

### Docker

```bash
docker build -t beatapi-happywan-mcp .

# Stdio MCP mode (Claude / Glama / local clients)
docker run --rm -i -e BEATAPI_API_KEY="$BEATAPI_API_KEY" beatapi-happywan-mcp

# Streamable HTTP MCP mode (remote / Smithery / web gateways)
docker run --rm -p 127.0.0.1:8000:8000 -e MCP_TRANSPORT=http beatapi-happywan-mcp
```

---

## Example Agent Prompts

Once connected to Claude or Cursor, simply ask in plain English:

- *"Estimate the cost of a 15-second 1080p HappyWan video on BeatAPI."*
- *"Generate an 8-second 720p HappyWan video of a peregrine falcon diving through a sunlit spice market with native wind and market sound."*
- *"Upload `./hero-character.png` with `happywan_upload_file`, then generate a 12-second 1080p HappyWan clip keeping `@image1` consistent across three shots."*
- *"Edit `https://.../source.mp4` using `happywan_video_edit` to change the jacket to matte black leather under golden-hour lighting."*

---

## Production Prompt & Workflow Cookbook (HappyWan)

HappyWan excels at **long single-pass scenes (up to 45s)** and **dense omni-modal reference anchoring (up to 70 files)**. Use these verified patterns on BeatAPI:

### Recipe 1: Multi-Shot 20s Commercial with Native Audio
> *"Opening wide shot of an artisanal espresso bar at sunrise as steam rises from a copper portafilter (0-6s). Smooth whip-pan to a barista pouring silky latte art in crisp macro slow-motion (6-13s). Pull back to a sunlit walnut counter as morning street ambiance and gentle espresso hiss fade in (13-20s). 35mm cinema lens, natural film grain."*
- Recommended params: `model: "happywan"`, `duration: 20`, `resolution: "1080p"`, `generate_audio: true` (`$2.824` on BeatAPI vs `$3.53` official list).

### Recipe 2: Character + Motion + Voice Anchoring (`@image1`, `@video1`, `@audio1`)
- Upload character sheets with `POST /v1/files` and cite them inline:
  > *"Keep the jacket silhouette and facial likeness from `@image1`, match the handheld Steadicam pacing of `@video1`, and align footsteps and ambient wind to `@audio1`."*
- Contract rule: whenever `reference_audios` is passed, pair it with at least one visual reference (`reference_images` or `reference_videos`).

### Recipe 3: Same-Endpoint Wardrobe Edit & Seamless Clip Extension
- **Edit (`task_type: "edit"`)**: Pass `reference_videos: [source_mp4]` + `prompt: "Replace the white linen shirt with matte olive suede while keeping the exact hand motion and studio lighting."`.
- **Extend (`task_type: "extend"`)**: Pass `reference_videos: [source_mp4]`, `duration: 10`, `aspect_ratio: "adaptive"` to seamlessly continue the final motion vector.

---

## Configuration

| Environment Variable | Default | Description |
| --- | --- | --- |
| `BEATAPI_API_KEY` | *(required for generation)* | Your BeatAPI Bearer key from [beatapi.io/dashboard/apikeys](https://beatapi.io/dashboard/apikeys). Read-only `happywan_pricing_and_specs` works without a key. |
| `BEATAPI_BASE_URL` | `https://api.beatapi.io` | BeatAPI gateway base URL. |
| `MCP_TRANSPORT` | `stdio` | Set to `http` (or pass `--http`) to run Streamable HTTP MCP at `/mcp`. |
| `PORT` | `8000` | HTTP port when running in Streamable HTTP mode. |

---

## Troubleshooting & HTTP Status Codes

| HTTP Status | Meaning | How to Fix |
| --- | --- | --- |
| `401 Unauthorized` | Missing or invalid `BEATAPI_API_KEY` | Generate or rotate your Bearer key at [beatapi.io/dashboard/apikeys](https://beatapi.io/dashboard/apikeys). |
| `402 Payment Required` | Insufficient funded USD balance | HappyWan requires a funded USD balance (signup welcome credits do not cover HappyWan). |
| `413 / 415` | File size limit or MIME mismatch | Keep images/audio ≤ 50 MB and videos ≤ 100 MB when uploading through `happywan_upload_file`. |
| `422 Unprocessable Entity` | Contract validation error | Ensure duration is 4–45s and any `reference_audios` is paired with at least one visual reference. |
| `429 Too Many Requests` | Short-term burst rate limit hit | Respect `Retry-After`; BeatAPI deduplicates retries safely via `Idempotency-Key`. |
| `status: "failed"` | Upstream render or safety rejection | Inspect `error.message`; BeatAPI refunds 100% of failed jobs automatically. |

## Frequently Asked Questions (FAQ)

### 1. Is HappyWan (Black Falcon) live on BeatAPI right now?
Yes. `happywan` is live in production on BeatAPI (`POST /v1/videos/tasks`) at **20% off Alibaba Cloud list rates** ($0.0353/s 480p, $0.0706/s 720p, $0.1412/s 1080p).

### 2. How many reference files can I pass in one HappyWan generation?
Up to **70 omni-modal files** in a single request: 50 images (`reference_images`), 10 videos (`reference_videos`), and 10 audio files (`reference_audios`), referenced inline as `@image1`, `@video1`, `@audio1`.

### 3. Does HappyWan support video editing and video extension on the same API?
Yes. Use `happywan_video_edit` (`task_type: "edit"`) to change wardrobe, props, lighting, or style while preserving motion, or `happywan_video_extend` (`task_type: "extend"`) to continue a clip by 4–45 new seconds.

### 4. Can I test this MCP server before adding a BeatAPI API key?
Yes. The server boots cleanly with no key configured (passing Glama and local MCP checks) and `happywan_pricing_and_specs` runs offline to estimate exact clip costs.

### 5. Do I get charged if a HappyWan task fails or is blocked by moderation?
No. BeatAPI automatically refunds 100% of failed or canceled jobs to your balance.

### 6. How does HappyWan relate to the Wan 3.0 lineup?
Alibaba's ATH lab united the Wan and HappyHorse lines into **HappyWan** (`happywan`) as its next-generation flagship video model. If you also need legacy `wan-3.0` / `wan-3.0-prime`, see [beatapi.io/wan-3-0-api](https://beatapi.io/wan-3-0-api) or browse all models at [beatapi.io/models](https://beatapi.io/models).

---

## Related BeatAPI Repositories

- **HappyWan Overview Guide:** [beatapi.io/blog/what-is-happywan](https://beatapi.io/blog/what-is-happywan)
- **HappyWan Pricing Breakdown (5 Locales):** [beatapi.io/blog/happywan-api-pricing](https://beatapi.io/blog/happywan-api-pricing)
- **HappyWan vs Seedance 2.5 Comparison:** [beatapi.io/blog/happywan-vs-seedance-2-5](https://beatapi.io/blog/happywan-vs-seedance-2-5)
- [BeatAPI/happywan-comfyui](https://github.com/BeatAPI/happywan-comfyui) — Zero-dependency ComfyUI custom nodes for HappyWan (Text/Image/Reference to Video, Video Edit & Extend).
- [BeatAPI/n8n-nodes-happywan](https://github.com/BeatAPI/n8n-nodes-happywan) — n8n community node for automating HappyWan video generation & task polling via BeatAPI.
- [BeatAPI/happywan-api](https://github.com/BeatAPI/happywan-api) — Python, Node.js, and cURL starter kit + zero-key cost estimator for HappyWan API.
- [BeatAPI/awesome-happywan-prompts](https://github.com/BeatAPI/awesome-happywan-prompts) — 200+ verified HappyWan & Black Falcon video examples and creator-published prompts.
- [BeatAPI/beatapi-cli](https://github.com/BeatAPI/beatapi-cli) — Official CLI and TypeScript SDK for BeatAPI.
- [BeatAPI/beatapi-skill](https://github.com/BeatAPI/beatapi-skill) — Official Agent Skill for routing models, data, and tools via BeatAPI.

## License

MIT — see [LICENSE](LICENSE).
