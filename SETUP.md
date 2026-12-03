# SETUP.md — instructions for a coding agent

You are setting up **Device Inspector** on the user's machine. Work through the steps in order, run the commands yourself, and verify each step before moving on. Only stop to ask the user for what is listed under **Ask the user**.

## 0. Ask the user (once, up front)

1. **What to set up**: `relay` (API inspector only), `relay + android` (also remote control of a phone), or `+ tunnel` (reach the relay from outside the LAN).
2. If `android`: is the phone **plugged in by USB** (or an emulator), or on the **same Wi-Fi**?

Default if the user doesn't care: `relay`.

## 1. Prerequisites

Check, and install what is missing (macOS: Homebrew; Linux: the distro's package manager):

| Tool | Check | Needed for |
| :--- | :--- | :--- |
| Bun ≥ 1.4 | `bun --version` | install / build (`curl -fsSL https://bun.sh/install \| bash`) |
| Node.js ≥ 20.19 | `node --version` | running the relay |
| JDK 17 | `java -version` | android only |
| Android SDK (platform 35) | `$ANDROID_HOME` set, or `sdk.dir` in `android/local.properties` | android only |
| adb | `adb version` | android only |

If `bun install` fails with `SELF_SIGNED_CERT_IN_CHAIN` (corporate TLS proxy), on macOS run
`security find-certificate -a -p /Library/Keychains/System.keychain /System/Library/Keychains/SystemRootCertificates.keychain > ~/ca.pem`
and retry with `NODE_EXTRA_CA_CERTS=~/ca.pem`.

## 2. Relay + dashboard

```bash
bun install
bun run build
HTTP_PORT=8080 DEVICE_PORT=7000 bun run start     # long-running: start it in the background
```

If 8080 or 7000 is taken, pick free ports and use them everywhere below.

**Verify** (all three must pass):

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/          # 200
curl -s http://127.0.0.1:8080/api/info                                     # JSON with primaryIp
curl -s -X POST http://127.0.0.1:8080/ingest -H 'Content-Type: application/json' \
  -d '{"url":"https://api.example.com/v1/ping","method":"GET","status":200,"respBody":"{\"ok\":true}","ms":42}'
                                                                           # {"ok":true,"count":1}
```

Tell the user to open **http://localhost:8080 → API**: the test row is there.

## 3. Android agent (only if asked)

```bash
cd android && ./gradlew :app:assembleDebug && cd ..
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

- **USB / emulator**: `adb devices` must list the device. Then `make run` (adb reverse :7000, install, launch). Relay server value on the phone: `127.0.0.1:7000`.
- **Wi-Fi**: `adb install -r` the APK (or send it to the user). Relay server value: `<primaryIp from /api/info>:7000`.

The rest happens on the phone and needs the user. Tell them to:

1. Enter the relay server value in **Remote Agent**.
2. Turn on **Remote control** (Accessibility service). Without it the session is view-only.
3. Tap **Start sharing** and accept the screen-capture and VPN prompts.
4. Type the 9-digit code shown on the phone into the dashboard under **Device**.

**Verify**: the relay log prints `device <model> online, code <code>`.

## 4. Tunnel (only if asked)

```bash
make tunnel        # long-running SSH to Pinggy: run in the background and read its output
```

Give the user the `https://xxxx.free.pinggy.net` URL it prints. Dashboard = that URL. Phone relay value = the bare domain (the agent switches to `wss://<domain>/device`). Free tunnels last 60 minutes and get a new domain each time. Warn the user that everything on the relay is then public (no auth besides the session code).

## 5. Report

Finish with: what is running (ports, background processes and how to stop them), the dashboard URL, the phone relay value (if android), and anything the user still has to do by hand.

## Notes

- Development with hot reload: `make dev` → http://localhost:5173 (the relay on :8080 keeps serving the last build).
- Getting real app traffic in (interceptor snippets, HTTP proxy, ingest fields): see [docs/reference.md](docs/reference.md).
- Do not commit `android/local.properties`, `node_modules/` or `dist/`.
