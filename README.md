# Device Inspector

**English** · [Tiếng Việt](README.vi.md)

See every API call your mobile app makes, and control an Android phone from your browser. Self-hosted, no root, no CA certificate.

## Why

- **Debug APIs without guesswork.** See every request your app makes, HTTPS included.
- **Support users remotely.** See and control their Android phone from your browser, wherever they are.
- **No infrastructure.** Phone and browser both dial out to the relay. No public IP, no VPN, no root.

## API inspector

![API inspector](docs/media/api-demo.gif)

- Full headers and bodies, never truncated. JSON, SSE, NDJSON, images, PDF, media and WebSocket frames each get the right viewer.
- Filter (`status:5xx`, `ms:>500`, `host:api`), search inside bodies, resend or edit a request, copy as cURL, export HAR.
- One interceptor in your app (Flutter, Android, iOS, React Native), or no code at all with the HTTP proxy.

## Remote control

![Android remote control](docs/media/device-demo.gif)

- **Live screen** in the browser (hardware H.264), with tap, swipe, scroll, typing and Back / Home / Recents / Lock.
- **The phone's network traffic** right next to the screen.
- **Files**: browse, preview, download, upload, rename and delete in the phone's storage.
- **From anywhere**: the user installs Remote Agent, taps **Start sharing** and reads you a 9-digit code. Over the internet, run `make tunnel` and give the user the domain.
- **The user stays in control**: sharing stops from the notification at any time. Without the Accessibility permission the session is view-only.

| On the phone | In your browser |
| :---: | :---: |
| <img src="docs/media/phone-agent.png" alt="Remote Agent app" width="240"> | <img src="docs/media/device-files.png" alt="Phone screen and files in the dashboard" width="600"> |

## Quick start

With a coding agent (Claude Code, Codex, Cursor…), open it in the repo and send:

```
Read SETUP.md and set up this project for me.
```

Or by hand. You need [Bun](https://bun.com) ≥ 1.4 and Node ≥ 20.19.

```bash
make server        # → http://localhost:8080
```

| To | Do |
| :--- | :--- |
| Inspect your app's API | Open **API** and follow the built-in guide (copy the interceptor, click **Send test**). |
| Control an Android phone | `make run` (USB) or install `make apk`. On the phone: turn on **Remote control**, tap **Start sharing**, then enter the code under **Device**. Needs JDK 17 + Android SDK. |
| Reach it from outside | `make tunnel`, then use the printed HTTPS domain. |

## Docs

- [docs/reference.md](docs/reference.md): ingest API, dashboard tips, relay and device protocol, limits, troubleshooting.
- [SETUP.md](SETUP.md): step-by-step setup.

> **Security:** this is a dev tool with no login. Anyone who can reach the relay can read the captured traffic. Run it on a trusted network.
