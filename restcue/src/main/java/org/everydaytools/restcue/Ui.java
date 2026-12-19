package org.everydaytools.restcue;

import android.app.Activity;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

final class Ui {
    private Ui() {}

    static int dp(Context c, int value) {
        return Math.round(c.getResources().getDisplayMetrics().density * value);
    }

    static GradientDrawable shape(Context c, int fill, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(c.getColor(fill));
        d.setCornerRadius(dp(c, radius));
        return d;
    }

    static GradientDrawable surface(Context c, int radius) {
        GradientDrawable d = shape(c, R.color.surface, radius);
        d.setStroke(dp(c, 1), c.getColor(R.color.line));
        return d;
    }

    static GradientDrawable heroSurface(Context c) {
        GradientDrawable d = new GradientDrawable(GradientDrawable.Orientation.BL_TR,
                new int[]{c.getColor(R.color.hero_from), c.getColor(R.color.hero_to)});
        d.setCornerRadius(dp(c, 26));
        return d;
    }

    static RippleDrawable ripple(Context c, Drawable base) {
        return new RippleDrawable(ColorStateList.valueOf(c.getColor(R.color.ripple)), base, null);
    }

    static void pad(View v, int l, int t, int r, int b) {
        Context c = v.getContext();
        v.setPaddingRelative(dp(c,l), dp(c,t), dp(c,r), dp(c,b));
    }

    static TextView text(Context c, String label, int sp, int color, int weight) {
        TextView t = new TextView(c);
        t.setText(label);
        t.setTextSize(sp);
        t.setTextColor(c.getColor(color));
        t.setTypeface(Typeface.create(Typeface.create("sans-serif", Typeface.NORMAL), weight, false));
        t.setIncludeFontPadding(false);
        t.setFallbackLineSpacing(true);
        t.setLineSpacing(dp(c,2), 1);
        return t;
    }

    static void showText(TextView view, CharSequence value) {
        if (!TextUtils.equals(view.getText(), value)) view.setText(value);
    }

    static LinearLayout column(Context c) {
        LinearLayout v = new LinearLayout(c);
        v.setOrientation(LinearLayout.VERTICAL);
        return v;
    }

    static LinearLayout row(Context c) {
        LinearLayout v = new LinearLayout(c);
        v.setGravity(Gravity.CENTER_VERTICAL);
        return v;
    }

    static void add(LinearLayout parent, View child, int top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.topMargin = dp(parent.getContext(), top);
        parent.addView(child, p);
    }

    static void beside(LinearLayout parent, View child, int start, boolean expand) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(expand ? 0 : -2, -2, expand ? 1 : 0);
        p.setMarginStart(dp(parent.getContext(), start));
        parent.addView(child, p);
    }

    static ImageView icon(Context c, int drawable, int size, int color) {
        ImageView v = new ImageView(c);
        v.setImageResource(drawable);
        v.setImageTintList(ColorStateList.valueOf(c.getColor(color)));
        v.setScaleType(ImageView.ScaleType.FIT_CENTER);
        v.setLayoutParams(new LinearLayout.LayoutParams(dp(c, size), dp(c, size)));
        v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        return v;
    }

    static ImageView iconTile(Context c, int drawable, int outer, int inner, int bg, int ink) {
        ImageView v = icon(c, drawable, outer, ink);
        v.setBackground(shape(c, bg, outer / 3));
        int inset = (outer - inner) / 2;
        pad(v, inset, inset, inset, inset);
        return v;
    }

    static Button button(Context c, String label, int fill, int ink, Runnable click) {
        Button b = new Button(c, null, android.R.attr.borderlessButtonStyle);
        b.setBackgroundTintList(null);
        b.setStateListAnimator(null);
        b.setBackground(ripple(c, shape(c, fill, 16)));
        b.setText(label);
        b.setTextSize(16);
        b.setTextColor(new ColorStateList(new int[][]{new int[]{-android.R.attr.state_enabled}, new int[]{}},
                new int[]{c.getColor(ink) & 0x66ffffff, c.getColor(ink)}));
        b.setAllCaps(false);
        b.setTypeface(Typeface.create(Typeface.DEFAULT, 650, false));
        b.setMinHeight(dp(c, 50));
        b.setMinimumHeight(dp(c, 50));
        b.setMinWidth(0);
        b.setGravity(Gravity.CENTER);
        pad(b, 12, 10, 12, 10);
        b.setOnClickListener(v -> click.run());
        return b;
    }

    static void action(View v, Runnable click) {
        v.setOnClickListener(ignored -> click.run());
        v.setFocusable(true);
        v.setScreenReaderFocusable(true);
    }

    static void section(LinearLayout parent, String label, int margin) {
        TextView heading = text(parent.getContext(), label, 19, R.color.ink, 700);
        heading.setAccessibilityHeading(true);
        add(parent, heading, margin);
    }

    static void divider(LinearLayout parent, int inset) {
        Context c = parent.getContext();
        View line = new View(c);
        line.setBackgroundColor(c.getColor(R.color.line));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, dp(c, 1));
        lp.setMarginStart(dp(c, inset));
        lp.setMarginEnd(dp(c, 16));
        parent.addView(line, lp);
    }

    static LinearLayout screen(Activity activity) {
        Window w = activity.getWindow();
        if (Build.VERSION.SDK_INT >= 29) {
            w.setStatusBarContrastEnforced(false);
            w.setNavigationBarContrastEnforced(false);
        }
        int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        if (activity.getResources().getBoolean(R.bool.light_bars)) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        w.getDecorView().setSystemUiVisibility(flags);
        LinearLayout root = column(activity);
        root.setBackgroundColor(activity.getColor(R.color.page));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets area = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                        | WindowInsets.Type.ime());
                v.setPadding(area.left, area.top, area.right, area.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        return root;
    }

    // Center the content on tablets while keeping the system-bar backgrounds edge to edge.
    static LinearLayout boundedColumn(Context c) {
        LinearLayout column = new LinearLayout(c) {
            @Override protected void onMeasure(int widthSpec, int heightSpec) {
                int width = Math.min(MeasureSpec.getSize(widthSpec), dp(getContext(), 560));
                super.onMeasure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), heightSpec);
            }
        };
        column.setOrientation(LinearLayout.VERTICAL);
        return column;
    }

    static FrameLayout centered(View content) {
        FrameLayout frame = new FrameLayout(content.getContext());
        frame.addView(content, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL));
        return frame;
    }

    static ScrollView scroll(LinearLayout page) {
        ScrollView scroll = new ScrollView(page.getContext());
        scroll.setVerticalScrollBarEnabled(false);
        scroll.setFillViewport(true);
        scroll.addView(centered(page));
        return scroll;
    }
}
