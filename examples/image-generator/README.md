# Image Generator

Ask Antispace to generate a single image with a local Stable Diffusion model. The action returns an `Image` hint, the requested dimensions and the seed when available. Reuse the seed with the same model, prompt and settings to try a variation.

## Run locally

Use Node 22.18+ and Bun. In `examples/image-generator`, run the following checks. Tests mock the WebUI API and need no model.

```sh
npm install --ignore-scripts
npm run check
npm test
npm run build
```

For a real request, start [AUTOMATIC1111 WebUI](https://github.com/AUTOMATIC1111/stable-diffusion-webui/wiki/API) with a checkpoint and `--api` on the same machine. Set `ANTISPACE_SD_PORT` to its loopback HTTP port. The example expects an API without authentication. Use a private, firewalled environment and keep both services inaccessible to other users. Anyone who can call the action can consume GPU time.

```sh
ANTISPACE_SD_PORT=7860 bun .anti/dist/index.js
```

The CLI uses placeholder app metadata without a local `.anti.json`. Look for `generate_image` in `GET /manifest` and send this JSON to `POST /actions` on port 6100.

```json
{
  "name": "generate_image",
  "params": { "prompt": "A lighthouse in the fog, watercolor", "shape": "portrait", "seed": 0 }
}
```

Choose square (512×512, default), portrait (512×768) or landscape (768×512). Omit the seed for a random one. A timeout after two minutes can leave work in the WebUI queue.

The client must support PNG, JPEG or WebP data URLs. The action asks WebUI to skip saving files. Treat the returned image and chat as private because the prompt can appear in the image metadata and alt text.
