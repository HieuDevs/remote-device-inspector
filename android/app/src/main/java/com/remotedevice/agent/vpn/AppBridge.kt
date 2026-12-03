package com.remotedevice.agent.vpn

import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

/**
 * File requests for an app's private folder (/data/data/<pkg>), which only that
 * app can read. An app in support mode long-polls InspectorBridge
 * (GET /fs/poll), runs the request on its own files and posts the reply back
 * (POST /fs/result). We pair replies with requests by id.
 *
 * The app counts as connected while it keeps polling; a poll waits at most
 * POLL_WAIT_S, so a gap longer than STALE_MS means support mode is off.
 */
object AppBridge {
    private const val POLL_WAIT_S = 20L
    private const val STALE_MS = 30_000L
    private const val REPLY_TIMEOUT_S = 30L

    private class Queued(val req: JSONObject, val at: Long)

    private val queue = LinkedBlockingQueue<Queued>()
    private val waiting = ConcurrentHashMap<String, (JSONObject) -> Unit>()
    private val timer = Executors.newSingleThreadScheduledExecutor { Thread(it, "app-bridge").apply { isDaemon = true } }

    @Volatile private var lastPoll = 0L
    /** bumped by bye(), so a poll that was already waiting does not mark the app connected again */
    @Volatile private var epoch = 0
    @Volatile var appName = ""
        private set

    val connected: Boolean get() = System.currentTimeMillis() - lastPoll < STALE_MS

    /** From the relay: hand the request to the app, reply when it answers (or fails). */
    fun request(req: JSONObject, reply: (JSONObject) -> Unit) {
        val id = req.optString("id")
        if (!connected) {
            reply(fail(id, "Support mode is off in the app. Ask the user to turn it on."))
            return
        }
        waiting[id] = reply
        queue.put(Queued(req, System.currentTimeMillis()))
        timer.schedule({
            waiting.remove(id)?.invoke(fail(id, "The app did not answer"))
        }, REPLY_TIMEOUT_S, TimeUnit.SECONDS)
    }

    /** From the app: wait for the next request. Requests nobody is waiting for any more are dropped,
     *  so an app that comes back never runs an old upload or delete. */
    fun poll(app: String): JSONObject? {
        val started = epoch
        lastPoll = System.currentTimeMillis()
        if (app.isNotEmpty()) appName = app.take(64)
        try {
            while (true) {
                val q = queue.poll(POLL_WAIT_S, TimeUnit.SECONDS) ?: return null
                if (epoch != started) return null
                val fresh = System.currentTimeMillis() - q.at < REPLY_TIMEOUT_S * 1000
                if (fresh && waiting.containsKey(q.req.optString("id"))) return q.req
            }
        } finally {
            if (epoch == started) lastPoll = System.currentTimeMillis()
        }
    }

    /** From the app: support mode was turned off. Fail what it was asked and stop counting it as connected. */
    fun bye() {
        epoch++
        lastPoll = 0
        queue.clear()
        for (id in waiting.keys.toList()) waiting.remove(id)?.invoke(fail(id, "Support mode was turned off in the app"))
    }

    /** From the app: the reply to one request. */
    fun result(body: String) {
        val res = try { JSONObject(body) } catch (_: Exception) { return }
        waiting.remove(res.optString("id"))?.invoke(res)
    }

    private fun fail(id: String, error: String) = JSONObject().put("id", id).put("ok", false).put("error", error)
}
