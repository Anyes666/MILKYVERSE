package game.milkwa.echovalley;

import android.content.Context;
import android.os.Build;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import org.json.JSONArray;
import org.json.JSONObject;

/** Measures swaps and, where the driver exposes them, the presentation times of the same frame IDs. */
final class EglProbe extends SurfaceView implements SurfaceHolder.Callback {
    interface Listener { void finished(JSONObject data); void phase(String name); }
    private final int target;
    private final Listener listener;
    private volatile boolean running;
    private String renderer = "";

    EglProbe(Context context, int target, Listener listener) {
        super(context);
        this.target = target;
        this.listener = listener;
        setZOrderOnTop(true);
        setClickable(true);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
        getHolder().addCallback(this);
    }
    private boolean isRunning() { return running; }
    private native double[] measure(Surface surface, int fps, int interval);
    @Override public void surfaceCreated(SurfaceHolder holder) {
        running = true;
        final Surface surface = holder.getSurface();
        new Thread(() -> {
            JSONObject report = new JSONObject();
            JSONArray phases = new JSONArray();
            try {
                System.loadLibrary("echo_gles");
                report.put("phases", phases);
                report.put("androidApi", Build.VERSION.SDK_INT);
                for (int phase = 0; phase < 3 && running; phase++) {
                    int rate = phase == 0 ? 30 : target;
                    int interval = phase == 2 ? 0 : 1;
                    final String title = "原生测试 " + rate + " Hz · 交换间隔 " + interval;
                    post(() -> { if (running) { setContentDescription(title); listener.phase(title); } });
                    boolean javaVote = false;
                    try {
                        if (Build.VERSION.SDK_INT >= 31) { surface.setFrameRate(rate, Surface.FRAME_RATE_COMPATIBILITY_DEFAULT, Surface.CHANGE_FRAME_RATE_ALWAYS); javaVote=true; }
                        else if (Build.VERSION.SDK_INT >= 30) { surface.setFrameRate(rate, Surface.FRAME_RATE_COMPATIBILITY_DEFAULT); javaVote=true; }
                    } catch (RuntimeException | LinkageError unavailable) { /* The native vote is recorded separately. */ }
                    double[] v = measure(surface, rate, interval);
                    if (!running) return;
                    if (v == null) { report.put("error", "图形驱动未创建窗口"); break; }
                    phases.put(new JSONObject().put("target", rate).put("interval", interval)
                        .put("submitted", (int)v[0]).put("submitFps", rounded(v[1]))
                        .put("hasPresentTimestamps", v[2] != 0).put("uniquePresent", (int)v[3])
                        .put("presentFps", v[4] < 0 ? JSONObject.NULL : rounded(v[4]))
                        .put("presentP95Ms", v[5] < 0 ? JSONObject.NULL : rounded(v[5]))
                        .put("swapMs", rounded(v[6])).put("width", (int)v[7]).put("height", (int)v[8])
                        .put("voteResult", (int)v[9]).put("intervalAccepted", v[10] != 0).put("swapErrors", (int)v[11])
                        .put("firstSubmitNs", (long)v[12]).put("lastSubmitNs", (long)v[13]).put("nativeVoteApi", (int)v[14]).put("javaVote", javaVote));
                }
                report.put("renderer", renderer);
            } catch (Exception | LinkageError unavailable) {
                try { report.put("error", unavailable.getClass().getSimpleName()); } catch (Exception ignored) {}
            }
            post(() -> { if (running) listener.finished(report); });
        }, "Echo-EGL-Probe").start();
    }
    private static double rounded(double n) { return Math.round(n * 100.0) / 100.0; }
    void cancel() { running = false; }
    @Override public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {}
    @Override public void surfaceDestroyed(SurfaceHolder holder) { cancel(); }
}
