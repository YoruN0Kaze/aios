import { generateImage } from "../actions.ts"

// Older Antispace clients dispatch through /ai/actions.
export default async function aiActions({ name, parameters }: { name: string; parameters: unknown }) {
  if (name !== "generate_image") return { error: "Unknown action" }
  if (typeof parameters === "string") {
    try {
      parameters = JSON.parse(parameters)
    } catch {
      return { error: "Invalid parameters" }
    }
  }
  return generateImage(parameters as Parameters<typeof generateImage>[0])
}
