# Security Policy

## Protecting Your BeatAPI API Key

- Never hardcode `BEATAPI_API_KEY` inside source files, workflow JSONs, or container images.
- Store keys in environment variables (`BEATAPI_API_KEY`), n8n encrypted credentials, or secret managers.
- Rotate compromised keys immediately at [beatapi.io/dashboard/api-keys](https://beatapi.io/dashboard/api-keys).

## Reporting a Vulnerability

If you discover a security vulnerability in **BeatAPI/happywan-mcp**, please email **security@beatapi.io** with reproduction steps rather than opening a public issue. We acknowledge reports within 48 hours.
