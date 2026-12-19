package org.everydaytools.daymark;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String HOME_URL = ORIGIN + "/index.html";
    private static final int CHOOSE_BACKUP = 10;
    private static final int WRITE_BACKUP = 11;
    private WebView browser;
    private ValueCallback<Uri[]> fileResult;
    private String exportFileName;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) exportFileName = state.getString("exportFileName");
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(246, 248, 245));
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if (Build.VERSION.SDK_INT >= 35) {
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        browser = new WebView(this);
        frame.addView(browser, new FrameLayout.LayoutParams(-1, -1));
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        browser.addJavascriptInterface(new BackupBridge(), "DaymarkNative");
        browser.setWebViewClient(new LocalClient());
        browser.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                        FileChooserParams params) {
                if (fileResult != null) fileResult.onReceiveValue(null);
                fileResult = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("*/*"); // File providers sometimes label JSON as plain text.
                try {
                    startActivityForResult(pick, CHOOSE_BACKUP);
                } catch (ActivityNotFoundException e) {
                    finishFileChoice(null);
                    message("未找到系统文件选择器");
                }
                return true;
            }
        });
        browser.loadUrl(HOME_URL);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
    }

    private final class LocalClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri target = request.getUrl();
            if (isLocal(target) && ("/index.html".equals(target.getPath()) || "/".equals(target.getPath())))
                return false;
            if (request.isForMainFrame() && request.hasGesture() && "https".equals(target.getScheme())) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, target));
                } catch (ActivityNotFoundException e) {
                    message("未找到可以打开链接的浏览器");
                }
            }
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String path = uri.getPath();
            if (!isLocal(uri) || path == null || !path.startsWith("/") || path.contains("..")
                || path.contains("\\") || !"GET".equals(request.getMethod())) return missing();
            String name = path.equals("/") ? "index.html" : path.substring(1);
            try {
                InputStream asset = getAssets().open(name);
                String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
                String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                if ("js".equals(ext) || "mjs".equals(ext)) mime = "application/javascript";
                if ("webmanifest".equals(ext)) mime = "application/manifest+json";
                if (mime == null) mime = "application/octet-stream";
                return new WebResourceResponse(mime, "UTF-8", 200, "OK", Collections.singletonMap(
                    "Content-Security-Policy", "frame-src 'none'; object-src 'none'; "
                    + "script-src 'self' 'unsafe-inline'; base-uri 'self'"), asset);
            } catch (IOException e) { return missing(); }
        }

        private WebResourceResponse missing() {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private static boolean isLocal(Uri uri) {
        return "https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getAuthority());
    }

    private final class BackupBridge {
        @JavascriptInterface public void saveBackup(String fileName, String jsonString) {
            if (jsonString == null || jsonString.isEmpty()) return;
            runOnUiThread(() -> beginExport(fileName, jsonString));
        }
    }

    private void beginExport(String name, String json) {
        if (exportFileName != null || isFinishing()) return;
        File staged = null;
        try {
            staged = File.createTempFile("daymark-export-", ".json", getCacheDir());
            try (OutputStream out = new FileOutputStream(staged)) {
                out.write(json.getBytes(StandardCharsets.UTF_8));
            }
            exportFileName = staged.getName();
            String title = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "").trim();
            if (title.isEmpty()) title = "日衡备份";
            if (!title.endsWith(".json")) title += ".json";
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json")
                .putExtra(Intent.EXTRA_TITLE, title);
            startActivityForResult(intent, WRITE_BACKUP);
        } catch (IOException | ActivityNotFoundException e) {
            if (staged != null) staged.delete();
            exportFileName = null;
            message("无法开始导出，请检查可用空间和文件管理器");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == CHOOSE_BACKUP) {
            finishFileChoice(uri);
            return;
        }
        if (request == WRITE_BACKUP && exportFileName != null) {
            File staged = new File(getCacheDir(), exportFileName);
            exportFileName = null;
            if (uri == null) {
                staged.delete();
                return;
            }
            Uri dest = uri;
            new Thread(() -> {
                try (InputStream in = new FileInputStream(staged);
                     OutputStream out = getContentResolver().openOutputStream(dest, "wt")) {
                    if (out == null) throw new IOException();
                    byte[] chunk = new byte[8192];
                    int len;
                    while ((len = in.read(chunk)) != -1) out.write(chunk, 0, len);
                } catch (IOException | RuntimeException e) {
                    runOnUiThread(() -> message("备份写入失败，请重新选择保存位置"));
                    return;
                } finally { staged.delete(); }
                runOnUiThread(() -> message("备份已保存"));
            }, "daymark-backup").start();
        }
    }

    private void finishFileChoice(Uri uri) {
        if (fileResult == null) return;
        fileResult.onReceiveValue(uri == null ? null : new Uri[] { uri });
        fileResult = null;
    }

    private void message(String text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString("exportFileName", exportFileName);
    }

    @Override public void onBackPressed() { handleBack(); }

    private void handleBack() {
        browser.evaluateJavascript("window.dispatchEvent(new Event('daymarkback',{cancelable:true}))", result -> {
            if ("false".equals(result)) return;
            if (browser.canGoBack()) browser.goBack(); else finish();
        });
    }

    @Override protected void onDestroy() {
        finishFileChoice(null);
        browser.removeJavascriptInterface("DaymarkNative");
        browser.destroy();
        super.onDestroy();
    }
}
