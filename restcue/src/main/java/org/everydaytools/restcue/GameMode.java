package org.everydaytools.restcue;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Process;

/** Tracks only the most recent foreground package, in memory, while monitoring. */
final class GameMode {
    static final String ENABLED = "game_mode";
    static final String OVERRIDE = "game_package:";
    private final Context context;
    private final SharedPreferences prefs;
    private final UsageStatsManager usage;
    private final UsageEvents.Event event = new UsageEvents.Event();
    private long lastQuery;
    private String foreground;
    private boolean game;
    private boolean watching;

    GameMode(Context context) {
        this.context = context;
        prefs = context.getSharedPreferences(MonitorService.PREFS, Context.MODE_PRIVATE);
        usage = context.getSystemService(UsageStatsManager.class);
    }

    static boolean hasAccess(Context context) {
        AppOpsManager ops = context.getSystemService(AppOpsManager.class);
        return ops != null && ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(), context.getPackageName()) == AppOpsManager.MODE_ALLOWED;
    }

    static boolean enabled(Context context) {
        return context.getSharedPreferences(MonitorService.PREFS, Context.MODE_PRIVATE)
                .getBoolean(ENABLED, true) && hasAccess(context);
    }

    static boolean isGame(ApplicationInfo info) {
        return info.category == ApplicationInfo.CATEGORY_GAME
                || (info.flags & ApplicationInfo.FLAG_IS_GAME) != 0;
    }

    void reset() {
        foreground = null;
        game = false;
        lastQuery = 0;
        watching = false;
    }

    boolean watching() { return watching; }

    boolean inGame() {
        if (usage == null || !enabled(context)) {
            reset();
            return false;
        }
        watching = true;
        long now = System.currentTimeMillis();
        // Overlap queries for delayed events. Keep the last result during long uninterrupted games.
        long from = lastQuery == 0 || lastQuery > now ? now - 60_000
                : Math.max(now - 660_000, lastQuery - 3_000);
        try {
            UsageEvents events = usage.queryEvents(from, now + 1);
            if (events == null) return game;
            String latest = null;
            while (events.getNextEvent(event)) {
                // MOVE_TO_FOREGROUND is also ACTIVITY_RESUMED on Android 10 and later.
                if (event.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND) {
                    latest = event.getPackageName();
                }
            }
            lastQuery = now;
            if (latest != null && !latest.equals(foreground)) {
                game = isMuted(latest);
                foreground = latest;
            }
            return game;
        } catch (SecurityException denied) {
            reset();
            return false;
        }
    }

    private boolean isMuted(String pkg) {
        if (context.getPackageName().equals(pkg)) return false;
        String key = OVERRIDE + pkg;
        if (prefs.contains(key)) return prefs.getBoolean(key, false);
        try {
            return isGame(context.getPackageManager().getApplicationInfo(pkg, 0));
        } catch (PackageManager.NameNotFoundException unavailable) {
            return false;
        }
    }
}
