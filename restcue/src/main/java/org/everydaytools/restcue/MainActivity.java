package org.everydaytools.restcue;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.admin.DevicePolicyManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import static org.everydaytools.restcue.Ui.*;

public final class MainActivity extends Activity {
    private static final int OVERLAY = 11, ADMIN = 12, NOTIFY = 13, FACE = 14;
    private final Handler main = new Handler(Looper.getMainLooper());
    private HomePage home;
    private ScrollView settings;
    private TextView pageTitle, windowState, lockState, cameraState, delayState, gripState, gameState;
    private LinearLayout homeTab, settingsTab;
    private OnBackInvokedCallback backToHome;
    private String pending;
    private boolean inSettings, resumed;
    private long watchStartUntil;
    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            boolean active = MonitorService.monitoring;
            home.showStatus(active, active && MonitorService.listening, active ? MonitorService.status : "尚未开启",
                    active ? MonitorService.detail : "开启后，在其他应用里也能收到躺姿提醒。",
                    active ? MonitorService.progress : 0);
            if (resumed && !inSettings && (active || SystemClock.uptimeMillis() < watchStartUntil)) {
                main.postDelayed(this, 500);
            }
        }
    };

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if (saved != null) pending = saved.getString("pending");
        LinearLayout root = screen(this);
        root.addView(header());
        FrameLayout content = new FrameLayout(this);
        root.addView(content, new LinearLayout.LayoutParams(-1, 0, 1));
        home = new HomePage(this);
        settings = buildSettings();
        content.addView(home.view);
        content.addView(settings);
        root.addView(navigation());
        setContentView(root);
        showPage(saved != null && saved.getBoolean("settings"));
        if (saved != null) {
            home.view.post(() -> home.view.scrollTo(0, saved.getInt("homeScroll")));
            settings.post(() -> settings.scrollTo(0, saved.getInt("settingsScroll")));
        }
    }

    private View header() {
        LinearLayout wrap = boundedColumn(this);
        pad(wrap, 20, 10, 20, 12);
        LinearLayout bar = row(this);
        add(wrap, bar, 0);
        ImageView brand = new ImageView(this);
        brand.setImageResource(R.drawable.ic_rest);
        brand.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        bar.addView(brand, new LinearLayout.LayoutParams(dp(this, 38), dp(this, 38)));
        pageTitle = text(this, "", 24, R.color.ink, 700);
        pageTitle.setAccessibilityHeading(true);
        beside(bar, pageTitle, 10, true);
        LinearLayout preview = row(this);
        preview.setGravity(Gravity.CENTER);
        preview.setBackground(ripple(this, surface(this, 24)));
        preview.setMinimumHeight(dp(this, 48));
        preview.setMinimumWidth(dp(this, 48));
        pad(preview, 12, 6, 12, 6);
        preview.addView(icon(this, R.drawable.ic_preview, 19, R.color.accent));
        if (getResources().getConfiguration().fontScale <= 1.35f
                && getResources().getConfiguration().screenWidthDp >= 325) {
            beside(preview, text(this, "预览提醒", 13, R.color.ink, 550), 7, false);
        }
        preview.setContentDescription("预览提醒");
        action(preview, () -> begin(MonitorService.TEST));
        beside(bar, preview, 8, false);
        return centered(wrap);
    }

    private ScrollView buildSettings() {
        LinearLayout page = boundedColumn(this);
        pad(page, 20, 6, 20, 24);
        section(page, "姿态识别", 0);
        LinearLayout recognition = group(page);
        gripState = setting(recognition, R.drawable.ic_grip, R.color.mint_tile, R.color.mint_ink,
                "校准侧躺握姿", "记录坐姿和侧躺时的握法", this::openCalibration);
        divider(recognition, 66);
        cameraState = setting(recognition, R.drawable.ic_camera, R.color.lavender_tile, R.color.lavender_ink,
                "前摄辅助", "短时核对双眼方向，仅在本机处理", this::toggleCamera);
        section(page, "提醒与息屏", 24);
        LinearLayout behavior = group(page);
        delayState = setting(behavior, R.drawable.ic_timer, R.color.lavender_tile, R.color.lavender_ink,
                "多久后提醒", "持续保持疑似躺姿的时间", this::chooseDelay);
        divider(behavior, 66);
        gameState = setting(behavior, R.drawable.ic_game, R.color.mint_tile, R.color.mint_ink,
                "游戏免打扰", "游戏在前台时暂停检测", () ->
                        startActivity(new Intent(this, GameSettingsActivity.class)));
        divider(behavior, 66);
        windowState = setting(behavior, R.drawable.ic_bell, R.color.peach_tile, R.color.peach_ink,
                "悬浮提醒", "在其他应用上显示提醒", this::openOverlay);
        divider(behavior, 66);
        lockState = setting(behavior, R.drawable.ic_lock, R.color.mint_tile, R.color.mint_ink,
                "确认后息屏", "在提醒中确认后锁定屏幕", this::adminRow);
        return scroll(page);
    }

    private LinearLayout group(LinearLayout parent) {
        LinearLayout group = column(this);
        group.setBackground(surface(this, 20));
        group.setClipToOutline(true);
        pad(group, 1, 1, 1, 1);
        add(parent, group, 11);
        return group;
    }

    private TextView setting(LinearLayout group, int drawable, int tint, int ink,
                             String title, String description, Runnable click) {
        LinearLayout item = row(this);
        item.setBackground(ripple(this, shape(this, R.color.surface, 0)));
        pad(item, 14, 15, 12, 15);
        item.addView(iconTile(this, drawable, 39, 21, tint, ink));
        LinearLayout copy = column(this);
        beside(item, copy, 12, true);
        add(copy, text(this, title, 16, R.color.ink, 650), 0);
        add(copy, text(this, description, 13, R.color.muted, 400), 4);
        TextView value = text(this, "", 13, R.color.accent, 550);
        if (getResources().getConfiguration().fontScale > 1.25f
                || getResources().getConfiguration().screenWidthDp < 335) {
            add(copy, value, 4);
        } else {
            beside(item, value, 7, false);
        }
        ImageView next = icon(this, R.drawable.ic_next, 15, R.color.muted);
        LinearLayout.LayoutParams arrow = (LinearLayout.LayoutParams) next.getLayoutParams();
        arrow.setMarginStart(dp(this, 5));
        item.addView(next);
        action(item, click);
        add(group, item, 0);
        return value;
    }

    private View navigation() {
        LinearLayout wrap = boundedColumn(this);
        pad(wrap, 20, 6, 20, 8);
        LinearLayout dock = row(this);
        dock.setBackground(surface(this, 25));
        pad(dock, 5, 5, 5, 5);
        add(wrap, dock, 0);
        homeTab = tab(dock, "监测", R.drawable.ic_monitor, () -> showPage(false));
        settingsTab = tab(dock, "设置", R.drawable.ic_settings, this::openSettings);
        return centered(wrap);
    }

    private LinearLayout tab(LinearLayout dock, String label, int drawable, Runnable click) {
        LinearLayout item = row(this);
        item.setMinimumHeight(dp(this, 48));
        item.setGravity(Gravity.CENTER);
        pad(item, 5, 5, 5, 5);
        item.addView(icon(this, drawable, 21, R.color.muted));
        beside(item, text(this, label, 14, R.color.muted, 600), 8, false);
        item.setContentDescription(label);
        action(item, click);
        dock.addView(item, new LinearLayout.LayoutParams(0, -2, 1));
        return item;
    }

    private void selectTab(LinearLayout tab, boolean selected) {
        int ink = getColor(selected ? R.color.accent : R.color.muted);
        tab.setSelected(selected);
        tab.setBackground(ripple(this, shape(this, selected ? R.color.soft : R.color.surface, 19)));
        ((ImageView) tab.getChildAt(0)).setImageTintList(ColorStateList.valueOf(ink));
        ((TextView) tab.getChildAt(1)).setTextColor(ink);
    }

    private void showPage(boolean showSettings) {
        inSettings = showSettings;
        home.view.setVisibility(showSettings ? View.GONE : View.VISIBLE);
        settings.setVisibility(showSettings ? View.VISIBLE : View.GONE);
        showText(pageTitle, showSettings ? "提醒设置" : "躺姿提醒");
        selectTab(homeTab, !showSettings);
        selectTab(settingsTab, showSettings);
        if (Build.VERSION.SDK_INT >= 33) {
            if (showSettings && backToHome == null) {
                backToHome = () -> showPage(false);
                getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                        OnBackInvokedDispatcher.PRIORITY_DEFAULT, backToHome);
            } else if (!showSettings && backToHome != null) {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backToHome);
                backToHome = null;
            }
        }
        refresh();
    }

    void openSettings() { showPage(true); }

    void openCalibration() { startActivity(new Intent(this, CalibrationActivity.class)); }

    void toggleMonitoring() {
        if (MonitorService.monitoring) {
            pending = null;
            stopService(new Intent(this, MonitorService.class));
            main.postDelayed(this::refresh, 100);
        } else {
            begin(MonitorService.START);
        }
    }

    private void refresh() {
        boolean calibrated = getSharedPreferences(MonitorService.PREFS, MODE_PRIVATE).contains(GripProfile.PREF);
        boolean camera = cameraOn();
        String interval = getString(R.string.delay_value, MonitorService.readHoldSeconds(this));
        home.showOptions(interval, calibrated, camera);
        showText(gripState, calibrated ? "已记录" : "未校准");
        showText(delayState, interval);
        showText(cameraState, camera ? "已开启" : "已关闭");
        showText(gameState, GameMode.enabled(this) ? "已开启" : GameMode.hasAccess(this) ? "已关闭" : "去授权");
        showText(windowState, Settings.canDrawOverlays(this) ? "已允许" : "去授权");
        showText(lockState, LockAdmin.enabled(this) ? "已开启" : "已关闭");
        main.removeCallbacks(ticker);
        if (!inSettings) ticker.run();
    }

    void chooseDelay() {
        int current = MonitorService.readHoldSeconds(this);
        DelaySheet.show(this, current, seconds -> {
            if (seconds == current) return;
            getSharedPreferences(MonitorService.PREFS, MODE_PRIVATE).edit()
                    .putInt(MonitorService.HOLD_SECONDS, seconds).apply();
            if (MonitorService.monitoring) runService(MonitorService.REFRESH);
            refresh();
        });
    }

    private boolean cameraOn() {
        return getSharedPreferences(MonitorService.PREFS,0).getBoolean(MonitorService.CAMERA,false)
                && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    private void toggleCamera() {
        if (cameraOn()) { setCamera(false); return; }
        new AlertDialog.Builder(this).setTitle("启用前摄辅助？")
                .setMessage("在握持角度难以判断时，前摄会短暂开启，用双眼方向区分侧躺和坐着用手机。图像在本机处理，用完即释放。")
                .setNegativeButton("取消",null).setPositiveButton("启用",(d,w) -> {
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) setCamera(true);
                    else requestPermissions(new String[]{Manifest.permission.CAMERA},FACE);
                }).show();
    }

    private void setCamera(boolean on) {
        getSharedPreferences(MonitorService.PREFS,0).edit().putBoolean(MonitorService.CAMERA,on).apply();
        if (MonitorService.monitoring) runService(MonitorService.REFRESH);
        refresh();
    }

    private void begin(String action) {
        pending = action;
        advance();
    }

    private void advance() {
        if (pending == null) return;
        if (!Settings.canDrawOverlays(this)) { openOverlay(); return; }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && !getSharedPreferences(MonitorService.PREFS,0).getBoolean("notification_asked",false)) {
            getSharedPreferences(MonitorService.PREFS,0).edit().putBoolean("notification_asked",true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTIFY);
            return;
        }
        String action = pending;
        pending = null;
        runService(action);
    }

    private void runService(String action) {
        try {
            startForegroundService(new Intent(this,MonitorService.class).setAction(action));
            if (MonitorService.START.equals(action)) watchStartUntil = SystemClock.uptimeMillis() + 5_000;
            main.postDelayed(this::refresh,120);
        } catch (RuntimeException e) { message("无法开启提醒，请在应用前台重试"); }
    }

    private void openOverlay() {
        try {
            startActivityForResult(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,Uri.parse("package:" + getPackageName())),OVERLAY);
        } catch (android.content.ActivityNotFoundException e) { pending = null; message("请在系统设置中开启悬浮窗"); }
    }

    private void openAdmin() {
        Intent i = new Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
                .putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN,LockAdmin.component(this))
                .putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION,getString(R.string.lock_reason));
        try { startActivityForResult(i,ADMIN); }
        catch (android.content.ActivityNotFoundException e) { pending = null; message("此设备未提供锁屏授权入口"); }
    }

    private void adminRow() {
        if (!LockAdmin.enabled(this)) { openAdmin(); return; }
        new AlertDialog.Builder(this).setTitle("关闭息屏授权？")
                .setMessage("之后的弹窗只会提醒你调整姿势。")
                .setNegativeButton("保留",null).setPositiveButton("关闭授权",(d,w) -> {
                    getSystemService(DevicePolicyManager.class).removeActiveAdmin(LockAdmin.component(this));
                    main.postDelayed(this::refresh,500);
                }).show();
    }

    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        if (code != OVERLAY || pending == null) return;
        if (Settings.canDrawOverlays(this)) main.post(this::advance);
        else { pending = null; message("请允许悬浮提醒，以便在浏览其他应用时看到提醒"); }
    }

    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if (code == FACE) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) setCamera(true);
            else message("已保留传感器检测模式");
        } else if (code == NOTIFY) main.post(this::advance);
    }

    private void message(String text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    @Override public void onBackPressed() {
        if (inSettings) showPage(false);
        else super.onBackPressed();
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("pending", pending);
        out.putBoolean("settings", inSettings);
        out.putInt("homeScroll", home.view.getScrollY());
        out.putInt("settingsScroll", settings.getScrollY());
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        refresh();
    }

    @Override protected void onPause() {
        resumed = false;
        main.removeCallbacks(ticker);
        super.onPause();
    }

    @Override protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        if (Build.VERSION.SDK_INT >= 33 && backToHome != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backToHome);
        }
        super.onDestroy();
    }
}
