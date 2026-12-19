package org.everydaytools.mainline;

import android.app.*;
import android.content.*;
import android.os.Build;
import org.json.*;
import java.time.*;
import static android.app.PendingIntent.*;

public class Coach extends BroadcastReceiver {
    static final String CHANNEL="focus_v1", FIRE="mainline.fire", TEST="mainline.test";
    static SharedPreferences prefs(Context c){ return c.getSharedPreferences("local",0); }
    static JSONObject plan(Context c){
        try{return new JSONObject(prefs(c).getString("plan","{}"));}catch(Exception e){return new JSONObject();}
    }
    static void channel(Context c){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        NotificationChannel ch=new NotificationChannel(CHANNEL,"开工、检查与验收",NotificationManager.IMPORTANCE_HIGH);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        m.createNotificationChannel(ch);
    }
    static boolean allowed(Context c){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        NotificationChannel ch=m.getNotificationChannel(CHANNEL);
        return m.areNotificationsEnabled() && ch!=null && ch.getImportance()!=0;
    }
    static boolean exact(Context c){return Build.VERSION.SDK_INT<31||c.getSystemService(AlarmManager.class).canScheduleExactAlarms();}
    static PendingIntent alarm(Context c,boolean test,String key,String type,String body){
        Intent i=new Intent(c,Coach.class).addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
                .setAction(test?TEST:FIRE).putExtra("key",key).putExtra("kind",type).putExtra("body",body);
        return getBroadcast(c,test?20:10,i,FLAG_IMMUTABLE|FLAG_UPDATE_CURRENT);
    }
    static void set(Context c,long ms,PendingIntent pi){
        AlarmManager a=c.getSystemService(AlarmManager.class);
        if(exact(c)){
            try{a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,ms,pi);return;}catch(SecurityException ignored){}
        }
        a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,ms,pi);
    }
    static synchronized void refresh(Context c){
        JSONObject p=plan(c);
        JSONArray items=p.optJSONArray("alarms");
        JSONObject prefs=p.optJSONObject("prefs");
        LocalDateTime now=LocalDateTime.now(),best=null;
        String type="",body="";
        if(items!=null)for(int i=0;i<items.length();i++){
            JSONObject item=items.optJSONObject(i);
            LocalDateTime t=LocalDateTime.parse(item.optString("when"));
            if(t.isAfter(now)&&(best==null||t.isBefore(best))){
                best=t;type=item.optString("kind");body=item.optString("body");
            }
        }
        // Keep a generic reminder after the detailed rolling schedule expires.
        if(best==null&&prefs!=null&&!prefs.optBoolean("mute")&&items!=null&&items.length()>0){
            for(int i=0;i<8;i++){
                LocalDate k=now.toLocalDate().plusDays(i);
                if(!prefs.optBoolean("weekend")&&k.getDayOfWeek().getValue()>5)continue;
                LocalDateTime t=k.atTime(LocalTime.parse(prefs.optString("from")));
                if(t.isAfter(now)){best=t;type="start";body="查看本周计划，确认今天的第一步。";break;}
            }
        }
        AlarmManager am=c.getSystemService(AlarmManager.class);
        String key=best==null?"":best.toString();
        PendingIntent pi=alarm(c,false,key,type,body);
        if(best==null)am.cancel(pi);
        else set(c,best.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(),pi);
        Coach.prefs(c).edit().putString("next",key).apply();
        FocusWidget.update(c);
    }
    static PendingIntent open(Context c,String route){
        Intent i=new Intent(c,MainActivity.class).putExtra("nonce",prefs(c).getString("nonce","")).setAction("mainline."+route).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return getActivity(c,route.hashCode(),i,FLAG_UPDATE_CURRENT|FLAG_IMMUTABLE);
    }
    static void show(Context c,String kind,String body){
        channel(c);
        boolean ok=allowed(c);
        String title=switch(kind){
            case "start"->"该开始今天的主线了";
            case "review"->"今天留下了什么？";
            case "check"->"阶段检查 · 记录当前进展";
            default->"提醒测试成功";
        };
        String route=kind.equals("review")?"review":kind.equals("test")?"settings":"today";
        Notification.Builder b=new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.status).setContentTitle(title)
                .setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body)).setAutoCancel(true)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setColor(0xff16685a).setContentIntent(open(c,route));
        if("start".equals(kind)){
            b.addAction(new Notification.Action.Builder(null,"开始",open(c,"start")).build());
            b.addAction(new Notification.Action.Builder(null,"延后",open(c,"delay")).build());
        }else if(!"test".equals(kind)){
            b.addAction(new Notification.Action.Builder(null,"交付产出",open(c,"finish")).build());
            b.addAction(new Notification.Action.Builder(null,"记断点",open(c,"pause")).build());
        }
        if(ok)try{c.getSystemService(NotificationManager.class).notify("test".equals(kind)?42:41,b.build());}catch(SecurityException ex){ok=false;}
        prefs(c).edit().putString("last",LocalDateTime.now().toString().substring(0,16)+" · "+(ok?"已提交系统":"通知未获准")).apply();
    }
    @Override public void onReceive(Context c,Intent i){
        if(TEST.equals(i.getAction())){show(c,"test","本次测试没有改变任务。点此检查提醒设置。");return;}
        if(FIRE.equals(i.getAction())){
            String key=i.getStringExtra("key");
            if(key!=null&&key.equals(prefs(c).getString("next",""))){
                long delay=Duration.between(LocalDateTime.parse(key),LocalDateTime.now()).toMinutes();
                if(delay>=0&&delay<45&&LocalTime.now().isBefore(LocalTime.of(22,15)))
                    show(c,i.getStringExtra("kind"),i.getStringExtra("body"));
            }
        }
        refresh(c);
    }
}
