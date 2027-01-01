package game.milkwa.echovalley;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONTokener;
import java.io.ByteArrayInputStream;

// No Activity, bridge, external URL, network request or persistent page.
// Only a static, bundled reader executes. No archive data enters the script.
public final class TideArchive {
    private TideArchive() {}
    private static final Handler ui = new Handler(Looper.getMainLooper());
    private static volatile int generation;
    private static volatile String result;
    private static WebView current;

    public static void begin(Activity owner, int slot, int request, String reader) {
        generation = request;
        result = null;
        ui.post(() -> {
            if (request != generation) return;
            if (current != null) close(current);
            if (slot < 1 || slot > 3 || owner == null || owner.isFinishing() ||
                reader == null || !reader.startsWith("function inspect(") || reader.contains("</")) {
                result = "busy"; return;
            }
            try {
                current = new WebView(owner);
                read(current, slot, request, reader);
            } catch (RuntimeException | LinkageError e) {
                if (current != null) close(current);
                result = "busy";
            }
        });
    }

    public static String take(int request) {
        if (generation != request) return null;
        String value = result;
        if (value != null) result = null;
        return value;
    }

    private static void close(WebView view) {
        if (current != view) return;
        current = null;
        try { view.destroy(); } catch (RuntimeException ignored) {}
    }

    private static void finish(WebView view, int request, String value) {
        if (current != view) return;
        close(view);
        if (request == generation) result = value;
    }

    private static void poll(WebView view, int request) {
        if (current != view || generation != request) return;
        try {
            view.evaluateJavascript("window.archiveResult || null", encoded -> {
                if (current != view || generation != request) return;
                if ("null".equals(encoded)) {
                    ui.postDelayed(() -> poll(view, request), 100);
                    return;
                }
                String value = "busy";
                try {
                    if (encoded != null && encoded.length() < 32768) {
                        Object data = new JSONTokener(encoded).nextValue();
                        if (data instanceof String) value = (String)data;
                    }
                } catch (Exception ignored) {}
                finish(view, request, value);
            });
        } catch (RuntimeException e) { finish(view, request, "busy"); }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private static void read(WebView view, int slot, int request, String reader) {
        WebSettings settings = view.getSettings();
        settings.setBlockNetworkLoads(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) { return true; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
            }
        });
        String html = "<!doctype html><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'\"><script>" +
            reader + "\ninspect(" + slot + ", function(value) {window.archiveResult=value;});</script>";
        view.loadDataWithBaseURL("https://appassets.androidplatform.net/", html, "text/html", "UTF-8", null);
        ui.postDelayed(() -> poll(view, request), 100);
        ui.postDelayed(() -> finish(view, request, "busy"), 7000);
    }
}
