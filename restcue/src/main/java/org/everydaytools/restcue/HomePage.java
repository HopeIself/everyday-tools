package org.everydaytools.restcue;

import android.content.Context;
import android.text.TextUtils;
import android.view.View;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import static org.everydaytools.restcue.Ui.*;

final class HomePage {
    final ScrollView view;
    private final TextView state, detail, delay, grip, method;
    private final View dot;
    private final PostureArt art;
    private final Button start;

    HomePage(MainActivity a) {
        LinearLayout page = boundedColumn(a);
        pad(page, 20, 3, 20, 24);
        view = scroll(page);

        LinearLayout hero = column(a);
        hero.setBackground(heroSurface(a));
        pad(hero, 20, 18, 20, 19);
        add(page, hero, 0);
        LinearLayout band = row(a);
        add(hero, band, 0);
        LinearLayout copy = column(a);
        band.addView(copy, new LinearLayout.LayoutParams(0, -2, 1.25f));
        LinearLayout label = row(a);
        dot = new View(a);
        dot.setBackground(shape(a, R.color.hero_muted, 6));
        dot.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        label.addView(dot, new LinearLayout.LayoutParams(dp(a, 7), dp(a, 7)));
        beside(label, text(a, "检测状态", 13, R.color.hero_muted, 550), 7, false);
        add(copy, label, 0);
        state = text(a, "", 32, R.color.hero_ink, 700);
        state.setAccessibilityHeading(true);
        add(copy, state, 10);
        art = new PostureArt(a);
        if (a.getResources().getConfiguration().screenWidthDp < 380
                && a.getResources().getConfiguration().fontScale > 1.35f) art.setVisibility(View.GONE);
        band.addView(art, new LinearLayout.LayoutParams(0, dp(a, 108), 1));
        detail = text(a, "", 14, R.color.hero_muted, 400);
        add(hero, detail, 7);
        start = button(a, "开启提醒", R.color.hero_button, R.color.hero_button_ink, a::toggleMonitoring);
        add(hero, start, 16);

        section(page, "快捷调整", 25);
        boolean stacked = a.getResources().getConfiguration().screenWidthDp < 325
                || a.getResources().getConfiguration().fontScale > 1.35f;
        LinearLayout tiles = stacked ? column(a) : new LinearLayout(a);
        tiles.setBaselineAligned(false);
        add(page, tiles, 12);
        LinearLayout delayTile = tile(a, R.drawable.ic_timer, R.color.lavender_tile, R.color.lavender_ink, a::chooseDelay);
        delay = text(a, "", 24, R.color.lavender_ink, 700);
        add(delayTile, delay, 14);
        add(delayTile, text(a, "多久后提醒", 13, R.color.lavender_muted, 450), 4);
        LinearLayout gripTile = tile(a, R.drawable.ic_grip, R.color.mint_tile, R.color.mint_ink, a::openCalibration);
        add(gripTile, text(a, "握姿校准", 22, R.color.mint_ink, 650), 14);
        grip = text(a, "", 13, R.color.mint_muted, 450);
        add(gripTile, grip, 4);
        if (stacked) {
            add(tiles, delayTile, 0);
            add(tiles, gripTile, 10);
        } else {
            tiles.addView(delayTile, new LinearLayout.LayoutParams(0, -2, 1));
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1);
            p.setMarginStart(dp(a, 12));
            tiles.addView(gripTile, p);
        }

        section(page, "识别方式", 24);
        LinearLayout mode = row(a);
        mode.setBackground(ripple(a, surface(a, 19)));
        pad(mode, 15, 15, 13, 15);
        mode.addView(iconTile(a, R.drawable.ic_monitor, 42, 22, R.color.peach_tile, R.color.peach_ink));
        LinearLayout description = column(a);
        beside(mode, description, 12, true);
        method = text(a, "", 16, R.color.ink, 650);
        add(description, method, 0);
        add(description, text(a, "管理握姿与前摄辅助", 13, R.color.muted, 400), 4);
        mode.addView(icon(a, R.drawable.ic_next, 17, R.color.muted));
        action(mode, a::openSettings);
        add(page, mode, 11);
    }

    private LinearLayout tile(Context c, int drawable, int fill, int ink, Runnable click) {
        LinearLayout tile = column(c);
        tile.setBackground(ripple(c, shape(c, fill, 20)));
        pad(tile, 16, 15, 15, 15);
        tile.setMinimumHeight(dp(c, 126));
        LinearLayout top = row(c);
        top.addView(icon(c, drawable, 25, ink));
        top.addView(new View(c), new LinearLayout.LayoutParams(0, 1, 1));
        ImageView next = icon(c, R.drawable.ic_next, 14, ink);
        top.addView(next);
        add(tile, top, 0);
        action(tile, click);
        return tile;
    }

    void showOptions(String interval, boolean calibrated, boolean camera) {
        showText(delay, interval);
        showText(grip, calibrated ? "已记录侧躺握姿" : "未记录侧躺握姿");
        showText(method, camera ? "传感器与前摄辅助" : "运动传感器");
    }

    void showStatus(boolean active, boolean observing, String title, String body, int progress) {
        if (!TextUtils.equals(state.getText(), title)) {
            boolean longTitle = title.length() > 6;
            state.setTextSize(longTitle ? 23 : title.length() > 4 ? 26 : 32);
            LinearLayout.LayoutParams p = (LinearLayout.LayoutParams) art.getLayoutParams();
            p.weight = longTitle ? .4f : 1f;
            art.setLayoutParams(p);
            state.setText(title);
        }
        showText(detail, body);
        if (dot.isActivated() != active) {
            dot.setActivated(active);
            dot.setBackground(shape(dot.getContext(), active ? R.color.mint_indicator : R.color.hero_muted, 6));
        }
        int tilt = title.contains("侧") ? 58 : title.contains("仰") ? -22 : 20;
        art.setEyeOpen(observing);
        art.update(tilt, progress);
        showText(start, active ? "停止提醒" : "开启提醒");
    }
}
