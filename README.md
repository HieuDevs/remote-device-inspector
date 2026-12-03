# Device Inspector

**English** · [Tiếng Việt](README.vi.md)

See every API call your mobile app makes, and control an Android phone from your browser. Self-hosted, no root, no CA certificate.

![API inspector](docs/media/api-demo.gif)

## Why

- **Debug APIs without guesswork.** Full headers and bodies, HTTPS included, never truncated. JSON, SSE, images, PDF, WebSocket frames: each shown the right way.
- **Help users on their own phone.** They read you a 9-digit code; you see their screen, tap, type and browse files. They can stop at any time.
- **Works anywhere.** Phone and browser both dial out to the relay, so no public IP is needed. Works over USB, Wi-Fi or an HTTPS tunnel.
- **Five-minute setup.** One interceptor in your app (Flutter, Android, iOS, React Native) or none at all with the HTTP proxy.

![Android remote control](docs/media/device-demo.gif)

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
