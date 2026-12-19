package org.everydaytools.restcue;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.View;

/** The phone's tilt follows the recognized posture. The outer arc shows the actual hold progress. */
final class PostureArt extends View {
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path curve = new Path();
    private final RectF orbit = new RectF(7, 36, 153, 97);
    private final Shader glow = new RadialGradient(83, 60, 70,
            new int[]{0x608b70b5, 0x20836b9f, 0x007f66a1}, null, Shader.TileMode.CLAMP);
    private final Shader rim = new LinearGradient(-24, -38, 23, 38,
            new int[]{0xfff5edff, 0xffbaa7df, 0xff9984bf}, null, Shader.TileMode.CLAMP);
    private final Shader glass = new LinearGradient(-21, -39, 20, 40,
            new int[]{0xffe9e1fc, 0xffbba8e3, 0xff927bb7}, null, Shader.TileMode.CLAMP);
    private int progress;
    private int angle = 20;
    private boolean eyeOpen = true;

    PostureArt(Context context) {
        super(context);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeJoin(Paint.Join.ROUND);
    }

    void update(int tilt, int percent) {
        if (angle == tilt && progress == percent) return;
        angle = tilt;
        progress = percent;
        invalidate();
    }

    void setEyeOpen(boolean open) {
        if (eyeOpen == open) return;
        eyeOpen = open;
        invalidate();
    }

    @Override protected void onDraw(Canvas c) {
        float scale = Math.min(getWidth() / 160f, getHeight() / 120f);
        c.save();
        c.translate((getWidth() - 160 * scale) / 2, (getHeight() - 120 * scale) / 2);
        c.scale(scale, scale);
        fill(0xffffffff);
        paint.setShader(glow);
        c.drawCircle(83, 60, 70, paint);
        c.save();
        c.rotate(-15, 80, 67);
        stroke(0x638d79a6, .8f);
        c.drawOval(orbit, paint);
        stroke(0x406e6484, .7f);
        c.drawOval(0, 27, 160, 103, paint);
        c.restore();
        drawPhone(c);
        c.save();
        c.rotate(-15, 80, 67);
        stroke(0xffc0a9df, 1.3f);
        c.drawArc(orbit, 9, 157, false, paint);
        if (progress > 0) {
            stroke(0xffb4efcf, 2.7f);
            c.drawArc(orbit, 165 - progress * 1.56f, progress * 1.56f, false, paint);
        }
        fill(0xffc5e9d9);
        c.drawCircle(29, 88.2f, 2.7f, paint);
        c.restore();
        stroke(0xffdecdef, 1.2f);
        c.drawLine(129, 20, 129, 27, paint);
        c.drawLine(125.5f, 23.5f, 132.5f, 23.5f, paint);
        fill(0xffae98c6);
        c.drawCircle(26, 36, 1.3f, paint);
        c.restore();
    }

    private void drawPhone(Canvas c) {
        c.save();
        c.translate(79, 58);
        c.rotate(angle);
        c.skew(-.085f, .025f);
        fill(0xff443752);
        c.drawRoundRect(-22, -40, 27, 46, 8, 8, paint);
        fill(0xff877199);
        c.drawRoundRect(-23, -42, 26, 44, 8, 8, paint);
        fill(0xffffffff);
        paint.setShader(rim);
        c.drawRoundRect(-24, -43, 24, 42, 8, 8, paint);
        fill(0xff372c45);
        c.drawRoundRect(-22.5f, -41.5f, 22.5f, 40.5f, 7, 7, paint);
        fill(0xffffffff);
        paint.setShader(glass);
        c.drawRoundRect(-20.5f, -39.5f, 20.5f, 38.5f, 5.7f, 5.7f, paint);
        fill(0xff473953);
        c.drawRoundRect(-5.5f, -36.5f, 5.5f, -33.7f, 1.4f, 1.4f, paint);
        stroke(0x9af6efff, 1.1f);
        for (int i = 0; i < 4; i++) {
            float y = 17 + i * 3.6f;
            curve.reset();
            curve.moveTo(-19, y);
            curve.cubicTo(-6, y + 3, 4, y - 12, 19, y - 10);
            c.drawPath(curve, paint);
        }
        stroke(0xff544165, 1.8f);
        curve.reset();
        curve.moveTo(-11, -5);
        if (eyeOpen) {
            curve.quadTo(0, -18, 11, -5);
            curve.quadTo(0, 7, -11, -5);
            curve.close();
            c.drawPath(curve, paint);
            fill(0xff655078);
            c.drawCircle(.2f, -5.2f, 2.8f, paint);
        } else {
            curve.quadTo(0, 4, 11, -5);
            curve.moveTo(-6.5f, -2);
            curve.lineTo(-8.2f, .6f);
            curve.moveTo(6.5f, -2);
            curve.lineTo(8.2f, .6f);
            c.drawPath(curve, paint);
        }
        stroke(0xffe9e3f4, 1.5f);
        c.drawLine(-4.4f, 34.6f, 4.4f, 34.6f, paint);
        c.restore();
    }

    private void fill(int argb) {
        paint.setShader(null);
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(argb);
    }

    private void stroke(int argb, float width) {
        fill(argb);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(width);
    }
}
