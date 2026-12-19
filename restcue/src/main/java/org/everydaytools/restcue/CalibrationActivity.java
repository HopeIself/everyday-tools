package org.everydaytools.restcue;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.ServiceConnection;
import android.content.SharedPreferences;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ImageView;
import android.widget.TextView;
import android.widget.Toast;
import static org.everydaytools.restcue.Ui.*;

public final class CalibrationActivity extends Activity implements SensorEventListener {
    private final Handler main = new Handler(Looper.getMainLooper());
    private SensorManager sensors;
    private SharedPreferences prefs;
    private GripCapture capture;
    private double[] seated, lying;
    private TextView stageLabel, step, instruction, feedback;
    private View secondSegment;
    private PostureArt art;
    private Button record, retry;
    private boolean bound;
    private final ServiceConnection connection = new ServiceConnection() {
        @Override public void onServiceConnected(ComponentName name, IBinder service) {}
        @Override public void onServiceDisconnected(ComponentName name) {}
    };
    private final Runnable timeout = () -> {
        stopCapture();
        report("没能读到连续稳定的角度。拿稳手机后可以重试。");
    };

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        sensors = getSystemService(SensorManager.class);
        prefs = getSharedPreferences(MonitorService.PREFS, MODE_PRIVATE);
        if (saved != null) {
            seated = saved.getDoubleArray("seated");
            lying = saved.getDoubleArray("lying");
        }
        LinearLayout root = screen(this);
        LinearLayout barWrap = boundedColumn(this);
        pad(barWrap, 20, 10, 20, 12);
        LinearLayout bar = row(this);
        ImageView back = iconTile(this, R.drawable.ic_back, 48, 22, R.color.surface, R.color.ink);
        back.setBackground(ripple(this, surface(this, 24)));
        back.setContentDescription("返回");
        back.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
        action(back, this::finish);
        bar.addView(back);
        TextView title = text(this, "握姿校准", 24, R.color.ink, 700);
        title.setAccessibilityHeading(true);
        beside(bar, title, 12, true);
        add(barWrap, bar, 0);
        root.addView(centered(barWrap));

        LinearLayout page = boundedColumn(this);
        pad(page, 20, 3, 20, 24);
        LinearLayout hero = column(this);
        hero.setBackground(heroSurface(this));
        pad(hero, 20, 17, 20, 21);
        add(page, hero, 0);
        LinearLayout band = row(this);
        add(hero, band, 0);
        LinearLayout copy = column(this);
        band.addView(copy, new LinearLayout.LayoutParams(0, -2, 1.25f));
        stageLabel = text(this, "", 13, R.color.hero_muted, 550);
        step = text(this, "", 26, R.color.hero_ink, 700);
        step.setAccessibilityHeading(true);
        add(copy, stageLabel, 0);
        add(copy, step, 9);
        art = new PostureArt(this);
        band.addView(art, new LinearLayout.LayoutParams(0, dp(this, 100), 1));
        LinearLayout steps = row(this);
        steps.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        View first = new View(this);
        first.setBackground(shape(this, R.color.hero_button, 3));
        steps.addView(first, new LinearLayout.LayoutParams(0, dp(this, 4), 1));
        secondSegment = new View(this);
        LinearLayout.LayoutParams second = new LinearLayout.LayoutParams(0, dp(this, 4), 1);
        second.setMarginStart(dp(this, 6));
        steps.addView(secondSegment, second);
        add(hero, steps, 12);

        LinearLayout card = column(this);
        card.setBackground(surface(this, 20));
        pad(card, 18, 18, 18, 18);
        add(page, card, 16);
        LinearLayout timing = row(this);
        timing.addView(iconTile(this, R.drawable.ic_timer, 35, 19, R.color.mint_tile, R.color.mint_ink));
        beside(timing, text(this, "每次记录约 1.5 秒", 16, R.color.ink, 600), 10, true);
        add(card, timing, 0);
        instruction = text(this, "", 16, R.color.muted, 400);
        add(card, instruction, 14);
        feedback = text(this, "", 14, R.color.accent, 550);
        feedback.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        add(card, feedback, 9);
        record = button(this, "", R.color.accent, R.color.on_accent, this::recordOrSave);
        add(card, record, 16);
        retry = button(this, "重新记录", R.color.soft, R.color.accent, () -> { seated = lying = null; render(); });
        add(card, retry, 8);
        if (prefs.contains(GripProfile.PREF)) {
            add(page, button(this, "清除已保存的握姿", R.color.surface, R.color.muted, () -> {
                prefs.edit().remove(GripProfile.PREF).apply();
                done("已清除个人握姿");
            }), 14);
        }
        root.addView(scroll(page), new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(root);
        render();
    }

    private void render() {
        boolean overlap = lying != null;
        stageLabel.setText(seated == null ? "第 1 步 / 共 2 步" : "第 2 步 / 共 2 步");
        secondSegment.setBackground(shape(this, seated == null ? R.color.hero_track : R.color.hero_button, 3));
        art.update(seated == null ? 8 : 58, 0);
        if (overlap) {
            step.setText("两种握姿很接近");
            instruction.setText(R.string.similar_grips);
            record.setText("这种握法也询问");
        } else if (seated == null) {
            step.setText("先记录坐姿");
            instruction.setText("像平时坐着刷手机一样拿好手机，然后点击记录。");
            record.setText("记录坐姿");
        } else {
            step.setText("再记录侧躺");
            instruction.setText("按你通常的方式侧躺，把手机拿到脸旁。保持平时看屏幕的角度，然后点击记录。");
            record.setText("记录侧躺");
        }
        retry.setVisibility(seated != null ? View.VISIBLE : View.GONE);
        feedback.setVisibility(View.GONE);
    }

    private void report(String message) {
        feedback.setVisibility(View.VISIBLE);
        feedback.setText(message);
    }

    private void recordOrSave() {
        if (lying != null) { save(); return; }
        Sensor accel = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        capture = new GripCapture();
        if (accel == null || !sensors.registerListener(this, accel, 50_000)) {
            stopCapture();
            report("无法读取加速度计，请检查系统传感器后重试。");
            return;
        }
        record.setEnabled(false);
        retry.setEnabled(false);
        report("正在记录，请保持平时的拿法…");
        main.postDelayed(timeout, 9_000);
    }

    @Override public void onSensorChanged(SensorEvent e) {
        if (capture == null) return;
        double[] direction = capture.sample(e.timestamp / 1_000_000, e.values[0], e.values[1], e.values[2],
                getWindowManager().getDefaultDisplay().getRotation());
        if (direction == null) return;
        stopCapture();
        if (seated == null) {
            seated = direction;
        } else if (Math.abs(direction[2]) >= 0.95) {
            report("手机接近水平。这项校准用于手机在脸旁的侧躺握法，拿好后可以重试。");
            return;
        } else {
            lying = direction;
            if (!new GripProfile(seated, lying).similar) { save(); return; }
        }
        render();
    }

    private void save() {
        prefs.edit().putString(GripProfile.PREF, new GripProfile(seated, lying).encode()).apply();
        done("侧躺握姿已保存");
    }
    private void done(String message) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
        finish();
    }
    private void stopCapture() {
        main.removeCallbacks(timeout);
        if (capture != null) sensors.unregisterListener(this);
        capture = null;
        record.setEnabled(true);
        retry.setEnabled(true);
    }

    @Override protected void onResume() {
        super.onResume();
        if (MonitorService.monitoring) {
            bound = bindService(new Intent(this, MonitorService.class).setAction(MonitorService.CALIBRATE), connection, 0);
        }
    }
    @Override protected void onPause() {
        if (capture != null) {
            stopCapture();
            report("记录已暂停，回来后可重新记录这一步。");
        }
        if (bound) { unbindService(connection); bound = false; }
        super.onPause();
    }
    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putDoubleArray("seated", seated);
        out.putDoubleArray("lying", lying);
    }
    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
}
