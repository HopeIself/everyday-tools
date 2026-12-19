package org.everydaytools.restcue;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.CheckedTextView;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.text.Collator;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import static org.everydaytools.restcue.Ui.*;

public final class GameSettingsActivity extends Activity {
    private final List<Entry> apps = new ArrayList<>();
    private LinearLayout choices;
    private SharedPreferences prefs;
    private TextView description, count;
    private Button toggle;
    private EditText search;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        prefs = getSharedPreferences(MonitorService.PREFS, MODE_PRIVATE);
        LinearLayout root = screen(this);
        LinearLayout page = boundedColumn(this);
        pad(page, 20, 10, 20, 0);
        LinearLayout bar = row(this);
        ImageView back = icon(this, R.drawable.ic_back, 48, R.color.ink);
        back.setBackground(ripple(this, surface(this, 24)));
        pad(back, 13, 13, 13, 13);
        back.setContentDescription("返回");
        back.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
        action(back, this::finish);
        bar.addView(back);
        beside(bar, text(this, "游戏免打扰", 23, R.color.ink, 700), 12, true);
        add(page, bar, 0);

        root.addView(centered(page));
        LinearLayout header = boundedColumn(this);
        pad(header, 20, 14, 20, 18);
        LinearLayout card = column(this);
        card.setBackground(surface(this, 20));
        pad(card, 16, 16, 16, 16);
        description = text(this, "", 15, R.color.ink, 450);
        add(card, description, 0);
        toggle = button(this, "", R.color.accent, R.color.on_accent, this::toggleMode);
        add(card, toggle, 14);
        add(header, card, 0);
        count = text(this, "正在读取应用列表…", 18, R.color.ink, 650);
        add(header, count, 22);
        add(header, text(this, "系统标记的游戏会自动勾选。漏掉的游戏可以手动勾选。", 14, R.color.muted, 400), 6);
        search = new EditText(this);
        search.setHint("搜索应用名称或包名");
        search.setHintTextColor(getColor(R.color.muted));
        search.setTextColor(getColor(R.color.ink));
        search.setTextSize(15);
        search.setSingleLine();
        search.setBackground(surface(this, 14));
        search.setMinimumHeight(dp(this, 48));
        pad(search, 14, 9, 14, 9);
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable s) { filterApps(); }
        });
        add(header, search, 12);
        choices = column(this);
        add(header, choices, 10);
        root.addView(scroll(header), new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(root);
        new Thread(this::loadApps, "game-picker").start();
    }

    @Override protected void onResume() {
        super.onResume();
        renderMode();
    }

    private void renderMode() {
        if (!GameMode.hasAccess(this)) {
            description.setText("请在系统中为「躺姿提醒」允许使用情况访问权限。授权后自动开启，仅在本机判断前台应用，不保存使用记录。");
            toggle.setText("去授权");
        } else if (GameMode.enabled(this)) {
            description.setText("已开启。进入勾选的应用后，暂停姿态检测并收起提醒。离开后自动恢复。");
            toggle.setText("关闭游戏免打扰");
        } else {
            description.setText("已关闭。开启后，使用下方勾选的应用时会暂停姿态检测。");
            toggle.setText("开启游戏免打扰");
        }
    }

    private void toggleMode() {
        if (GameMode.hasAccess(this)) {
            prefs.edit().putBoolean(GameMode.ENABLED, !GameMode.enabled(this)).apply();
            renderMode();
            return;
        }
        prefs.edit().putBoolean(GameMode.ENABLED, true).apply();
        Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS,
                Uri.parse("package:" + getPackageName()));
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException missing) {
            try {
                startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
            } catch (ActivityNotFoundException | SecurityException unavailable) {
                Toast.makeText(this, "请在系统设置中搜索“使用情况访问权限”并允许躺姿提醒", Toast.LENGTH_LONG).show();
            }
        }
    }

    private void loadApps() {
        PackageManager pm = getPackageManager();
        Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        Set<String> seen = new HashSet<>();
        List<Entry> entries = new ArrayList<>();
        for (ResolveInfo result : pm.queryIntentActivities(launcher, 0)) {
            ApplicationInfo info = result.activityInfo.applicationInfo;
            String pkg = info.packageName;
            if (pkg.equals(getPackageName()) || !seen.add(pkg)) continue;
            boolean game = GameMode.isGame(info);
            entries.add(new Entry(pkg, info.loadLabel(pm).toString(), game,
                    prefs.getBoolean(GameMode.OVERRIDE + pkg, game)));
        }
        Collator names = Collator.getInstance(Locale.CHINA);
        entries.sort((a, b) -> a.selected != b.selected ? Boolean.compare(b.selected, a.selected)
                : names.compare(a.name, b.name));
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed()) return;
            apps.addAll(entries);
            for (Entry entry : apps) addChoice(entry);
            filterApps();
        });
    }

    private void addChoice(Entry entry) {
        CheckedTextView row = (CheckedTextView) getLayoutInflater().inflate(
                android.R.layout.simple_list_item_multiple_choice, choices, false);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setMinimumHeight(dp(this, 56));
        row.setTextSize(16);
        row.setTextColor(getColor(R.color.ink));
        row.setBackground(ripple(this, shape(this, R.color.page, 12)));
        pad(row, 10, 10, 8, 10);
        row.setText(entry.name);
        row.setChecked(entry.selected);
        action(row, () -> {
            entry.selected = !entry.selected;
            row.setChecked(entry.selected);
            String key = GameMode.OVERRIDE + entry.pkg;
            SharedPreferences.Editor editor = prefs.edit();
            if (entry.selected == entry.game) editor.remove(key);
            else editor.putBoolean(key, entry.selected);
            editor.apply();
            updateCount();
        });
        add(choices, row, 0);
    }

    private void filterApps() {
        String query = search.getText().toString().trim().toLowerCase(Locale.ROOT);
        int matches = 0;
        for (int i = 0; i < apps.size(); i++) {
            Entry entry = apps.get(i);
            boolean match = entry.name.toLowerCase(Locale.ROOT).contains(query)
                    || entry.pkg.toLowerCase(Locale.ROOT).contains(query);
            choices.getChildAt(i).setVisibility(match ? View.VISIBLE : View.GONE);
            if (match) matches++;
        }
        if (matches == 0) count.setText("未找到匹配的应用");
        else updateCount();
    }

    private void updateCount() {
        int selected = 0;
        for (Entry app : apps) if (app.selected) selected++;
        count.setText(getString(R.string.muted_app_count, selected));
    }

    private static final class Entry {
        final String pkg, name;
        final boolean game;
        boolean selected;

        Entry(String pkg, String name, boolean game, boolean selected) {
            this.pkg = pkg;
            this.name = name;
            this.game = game;
            this.selected = selected;
        }
    }

}
