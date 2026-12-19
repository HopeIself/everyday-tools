package org.everydaytools.restcue;

import android.app.Activity;
import android.app.Dialog;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.view.Gravity;
import android.view.Window;
import android.view.WindowManager;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import java.util.function.IntConsumer;
import static org.everydaytools.restcue.Ui.*;

final class DelaySheet {
    private DelaySheet() {}

    static void show(Activity a, int current, IntConsumer apply) {
        Dialog dialog = new Dialog(a);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        dialog.setTitle("多久后提醒");
        LinearLayout sheet = column(a);
        sheet.setBackground(surface(a, 25));
        pad(sheet, 20, 22, 20, 14);
        section(sheet, "多久后提醒", 0);
        add(sheet, text(a, "持续保持疑似躺姿达到这个时间后，弹出提醒。", 14, R.color.muted, 400), 7);
        for (int seconds : MonitorService.HOLD_OPTIONS_SECONDS) {
            boolean selected = seconds == current;
            LinearLayout choice = row(a);
            choice.setMinimumHeight(dp(a, 50));
            choice.setBackground(ripple(a, shape(a, selected ? R.color.soft : R.color.surface, 14)));
            pad(choice, 14, 8, 14, 8);
            beside(choice, text(a, a.getString(R.string.delay_value, seconds), 16,
                    selected ? R.color.accent : R.color.ink, selected ? 650 : 450), 0, true);
            if (selected) {
                ImageView check = icon(a, R.drawable.ic_check, 20, R.color.accent);
                choice.addView(check);
            }
            choice.setSelected(selected);
            action(choice, () -> { dialog.dismiss(); apply.accept(seconds); });
            add(sheet, choice, seconds == MonitorService.HOLD_OPTIONS_SECONDS[0] ? 16 : 3);
        }
        add(sheet, button(a, "取消", R.color.page, R.color.muted, dialog::dismiss), 10);
        ScrollView container = new ScrollView(a);
        container.setVerticalScrollBarEnabled(false);
        container.addView(sheet);
        pad(container, 8, 0, 8, 8);
        dialog.setContentView(container);
        Window window = dialog.getWindow();
        window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        window.setGravity(Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        window.setDimAmount(.4f);
        window.setLayout(Math.min(a.getResources().getDisplayMetrics().widthPixels, dp(a, 520)),
                WindowManager.LayoutParams.WRAP_CONTENT);
        dialog.setCanceledOnTouchOutside(true);
        dialog.show();
    }
}
