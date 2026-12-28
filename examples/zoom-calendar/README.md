# Zoom Calendar

Ask Antispace to put an existing Zoom meeting on your calendar. Supply the title, the join link and both times with an explicit UTC offset. The action prepares two alternatives. Pick one to avoid duplicates.

- Open the Google Calendar draft, check the account and local time, then save.
- Open the iCalendar event and import it in a calendar client. This needs a client that allows `data:text/calendar` links.

The action runs locally without a Zoom or Google API key. It does not book a Zoom room, send invitations or write to an account. Treat both links as private. They include the meeting URL and its embedded passcode, if present. Opening the Google draft shares those details with Google.

## Try it

Use Node 22.18+ and Bun. Run these commands in `examples/zoom-calendar`.

```sh
npm install --ignore-scripts
npm run check
npm test
npm run build
bun .anti/dist/index.js
```

The CLI uses placeholder app metadata without a local `.anti.json`. Look for `zoom_calendar_event` in `GET /manifest`. Send this sample to `POST /actions` on the local server. The older examples use `POST /ai/actions`.

```json
{
  "name": "zoom_calendar_event",
  "parameters": {
    "title": "Design review",
    "zoom": "https://zoom.us/j/12345678901",
    "start": "2028-03-01T00:15:00+09:00",
    "end": "2028-03-01T01:00:00+09:00"
  }
}
```

Both options in `uiHint` should show February 29, 2028, 15:15–16:00 in UTC, with the Zoom URL in the location. The action supports individual `zoom.us/j/…` and `zoom.us/my/…` links, including regional subdomains.
