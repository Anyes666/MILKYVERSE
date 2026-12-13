package game.milkwa.echovalley.campaign;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Process;
import android.os.SystemClock;
import android.webkit.WebView;

/** Only installed on the EchoValleyQA emulator. No dependency from the game. */
public final class CampaignRunner extends Instrumentation {
    private static final String TARGET = "game.milkwa.echovalley";

    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        if (!TARGET.equals(getTargetContext().getPackageName()) || !Build.MODEL.startsWith("sdk_gphone")
                || args == null || !"EchoValleyQA".equals(args.getString("avd"))) {
            finish(Activity.RESULT_CANCELED, new Bundle());
            return;
        }
        start();
    }

    @Override public void onStart() {
        Activity game = startActivitySync(new Intent(Intent.ACTION_MAIN)
                .setClassName(TARGET, TARGET + ".ValleyActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        runOnMainSync(() -> WebView.setWebContentsDebuggingEnabled(true));
        Bundle status = new Bundle();
        status.putInt("campaign_pid", Process.myPid());
        sendStatus(1, status);
        // A failed host script must not leave a permanent debug session.
        long end = SystemClock.elapsedRealtime() + 30 * 60 * 1000;
        while (SystemClock.elapsedRealtime() < end && !game.isDestroyed()) SystemClock.sleep(500);
        runOnMainSync(() -> WebView.setWebContentsDebuggingEnabled(false));
        finish(Activity.RESULT_OK, new Bundle());
    }
}
