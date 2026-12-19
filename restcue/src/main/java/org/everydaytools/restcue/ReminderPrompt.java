package org.everydaytools.restcue;

import android.annotation.SuppressLint;
import android.content.Context;
import android.os.Build;
import android.view.KeyEvent;
import android.view.View;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import static org.everydaytools.restcue.Ui.*;

final class ReminderPrompt {
    private ReminderPrompt() {}

    private static void closeOnBack(View panel, Runnable dismiss) {
        panel.setFocusableInTouchMode(true);
        if (Build.VERSION.SDK_INT < 33) {
            handleLegacyBack(panel, dismiss);
            return;
        }
        panel.addOnAttachStateChangeListener(new View.OnAttachStateChangeListener() {
            private final OnBackInvokedCallback back = dismiss::run;
            private OnBackInvokedDispatcher dispatcher;

            @Override public void onViewAttachedToWindow(View v) {
                dispatcher = v.findOnBackInvokedDispatcher();
                if (dispatcher != null) {
                    dispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, back);
                }
            }

            @Override public void onViewDetachedFromWindow(View v) {
                if (dispatcher != null) dispatcher.unregisterOnBackInvokedCallback(back);
                dispatcher = null;
            }
        });
    }

    // Android 9–12 deliver Back to this overlay as a key event.
    @SuppressLint("GestureBackNavigation")
    private static void handleLegacyBack(View panel, Runnable dismiss) {
        panel.setOnKeyListener((v, key, event) -> {
            if (key != KeyEvent.KEYCODE_BACK) return false;
            if (event.getAction() == KeyEvent.ACTION_UP) dismiss.run();
            return true;
        });
    }

    static ScrollView create(Context c, boolean manual, boolean canLock, String message,
                             Runnable confirm, Runnable dismiss) {
        ScrollView panel = new ScrollView(c);
        closeOnBack(panel, dismiss);
        panel.setBackground(surface(c, 24));
        panel.setClipToOutline(true);
        panel.setVerticalScrollBarEnabled(false);
        LinearLayout card = column(c);
        pad(card, 16, 16, 16, 16);
        panel.addView(card);
        LinearLayout heading = row(c);
        heading.setBackground(heroSurface(c));
        pad(heading, 16, 12, 8, 12);
        LinearLayout copy = column(c);
        heading.addView(copy, new LinearLayout.LayoutParams(0, -2, 2));
        add(copy, text(c, manual ? "躺姿提醒 · 手动测试" : "躺姿提醒", 13, R.color.hero_muted, 550), 0);
        TextView title = text(c, "您在床上吗？", 25, R.color.hero_ink, 700);
        title.setAccessibilityHeading(true);
        add(copy, title, 8);
        heading.addView(new PostureArt(c), new LinearLayout.LayoutParams(0, dp(c, 75), 1));
        add(card, heading, 0);
        TextView body = text(c, message, 15, R.color.muted, 400);
        pad(body, 3, 0, 3, 0);
        add(card, body, 16);
        add(card, button(c, canLock ? "确认并息屏" : "我会坐起来",
                R.color.accent, R.color.on_accent, confirm), 20);
        add(card, button(c, manual ? "关闭测试" : "没有躺着 · 暂缓 10 分钟",
                R.color.soft, R.color.accent, dismiss), 8);
        return panel;
    }
}
