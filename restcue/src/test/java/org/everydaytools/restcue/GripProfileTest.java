package org.everydaytools.restcue;

import org.junit.Test;
import static org.junit.Assert.*;

public class GripProfileTest {
    @Test public void allFourDisplayRotationsDescribeUprightContentTheSameWay() {
        double[][] axes = {{0,1}, {1,0}, {0,-1}, {-1,0}};
        double[] screen = new double[3];
        for (int i = 0; i < 4; i++) {
            GripProfile.toScreen(axes[i][0], axes[i][1], 0, i, screen);
            assertArrayEquals(new double[]{0,1,0}, screen, 1e-9);
        }
    }
    @Test public void profileSurvivesReloadAndRejectsBrokenData() {
        double[] seat = {0,1,0}, side = {0.5,Math.sqrt(0.75),0};
        GripProfile profile = GripProfile.decode(new GripProfile(seat, side).encode());
        assertNotNull(profile);
        assertFalse(profile.similar);
        assertTrue(profile.matchesLying(side));
        assertFalse(profile.matchesLying(seat));
        assertTrue(profile.matchesSeated(seat));
        for (String invalid : new String[]{null,"","0,1,0","0,1,0,NaN,0,1","2,0,0,0,1,0","oops,1,0,1,0,0"}) {
            assertNull(GripProfile.decode(invalid));
        }
    }
    @Test public void captureRequiresFreshStableSamplesAfterMotionGapAndRotation() {
        GripCapture capture = new GripCapture();
        for (long t = 0; t <= 1_000; t += 50) assertNull(capture.sample(t, 0,9.81,0,0));
        assertNull(capture.sample(1_050, 20,0,0,0));
        for (long t = 1_100; t <= 2_000; t += 50) assertNull(capture.sample(t,0,9.81,0,0));
        for (long t = 3_000; t <= 4_000; t += 50) assertNull(capture.sample(t,0,9.81,0,0));
        for (long t = 4_050; t < 5_550; t += 50) assertNull(capture.sample(t,9.81,0,0,1));
        assertArrayEquals(new double[]{0,1,0}, capture.sample(5_550,9.81,0,0,1), 1e-8);
    }
    @Test public void rotatingDuringCaptureRestartsTheStableWindow() {
        GripCapture capture = new GripCapture();
        for (long t = 0; t <= 1_000; t += 50) assertNull(capture.sample(t,0,9.81,0,0));
        for (long t = 1_050; t < 2_550; t += 50) assertNull(capture.sample(t,4.9,8.5,0,0));
        double[] result = capture.sample(2_550,4.9,8.5,0,0);
        assertNotNull(result);
        assertEquals(0.5, result[0], 0.01);
    }
}
