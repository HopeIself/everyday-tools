package org.everydaytools.restcue;

/** When a running monitor may sample, and when it next needs to check the system. */
final class MonitorSchedule {
    enum State { SCREEN_OFF, KEYGUARD, SNOOZED, READY }

    private static final long INITIAL_UNLOCK_CHECK_MS = 400;
    private static final long MAX_UNLOCK_CHECK_MS = 4_000;
    private long unlockDelayMs = INITIAL_UNLOCK_CHECK_MS;
    long nextCheckMs;

    void resetBackoff() { unlockDelayMs = INITIAL_UNLOCK_CHECK_MS; }

    State update(boolean screenOn, boolean keyguardShowing, long remainingSnoozeMs) {
        nextCheckMs = 0;
        if (screenOn && keyguardShowing) {
            // SCREEN_ON can arrive before authentication. USER_PRESENT may never follow.
            nextCheckMs = unlockDelayMs;
            unlockDelayMs = Math.min(unlockDelayMs * 2, MAX_UNLOCK_CHECK_MS);
            return State.KEYGUARD;
        }
        resetBackoff();
        if (!screenOn) return State.SCREEN_OFF;
        if (remainingSnoozeMs > 0) {
            nextCheckMs = Math.min(remainingSnoozeMs, 60_000);
            return State.SNOOZED;
        }
        return State.READY;
    }
}
