package org.everydaytools.restcue;

import org.junit.Test;
import static org.junit.Assert.*;

public class PostureDetectorTest {
    private final PostureDetector detector = new PostureDetector();
    private long now = 10_000;
    private int holdSeconds = 8;

    private int feed(double x,double y,double z,double gyro,int seconds,boolean camera) {
        int alerts = 0;
        for (int i = 0; i < seconds*20; i++) {
            now += 50;
            detector.gyro(now,gyro,0,0);
            if (detector.sample(now,x,y,z,camera,holdSeconds)) alerts++;
        }
        return alerts;
    }

    @Test public void supineNeedsSustainedHandheldEvidenceAndFiresOnce() {
        assertEquals(0,feed(0,3.5,-9.1,0.09,8,false));
        assertEquals(1,feed(0,3.5,-9.1,0.09,20,false));
    }
    @Test public void sideGripWorksOnBothSides() {
        for (int sign : new int[]{-1,1}) {
            detector.reset();
            assertEquals(1,feed(9.1*sign,0.7,-3.5,0.08,15,false));
            assertEquals(PostureDetector.Pose.SIDE,detector.pose);
        }
    }
    @Test public void steadyFaceDownTiltCanTriggerWithoutCameraOrShaking() {
        assertEquals(1, feed(0, 7.9, -5.8, 0.003, 15, false));
    }
    @Test public void steadySideGripCanTriggerWithoutCameraOrShaking() {
        assertEquals(1, feed(-9.1, 0.7, -3.5, 0.003, 15, false));
    }
    @Test public void rolledContentBesideTheFaceTriggersBothWaysWithZeroMotion() {
        detector.setScreenRotation(0);
        for (int direction : new int[]{-1, 1}) {
            detector.reset();
            assertEquals(1, feed(7.5 * direction, 6.2, -0.6, 0, 15, false));
            assertEquals(PostureDetector.Pose.SIDE, detector.pose);
            assertFalse(detector.wantsFace);
        }
    }
    @Test public void levelLandscapeContentAndVerticalPortraitStayQuiet() {
        for (int rotation : new int[]{1, 3}) {
            detector.setScreenRotation(rotation);
            assertEquals(0, feed(rotation == 1 ? 9.81 : -9.81, 0, 0, 0.09, 15, false));
        }
        detector.setScreenRotation(0);
        assertEquals(0, feed(0, 9.81, 0, 0.09, 15, false));
    }
    @Test public void aMildDownwardTiltWithLevelLandscapeContentStaysQuiet() {
        detector.setScreenRotation(1);
        assertEquals(0, feed(9.45, 0, -2.5, 0.06, 20, false));
    }
    @Test public void changingContentRotationDiscardsAnUnfinishedCountdown() {
        detector.setScreenRotation(0);
        assertEquals(0, feed(9.3, 3.0, -0.3, 0, 9, false));
        detector.setScreenRotation(1);
        assertEquals(0, feed(9.3, 3.0, -0.3, 0, 20, false));
    }
    @Test public void personalizedAngleTriggersWhileTheRecordedSeatedGripStaysQuiet() {
        detector.setScreenRotation(0);
        assertEquals(0, feed(4.9, 8.5, 0, 0, 15, false));
        detector.setProfile(new GripProfile(new double[]{0, 1, 0}, new double[]{0.5, Math.sqrt(0.75), 0}));
        assertEquals(1, feed(4.9, 8.5, 0, 0, 15, false));
        assertEquals(PostureDetector.Pose.PERSONAL, detector.pose);
        assertEquals(0, feed(0, 9.81, 0, 0, 15, false));
        assertEquals(PostureDetector.Pose.UPRIGHT, detector.pose);
    }
    @Test public void savedOverlappingGripAsksNeutrallyOnlyNearThatAngle() {
        detector.setScreenRotation(0);
        detector.setProfile(new GripProfile(new double[]{0,1,0}, new double[]{0,1,0}));
        assertEquals(1, feed(0, 9.81, 0, 0, 15, false));
        assertEquals(PostureDetector.Pose.SHARED_GRIP, detector.pose);
        assertFalse(detector.wantsFace);
        detector.reset();
        assertEquals(0, feed(4.9, 8.5, 0, 0, 15, false));
        assertEquals(0, feed(0, 0, -9.81, 0, 15, false));
    }
    @Test public void restingPhoneFlatBeforeSteadyInclineDeadlineCancelsIt() {
        detector.setScreenRotation(0);
        assertEquals(0, feed(0, 3.6, -9.1, 0, 9, false));
        assertEquals(0, feed(0, 0, -9.81, 0, 15, false));
        assertEquals(PostureDetector.Pose.STILL, detector.pose);
    }
    @Test public void screensOnTablesAndFlatLandscapeMoviesStayQuiet() {
        assertEquals(0,feed(0,0,-9.81,0,20,false));
        assertEquals(0,feed(0,0,9.81,0,20,false));
        assertEquals(0,feed(9.81,0,0,0.07,20,false));
        assertEquals(0,feed(0,9.0,3.8,0.07,20,false));
    }
    @Test public void puttingPhoneDownDoesNotFinishAFormerCandidate() {
        assertEquals(0,feed(1,3,-9.2,0.1,5,false));
        assertEquals(0,feed(0,0,-9.81,0,22,false));
    }
    @Test public void layingPhoneFlatJustBeforeTheDeadlineStaysQuiet() {
        assertEquals(0, feed(0, 0.8, -9.77, 0.08, 9, false));
        assertTrue(detector.heldPoseMs >= 6_500);
        assertEquals(0, feed(0, 0, -9.81, 0, 12, false));
    }
    @Test public void briefStillnessCanEndInAReminderWhenTheHandMovesAgain() {
        assertEquals(0, feed(0, 0, -9.81, 0.08, 9, false));
        assertEquals(0, feed(0, 0, -9.81, 0, 2, false));
        assertEquals(1, feed(0, 0, -9.81, 0.08, 2, false));
    }
    @Test public void longerDelaysRequireTheFullSelectedTimeInThePose() {
        for (int seconds : new int[]{15, 30}) {
            holdSeconds = seconds;
            detector.reset();
            assertEquals(0, feed(0, 3, -9.3, 0.08, seconds + 1, false));
            assertEquals(1, feed(0, 3, -9.3, 0.08, 3, false));
        }
    }
    @Test public void sideOnWithAnUprightPhoneCanReachThirtySecondsAcrossCameraChecks() {
        holdSeconds = 30;
        feed(0, 9.81, 0, 0.08, 3, true);
        detector.observeEyes(now, 0, 50, 0);
        for (int check = 0; check < 2; check++) {
            assertEquals(0, feed(0, 9.81, 0, 0.08, 14, true));
            assertTrue(detector.wantsFace);
            detector.observeEyes(now, 0, 50, 0);
        }
        assertEquals(1, feed(0, 9.81, 0, 0.08, 3, true));
    }
    @Test public void expiredSideEvidenceCannotCompleteALongReminder() {
        holdSeconds = 30;
        feed(0, 9.81, 0, 0.08, 3, true);
        detector.observeEyes(now, 0, 50, 0);
        assertEquals(0, feed(0, 9.81, 0, 0.08, 35, true));
        assertEquals(PostureDetector.Pose.CHECK_SIDE, detector.pose);
    }
    @Test public void lookingSidewaysIsDifferentFromSeatedLandscape() {
        feed(9.81,0,0,0.07,4,true);
        assertTrue(detector.wantsFace);
        detector.observeEyes(now,0,50,0);
        assertEquals(0,feed(9.81,0,0,0.07,10,true));
        detector.observeEyes(now,50,0,0);
        assertEquals(1,feed(9.81,0,0,0.07,10,true));
    }
    @Test public void cameraUprightVetoesMarginalAngleAndExpires() {
        feed(-9.4,0,-2.8,0.07,3,true);
        detector.observeEyes(now,0,40,0);
        assertEquals(0,feed(-9.4,0,-2.8,0.07,11,true));
        assertEquals(PostureDetector.Pose.CHECK_SIDE,detector.pose);
        feed(-9.4,0,-2.8,0.07,2,true);
        assertTrue(detector.wantsFace);
    }
    @Test public void cameraCanRecognizeASideLyingHeadWithAPhysicallyUprightPhone() {
        feed(0,9.81,0,0.07,4,true);
        assertTrue(detector.wantsFace);
        detector.observeEyes(now,0,50,0);
        assertEquals(1,feed(0,9.81,0,0.07,10,true));
        detector.reset();
        assertEquals(0,feed(0,9.81,0,0.07,16,false));
    }
    @Test public void rotatesLandmarksBackAcrossAllFourInputOrientations() {
        assertEquals(1,PostureDetector.eyeVerticality(40,0,0,1,0),0.001);
        assertEquals(1,PostureDetector.eyeVerticality(0,40,1,1,0),0.001);
        assertEquals(1,PostureDetector.eyeVerticality(-40,0,2,1,0),0.001);
        assertEquals(1,PostureDetector.eyeVerticality(0,-40,3,1,0),0.001);
        assertEquals(0,PostureDetector.eyeVerticality(40,0,0,0,1),0.001);
    }
    @Test public void samplingGapAndResetDiscardOldEvidence() {
        feed(0,4,-9,0.1,7,false);
        now += 30_000;
        assertEquals(0,feed(0,4,-9,0.1,6,false));
        detector.reset();
        assertEquals(0,feed(0,4,-9,0.1,8,false));
    }
    @Test public void accelerometerOnlyFallbackRecognizesHandMovement() {
        int alerts = 0;
        for (int i=0; i<400; i++) {
            now += 50;
            if (detector.sample(now,0.21*Math.sin(i*0.8),3,-9.3,false,holdSeconds)) alerts++;
        }
        assertEquals(1,alerts);
    }
}
