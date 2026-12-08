# HappyWan API MCP Server (by BeatAPI)

> **Call Alibaba's HappyWan (`happywan`, #1 on Higgsfield Arena as Black Falcon) directly from Claude Desktop, Claude Code, Cursor, Windsurf, Cline, or any MCP client** — **4–45s 1080p AI video**, **up to 70 omni-modal reference files**, **native synchronized audio**, and **same-endpoint video edit & extend** at **20% off Alibaba Cloud list rates** (from **$0.0353/sec**).

[![Powered by BeatAPI](https://img.shields.io/badge/Powered%20by-BeatAPI-1258ff?style=flat-square)](https://beatapi.io/happywan-api)
[![MCP Compatible](https://img.shields.io/badge/MCP-1.0%20Compatible-22c55e?style=flat-square)](https://modelcontextprotocol.io)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

- **HappyWan API Page & Playground:** [beatapi.io/happywan-api](https://beatapi.io/happywan-api)
- **150+ Real HappyWan Prompts & 45s Examples:** [beatapi.io/happywan-prompts](https://beatapi.io/happywan-prompts) · [BeatAPI/awesome-happywan-prompts](https://github.com/BeatAPI/awesome-happywan-prompts)
- **Get a BeatAPI API Key:** [beatapi.io/dashboard/api-keys](https://beatapi.io/dashboard/api-keys)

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

Get your API key at [beatapi.io/dashboard/api-keys](https://beatapi.io/dashboard/api-keys). HappyWan requires a funded USD balance (signup welcome credits do not cover HappyWan).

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
docker run --rm -p 8000:8000 -e MCP_TRANSPORT=http -e BEATAPI_API_KEY="$BEATAPI_API_KEY" beatapi-happywan-mcp
```

---

## Example Agent Prompts

Once connected to Claude or Cursor, simply ask in plain English:

- *"Estimate the cost of a 15-second 1080p HappyWan video on BeatAPI."*
- *"Generate an 8-second 720p HappyWan video of a peregrine falcon diving through a sunlit spice market with native wind and market sound."*
- *"Upload `./hero-character.png` with `happywan_upload_file`, then generate a 12-second 1080p HappyWan clip keeping `@image1` consistent across three shots."*
- *"Edit `https://.../source.mp4` using `happywan_video_edit` to change the jacket to matte black leather under golden-hour lighting."*

---

## Configuration

| Environment Variable | Default | Description |
| --- | --- | --- |
| `BEATAPI_API_KEY` | *(required for generation)* | Your BeatAPI Bearer key from [beatapi.io/dashboard/api-keys](https://beatapi.io/dashboard/api-keys). Read-only `happywan_pricing_and_specs` works without a key. |
| `BEATAPI_BASE_URL` | `https://api.beatapi.io` | BeatAPI gateway base URL. |
| `MCP_TRANSPORT` | `stdio` | Set to `http` (or pass `--http`) to run Streamable HTTP MCP at `/mcp`. |
| `PORT` | `8000` | HTTP port when running in Streamable HTTP mode. |

---

## Related BeatAPI Repositories

- [BeatAPI/happywan-comfyui](https://github.com/BeatAPI/happywan-comfyui) — Zero-dependency ComfyUI custom nodes for HappyWan (Text/Image/Reference to Video, Video Edit & Extend).
- [BeatAPI/n8n-nodes-happywan](https://github.com/BeatAPI/n8n-nodes-happywan) — n8n community node for automating HappyWan video generation & task polling via BeatAPI.
- [BeatAPI/happywan-api](https://github.com/BeatAPI/happywan-api) — Python, Node.js, and cURL starter kit + zero-key cost estimator for HappyWan API.
- [BeatAPI/awesome-happywan-prompts](https://github.com/BeatAPI/awesome-happywan-prompts) — 150+ verified HappyWan & Black Falcon video examples and creator-published prompts.
- [BeatAPI/beatapi-cli](https://github.com/BeatAPI/beatapi-cli) — Official CLI and TypeScript SDK for BeatAPI.
- [BeatAPI/beatapi-skill](https://github.com/BeatAPI/beatapi-skill) — Official Agent Skill for routing models, data, and tools via BeatAPI.

## License

MIT — see [LICENSE](LICENSE).
