---
name: ai-media-generator
description: Generate website media assets and auto-deploy. It creates images via OpenAI and publishes local videos to frontend static paths. Use when the user asks for hero images, product visuals, case videos, or one-command media generation + deployment.
---

# AI Media Generator

## Purpose

Generate website-ready media into frontend static assets, then optionally deploy automatically.

## Files

- `main.ts`: `AIMediaGenerator` implementation.
- `deploy.ts`: image generation + video publish + auto deployment entrypoint.

## Required Environment Variables

- `OPENAI_API_KEY`: OpenAI API key (required).

## Optional Environment Variables

- `AUTO_DEPLOY`: `true` by default. Set to `false` to skip deployment.
- `DEPLOY_COMMAND`: deployment command, default is `npm run deploy`.
- `FRONTEND_IMAGE_DIR`: image output directory for frontend static files. Default `./public/images/generated`.
- `FRONTEND_IMAGE_URL_PREFIX`: URL prefix used by frontend. Default `/images/generated`.
- `FRONTEND_IMAGE_MANIFEST`: JSON manifest file path for frontend consumption. Default `./public/data/generated-images.json`.
- `FRONTEND_VIDEO_DIR`: frontend video output directory. Default `./public/videos/generated`.
- `FRONTEND_VIDEO_URL_PREFIX`: frontend video URL prefix. Default `/videos/generated`.
- `VIDEO_SOURCE_DIR`: local source video directory. Default `./media/videos`.
- `FRONTEND_MEDIA_MANIFEST`: combined media manifest path. Default `./public/data/generated-media.json`.

## Run

Use a TypeScript runner (example: `tsx`):

```bash
npx tsx .cursor/skills/ai-media-generator/deploy.ts
```

## Behavior

1. Generate configured images sequentially.
2. Stop immediately if one image fails.
3. Publish local videos from `VIDEO_SOURCE_DIR` to frontend static directory.
4. Write image-only and combined media manifests.
5. Run deployment command when generation succeeds (unless `AUTO_DEPLOY=false`).

## Video Source Naming

Put source files in `media/videos`:

- `brand-story.mp4`
- `case-showcase.mp4`
- `construction-demo.mp4`
