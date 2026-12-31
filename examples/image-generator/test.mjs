import assert from "node:assert/strict"
import { afterEach, test } from "node:test"
import { generateImage } from "./src/actions.ts"
import aiActions from "./src/ai/index.ts"
import manifest from "./src/manifest/index.ts"

const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNQmnbyPwAE4AKBBrcAAwAAAABJRU5ErkJggg=="
const prompt = "水彩画 — lighthouse in fog"
const oldPort = process.env.ANTISPACE_SD_PORT
afterEach(() => {
  if (oldPort === undefined) delete process.env.ANTISPACE_SD_PORT
  else process.env.ANTISPACE_SD_PORT = oldPort
})

test("one local generation, preserving a zero seed and ignoring caller-supplied URLs", async t => {
  process.env.ANTISPACE_SD_PORT = "7860"
  const post = t.mock.method(globalThis, "fetch", async () => Response.json({ images: [png], info: '{"seed":0}' }))
  const output = await generateImage({ prompt: "  " + prompt + " ", seed: 0, shape: "landscape", url: "https://invalid.example" })
  assert.equal(post.mock.callCount(), 1)
  const [url, request] = post.mock.calls[0].arguments
  assert.equal(url, "http://127.0.0.1:7860/sdapi/v1/txt2img")
  assert.equal(request.method, "POST")
  assert.equal(request.redirect, "error")
  assert.deepEqual(JSON.parse(request.body), {
    prompt, width: 768, height: 512, seed: 0, steps: 20,
    n_iter: 1, batch_size: 1, send_images: true, save_images: false,
  })
  assert.deepEqual(output.response, { width: 768, height: 512, seed: 0 })
  assert.equal(output.uiHint.type, "Image")
  assert.equal(output.uiHint.props.alt, prompt)
  assert.equal(output.uiHint.props.src, "data:image/png;base64," + png)
})

test("legacy dispatcher accepts both parameter forms and returns the actual random seed", async t => {
  process.env.ANTISPACE_SD_PORT = "7861"
  const post = t.mock.method(globalThis, "fetch", async () => Response.json({ images: [png], info: '{"seed":42}' }))
  const name = manifest.functions.generate_image.function.name
  for (const parameters of [{ prompt }, JSON.stringify({ prompt })]) {
    const output = await aiActions({ name, parameters })
    assert.deepEqual(output.response, { width: 512, height: 512, seed: 42 })
  }
  assert.equal(JSON.parse(post.mock.calls[0].arguments[1].body).seed, -1)
  assert.ok((await aiActions({ name, parameters: "{" })).error)
  assert.ok((await aiActions({ name: "other", parameters: {} })).error)
  assert.equal(post.mock.callCount(), 2)
})

test("invalid input or an unconfigured server makes no requests", async t => {
  const post = t.mock.method(globalThis, "fetch", async () => new Response())
  for (const port of ["", "0", "65536", "7860@other.example", "8/path"]) {
    process.env.ANTISPACE_SD_PORT = port
    assert.ok((await generateImage({ prompt })).error)
  }
  process.env.ANTISPACE_SD_PORT = "7860"
  for (const change of [{ prompt: " " }, { prompt: "x".repeat(1201) }, { prompt: 2 }, { shape: "constructor" },
    { shape: ["portrait"] }, { seed: "1" }, { seed: -1 }, { seed: 1.5 }, { seed: 2 ** 32 }]) {
    assert.ok((await generateImage({ prompt, ...change })).error)
  }
  assert.equal(post.mock.callCount(), 0)
})

test("never return server diagnostics or unrecognized image data", async t => {
  process.env.ANTISPACE_SD_PORT = "7860"
  const post = t.mock.method(globalThis, "fetch", async () => { throw Error("private detail") })
  for (const reply of [new Response("private detail", { status: 500 }), new Response("not JSON"),
    Response.json({ images: [] }), Response.json({ images: [png, png] }),
    Response.json({ images: [png + "!"] }), Response.json({ images: [png.slice(0, -8)] }),
    Response.json({ images: [btoa("<svg>private detail</svg>")] })]) {
    post.mock.mockImplementationOnce(async () => reply)
    const result = await generateImage({ prompt })
    assert.ok(result.error)
    assert.doesNotMatch(result.error, /private detail/)
    assert.equal(result.uiHint, undefined)
  }
  assert.doesNotMatch((await generateImage({ prompt })).error, /private detail/)
})

test("a timeout reports the queue risk without retrying", async t => {
  process.env.ANTISPACE_SD_PORT = "7860"
  t.mock.method(AbortSignal, "timeout", () => AbortSignal.abort())
  const post = t.mock.method(globalThis, "fetch", async (_, { signal }) => signal.throwIfAborted())
  assert.match((await generateImage({ prompt })).error, /timed out/i)
  assert.equal(post.mock.callCount(), 1)
})
