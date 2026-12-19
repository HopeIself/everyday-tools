package org.everydaytools.moonisle;

import org.junit.Test;
import java.time.*;
import static org.junit.Assert.*;
import static org.everydaytools.moonisle.Rhythm.*;

public class RhythmTest {
    @Test public void midnight() {
        assertFalse(within(1319,1320,480));
        assertTrue(within(1320,1320,480));
        assertTrue(within(0,1320,480));
        assertTrue(within(479,1320,480));
        assertFalse(within(480,1320,480));
        assertTrue(within(800,600,900));
        assertFalse(within(900,600,900));
    }
    @Test public void grouping() {
        ZonedDateTime t=ZonedDateTime.parse("2026-12-31T21:00:00+08:00");
        assertEquals(t.toLocalDate(),night(t,1320,480));
        assertEquals(t.toLocalDate(),night(t.plusHours(10),1320,480));
        assertEquals(t.plusDays(1).toLocalDate(),night(t.plusHours(11),1320,480));
        assertEquals(t.plusHours(11),nextEnd(t,480));
        assertEquals(t.plusHours(35),nextEnd(t.plusHours(11),480));
    }
    @Test public void deviceAngle() {
        assertTrue(tilted(0,6,-8,0));
        assertTrue(tilted(9,2,0,0));
        assertFalse(tilted(9,2,0,1));
        assertFalse(tilted(0,9,0,0));
        assertFalse(tilted(0,0,-10,0));
        assertFalse(tilted(0,0,10,0));
        assertFalse(tilted(20,0,0,0));
    }
    @Test public void bedOverrides() {
        Rhythm r=new Rhythm();
        assertNull(r.advance(14999,true,true,5,15));
        assertEquals(Reason.BED,r.advance(1,true,false,5,15));
        r.reset();
        assertNull(r.advance(20000,true,true,5,30));
    }
    @Test public void continuousTilt() {
        Rhythm r=new Rhythm();
        assertNull(r.advance(19999,false,true,5,15));
        assertNull(r.advance(1,false,false,5,15));
        assertNull(r.advance(10000,false,true,5,15));
        assertEquals(Reason.TILT,r.advance(10000,false,true,5,15));
        r.reset();
        assertNull(r.advance(299999,false,false,5,15));
        assertEquals(Reason.TIME,r.advance(1,false,false,5,15));
    }
}
