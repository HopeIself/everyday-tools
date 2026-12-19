package org.everydaytools.restcue;

/** Two gravity directions in the coordinate system of the content on the screen. */
final class GripProfile {
    static final String PREF = "side_grip_profile_1";
    private static final double SEPARATION = Math.cos(Math.toRadians(24));
    private static final double MATCH = Math.cos(Math.toRadians(18));
    private static final double CLOSE_MATCH = Math.cos(Math.toRadians(12));
    private final double[] seated, lying;
    final boolean similar;

    GripProfile(double[] seated, double[] lying) {
        this.seated = seated.clone();
        this.lying = lying.clone();
        similar = dot(seated, lying) >= SEPARATION;
    }

    // Same rotation as Android's AccelerometerPlay sample. Z remains the screen normal.
    static void toScreen(double x, double y, double z, int rotation, double[] out) {
        switch (rotation) {
            case 1: out[0] = -y; out[1] = x; break;
            case 2: out[0] = -x; out[1] = -y; break;
            case 3: out[0] = y; out[1] = -x; break;
            default: out[0] = x; out[1] = y; break;
        }
        out[2] = z;
    }

    static double dot(double[] a, double[] b) {
        return a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
    }

    boolean matchesLying(double[] direction) {
        double score = dot(lying, direction);
        if (similar) return score >= CLOSE_MATCH;
        return score >= MATCH && score > dot(seated, direction) + 0.035;
    }

    boolean matchesSeated(double[] direction) {
        return !similar && dot(seated, direction) >= CLOSE_MATCH;
    }

    String encode() {
        return seated[0] + "," + seated[1] + "," + seated[2] + ","
                + lying[0] + "," + lying[1] + "," + lying[2];
    }

    static GripProfile decode(String value) {
        if (value == null) return null;
        String[] parts = value.split(",", -1);
        if (parts.length != 6) return null;
        double[] seat = new double[3], side = new double[3];
        try {
            for (int i = 0; i < 3; i++) {
                seat[i] = Double.parseDouble(parts[i]);
                side[i] = Double.parseDouble(parts[i + 3]);
            }
        } catch (NumberFormatException e) {
            return null;
        }
        if (!(Math.abs(dot(seat, seat) - 1) < 0.001 && Math.abs(dot(side, side) - 1) < 0.001)) return null;
        return new GripProfile(seat, side);
    }
}
