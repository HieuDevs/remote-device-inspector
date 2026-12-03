# remote-device-inspector development shortcuts
#
#   web/     React + TypeScript dashboard (Vite)      -> web/dist
#   server/  Relay in TypeScript (Node, ws)            -> server/dist, serves web/dist
#   android/ Agent app (Gradle)

ADB ?= adb
PKG := com.remotedevice.agent
APK := android/app/build/outputs/apk/debug/app-debug.apk

HTTP_PORT ?= 8080
DEVICE_PORT ?= 7000
export HTTP_PORT DEVICE_PORT

.DEFAULT_GOAL := help
.PHONY: help dev server \
        apk reinstall reverse run logcat tunnel

help:
	@echo "Web + relay"
	@echo "  make server     - Build and run: http://localhost:$(HTTP_PORT)"
	@echo "  make dev        - Develop with auto-reload: http://localhost:5173"
	@echo ""
	@echo "Android agent"
	@echo "  make apk        - Build debug APK"
	@echo "  make reinstall  - Rebuild and reinstall APK on the connected device"
	@echo "  make run        - Reinstall and launch the agent app"
	@echo "  make reverse    - adb reverse tcp:$(DEVICE_PORT) (device -> relay over USB)"
	@echo "  make logcat     - Stream agent logs"
	@echo ""
	@echo "Expose the relay over HTTPS"
	@echo "  make tunnel     - Pinggy (SSH over :443, passes corporate firewalls; free tunnel lasts 60 min)"

# --- web + relay -------------------------------------------------------------

node_modules: package.json bun.lock server/package.json web/package.json
	bun install
	@touch node_modules

server: node_modules
	bun run build
	bun run start

dev: node_modules
	bun run dev

# --- android agent -----------------------------------------------------------

apk:
	cd android && ./gradlew clean :app:assembleDebug
	@echo "\nAPK generated at: $(APK)"

reinstall: reverse apk
	$(ADB) install -r $(APK)

# Forward the device port from the phone to this machine
reverse:
	-$(ADB) reverse tcp:$(DEVICE_PORT) tcp:$(DEVICE_PORT)

run: reinstall
	$(ADB) shell am start -n $(PKG)/.MainActivity

logcat:
	$(ADB) logcat -s ControlService ScreenShareService CaptureVpn InspectorBridge

# --- tunnels (cover both the WebSocket and the dashboard) --------------------

# Pinggy over SSH on port 443. Free tunnels expire after 60 min and get a new
# domain each run.
tunnel:
	ssh -p 443 -o StrictHostKeyChecking=accept-new -o ServerAliveInterval=30 \
		-R0:localhost:$(HTTP_PORT) qr@a.pinggy.io
