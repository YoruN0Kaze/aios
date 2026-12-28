import type { IntegrationResponse } from "@antispace/sdk"
import ICAL from "ical.js"

function instant(value: unknown) {
  if (typeof value !== "string") return
  const [day, time, extra] = value.split("T")
  if (extra !== undefined || !/^[1-9]\d{3}-\d\d-\d\d$/.test(day)) return
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.test(time)) return
  // Date.parse silently rolls nonexistent days over into the following month.
  const date = new Date(value)
  if (Number.isFinite(date.getTime()) && new Date(day).toISOString().startsWith(day)) return date
}

function zoomLink(value: unknown) {
  if (typeof value !== "string" || /[\s\\]/.test(value) || !URL.canParse(value)) return
  const url = new URL(value)
  if (url.protocol !== "https:" || url.username || url.password || url.port) return
  if (!/(^|\.)zoom\.us$/.test(url.hostname)) return
  if (/^\/(j\/\d{9,11}|my\/[a-z][a-z0-9.]{4,39})\/?$/i.test(url.pathname)) return url.href
}

function calendarFile(calendar: InstanceType<typeof ICAL.Component>) {
  // ical.js adds the leading space on continuation lines after counting octets.
  const previous = ICAL.foldLength
  try {
    ICAL.foldLength = 74
    return "data:text/calendar;charset=utf-8," + encodeURIComponent(calendar.toString() + "\r\n")
  } finally {
    ICAL.foldLength = previous
  }
}

type Params = { title?: string; zoom?: string; start?: string; end?: string }

export async function zoomCalendarEvent(params: Params): Promise<IntegrationResponse> {
  const title = typeof params?.title === "string" ? params.title.trim() : ""
  const zoom = zoomLink(params?.zoom)
  const start = instant(params?.start)
  const end = instant(params?.end)
  if (!title || /[\x00-\x1f\x7f\ud800-\udfff]/u.test(title)) return { response: { error: "Provide a single-line title." } }
  if (!zoom) return { response: { error: "Provide an HTTPS zoom.us meeting or personal link." } }
  if (!start || !end || end <= start) {
    return { response: { error: "Use an explicit offset or Z for both times, with end after start." } }
  }

  const event = new ICAL.Event()
  event.uid = crypto.randomUUID()
  event.component.updatePropertyWithValue("dtstamp", ICAL.Time.fromJSDate(new Date(), true))
  event.summary = title
  event.location = zoom
  event.startDate = ICAL.Time.fromJSDate(start, true)
  event.endDate = ICAL.Time.fromJSDate(end, true)
  const calendar = new ICAL.Component("vcalendar")
  calendar.addPropertyWithValue("version", "2.0")
  calendar.addPropertyWithValue("prodid", "-//Antispace//Zoom Calendar//EN")
  calendar.addSubcomponent(event.component)

  const google = new URL("https://calendar.google.com/calendar/r/eventedit")
  google.search = new URLSearchParams({
    action: "TEMPLATE", text: title, location: zoom,
    dates: [event.startDate, event.endDate].map(time => time.toICALString()).join("/"),
  }).toString()

  // Keep the join URL (which may include a passcode) in the user's links.
  return {
    response: { saved: false, message: "Save the draft in Google Calendar or import the iCalendar event once." },
    uiHint: {
      type: "Column",
      children: [
        { type: "Link", props: { text: "Review in Google Calendar", href: google.href } },
        { type: "Link", props: { text: "Open iCalendar event", href: calendarFile(calendar) } },
      ],
    },
  }
}
