package org.everydaytools.moonisle;

import android.content.*;
import java.time.*;
import java.util.Locale;

final class Prefs {
    final SharedPreferences p;
    Prefs(Context c) { p = c.getSharedPreferences("night", Context.MODE_PRIVATE); }
    int start() { return p.getInt("start", 1320); }
    int end() { return p.getInt("end", 480); }
    int minutes() { return p.getInt("minutes", 5); }
    int seconds() { return p.getInt("seconds", 15); }
    boolean tilt() { return p.getBoolean("tilt", true); }
    boolean auto() { return p.getBoolean("auto", false); }
    boolean bed() { return p.getLong("bed", 0) > System.currentTimeMillis(); }
    boolean enabled() { return auto() || bed(); }
    boolean scheduled() {
        return auto() && Rhythm.within(LocalTime.now().toSecondOfDay()/60, start(), end());
    }
    String range() { return Rhythm.clock(start())+" – "+(start()>end() ? "次日 " : "")+Rhythm.clock(end()); }
    long nextEnd() { return Rhythm.nextEnd(ZonedDateTime.now(), end()).toInstant().toEpochMilli(); }
    void setBed(boolean b) {
        p.edit().putLong("bed", b ? nextEnd() : 0).remove("pause").apply();
    }
    long pause() { return Math.max(0, p.getLong("pause", 0)-System.currentTimeMillis()); }
    LocalDate night() { return Rhythm.night(ZonedDateTime.now(), start(), end()); }
    long stat(LocalDate day, String field) { return p.getLong(day+"."+field, 0); }
    void add(LocalDate day, long screen, int pickups, int prompts) {
        if (screen+pickups+prompts==0) return;
        SharedPreferences.Editor e = p.edit();
        if (screen>0) e.putLong(day+".ms", stat(day,"ms")+screen);
        if (pickups>0) e.putLong(day+".pick", stat(day,"pick")+pickups);
        if (prompts>0) e.putLong(day+".cue", stat(day,"cue")+prompts);
        e.apply();
    }
    void prune() {
        String cutoff = LocalDate.now().minusDays(7).toString();
        SharedPreferences.Editor e = p.edit();
        for(String k:p.getAll().keySet())
            if(k.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}\\..+") && k.compareTo(cutoff)<0) e.remove(k);
        e.apply();
    }
    static String duration(long ms) {
        long m=ms/60000;
        if(ms<60000) return ms/1000+" 秒";
        if(m<60) return m+" 分钟";
        return String.format(Locale.CHINA,"%d 小时 %02d 分",m/60,m%60);
    }
}
