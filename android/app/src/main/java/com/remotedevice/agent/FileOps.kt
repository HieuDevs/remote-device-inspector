package com.remotedevice.agent

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Environment
import com.remotedevice.agent.vpn.AppBridge
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.RandomAccessFile
import java.util.Base64
import java.util.concurrent.Executors

/**
 * File operations the supporter runs from the dashboard (Files panel), on the
 * phone's shared storage. Requests arrive as Protocol.FS, replies go back as
 * Protocol.FSRES with the same id.
 *
 * Only works once the user granted files access ("All files access" on
 * Android 11+, storage permission before). Reading is allowed anywhere the app
 * can read; writing, renaming and deleting only under the storage home, and
 * never the home itself.
 *
 * Other apps' private folders (/data/data/<pkg>) are out of reach for any
 * non-root app: Android sandboxes them per app. An app that opts in (support
 * mode) serves its own folder through AppBridge; requests with src = "app"
 * go there.
 */
object FileOps {
    /** Largest chunk returned by one read (base64 grows it by a third). */
    private const val MAX_CHUNK = 1024 * 1024

    /** One worker: operations on the same file stay in order, the relay thread never blocks. */
    private val worker = Executors.newSingleThreadExecutor { Thread(it, "files") }

    val home: File get() = Environment.getExternalStorageDirectory()

    fun hasAccess(ctx: Context): Boolean =
        if (Build.VERSION.SDK_INT >= 30) {
            Environment.isExternalStorageManager()
        } else {
            ctx.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED
        }

    fun handle(ctx: Context, req: JSONObject, reply: (JSONObject) -> Unit) {
        // App data lives in the app's own sandbox: the app answers, we only relay.
        if (req.optString("src") == "app") return AppBridge.request(req, reply)
        worker.execute { local(ctx, req, reply) }
    }

    private fun local(ctx: Context, req: JSONObject, reply: (JSONObject) -> Unit) {
        val res = JSONObject()
        try {
            run(ctx, req, res)
            res.put("ok", true)
        } catch (e: Exception) {
            res.put("ok", false).put("error", e.message ?: e.javaClass.simpleName)
        }
        reply(res.put("id", req.optString("id")))
    }

    private fun run(ctx: Context, req: JSONObject, out: JSONObject) {
        val op = req.getString("op")
        if (op == "roots") {
            out.put("home", home.absolutePath).put("access", hasAccess(ctx))
            out.put("app", JSONObject().put("connected", AppBridge.connected).put("name", AppBridge.appName))
            return
        }
        if (!hasAccess(ctx)) {
            throw IOException("Files access is off on the phone. Ask the user to turn on \"Files\" in Remote Agent.")
        }
        val file = File(req.getString("path"))
        when (op) {
            "list" -> list(file, out)
            "read" -> read(file, req.optLong("offset"), req.optInt("len", MAX_CHUNK), out)
            "write" -> write(writable(file), req.optLong("offset"), req.getString("data"), out)
            "delete" -> {
                val f = writable(file)
                if (!f.exists()) throw IOException("Not found")
                if (!f.deleteRecursively()) throw IOException("Could not delete ${f.name}")
            }
            "mkdir" -> {
                val f = writable(file)
                if (f.exists()) throw IOException("${f.name} already exists")
                if (!f.mkdirs()) throw IOException("Could not create ${f.name}")
            }
            "rename" -> {
                val f = writable(file)
                val to = writable(File(req.getString("to")))
                if (!f.exists()) throw IOException("Not found")
                if (to.exists()) throw IOException("${to.name} already exists")
                if (!f.renameTo(to)) throw IOException("Could not rename ${f.name}")
            }
            else -> throw IOException("Unknown operation $op")
        }
    }

    private fun list(dir: File, out: JSONObject) {
        val items = dir.listFiles() ?: throw IOException(
            when {
                !dir.exists() -> "Not found"
                !dir.isDirectory -> "Not a folder"
                else -> "Permission denied"
            },
        )
        val entries = JSONArray()
        items.sortedWith(compareBy<File>({ !it.isDirectory }, { it.name.lowercase() })).forEach {
            entries.put(
                JSONObject()
                    .put("name", it.name)
                    .put("dir", it.isDirectory)
                    .put("size", if (it.isDirectory) 0 else it.length())
                    .put("mtime", it.lastModified()),
            )
        }
        out.put("path", dir.absolutePath).put("entries", entries)
    }

    private fun read(file: File, offset: Long, len: Int, out: JSONObject) {
        if (!file.isFile) throw IOException(if (file.exists()) "Not a file" else "Not found")
        RandomAccessFile(file, "r").use { raf ->
            val size = raf.length()
            val start = offset.coerceIn(0, size)
            val buf = ByteArray(minOf(len.coerceIn(0, MAX_CHUNK).toLong(), size - start).toInt())
            raf.seek(start)
            raf.readFully(buf)
            out.put("data", Base64.getEncoder().encodeToString(buf))
                .put("size", size)
                .put("eof", start + buf.size >= size)
        }
    }

    private fun write(file: File, offset: Long, data: String, out: JSONObject) {
        val bytes = Base64.getDecoder().decode(data)
        if (offset == 0L) {
            file.parentFile?.mkdirs()
            FileOutputStream(file).use { it.write(bytes) }
        } else {
            RandomAccessFile(file, "rw").use { raf ->
                raf.seek(offset)
                raf.write(bytes)
            }
        }
        out.put("size", file.length())
    }

    /** Changes stay inside the storage home, and the home itself is off limits. */
    private fun writable(file: File): File {
        val root = home.canonicalFile
        val f = file.canonicalFile
        if (!f.path.startsWith(root.path + File.separator)) {
            throw IOException("Changes are only allowed inside ${root.path}")
        }
        return f
    }
}
