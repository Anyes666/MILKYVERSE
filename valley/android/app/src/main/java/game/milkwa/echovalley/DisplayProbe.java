package game.milkwa.echovalley;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.os.Build;
import android.view.Choreographer;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;

/** Draws a moving bar to a real surface to measure the window's available cadence. */
final class DisplayProbe extends SurfaceView implements SurfaceHolder.Callback, Choreographer.FrameCallback {
    interface Listener { void finished(int frames, double elapsedMs); }
    private final Listener listener;
    private final int rate;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private long start, first;
    private int frames;
    private boolean ended;

    DisplayProbe(Context ctx, int rate, Listener listener) {
        super(ctx); this.rate=rate; this.listener=listener;
        setZOrderOnTop(true);
        getHolder().addCallback(this);
        setContentDescription("横屏原生绘制诊断");
    }
    @Override public void surfaceCreated(SurfaceHolder holder) {
        Surface s=holder.getSurface();
        try {
            if (Build.VERSION.SDK_INT >= 31) s.setFrameRate(rate,Surface.FRAME_RATE_COMPATIBILITY_DEFAULT,Surface.CHANGE_FRAME_RATE_ALWAYS);
            else if (Build.VERSION.SDK_INT >= 30) s.setFrameRate(rate,Surface.FRAME_RATE_COMPATIBILITY_DEFAULT);
            if (Build.VERSION.SDK_INT >= 35) setRequestedFrameRate(rate);
        } catch (RuntimeException | LinkageError unavailable) { /* Measure what the runtime supplies. */ }
        Choreographer.getInstance().postFrameCallback(this);
    }
    @Override public void surfaceChanged(SurfaceHolder h,int format,int width,int height) {}
    @Override public void surfaceDestroyed(SurfaceHolder h) { Choreographer.getInstance().removeFrameCallback(this); }
    @Override public void doFrame(long timeNs) {
        if (ended || !getHolder().getSurface().isValid()) return;
        if (start==0) start=timeNs;
        Surface surface=getHolder().getSurface();
        Canvas c=null;
        try {
            c=surface.lockHardwareCanvas();
            c.drawColor(Color.rgb(40,68,63));
            paint.setColor(Color.rgb(255,227,160));
            float t=(timeNs-start)*.000000001f;
            float x=(.5f+.4f*(float)Math.sin(t*4))*c.getWidth();
            c.drawRect(x,0,x+c.getWidth()*.02f,c.getHeight(),paint);
            paint.setTextSize(c.getHeight()*.052f);
            c.drawText("正在测量原生画面刷新",c.getWidth()*.07f,c.getHeight()*.52f,paint);
        } catch (RuntimeException ex) {
            ended=true;
        } finally { if(c!=null)surface.unlockCanvasAndPost(c); }
        if(timeNs-start>=1_500_000_000L){if(first==0)first=timeNs;else frames++;}
        if(ended || (first!=0 && timeNs-first>=4_000_000_000L)){
            ended=true;listener.finished(frames,first==0?0:(timeNs-first)*.000001);return;
        }
        Choreographer.getInstance().postFrameCallback(this);
    }
}
