package org.everydaytools.restcue;

/** A short uninterrupted span of stable acceleration, averaged to one unit direction. */
final class GripCapture {
    private static final double MAX_DRIFT = Math.cos(Math.toRadians(9));
    private final double[] direction = new double[3], anchor = new double[3], sum = new double[3];
    private long start, last = -1;
    private int samples, rotation = -1;

    double[] sample(long timeMs, double x, double y, double z, int quarterTurns) {
        if (timeMs <= last) return null;
        double magnitude = Math.sqrt(x*x + y*y + z*z);
        if (timeMs - last > 350 || rotation != quarterTurns) samples = 0;
        last = timeMs;
        rotation = quarterTurns;
        if (!(magnitude >= 8 && magnitude <= 11.6)) {
            samples = 0;
            return null;
        }
        GripProfile.toScreen(x / magnitude, y / magnitude, z / magnitude, rotation, direction);
        if (samples == 0 || GripProfile.dot(direction, anchor) < MAX_DRIFT) {
            samples = 0;
            start = timeMs;
            System.arraycopy(direction, 0, anchor, 0, 3);
            java.util.Arrays.fill(sum, 0);
        }
        for (int i = 0; i < 3; i++) sum[i] += direction[i];
        samples++;
        if (timeMs - start < 1_500 || samples < 8) return null;
        double length = Math.sqrt(GripProfile.dot(sum, sum));
        return new double[]{sum[0]/length, sum[1]/length, sum[2]/length};
    }
}
