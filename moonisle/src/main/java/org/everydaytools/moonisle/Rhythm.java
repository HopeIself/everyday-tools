package org.everydaytools.moonisle;

import java.time.*;
import java.util.Locale;

/** Timing rules. A night belongs to the date on which its scheduled period starts. */
final class Rhythm {
    static boolean within(int minute, int start, int end) {
        return start < end ? minute >= start && minute < end : minute >= start || minute < end;
    }

    static ZonedDateTime nextEnd(ZonedDateTime now, int end) {
        ZonedDateTime t = now.toLocalDate().atTime(LocalTime.ofSecondOfDay(end * 60L)).atZone(now.getZone());
        return t.isAfter(now) ? t : t.plusDays(1);
    }

    static LocalDate night(ZonedDateTime now, int start, int end) {
        return nextEnd(now, end).toLocalDate().minusDays(start > end ? 1 : 0);
    }

    static String clock(int m) {
        return String.format(Locale.ROOT, "%02d:%02d", m / 60, m % 60);
    }

    static boolean tilted(float x, float y, float z, int rotation) {
        double norm = Math.sqrt(x*x+y*y+z*z);
        if (norm < 7.5 || norm > 12 || Math.abs(z) > .965 * norm) return false;
        float horizontal = rotation % 2 == 0 ? x : y;
        return z < -.32 * norm || (Math.abs(z) < .70 * norm &&
                Math.abs(horizontal) > .76 * Math.hypot(x,y));
    }

    enum Reason { TIME, TILT, BED }
    long screen, tilt;
    void reset() { screen = tilt = 0; }
    Reason advance(long elapsed, boolean bed, boolean lying, int minutes, int seconds) {
        screen += elapsed;
        tilt = lying ? tilt + elapsed : 0;
        if (bed) return screen >= seconds * 1000L ? Reason.BED : null;
        if (tilt >= 20_000) return Reason.TILT;
        return screen >= minutes * 60_000L ? Reason.TIME : null;
    }
}
