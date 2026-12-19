package org.everydaytools.restcue;

/** Pure motion classifier. All times come from the monotonic sensor/elapsed-realtime clock. */
final class PostureDetector {
    private static final long FACE_REFRESH_MS = 12_000;
    private static final long FACE_MAX_AGE_MS = 20_000;
    private static final double SIDEWAYS_ROLL = Math.sin(Math.toRadians(40));
    enum Pose { STILL, UPRIGHT, CHECK_SIDE, SUPINE, SIDE, PERSONAL, SHARED_GRIP }

    private long lastSample = -1, binStart, disturbedUntil, candidateSince = -1;
    private long faceAt = -1, gyroAt = -1;
    private double gx, gy, gz, nx, ny, nz, gyroSpeed, faceScore, faceX, faceY, faceZ;
    private double previousAx, previousAy, previousAz;
    private int recentMotionBins, movingSamples;
    private boolean fired, nearFlat;
    private int screenRotation = -1;
    private final double[] screenGravity = new double[3];
    private GripProfile profile;
    Pose pose = Pose.STILL;
    boolean wantsFace, held, uprightFace;
    long heldPoseMs;

    void reset() {
        lastSample = candidateSince = faceAt = gyroAt = -1;
        disturbedUntil = heldPoseMs = 0;
        movingSamples = recentMotionBins = 0;
        held = wantsFace = uprightFace = fired = nearFlat = false;
        pose = Pose.STILL;
    }

    void setScreenRotation(int rotation) {
        if (screenRotation == rotation) return;
        screenRotation = rotation;
        reset();
    }

    void setProfile(GripProfile profile) {
        this.profile = profile;
        reset();
    }

    void gyro(long now, double x, double y, double z) {
        gyroSpeed = Math.sqrt(x*x + y*y + z*z);
        gyroAt = now;
    }

    // Front camera bytes are unmirrored. After rotating to the phone's natural portrait
    // orientation, camera image right points towards device -X and image down towards -Y.
    // The eye line has no direction, so a half turn (or exchanging eyes) changes no score.
    static double eyeVerticality(double dx, double dy, int extraQuarterTurns,
                                 double gravityX, double gravityY) {
        if ((extraQuarterTurns & 1) != 0) {
            double oldX = dx;
            dx = dy;
            dy = -oldX;
        }
        double length = Math.hypot(dx, dy) * Math.hypot(gravityX, gravityY);
        return length < 0.001 ? Double.NaN : Math.abs(dx * gravityX + dy * gravityY) / length;
    }

    void observeEyes(long now, double dx, double dy, int extraTurns) {
        double score = eyeVerticality(dx, dy, extraTurns, nx, ny);
        if (!Double.isFinite(score)) return;
        faceAt = now;
        faceScore = score;
        faceX = nx;
        faceY = ny;
        faceZ = nz;
    }

    boolean sample(long now, double ax, double ay, double az, boolean cameraEnabled, int holdSeconds) {
        if (lastSample >= 0 && now <= lastSample) return false;
        if (lastSample < 0 || now - lastSample > 1_250) {
            reset();
            previousAx = gx = ax;
            previousAy = gy = ay;
            previousAz = gz = az;
            binStart = disturbedUntil = now;
            lastSample = now;
            return false;
        }
        double dt = (now - lastSample) / 1000.0;
        lastSample = now;
        double alpha = 1 - Math.exp(-dt / 0.55);
        gx += (ax - gx) * alpha;
        gy += (ay - gy) * alpha;
        gz += (az - gz) * alpha;
        double norm = Math.sqrt(gx*gx + gy*gy + gz*gz);
        double residual = Math.sqrt((ax-gx)*(ax-gx) + (ay-gy)*(ay-gy) + (az-gz)*(az-gz));
        double dx = ax - previousAx, dy = ay - previousAy, dz = az - previousAz;
        previousAx = ax;
        previousAy = ay;
        previousAz = az;
        boolean gyroCurrent = gyroAt >= 0 && Math.abs(now - gyroAt) <= 350;
        if (norm < 5 || norm > 14 || residual > 3.0 || (gyroCurrent && gyroSpeed > 2.4)) {
            disturbedUntil = now + 1_200;
            recentMotionBins = movingSamples = 0;
            faceAt = -1;
        }
        if (now - binStart >= 1_000) {
            recentMotionBins = ((recentMotionBins << 1) | (movingSamples >= 2 ? 1 : 0)) & 15;
            movingSamples = 0;
            binStart = now;
        }
        // A gravity filter can keep settling after the phone has already been put down.
        boolean changingAcceleration = residual >= 0.11 && dx*dx + dy*dy + dz*dz >= 0.03*0.03;
        boolean handMotion = now >= disturbedUntil && ((gyroCurrent && gyroSpeed >= 0.025) || changingAcceleration);
        if (handMotion) movingSamples++;
        held = now >= disturbedUntil && Integer.bitCount(recentMotionBins) >= 2;
        nx = gx / Math.max(norm, 0.01);
        ny = gy / Math.max(norm, 0.01);
        nz = gz / Math.max(norm, 0.01);
        double rawNorm = Math.sqrt(ax*ax + ay*ay + az*az);
        boolean wasFlat = nearFlat;
        nearFlat = Math.abs(az) / Math.max(rawNorm, 0.01) >= (wasFlat ? 0.95 : 0.97);
        if (nearFlat && !wasFlat) {
            // Do not carry a countdown from an inclined hand onto a flat tabletop.
            candidateSince = -1;
            fired = false;
        }
        boolean steadyIncline = now - disturbedUntil >= 2_000 && !nearFlat && Math.abs(nz) < 0.97;
        double down = -nz;
        GripProfile.toScreen(nx, ny, nz, screenRotation, screenGravity);
        boolean sidewaysContent = screenRotation >= 0 && Math.abs(nz) < 0.75
                && Math.abs(screenGravity[0]) >= SIDEWAYS_ROLL * Math.hypot(nx, ny);
        boolean rolledGrip = Math.abs(nx) >= 0.65 && Math.abs(nz) < 0.79;
        // A person can lie on one side while keeping a portrait phone upright in the room.
        // An almost edge-on screen alone supplies no directional evidence about the head.
        boolean checkSide = rolledGrip || sidewaysContent || Math.abs(nz) <= 0.24;
        boolean faceFresh = faceAt >= 0 && now - faceAt <= FACE_MAX_AGE_MS
                && nx*faceX + ny*faceY + nz*faceZ > 0.91;
        // Renew before expiry so a continuous side-lying pose can reach a longer reminder delay.
        wantsFace = cameraEnabled && held && checkSide && down < 0.55
                && (!faceFresh || now - faceAt >= FACE_REFRESH_MS);
        uprightFace = cameraEnabled && faceFresh && faceScore < 0.80;
        boolean inclinedSide = Math.abs(nx) >= 0.77 && down >= 0.20
                && (screenRotation < 0 || sidewaysContent || down >= 0.36);
        boolean side = checkSide && (cameraEnabled && faceFresh ? faceScore >= 0.80 : inclinedSide || sidewaysContent);
        boolean personalized = !cameraEnabled && screenRotation >= 0 && profile != null && !nearFlat;
        Pose previous = pose;
        if (!held && !steadyIncline) pose = Pose.STILL;
        else if (personalized && profile.matchesSeated(screenGravity)) pose = Pose.UPRIGHT;
        else if (personalized && profile.matchesLying(screenGravity)) pose = profile.similar ? Pose.SHARED_GRIP : Pose.PERSONAL;
        else if (down >= 0.55) pose = Pose.SUPINE;
        else if (side) pose = Pose.SIDE;
        else if (down >= 0.36 && !uprightFace) pose = Pose.SUPINE;
        else if (checkSide) pose = Pose.CHECK_SIDE;
        else pose = Pose.UPRIGHT;

        if (pose == Pose.STILL || pose == Pose.UPRIGHT || pose == Pose.CHECK_SIDE) {
            candidateSince = -1;
            heldPoseMs = 0;
            fired = false;
            return false;
        }
        if (candidateSince < 0 || previous != pose) {
            candidateSince = now;
            fired = false;
        }
        heldPoseMs = now - candidateSince;
        if (!fired && (handMotion || steadyIncline) && heldPoseMs >= holdSeconds * 1000L) {
            fired = true;
            return true;
        }
        return false;
    }
}
