package com.speculum.reader

import android.app.AlertDialog
import android.Manifest
import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.view.ActionMode
import android.view.WindowManager
import android.widget.FrameLayout
import android.webkit.JavascriptInterface
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.io.File

class MainActivity : AppCompatActivity() {

    private lateinit var root: FrameLayout
    private lateinit var web: WebView
    private var pendingPickId: String? = null
    private var pendingSave: Pair<String, String>? = null
    private var isImmersive = false
    private var lastBarTop = 0
    private var lastBarBottom = 0
    private var lastImeBottom = 0

    private val openDoc = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val id = pendingPickId ?: ""
        pendingPickId = null
        val uri = res.data?.data
        if (uri == null) { deliverPick(id, null, null, "已取消"); return@registerForActivityResult }
        try {
            val name = displayName(uri)
            val text = contentResolver.openInputStream(uri)!!.bufferedReader(Charsets.UTF_8).use { it.readText() }
            deliverPick(id, name, text, null)
        } catch (e: Exception) {
            deliverPick(id, null, null, e.message ?: "读取失败")
        }
    }

    private val createDoc = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val p = pendingSave
        pendingSave = null
        val uri = res.data?.data
        if (uri == null || p == null) { toast("已取消导出"); return@registerForActivityResult }
        try {
            contentResolver.openOutputStream(uri)!!.bufferedWriter(Charsets.UTF_8).use { it.write(p.second) }
            toast("已导出：" + p.first)
        } catch (e: Exception) {
            toast("导出失败：" + (e.message ?: ""))
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }

        // 旧版本系统（Android 9 及以下）写入公共 Downloads、Android 12 及以下读取旧备份需要存储权限
        if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P) {
            requestPermissions(arrayOf(Manifest.permission.WRITE_EXTERNAL_STORAGE, Manifest.permission.READ_EXTERNAL_STORAGE), 1001)
        } else if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.S_V2) {
            requestPermissions(arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE), 1002)
        }

        root = FrameLayout(this)
        root.setBackgroundColor(Color.parseColor("#fbf9f4"))

        web = NoActionWebView(this)
        web.setBackgroundColor(Color.parseColor("#fbf9f4"))
        web.overScrollMode = android.view.View.OVER_SCROLL_NEVER
        root.addView(
            web,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        setContentView(root)

        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val bars = insets.getInsetsIgnoringVisibility(WindowInsetsCompat.Type.systemBars())
            val cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            lastBarTop = maxOf(bars.top, cutout.top)
            lastBarBottom = maxOf(bars.bottom, cutout.bottom)
            lastImeBottom = ime.bottom
            applySystemInsets()
            insets
        }
        // 非沉浸模式下保留系统默认导航栏与状态栏；只在沉浸模式下隐藏
        applyImmersive(false)
        ViewCompat.requestApplyInsets(root)

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            builtInZoomControls = false
            displayZoomControls = false
            setSupportZoom(false)
            textZoom = 100
            mediaPlaybackRequiresUserGesture = true
        }

        // 系统处于暗色模式时，禁止 WebView 自作主张把亮色主题反色
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(web.settings, false)
        }
        web.settings.useWideViewPort = true
        web.settings.loadWithOverviewMode = false
        web.addJavascriptInterface(Bridge(), "Android")

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url.toString()
                return !url.startsWith("https://appassets.androidplatform.net/")
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                view?.evaluateJavascript("document.documentElement.classList.add('android-native');", null)
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onJsAlert(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
                if (result == null) return false
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("提示")
                    .setMessage(message ?: "")
                    .setPositiveButton("确定") { _, _ -> result.confirm() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }

            override fun onJsConfirm(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
                if (result == null) return false
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("确认")
                    .setMessage(message ?: "")
                    .setPositiveButton("确定") { _, _ -> result.confirm() }
                    .setNegativeButton("取消") { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }
        }

        web.loadUrl("https://appassets.androidplatform.net/assets/index.html")
    }

    override fun onResume() {
        super.onResume()
        // 权限授权 / 从设置页返回后，重试一次自动恢复
        try {
            web.postDelayed({
                try { web.evaluateJavascript("window.__androidRetryRestore && window.__androidRetryRestore()", null) } catch (_: Exception) {}
            }, 600)
        } catch (_: Exception) {}
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyImmersive(isImmersive)
    }

    /** 自绘划词工具条：屏蔽系统默认文本选择菜单 */
    // WebView 子类重写 startActionMode，避免系统复制/粘贴菜单遮挡页面自定义划词工具条
    private class NoActionWebView(context: Context) : WebView(context) {
        override fun startActionMode(callback: ActionMode.Callback?): ActionMode? = null
        override fun startActionMode(callback: ActionMode.Callback?, type: Int): ActionMode? = null
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("(window.__androidBack && window.__androidBack()) ? 'true' : 'false'") { r ->
            if (r != "\"true\"" && r != "true") {
                if (web.canGoBack()) web.goBack() else finish()
            }
        }
    }

    // ---------------- JS bridge ----------------
    inner class Bridge {
        @JavascriptInterface
        fun pickMarkdown(reqId: String) {
            pendingPickId = reqId
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "*/*"
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runOnUiThread {
                try { openDoc.launch(intent) } catch (e: Exception) {
                    pendingPickId = null; toast("无法打开文件选择器"); deliverPick(reqId, null, null, "no picker")
                }
            }
        }

        @JavascriptInterface
        fun saveText(name: String, text: String) {
            pendingSave = name to text
            val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "text/markdown"
                putExtra(Intent.EXTRA_TITLE, name)
            }
            runOnUiThread {
                try { createDoc.launch(intent) } catch (e: Exception) {
                    pendingSave = null; toast("无法打开保存对话框")
                }
            }
        }

        @JavascriptInterface
        fun toast(msg: String) { runOnUiThread { Toast.makeText(this@MainActivity, msg, Toast.LENGTH_SHORT).show() } }

        @JavascriptInterface
        fun copyText(text: String) {
            runOnUiThread {
                try {
                    val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    cm.setPrimaryClip(ClipData.newPlainText("Speculum", text))
                } catch (_: Exception) {}
            }
        }

        @JavascriptInterface
        fun saveBackup(json: String) {
            try { writeBackupFile(json) } catch (_: Exception) {}
        }

        @JavascriptInterface
        fun loadBackup(): String? {
            return try { readBackupFile() } catch (_: Exception) { null }
        }

        @JavascriptInterface
        fun setImmersive(on: Boolean) {
            runOnUiThread { applyImmersive(on) }
        }

        @JavascriptInterface
        fun setTheme(bgHex: String, isDark: Boolean) {
            runOnUiThread {
                try {
                    val color = Color.parseColor(bgHex)
                    window.decorView.setBackgroundColor(color)
                    root.setBackgroundColor(color)
                    web.setBackgroundColor(color)
                    window.statusBarColor = color
                    window.navigationBarColor = color
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        window.isNavigationBarContrastEnforced = false
                    }
                } catch (_: Exception) {}
                val ctrl = WindowCompat.getInsetsController(window, window.decorView)
                ctrl.isAppearanceLightStatusBars = !isDark
                ctrl.isAppearanceLightNavigationBars = !isDark
            }
        }
    }

    private fun applySystemInsets() {
        val top = if (isImmersive) 0 else lastBarTop
        val bottom = if (isImmersive) lastImeBottom else maxOf(lastBarBottom, lastImeBottom)
        root.setPadding(0, top, 0, bottom)
        // 原生容器已经用 padding 避开系统栏；同时标记 Android 壳，让 CSS 把 env(safe-area-*) 归零，避免二次叠加
        val density = resources.displayMetrics.density.coerceAtLeast(1f)
        val topCss = if (isImmersive) 0 else (lastBarTop / density).toInt()
        val bottomCss = if (isImmersive) 0 else (lastBarBottom / density).toInt()
        web.evaluateJavascript(
            "document.documentElement.classList.add('android-native');document.documentElement.dataset.androidInsets='${topCss},${bottomCss}';",
            null
        )
    }

    private fun applyImmersive(on: Boolean) {
        isImmersive = on
        val ctrl = WindowCompat.getInsetsController(window, window.decorView)
        if (on) {
            ctrl.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            ctrl.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            ctrl.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_DEFAULT
            ctrl.show(WindowInsetsCompat.Type.systemBars())
        }
        applySystemInsets()
    }

    private fun deliverPick(id: String, name: String?, text: String?, err: String?) {
        val payload = JSONObject().apply {
            put("id", id); put("name", name ?: ""); put("text", text ?: JSONObject.NULL); put("err", err ?: "")
        }.toString()
        runOnUiThread {
            web.evaluateJavascript(
                "window.__androidFileResult && window.__androidFileResult(${JSONObject.quote(id)}, ${JSONObject.quote(name ?: "")}, ${if (text == null) "null" else JSONObject.quote(text)}, ${JSONObject.quote(err ?: "")})",
                null
            )
        }
        // payload kept for debugging / future use
        if (payload.isEmpty()) Toast.makeText(this, "", Toast.LENGTH_SHORT)
    }

    private fun displayName(uri: Uri): String {
        var name = uri.lastPathSegment ?: "book.md"
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                val i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (i >= 0 && c.getString(i) != null) name = c.getString(i)
            }
        }
        return name
    }

    @Synchronized
    private fun writeBackupFile(json: String) {
        val bytes = json.toByteArray(Charsets.UTF_8)
        // 写入应用私有文件，供 Android Auto Backup / 设备迁移时自动恢复
        try { File(filesDir, BACKUP_NAME).writeBytes(bytes) } catch (_: Exception) {}
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val resolver = contentResolver
            val prefs = getSharedPreferences("scholium", MODE_PRIVATE)
            var uri: Uri? = null
            val cached = prefs.getString("backup_uri", null)
            if (!cached.isNullOrEmpty()) {
                val u = Uri.parse(cached)
                try {
                    resolver.openOutputStream(u, "wt")?.use { it.write(bytes) }
                    prefs.edit().putString("backup_uri", u.toString()).commit()
                    return
                } catch (_: Exception) {}
            }
            val all = ArrayList<Uri>()
            try {
                resolver.query(
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                    arrayOf(MediaStore.Downloads._ID, MediaStore.Downloads.DISPLAY_NAME),
                    null, null, "${MediaStore.Downloads.DATE_MODIFIED} DESC"
                )?.use { c ->
                    val nameIdx = c.getColumnIndex(MediaStore.Downloads.DISPLAY_NAME)
                    if (nameIdx >= 0) {
                        while (c.moveToNext()) {
                            val n = c.getString(nameIdx) ?: continue
                            if (n.startsWith("scholium-backup") && n.endsWith(".json")) {
                                all.add(ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c.getLong(0)))
                            }
                        }
                    }
                }
            } catch (_: Exception) {}
            if (all.isNotEmpty()) uri = all[0]
            // 清理重复的历史备份文件（如 scholium-backup(1).json）
            for (i in 1 until all.size) {
                try { resolver.delete(all[i], null, null) } catch (_: Exception) {}
            }
            if (uri != null) {
                try {
                    resolver.openOutputStream(uri!!, "wt")?.use { it.write(bytes) }
                    prefs.edit().putString("backup_uri", uri!!.toString()).commit()
                    return
                } catch (_: Exception) { uri = null }
            }
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, BACKUP_NAME)
                put(MediaStore.Downloads.MIME_TYPE, "application/json")
                put(MediaStore.Downloads.RELATIVE_PATH, BACKUP_REL_DIR)
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val newUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            if (newUri != null) {
                resolver.openOutputStream(newUri)?.use { it.write(bytes) }
                val done = ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }
                resolver.update(newUri, done, null, null)
                prefs.edit().putString("backup_uri", newUri.toString()).commit()
            }
        } else {
            val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Scholium")
            if (!dir.exists()) dir.mkdirs()
            File(dir, BACKUP_NAME).writeBytes(bytes)
        }
    }

    @Synchronized
    private fun readBackupFile(): String? {
        // 优先读取应用私有备份（Auto Backup 恢复时可直接读取，无需存储权限）
        try {
            val internal = File(filesDir, BACKUP_NAME)
            if (internal.exists() && internal.canRead()) {
                val txt = internal.readText(Charsets.UTF_8)
                val obj = JSONObject(txt)
                val arr = obj.optJSONArray("books")
                if (arr != null && arr.length() > 0) return txt
            }
        } catch (_: Exception) {}
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val resolver = contentResolver
            val prefs = getSharedPreferences("scholium", MODE_PRIVATE)
            val candidates = ArrayList<Uri>()
            val cached = prefs.getString("backup_uri", null)
            if (!cached.isNullOrEmpty()) candidates.add(Uri.parse(cached))
            try {
                resolver.query(
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                    arrayOf(MediaStore.Downloads._ID, MediaStore.Downloads.DISPLAY_NAME),
                    null, null, "${MediaStore.Downloads.DATE_MODIFIED} DESC"
                )?.use { c ->
                    val nameIdx = c.getColumnIndex(MediaStore.Downloads.DISPLAY_NAME)
                    if (nameIdx >= 0) {
                        while (c.moveToNext()) {
                            val n = c.getString(nameIdx) ?: continue
                            if (n.startsWith("scholium-backup") && n.endsWith(".json")) {
                                candidates.add(ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c.getLong(0)))
                            }
                        }
                    }
                }
            } catch (_: Exception) {}
            for (u in candidates) {
                try {
                    val txt = resolver.openInputStream(u)?.use { it.readBytes().toString(Charsets.UTF_8) } ?: continue
                    try {
                        val obj = JSONObject(txt)
                        val arr = obj.optJSONArray("books")
                        if (arr != null && arr.length() > 0) return txt
                    } catch (_: Exception) {}
                } catch (_: Exception) {}
            }
        }
        // 兼容旧版本系统与已授予“所有文件访问权限”的设备：直接读取公共 Downloads 目录（含重命名后的重复备份）
        try {
            val roots = listOf(File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Scholium"), Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS))
            for (root in roots) {
                val list = root.listFiles() ?: continue
                val sorted = list.filter { it.isFile && it.name.startsWith("scholium-backup") && it.name.endsWith(".json") }
                    .sortedByDescending { it.lastModified() }
                for (f in sorted) {
                    if (!f.canRead()) continue
                    try {
                        val txt = f.readText(Charsets.UTF_8)
                        val obj = JSONObject(txt)
                        val arr = obj.optJSONArray("books")
                        if (arr != null && arr.length() > 0) return txt
                    } catch (_: Exception) {}
                }
            }
        } catch (_: Exception) {}
        return null
    }

    private fun toast(m: String) { Toast.makeText(this, m, Toast.LENGTH_SHORT).show() }

    companion object {
        private const val BACKUP_NAME = "scholium-backup.json"
        private const val BACKUP_REL_DIR = "Download/Scholium"
    }
}
