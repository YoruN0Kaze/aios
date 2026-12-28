import type { AntispaceAppFunctionDefinition } from "@antispace/sdk"

export const functions = {
  zoom_calendar_event: {
    type: "function",
    function: {
      name: "zoom_calendar_event",
      description: "Prepare a calendar event for an existing Zoom link. Ask for missing details. The user must save or import it.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Event title" },
          zoom: { type: "string", description: "User-provided HTTPS Zoom join or personal room link" },
          start: { type: "string", description: "Start with UTC offset, e.g. 2027-01-10T09:00:00+09:00" },
          end: { type: "string", description: "End with UTC offset, e.g. 2027-01-10T10:00:00+09:00" },
        },
        required: ["title", "zoom", "start", "end"],
      },
    },
  },
} satisfies Record<string, AntispaceAppFunctionDefinition>
