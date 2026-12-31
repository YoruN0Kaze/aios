import type { AntispaceAppFunctionDefinition } from "@antispace/sdk"

export const functions = {
  generate_image: {
    type: "function",
    function: {
      name: "generate_image",
      description: "Generate one image on the local Stable Diffusion server when the user asks for an image.",
      parameters: {
        type: "object",
        properties: {
          prompt: { type: "string", description: "Describe the subject, composition and style in up to 1200 characters." },
          shape: { type: "string", enum: ["square", "landscape", "portrait"], description: "Canvas shape. Defaults to square." },
          seed: { type: "number", description: "Optional integer from 0 to 4294967295. Omit for a random seed." },
        },
        required: ["prompt"],
      },
    },
  },
} satisfies Record<string, AntispaceAppFunctionDefinition>
