package game.milkwa.echovalley;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Display;
import android.view.Choreographer;
import android.view.Surface;
import android.view.SurfaceView;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.util.Base64;
import android.util.Log;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.JavascriptInterface;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;

public final class ValleyActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/game/index.html";
    private static final String ADVENTURE = "https://" + HOST + "/game/adventure.html";
    private static final int SAVE_PHOTO = 1;
    private static final int SAVE_VOYAGE_PHOTO = 2;
    private int pendingRequest;
    private byte[] pendingPhoto;
    private WebView game;
    private boolean quitting, backPending;
    private int requestedFps = 60;
    private boolean clockRunning, clockPending;
    private WebMessagePort framePort;
    private boolean portReady;
    private String installedVersion = "";
    private final Choreographer.FrameCallback clock = new Choreographer.FrameCallback() {
        @Override public void doFrame(long frameTimeNanos) {
            if (!clockRunning || game == null || isFinishing()) return;
            if (!clockPending) {
                clockPending=true;
                if (portReady && framePort != null) {
                    try { framePort.postMessage(new WebMessage("frame:" + frameTimeNanos)); }
                    catch (RuntimeException unavailable) { closeFramePort(); clockPending=false; }
                } else {
                    game.evaluateJavascript("window.MilkwaDisplayFrame && window.MilkwaDisplayFrame()", ignored -> {
                        clockPending=false;
                        if (clockRunning && game!=null && "true".equals(ignored)) game.invalidate();
                    });
                }
            }
            Choreographer.getInstance().postFrameCallback(this);
        }
    };
    private void closeFramePort() {
        portReady=false;
        if (framePort != null) { framePort.close(); framePort=null; }
    }
    private void connectFramePort() {
        closeFramePort();
        try {
            WebMessagePort[] ends = game.createWebMessageChannel();
            framePort=ends[0];
            framePort.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                @Override public void onMessage(WebMessagePort port, WebMessage m) {
                    if (port != framePort || !clockRunning) return;
                    if ("ready".equals(m.getData())) portReady=true;
                    else if ("received".equals(m.getData())) clockPending=false;
                    else if ("drawn".equals(m.getData()) && game!=null) game.invalidate();
                }
            });
            game.postWebMessage(new WebMessage("echo-display-clock", new WebMessagePort[]{ends[1]}), Uri.parse("https://" + HOST));
        } catch (RuntimeException | LinkageError unavailable) { closeFramePort(); }
    }
    private void stopClock() {
        clockRunning=false;clockPending=false;Choreographer.getInstance().removeFrameCallback(clock);closeFramePort();
    }

    private static boolean validRate(int rate) {
        return rate == 30 || rate == 60;
    }

    private Display.Mode[] fullResolutionModes(Display display) {
        Display.Mode active = display.getMode();
        java.util.ArrayList<Display.Mode> result = new java.util.ArrayList<>();
        for (Display.Mode mode : display.getSupportedModes()) {
            if (mode.getPhysicalWidth() == active.getPhysicalWidth() && mode.getPhysicalHeight() == active.getPhysicalHeight())
                result.add(mode);
        }
        return result.toArray(new Display.Mode[0]);
    }

    private Display.Mode bestMode(Display display, int fps) {
        Display.Mode best = display.getMode();
        double bestCost = Double.MAX_VALUE;
        for (Display.Mode mode : fullResolutionModes(display)) {
            double hz = mode.getRefreshRate(), multiple = Math.rint(hz / fps);
            // Prefer an exact refresh or integer multiple, then a faster refresh, then the fastest available.
            double cost = multiple >= 1 && Math.abs(hz - multiple * fps) < 0.6 ? hz :
                    hz >= fps ? 1000 + hz : 2000 - hz;
            if (cost < bestCost) { best = mode; bestCost = cost; }
        }
        return best;
    }

    private void requestSurfaceRate(View view, float rate) {
        if (Build.VERSION.SDK_INT >= 35) view.setRequestedFrameRate(rate);
        if (Build.VERSION.SDK_INT >= 30 && view instanceof SurfaceView) {
            Surface surface = ((SurfaceView) view).getHolder().getSurface();
            if (surface != null && surface.isValid()) {
                if (Build.VERSION.SDK_INT >= 31) surface.setFrameRate(rate, Surface.FRAME_RATE_COMPATIBILITY_DEFAULT, Surface.CHANGE_FRAME_RATE_ALWAYS);
                else surface.setFrameRate(rate, Surface.FRAME_RATE_COMPATIBILITY_DEFAULT);
            }
        }
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup)view;
            for (int i = 0; i < group.getChildCount(); i++) requestSurfaceRate(group.getChildAt(i), rate);
        }
    }

    private void applyDisplayRate() {
        if (game == null || isFinishing()) return;
        try {
            Display display = getWindowManager().getDefaultDisplay();
            Display.Mode chosen = bestMode(display, requestedFps);
            WindowManager.LayoutParams params = getWindow().getAttributes();
            boolean powerChanged = Build.VERSION.SDK_INT >= 35 && params.isFrameRatePowerSavingsBalanced() != (requestedFps < 60);
            if (params.preferredDisplayModeId != chosen.getModeId() || params.preferredRefreshRate != chosen.getRefreshRate() || powerChanged) {
                params.preferredDisplayModeId = chosen.getModeId();
                params.preferredRefreshRate = chosen.getRefreshRate();
                if (Build.VERSION.SDK_INT >= 35) params.setFrameRatePowerSavingsBalanced(requestedFps < 60);
                getWindow().setAttributes(params);
            }
            float rate = Math.min(requestedFps, chosen.getRefreshRate());
            requestSurfaceRate(getWindow().getDecorView(), rate);
        } catch (RuntimeException | LinkageError unsupported) {
            Log.i("EchoDisplay", "Display mode request unavailable on this runtime.");
        }
    }

    public final class DisplaySettings {
        @JavascriptInterface public void savePhoto(String dataUrl) {
            byte[] photo = albumPhoto(dataUrl);
            runOnUiThread(() -> choosePhotoFile(photo, SAVE_PHOTO));
        }
        // The browser cannot pick a filesystem path or read another APK asset.
        @JavascriptInterface public void saveVoyagePhoto() {
            runOnUiThread(() -> choosePhotoFile(null, SAVE_VOYAGE_PHOTO));
        }
        @JavascriptInterface public String clockNs() { return Long.toString(System.nanoTime()); }
        @JavascriptInterface public boolean startFrames() {
            runOnUiThread(()->{if(game!=null && !clockRunning && !isFinishing()){
                clockRunning=true;applyDisplayRate();connectFramePort();Choreographer.getInstance().postFrameCallback(clock);
            }});
            return true;
        }
        @JavascriptInterface public void stopFrames(){runOnUiThread(ValleyActivity.this::stopClock);}
        @JavascriptInterface public void setTarget(int fps) {
            if (validRate(fps)) runOnUiThread(() -> { requestedFps = fps; applyDisplayRate(); });
        }
        @JavascriptInterface public String info() {
            try {
                Display d = getWindowManager().getDefaultDisplay();
                JSONArray rates = new JSONArray();
                for (Display.Mode m : fullResolutionModes(d)) rates.put((double)m.getRefreshRate());
                return new JSONObject().put("modes", rates).put("current", (double)d.getRefreshRate())
                    .put("androidApi", Build.VERSION.SDK_INT).put("version", installedVersion).toString();
            } catch (Exception | LinkageError unavailable) { return "{}"; }
        }
    }

    // Album captures are JPEGs with a longest edge of at most 960 pixels.
    private static byte[] albumPhoto(String dataUrl) {
        String prefix = "data:image/jpeg;base64,";
        if (dataUrl == null || dataUrl.length() > 2 * 1024 * 1024 || !dataUrl.startsWith(prefix)) return null;
        try {
            byte[] data = Base64.decode(dataUrl.substring(prefix.length()), Base64.DEFAULT);
            BitmapFactory.Options info = new BitmapFactory.Options();
            info.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(data, 0, data.length, info);
            return "image/jpeg".equals(info.outMimeType) && info.outWidth > 0 && info.outWidth <= 960
                    && info.outHeight > 0 && info.outHeight <= 960 ? data : null;
        } catch (IllegalArgumentException malformed) { return null; }
    }

    private void choosePhotoFile(byte[] photo, int request) {
        if (pendingRequest != 0 || game == null || game.getUrl() == null || isFinishing() || isDestroyed()) return;
        Uri page = Uri.parse(game.getUrl());
        if (!playerPage(page) || !"/game/adventure.html".equals(page.getPath())) return;
        boolean voyage = request == SAVE_VOYAGE_PHOTO;
        if (!voyage && photo == null) {
            Toast.makeText(this, "照片无法读取，请重新拍摄。", Toast.LENGTH_SHORT).show();
            return;
        }
        pendingPhoto = photo;
        pendingRequest = request;
        Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(voyage ? "image/webp" : "image/jpeg")
                .putExtra(Intent.EXTRA_TITLE, voyage ? "风起千屿·天亮以后.webp" : "风起千屿-" + System.currentTimeMillis() + ".jpg");
        try { startActivityForResult(save, request); }
        catch (ActivityNotFoundException | SecurityException unavailable) {
            pendingRequest = 0;
            pendingPhoto = null;
            Toast.makeText(this, "无法打开系统文件选择器。", Toast.LENGTH_SHORT).show();
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != SAVE_PHOTO && request != SAVE_VOYAGE_PHOTO) return;
        if (pendingRequest != 0 && pendingRequest != request) return;
        boolean voyage = request == SAVE_VOYAGE_PHOTO;
        pendingRequest = 0;
        byte[] photo = pendingPhoto;
        pendingPhoto = null;
        if (result != RESULT_OK) return;
        Uri uri = data == null ? null : data.getData();
        if ((!voyage && photo == null) || uri == null || !"content".equals(uri.getScheme())) {
            Toast.makeText(this, "照片未保存，请回到游戏重试。", Toast.LENGTH_SHORT).show();
            return;
        }
        new Thread(() -> {
            try (OutputStream out = getContentResolver().openOutputStream(uri, "w")) {
                if (out == null) throw new IOException();
                if (voyage) {
                    try (InputStream src = getAssets().open("game/assets/voyage-family.webp", AssetManager.ACCESS_STREAMING)) {
                        byte[] buffer = new byte[32768];
                        int n;
                        while ((n = src.read(buffer)) != -1) out.write(buffer, 0, n);
                    }
                } else out.write(photo);
            } catch (IOException | RuntimeException failure) {
                runOnUiThread(() -> Toast.makeText(this, "照片未保存，请回到游戏重试。", Toast.LENGTH_SHORT).show());
                return;
            }
            runOnUiThread(() -> Toast.makeText(this, "照片已保存", Toast.LENGTH_SHORT).show());
        }, "EchoPhoto").start();
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        try { installedVersion=getPackageManager().getPackageInfo(getPackageName(),0).versionName; }
        catch (android.content.pm.PackageManager.NameNotFoundException ignored) {}
        if (Build.VERSION.SDK_INT >= 33) {
            try {
                android.app.GameManager games = getSystemService(android.app.GameManager.class);
                if (games != null) games.setGameState(new android.app.GameState(false, android.app.GameState.MODE_GAMEPLAY_INTERRUPTIBLE));
            } catch (RuntimeException | LinkageError unavailable) { Log.i("EchoDisplay", "Game state API unavailable."); }
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams window = getWindow().getAttributes();
            window.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(window);
        }
        immersive();
        openGame();
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) { immersive(); applyDisplayRate(); }
    }

    private static boolean local(Uri uri) {
        String path = uri.getEncodedPath();
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority())
                && path != null && path.startsWith("/game/") && !path.contains("..")
                && !path.contains("%") && !path.contains("\\");
    }

    private static boolean title(Uri uri) {
        return "/game/".equals(uri.getPath()) || "/game/index.html".equals(uri.getPath());
    }

    // Only player navigation belongs in the packaged WebView. Asset URLs may have version hashes.
    private static boolean playerPage(Uri uri) {
        if (!local(uri) || !(title(uri) || "/game/adventure.html".equals(uri.getPath()))) return false;
        for (String key : uri.getQueryParameterNames()) {
            if ("event".equals(key)) {
                if (title(uri) || uri.getQueryParameters(key).size() != 1) return false;
                String event = uri.getQueryParameter(key);
                if (!"voyage".equals(event) && !"rain".equals(event)) return false;
                continue;
            }
            if (!"journey".equals(key) && !"view".equals(key) && !"asset".equals(key)) return false;
        }
        return true;
    }

    private static String type(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".glb")) return "model/gltf-binary";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        if (path.endsWith(".jpg")) return "image/jpeg";
        if (path.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    private WebResourceResponse bundled(WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (request.isForMainFrame() ? playerPage(uri) : local(uri)) {
            String name = uri.getPath().substring(1);
            if (name.endsWith("/")) name += "index.html";
            try {
                InputStream content = "game/app-icon.png".equals(name)
                    ? getResources().openRawResource(getApplicationInfo().icon)
                    : getAssets().open(name, AssetManager.ACCESS_STREAMING);
                String mime = type(name);
                String encoding = mime.startsWith("text/") || name.endsWith(".js") || name.endsWith(".json") ? "UTF-8" : null;
                return new WebResourceResponse(mime, encoding, 200, "OK",
                        Collections.singletonMap("Cache-Control", "no-cache"), content);
            } catch (IOException missing) {
                Log.w("EchoAssets", "Packaged resource missing: " + name, missing);
            }
        }
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private void openGame() {
        backPending = false;
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(46, 74, 62));
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportMultipleWindows(false);
        game.addJavascriptInterface(new DisplaySettings(), "EchoDisplay");
        game.setWebChromeClient(new WebChromeClient());
        game.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return bundled(req);
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest req, WebResourceResponse res) {
                if (local(req.getUrl())) Log.w("EchoAssets", "HTTP " + res.getStatusCode() + " " + req.getUrl().getPath());
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest req, android.webkit.WebResourceError error) {
                if (local(req.getUrl())) Log.w("EchoAssets", "WebView " + error.getErrorCode() + " " + error.getDescription() + " " + req.getUrl().getPath());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !req.isForMainFrame() || !playerPage(req.getUrl());
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                stopClock();
                if (game == view) game = null;
                ((android.view.ViewGroup)view.getParent()).removeView(view);
                view.destroy();
                if (!isFinishing()) new AlertDialog.Builder(ValleyActivity.this)
                    .setMessage("画面已中断，可以从最近的存档继续。")
                    .setPositiveButton("返回山谷", (d, w) -> openGame()).setNegativeButton("退出", (d,w) -> finish()).show();
                return true;
            }
        });
        setContentView(game);
        game.loadUrl(HOME);
    }

    @Override public void onBackPressed() {
        if (quitting || backPending) return;
        if (game == null || game.getUrl() == null) { finish(); return; }
        String url = game.getUrl();
        Uri page = Uri.parse(url);
        if (!local(page)) { finish(); return; }
        if (title(page)) {
            game.evaluateJavascript("(function(){var d=document.getElementById('journeys');if(d&&d.open){d.close();return true}return false})()", handled -> {
                if (!"true".equals(handled) && game != null && url.equals(game.getUrl())) finish();
            });
            return;
        }
        if ("nature".equals(page.getQueryParameter("view"))) {
            String id = page.getQueryParameter("journey");
            game.loadUrl(ADVENTURE + ("2".equals(id) || "3".equals(id) ? "?journey=" + id : ""));
            return;
        }
        // Gameplay owns the overlay stack and any pending settlement. Older bundles lack this hook.
        WebView active = game;
        backPending = true;
        active.evaluateJavascript("(function(){"
                + "if(typeof window.valleyBack==='function')return window.valleyBack()===true;"
                + "if(document.body.matches('.album-active,.song-active')){"
                + "window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',cancelable:true}));return true}"
                + "var p=document.getElementById('panel');if(p&&!p.hidden){document.getElementById('closePanel').click();return true}"
                + "return false})()", handled -> {
            if (active != game) return;
            backPending = false;
            if ("true".equals(handled) || !url.equals(active.getUrl()) || quitting || isFinishing()) return;
            quitting = true;
            AlertDialog dialog = new AlertDialog.Builder(this).setMessage("退出《风起千屿》？")
                .setPositiveButton("退出", (d,w) -> finish()).setNegativeButton("继续冒险", null).create();
            dialog.setOnDismissListener(d -> quitting=false);dialog.show();
        });
    }

    @Override protected void onPause() { stopClock(); if (game != null) game.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (game != null) game.onResume(); }
    @Override protected void onDestroy() {
        stopClock();
        if (game != null) { ((android.view.ViewGroup)game.getParent()).removeView(game);game.destroy();game=null; }
        super.onDestroy();
    }
}
