package org.everydaytools.restcue;

import android.Manifest;
import android.app.Activity;
import android.app.Application;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.admin.DevicePolicyManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.graphics.PixelFormat;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.hardware.display.DisplayManager;
import android.os.Binder;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Display;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Toast;
import static org.everydaytools.restcue.Ui.*;

public final class MonitorService extends Service implements SensorEventListener, DisplayManager.DisplayListener {
    static final String START = "start", STOP = "stop", TEST = "test", REFRESH = "refresh";
    static final String CALIBRATE = "calibrate";
    static final String PREFS = "user", CAMERA = "camera_assist";
    static final String HOLD_SECONDS = "hold_seconds";
    static final int[] HOLD_OPTIONS_SECONDS = {8, 15, 30};
    static volatile boolean monitoring;
    // The service can stay enabled while posture sensing is paused.
    static volatile boolean listening;
    static volatile String status = "尚未开启", detail = "";
    static volatile int progress;
    private static final String CHANNEL = "posture";
    private static final int NOTICE = 47;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final PostureDetector detector = new PostureDetector();
    private final MonitorSchedule schedule = new MonitorSchedule();
    private SensorManager sensors;
    private DisplayManager displays;
    private PowerManager power;
    private KeyguardManager keyguard;
    private int lastDisplayState = Display.STATE_UNKNOWN;
    private FaceProbe probe;
    private GameMode games;
    private boolean gamePaused;
    private View prompt;
    private boolean cameraEnabled, previewPrompt, calibrating;
    private int holdSeconds;
    private long pauseUntil, lastReport;
    private final Runnable resume = this::sync;
    private final Runnable unanswered = () -> leavePrompt(120_000);
    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            checkScreenNow();
        }
    };
    private final Application.ActivityLifecycleCallbacks appScreens = new Application.ActivityLifecycleCallbacks() {
        @Override public void onActivityResumed(Activity activity) {
            if (activity instanceof MainActivity || activity instanceof GameSettingsActivity) checkScreenNow();
        }
        @Override public void onActivityCreated(Activity activity, Bundle state) {}
        @Override public void onActivityStarted(Activity activity) {}
        @Override public void onActivityPaused(Activity activity) {
            if (activity instanceof GameSettingsActivity) {
                games.reset();
                checkScreenNow();
            }
        }
        @Override public void onActivityStopped(Activity activity) {}
        @Override public void onActivitySaveInstanceState(Activity activity, Bundle state) {}
        @Override public void onActivityDestroyed(Activity activity) {}
    };

    @Override public void onCreate() {
        super.onCreate();
        sensors = getSystemService(SensorManager.class);
        power = getSystemService(PowerManager.class);
        keyguard = getSystemService(KeyguardManager.class);
        games = new GameMode(this);
        probe = new FaceProbe(this, (dx,dy,turns) -> detector.observeEyes(SystemClock.elapsedRealtime(),dx,dy,turns));
        displays = getSystemService(DisplayManager.class);
        displays.registerDisplayListener(this, main);
        onDisplayChanged(Display.DEFAULT_DISPLAY);
        loadProfile();
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF);
        f.addAction(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_USER_PRESENT);
        // All three actions are protected system broadcasts. System UI may run under another UID.
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, f, Context.RECEIVER_EXPORTED);
        else registerReceiver(screen, f);
        getApplication().registerActivityLifecycleCallbacks(appScreens);
        getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL,"躺姿检测",NotificationManager.IMPORTANCE_LOW));
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? STOP : intent.getAction();
        if (STOP.equals(action)) { stopSelf(); return START_NOT_STICKY; }
        boolean test = TEST.equals(action);
        if (START.equals(action) || REFRESH.equals(action)) monitoring = true;
        holdSeconds = readHoldSeconds(this);
        cameraEnabled = monitoring && getSharedPreferences(PREFS,0).getBoolean(CAMERA,false)
                && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
        try {
            foreground();
        } catch (SecurityException e) {
            cameraEnabled = false;
            foreground();
        }
        if (!Settings.canDrawOverlays(this)) {
            toast("请先允许悬浮提醒");
            stopSelf();
        } else if (test) {
            showPrompt(true, detector.pose);
        } else {
            if (START.equals(action)) pauseUntil = 0;
            if (REFRESH.equals(action)) {
                games.reset();
                stopSensors();
            }
            sync();
        }
        return START_NOT_STICKY;
    }

    static int readHoldSeconds(Context context) {
        int saved = context.getSharedPreferences(PREFS, MODE_PRIVATE)
                .getInt(HOLD_SECONDS, HOLD_OPTIONS_SECONDS[0]);
        for (int seconds : HOLD_OPTIONS_SECONDS) {
            if (seconds == saved) return seconds;
        }
        return HOLD_OPTIONS_SECONDS[0];
    }

    private void loadProfile() {
        detector.setProfile(GripProfile.decode(getSharedPreferences(PREFS, MODE_PRIVATE)
                .getString(GripProfile.PREF, null)));
    }

    @Override public void onDisplayChanged(int id) {
        if (id != Display.DEFAULT_DISPLAY) return;
        Display display = displays.getDisplay(id);
        detector.setScreenRotation(display == null ? -1 : display.getRotation());
        int displayState = display == null ? Display.STATE_UNKNOWN : display.getState();
        if (lastDisplayState != displayState) {
            lastDisplayState = displayState;
            checkScreenNow();
        }
    }
    @Override public void onDisplayAdded(int id) { onDisplayChanged(id); }
    @Override public void onDisplayRemoved(int id) { onDisplayChanged(id); }

    private Notification notification() {
        int immutable = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent open = PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),immutable);
        PendingIntent stop = PendingIntent.getService(this,1,new Intent(this,MonitorService.class).setAction(STOP),immutable);
        return new Notification.Builder(this,CHANNEL)
                .setSmallIcon(R.drawable.ic_status).setContentTitle("躺姿提醒")
                .setContentText(gamePaused ? "游戏免打扰 · 离开游戏后恢复检测"
                        : monitoring ? "正在监测 · 点此查看状态" : "正在测试确认弹窗")
                .setOnlyAlertOnce(true).setOngoing(true).setContentIntent(open)
                .addAction(new Notification.Action.Builder(null,"停止",stop).build()).build();
    }

    private void foreground() {
        Notification n = notification();
        if (Build.VERSION.SDK_INT >= 29) {
            int type = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0;
            if (cameraEnabled && Build.VERSION.SDK_INT >= 30) type |= ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA;
            startForeground(NOTICE,n,type);
        } else startForeground(NOTICE,n);
    }

    private boolean interactive() {
        return power.isInteractive() && !keyguard.isKeyguardLocked();
    }

    private void checkScreenNow() {
        schedule.resetBackoff();
        sync();
    }

    private void setGamePaused(boolean paused) {
        if (gamePaused == paused) return;
        gamePaused = paused;
        if (Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED) {
            getSystemService(NotificationManager.class).notify(NOTICE, notification());
        }
    }

    private void pauseForGame() {
        main.removeCallbacks(resume);
        hidePrompt();
        if (!monitoring) {
            stopSelf();
            return;
        }
        if (listening) stopSensors();
        setGamePaused(true);
        showState("游戏免打扰", "离开游戏后自动恢复检测", 0);
        main.postDelayed(resume, 2_000);
    }

    private void sync() {
        main.removeCallbacks(resume);
        if (!monitoring && prompt == null) return;
        boolean screenOn = power.isInteractive();
        long left = pauseUntil - SystemClock.elapsedRealtime();
        MonitorSchedule.State state = schedule.update(screenOn, screenOn && keyguard.isKeyguardLocked(), left);
        if (state == MonitorSchedule.State.SCREEN_OFF || state == MonitorSchedule.State.KEYGUARD) {
            if (listening) stopSensors();
            hidePrompt();
            boolean locked = state == MonitorSchedule.State.KEYGUARD;
            showState(locked ? "等待解锁" : "屏幕已关闭","解锁后会继续观察握持姿态",0);
            if (!monitoring) stopSelf();
            else if (locked && !calibrating) main.postDelayed(resume, schedule.nextCheckMs);
            return;
        }
        if (calibrating) return;
        if (prompt == null && state == MonitorSchedule.State.SNOOZED) {
            if (listening) stopSensors();
            showState("提醒已暂缓","约 " + ((left+59_999)/60_000) + " 分钟后继续检测",0);
            main.postDelayed(resume, schedule.nextCheckMs);
            return;
        }
        if (games.inGame()) {
            pauseForGame();
            return;
        }
        setGamePaused(false);
        if (games.watching()) main.postDelayed(resume, prompt == null ? 2_000 : 800);
        if (prompt != null || !monitoring) return;
        if (listening) return;
        Sensor accel = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if (accel == null || !sensors.registerListener(this,accel,50_000)) {
            toast("无法读取加速度计，检测已停止");
            stopSelf();
            return;
        }
        Sensor gyro = sensors.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        if (gyro != null) sensors.registerListener(this,gyro,50_000);
        listening = true;
        detector.reset();
        showState("正在观察","正在读取屏幕朝向",0);
    }

    private void stopSensors() {
        if (listening) sensors.unregisterListener(this);
        listening = false;
        probe.cancel();
        detector.reset();
    }

    @Override public void onSensorChanged(SensorEvent e) {
        if (!listening) return;
        long now = e.timestamp / 1_000_000;
        float[] v = e.values;
        if (e.sensor.getType() == Sensor.TYPE_GYROSCOPE) { detector.gyro(now,v[0],v[1],v[2]); return; }
        boolean ask = detector.sample(now,v[0],v[1],v[2],cameraEnabled,holdSeconds);
        if (ask) { showPrompt(false,detector.pose); return; }
        if (detector.wantsFace) probe.request(); else probe.cancel();
        if (now - lastReport < 300) return;
        lastReport = now;
        switch (detector.pose) {
            case SUPINE:
            case SIDE:
            case PERSONAL:
            case SHARED_GRIP:
                long targetMs = holdSeconds * 1000L;
                String title;
                if (detector.pose == PostureDetector.Pose.PERSONAL) title = "符合你的侧躺握姿";
                else if (detector.pose == PostureDetector.Pose.SHARED_GRIP) title = "符合约定询问的握姿";
                else title = detector.pose == PostureDetector.Pose.SUPINE ? "疑似仰躺" : "疑似侧躺";
                showState(title,
                        detector.heldPoseMs >= targetMs ? "正在确认手机是否仍在手中"
                                : "已持续 " + (detector.heldPoseMs/1000) + " 秒，满 " + holdSeconds + " 秒时提醒",
                        (int)(100 * detector.heldPoseMs / targetMs));
                break;
            case CHECK_SIDE:
                showState("正在观察",!cameraEnabled ? "这个角度也常见于坐姿，可点“校准侧躺握姿”"
                        : probe.scanning() ? "前摄正在核对头部方向"
                        : detector.uprightFace ? "已核对头部方向，未见明显侧躺迹象"
                        : cameraEnabled && !probe.note.isEmpty() ? probe.note : "正在判断是否侧躺",0);
                break;
            case STILL: showState("正在观察","等待姿势稳定，平放时会暂停计时",0); break;
            default: showState("正在观察","当前握持姿态未触发提醒",0);
        }
    }

    private void showPrompt(boolean manual, PostureDetector.Pose pose) {
        if (prompt != null) return;
        if (!interactive()) {
            if (monitoring) sync(); else stopSelf();
            return;
        }
        // A game can launch between two scheduled checks or just before the hold deadline.
        if (games.inGame()) {
            pauseForGame();
            return;
        }
        if (!Settings.canDrawOverlays(this)) {
            toast("悬浮提醒已关闭，检测已停止"); stopSelf(); return;
        }
        stopSensors();
        boolean canLock = LockAdmin.enabled(this);
        String message;
        if (manual) {
            message = canLock ? "点“确认并息屏”会立即锁定屏幕。" : "这是提醒预览。检测到躺姿时，你会看到这个弹窗。";
        } else if (pose == PostureDetector.Pose.SHARED_GRIP) {
            message = "你坐着和侧躺时都会这样拿手机。看看自己现在的姿势，要坐起来歇一会儿吗？";
        } else if (pose == PostureDetector.Pose.PERSONAL) {
            message = "手机角度接近你记录的侧躺握姿。要坐起来，或放下手机看看远处吗？";
        } else {
            String position = pose == PostureDetector.Pose.SIDE ? "侧躺" : "仰躺";
            message = "看起来你正" + position + "着用手机。坐起来，或放下手机看看远处吧。";
        }
        View card = ReminderPrompt.create(this, manual, canLock, message,
                canLock ? this::confirmAndLock : () -> leavePrompt(60_000), () -> leavePrompt(600_000));
        WindowManager wm = getSystemService(WindowManager.class);
        int width = Math.min(dp(this,380),getResources().getDisplayMetrics().widthPixels - dp(this,32));
        WindowManager.LayoutParams layout = new WindowManager.LayoutParams(width,-2,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,WindowManager.LayoutParams.FLAG_DIM_BEHIND,
                PixelFormat.TRANSLUCENT);
        layout.gravity = Gravity.CENTER;
        layout.dimAmount = 0.5f;
        layout.setTitle("躺姿提醒 · 确认");
        try {
            wm.addView(card,layout);
            prompt = card;
            previewPrompt = manual;
            card.requestFocus();
            showState(manual ? "正在测试提醒" : "等待你的确认",canLock ? "点“确认并息屏”可锁屏" : "请选择是否调整姿势",100);
            main.postDelayed(unanswered,45_000);
            if (games.watching()) {
                main.removeCallbacks(resume);
                main.postDelayed(resume, 800);
            }
        } catch (RuntimeException e) {
            toast("无法显示弹窗，请检查悬浮窗授权");
            stopSelf();
        }
    }

    private void confirmAndLock() {
        if (prompt == null) return;
        if (games.inGame()) {
            pauseForGame();
            return;
        }
        try {
            getSystemService(DevicePolicyManager.class).lockNow();
        } catch (SecurityException e) {
            toast("息屏授权已关闭，已切换为姿势提醒");
        }
        leavePrompt(60_000);
    }

    private void leavePrompt(long delay) {
        if (prompt == null) return;
        if (!previewPrompt) pauseUntil = SystemClock.elapsedRealtime() + delay;
        hidePrompt();
        if (monitoring) sync(); else stopSelf();
    }

    private void hidePrompt() {
        main.removeCallbacks(unanswered);
        if (prompt == null) return;
        getSystemService(WindowManager.class).removeViewImmediate(prompt);
        prompt = null;
        previewPrompt = false;
    }

    private static void showState(String title,String body,int percent) {
        status = title; detail = body; progress = Math.min(100,percent);
    }
    private void toast(String msg) { Toast.makeText(this,msg,Toast.LENGTH_LONG).show(); }
    @Override public void onAccuracyChanged(Sensor sensor,int accuracy) {}
    @Override public IBinder onBind(Intent intent) {
        if (!CALIBRATE.equals(intent.getAction())) return null;
        pauseForCalibration();
        return new Binder();
    }
    @Override public void onRebind(Intent intent) { pauseForCalibration(); }
    private void pauseForCalibration() {
        calibrating = true;
        main.removeCallbacks(resume);
        stopSensors();
        hidePrompt();
        showState("正在校准","返回首页后继续检测",0);
    }
    @Override public boolean onUnbind(Intent intent) {
        calibrating = false;
        loadProfile();
        sync();
        return true;
    }
    @Override public void onDestroy() {
        monitoring = false;
        main.removeCallbacksAndMessages(null);
        hidePrompt();
        stopSensors();
        probe.close();
        getApplication().unregisterActivityLifecycleCallbacks(appScreens);
        displays.unregisterDisplayListener(this);
        unregisterReceiver(screen);
        showState("尚未开启","",0);
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
