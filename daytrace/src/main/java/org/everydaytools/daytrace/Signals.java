package org.everydaytools.daytrace;

import android.app.*;
import android.app.usage.*;
import android.content.*;
import android.content.pm.*;
import android.database.Cursor;
import android.database.sqlite.*;
import org.json.*;
import java.util.*;

final class Signals extends SQLiteOpenHelper {
    static final long DAY=86400000L;
    static final String PREF="settings";
    private static Signals instance;
    static synchronized Signals get(Context c) {
        if(instance==null) instance=new Signals(c.getApplicationContext());
        return instance;
    }
    private Signals(Context c){ super(c,"signals.db",null,1); }
    public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE spans(s INTEGER,e INTEGER,p TEXT,label TEXT,g INTEGER, PRIMARY KEY(s,p))");
    }
    public void onUpgrade(SQLiteDatabase db,int a,int b){}
    static boolean access(Context c) {
        return c.getSystemService(AppOpsManager.class).checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
            android.os.Process.myUid(),c.getPackageName())==AppOpsManager.MODE_ALLOWED;
    }
    static boolean enabled(Context c) {
        return c.getSharedPreferences(PREF,0).getBoolean("usage",false);
    }
    void put(long s,long e,String pkg,String label,int isGame) {
        getWritableDatabase().execSQL("INSERT OR REPLACE INTO spans VALUES (?,?,?,?,?)",new Object[]{s,e,pkg,label,isGame});
    }

    // Store only finished sessions. An unmatched resume never becomes a whole day of play.
    synchronized void scan(Context c) {
        if(!enabled(c)||!access(c)) return;
        SharedPreferences pref=c.getSharedPreferences(PREF,0);
        long now=System.currentTimeMillis();
        long from=Math.max(now-4*DAY,Math.min(now,pref.getLong("scanned",0))-DAY);
        UsageEvents events=c.getSystemService(UsageStatsManager.class).queryEvents(from,now);
        if(events==null) return;
        UsageEvents.Event ev=new UsageEvents.Event();
        PackageManager pm=c.getPackageManager();
        HashMap<String,String> names=new HashMap<>();
        HashSet<String> games=new HashSet<>();
        Intent home=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        ResolveInfo launcher=pm.resolveActivity(home,PackageManager.MATCH_DEFAULT_ONLY);
        String desktop=launcher==null||launcher.activityInfo==null?"":launcher.activityInfo.packageName;
        if("com.android.settings".equals(desktop))desktop="";
        String active=null;
        long start=0,off=0;
        SQLiteDatabase db=getWritableDatabase();
        db.beginTransaction();
        try {
            while(events.hasNextEvent()) {
                events.getNextEvent(ev);
                int type=ev.getEventType();
                long t=ev.getTimeStamp();
                String pkg=ev.getPackageName();
                if(type==26||type==27) { active=null;off=0;continue; }
                if(type==15) {
                    if(off>0 && t-off>=600000 && t-off<16*3600000L) put(off,t,"@off","",0);
                    off=0;
                }
                // A delayed ACTIVITY_STOPPED may belong to the previous screen of the same app.
                if(active!=null && (type==1||type==16||(type==2&&active.equals(pkg)))) {
                    if(t-start>=3000 && t-start<=16*3600000L) {
                        if(!names.containsKey(active)) {
                            try {
                                ApplicationInfo info=pm.getApplicationInfo(active,0);
                                names.put(active,info.loadLabel(pm).toString());
                                if(info.category==ApplicationInfo.CATEGORY_GAME || (info.flags & ApplicationInfo.FLAG_IS_GAME)!=0)
                                    games.add(active);
                            } catch(Exception ignored) { names.put(active,active); }
                        }
                        put(start,t,active,names.get(active),games.contains(active)?1:0);
                    }
                    active=null;
                }
                if(type==16 && off==0) off=t;
                if(type==1 && pkg!=null && !pkg.equals(c.getPackageName()) && !pkg.equals(desktop)
                    && !pkg.equals("com.android.systemui") && !pkg.equals("android") && !pkg.contains("launcher")) {
                    active=pkg; start=t;
                }
            }
            if(enabled(c)) db.setTransactionSuccessful();
        } finally {db.endTransaction();}
        if(enabled(c)) pref.edit().putLong("scanned",now).apply();
    }
    synchronized JSONArray read(long since) throws JSONException {
        JSONArray data=new JSONArray();
        SQLiteDatabase db=getWritableDatabase();
        try(Cursor q=db.rawQuery("SELECT * FROM spans WHERE e>=? ORDER BY s",new String[]{String.valueOf(since)})) {
            while(q.moveToNext()) data.put(new JSONArray().put(q.getLong(0)).put(q.getLong(1))
                .put(q.getString(2)).put(q.getString(3)).put(q.getInt(4)));
        }
        return data;
    }
    void prune(long until) {
        getWritableDatabase().delete("spans","e<?",new String[]{String.valueOf(until)});
    }
}
