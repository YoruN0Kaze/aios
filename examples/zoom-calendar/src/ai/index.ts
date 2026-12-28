import { zoomCalendarEvent } from "../actions.ts"

// The CLI used by the older examples calls a single dispatcher.
export default async function aiActions({ name, parameters }: { name: string; parameters: unknown }) {
  if (name !== "zoom_calendar_event") return { error: "Unknown action" }
  if (typeof parameters === "string") {
    try {
      parameters = JSON.parse(parameters)
    } catch {
      return { error: "Invalid parameters" }
    }
  }
  return zoomCalendarEvent(parameters as Parameters<typeof zoomCalendarEvent>[0])
}
