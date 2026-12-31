import type { IntegrationResponse } from "@antispace/sdk"
import { Buffer } from "node:buffer"

const sizes = { square: [512, 512], landscape: [768, 512], portrait: [512, 768] }
type Params = { prompt: string; shape?: keyof typeof sizes; seed?: number }

// WebUI returns raw base64 in the server's configured sample format.
function imageSource(data: unknown) {
  if (typeof data !== "string" || data.length > 8 * 1024 * 1024) return
  const bytes = Buffer.from(data, "base64")
  if (bytes.length < 16 || bytes.toString("base64") !== data) return
  // Reject truncated payloads before passing them to the client for decoding.
  if (bytes.toString("hex", 0, 8) === "89504e470d0a1a0a" &&
      bytes.toString("hex", bytes.length - 12) === "0000000049454e44ae426082") {
    return "data:image/png;base64," + data
  }
  if (bytes.toString("hex", 0, 3) === "ffd8ff" && bytes.readUInt16BE(bytes.length - 2) === 0xffd9) {
    return "data:image/jpeg;base64," + data
  }
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP" &&
      bytes.readUInt32LE(4) === bytes.length - 8) {
    return "data:image/webp;base64," + data
  }
}

function validSeed(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
}

export async function generateImage(params: Params): Promise<IntegrationResponse> {
  const prompt = typeof params?.prompt === "string" ? params.prompt.trim() : ""
  if (!prompt || prompt.length > 1200) return { error: "Provide a prompt of 1 to 1200 characters." }
  const { shape = "square", seed } = params
  if (typeof shape !== "string" || !Object.hasOwn(sizes, shape)) return { error: "Choose square, landscape or portrait." }
  if (seed !== undefined && !validSeed(seed)) return { error: "Use an integer seed from 0 to 4294967295." }

  const port = process.env.ANTISPACE_SD_PORT
  if (!port || !/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) {
    return { error: "Set ANTISPACE_SD_PORT to the local WebUI API port before starting Antispace." }
  }
  const [width, height] = sizes[shape]
  const signal = AbortSignal.timeout(120_000)
  try {
    const res = await fetch(`http://127.0.0.1:${port}/sdapi/v1/txt2img`, {
      method: "POST", redirect: "error", signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt, width, height, seed: seed ?? -1, steps: 20,
        n_iter: 1, batch_size: 1, send_images: true, save_images: false,
      }),
    })
    if (!res.ok) return { error: `WebUI returned HTTP ${res.status}. Check the local server.` }
    const result = await res.json()
    const src = Array.isArray(result?.images) && result.images.length === 1 && imageSource(result.images[0])
    if (!src) return { error: "Expected one base64 PNG, JPEG or WebP image from WebUI." }

    let usedSeed = seed
    // WebUI serializes generation metadata as a JSON string. Keep the image if it's missing.
    if (typeof result.info === "string") {
      try {
        const reported = JSON.parse(result.info)?.seed
        if (validSeed(reported)) usedSeed = reported
      } catch { /* optional metadata */ }
    }
    return {
      response: { width, height, seed: usedSeed },
      uiHint: { type: "Image", props: { src, alt: prompt, fit: "contain" } },
    }
  } catch {
    return { error: signal.aborted ? "WebUI timed out. Check its queue before retrying." : "Check that local WebUI is running with --api." }
  }
}
