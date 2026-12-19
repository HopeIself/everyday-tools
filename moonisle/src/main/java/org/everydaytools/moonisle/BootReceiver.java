package org.everydaytools.moonisle;

import android.content.*;
import android.provider.Settings;

public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) return;
        if (new Prefs(context).enabled() && Settings.canDrawOverlays(context)) {
            try { context.startForegroundService(new Intent(context, NightService.class)); }
            catch (RuntimeException blocked) { /* Foreground start can be restricted by the OS. */ }
        }
    }
}
