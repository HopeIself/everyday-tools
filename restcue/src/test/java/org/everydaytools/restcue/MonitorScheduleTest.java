package org.everydaytools.restcue;

import org.junit.Test;
import static org.junit.Assert.*;
import static org.everydaytools.restcue.MonitorSchedule.State.*;

public class MonitorScheduleTest {
    private final MonitorSchedule schedule = new MonitorSchedule();

    @Test public void unlockCanBeDetectedByTheScheduledCheckAlone() {
        assertEquals(SCREEN_OFF, schedule.update(false, true, 0));
        assertEquals(KEYGUARD, schedule.update(true, true, 0));
        assertTrue(schedule.nextCheckMs > 0);
        // The next call comes from the timer. No USER_PRESENT or activity launch occurred.
        assertEquals(READY, schedule.update(true, false, 0));
        assertEquals(0, schedule.nextCheckMs);
    }

    @Test public void wakingDuringTheLockSnoozeResumesAtItsOriginalDeadline() {
        assertEquals(KEYGUARD, schedule.update(true, true, 51_000));
        assertTrue(schedule.nextCheckMs < 51_000);
        assertEquals(SNOOZED, schedule.update(true, false, 48_300));
        assertEquals(48_300, schedule.nextCheckMs);
        assertEquals(SNOOZED, schedule.update(true, false, 700));
        assertEquals(700, schedule.nextCheckMs);
        assertEquals(READY, schedule.update(true, false, 0));
    }

    @Test public void screenOffCancelsRechecksAndResetsTheDelayForTheNextWake() {
        schedule.update(true, true, 0);
        long initial = schedule.nextCheckMs;
        schedule.update(true, true, 0);
        assertTrue(schedule.nextCheckMs > initial);
        assertEquals(SCREEN_OFF, schedule.update(false, false, 59_000));
        assertEquals(0, schedule.nextCheckMs);
        assertEquals(KEYGUARD, schedule.update(true, true, -1));
        assertEquals(initial, schedule.nextCheckMs);
    }

    @Test public void longPinEntryBacksOffButForegroundGetsAnImmediateFreshEvaluation() {
        for (int i = 0; i < 16; i++) {
            assertEquals(KEYGUARD, schedule.update(true, true, -1));
            assertTrue(schedule.nextCheckMs > 0 && schedule.nextCheckMs <= 4_000);
        }
        assertEquals(4_000, schedule.nextCheckMs);
        schedule.resetBackoff();
        assertEquals(KEYGUARD, schedule.update(true, true, 0));
        assertTrue(schedule.nextCheckMs < 1_000);
        assertEquals(READY, schedule.update(true, false, -1));
    }
}
