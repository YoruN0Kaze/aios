import assert from "node:assert/strict"
import test from "node:test"
import ICAL from "ical.js"
import { zoomCalendarEvent } from "./src/actions.ts"
import dispatch from "./src/ai/index.ts"
import manifest from "./src/manifest/index.ts"

const input = {
  title: "Design & QA, 東京 / A+B #2",
  zoom: "https://us02web.zoom.us/j/12345678901?pwd=demo%2Bvalue&from=calendar",
  start: "2028-03-01T00:15:00+09:00",
  end: "2028-03-01T01:00:00+09:00",
}

test("the two calendar options agree across a date boundary", async () => {
  const { response, uiHint } = await zoomCalendarEvent(input)
  assert.equal(response.saved, false)
  assert.ok(!JSON.stringify(response).includes("pwd"))
  const [google, file] = uiHint.children.map(child => child.props.href)
  const url = new URL(google)
  assert.equal(url.origin + url.pathname, "https://calendar.google.com/calendar/r/eventedit")
  assert.equal(url.searchParams.get("action"), "TEMPLATE")
  assert.equal(url.searchParams.get("text"), input.title)
  assert.equal(url.searchParams.get("location"), input.zoom)
  assert.equal(url.searchParams.get("dates"), "20280229T151500Z/20280229T160000Z")

  const data = await fetch(file)
  assert.match(data.headers.get("content-type"), /^text\/calendar/)
  const calendar = new ICAL.Component(ICAL.parse(await data.text()))
  const [item] = calendar.getAllSubcomponents("vevent")
  const event = new ICAL.Event(item)
  assert.ok(event.uid && item.hasProperty("dtstamp"))
  assert.equal(event.summary, input.title)
  assert.equal(event.location, input.zoom)
  assert.equal(event.startDate.toString(), "2028-02-29T15:15:00Z")
  assert.equal(event.endDate.toString(), "2028-02-29T16:00:00Z")
})

test("fold long Unicode titles without splitting characters or changing global settings", async () => {
  const title = "演示 / 评审 🗓️, zoom; " + "测试例会".repeat(16)
  const previous = ICAL.foldLength
  const { uiHint } = await zoomCalendarEvent({ ...input, title })
  assert.equal(ICAL.foldLength, previous)
  const file = await fetch(uiHint.children[1].props.href)
  const data = await file.text()
  assert.ok(data.split("\r\n").every(line => Buffer.byteLength(line) <= 75))
  const parsed = new ICAL.Component(ICAL.parse(data))
  assert.equal(new ICAL.Event(parsed.getFirstSubcomponent("vevent")).summary, title)
})

test("personal room and repeated hour at the end of daylight saving", async () => {
  const { uiHint } = await zoomCalendarEvent({
    ...input, zoom: "https://zoom.us/my/example.room",
    start: "2027-11-07T01:30-04:00", end: "2027-11-07T01:30-05:00",
  })
  const url = new URL(uiHint.children[0].props.href)
  assert.equal(url.searchParams.get("dates"), "20271107T053000Z/20271107T063000Z")
})

test("invalid inputs give no links and do not echo the meeting details", async () => {
  for (const change of [
    { title: "  " }, { title: "\ud800" }, { title: "Test\nLOCATION:other" },
    { zoom: "https://zoom.us.example.org/j/123456789" },
    { zoom: "https://example.org@zoom.us/j/123456789" },
    { zoom: "http://zoom.us/j/123456789" }, { zoom: "https://zoom.us/" },
    { start: "2028-02-30T12:00:00Z" }, { start: "2028-02-28T12:00" },
    { end: input.start }, { end: "2028-02-29T15:14:59Z" },
  ]) {
    const result = await zoomCalendarEvent({ ...input, ...change })
    assert.ok(result.response.error)
    assert.ok(!result.uiHint && !JSON.stringify(result).includes("pwd"))
  }
})

test("legacy manifest and dispatcher accept object and JSON parameters", async () => {
  const name = manifest.functions.zoom_calendar_event.function.name
  for (const parameters of [input, JSON.stringify(input)]) {
    assert.equal((await dispatch({ name, parameters })).uiHint.children.length, 2)
  }
  assert.ok((await dispatch({ name, parameters: "{" })).error)
  assert.ok((await dispatch({ name: "other", parameters: input })).error)
})
