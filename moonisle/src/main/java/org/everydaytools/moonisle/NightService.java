package org.everydaytools.moonisle;

import android.app.*;
import android.content.*;
import android.graphics.PixelFormat;
import android.hardware.*;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.Toast;
import java.time.*;
import static android.app.PendingIntent.FLAG_IMMUTABLE;
import static android.view.WindowManager.LayoutParams.*;

public final class NightService extends Service implements SensorEventListener {
    private static final String CHANNEL="watch";
    private static final int ID=75;
    static boolean alive;
    static String problem;
    private Prefs prefs;
    private WindowManager windows;
    private SensorManager sensors;
    private Sensor sensor;
    private PowerManager power;
    private KeyguardManager keyguard;
    private final Handler h=new Handler(Looper.getMainLooper());
    private final Rhythm rhythm=new Rhythm();
    private final Runnable poll=()->tick(false);
    private final Runnable timeout=()->closePrompt(0);
    private boolean watching, monitoring, lying, previousBed, sleeping, paused;
    private long last, lastSensor, pendingMs;
    private LocalDate day;
    private View prompt;
    private String state="";
    private final BroadcastReceiver screen=new BroadcastReceiver(){
        @Override public void onReceive(Context c,Intent intent){
            if(Intent.ACTION_SCREEN_OFF.equals(intent.getAction())) sleeping=true;
            tick(false);
        }
    };
    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onCreate(){
        super.onCreate();
        prefs=new Prefs(this);
        power=getSystemService(PowerManager.class);keyguard=getSystemService(KeyguardManager.class);
        windows=getSystemService(WindowManager.class);
        sensors=getSystemService(SensorManager.class);
        sensor=sensors.getDefaultSensor(Sensor.TYPE_GRAVITY);
        if(sensor==null)sensor=sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        NotificationManager nm=getSystemService(NotificationManager.class);
        NotificationChannel channel=new NotificationChannel(CHANNEL,"夜间提醒状态",NotificationManager.IMPORTANCE_LOW);
        channel.setShowBadge(false);nm.createNotificationChannel(channel);
        IntentFilter f=new IntentFilter();
        f.addAction(Intent.ACTION_SCREEN_OFF);f.addAction(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_USER_PRESENT);f.addAction(Intent.ACTION_TIME_CHANGED);
        f.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        if(Build.VERSION.SDK_INT>=33) registerReceiver(screen,f,RECEIVER_NOT_EXPORTED);
        else registerReceiver(screen,f);
        alive=true;problem=null;
        sleeping=!unlocked();
    }
    @Override public int onStartCommand(Intent intent,int flags,int id){
        String action=intent==null?null:intent.getAction();
        if("bed".equals(action))prefs.setBed(true);
        if("end".equals(action))prefs.setBed(false);
        if("resume".equals(action))prefs.p.edit().remove("pause").apply();
        refresh(true);
        tick(true);
        return START_STICKY;
    }
    private PendingIntent command(String action){
        return PendingIntent.getService(this,0,new Intent(this,NightService.class).setAction(action),FLAG_IMMUTABLE);
    }
    private void refresh(boolean force) {
        boolean bed=prefs.bed(), delay=prefs.pause()>0;
        String status=delay?"提醒已暂缓":bed?"床上模式 · "+Rhythm.clock(prefs.end())+" 结束":
                prefs.scheduled()?"夜间提醒中":"等待今晚 "+Rhythm.clock(prefs.start());
        if(!force && status.equals(state))return;
        state=status;
        Notification.Builder b=new Notification.Builder(this,CHANNEL)
                .setContentTitle(status).setSmallIcon(R.drawable.moon).setShowWhen(false)
                .setContentText(bed?"解锁使用 "+prefs.seconds()+" 秒后提醒":"点此调整时间和提醒方式")
                .setOnlyAlertOnce(true).setOngoing(true).setVisibility(Notification.VISIBILITY_PRIVATE)
                .setContentIntent(PendingIntent.getActivity(this,1,new Intent(this,MainActivity.class),FLAG_IMMUTABLE));
        if(delay)b.addAction(new Notification.Action.Builder(null,"恢复提醒",command("resume")).build());
        b.addAction(new Notification.Action.Builder(null,bed?"结束床上模式":"我上床了",command(bed?"end":"bed")).build());
        if(force) startForeground(ID,b.build());
        else getSystemService(NotificationManager.class).notify(ID,b.build());
    }
    private boolean unlocked(){return power.isInteractive()&&!keyguard.isKeyguardLocked();}
    private void flush(){
        if(day!=null && pendingMs>0) prefs.add(day,pendingMs,0,0);
        pendingMs=0;
    }
    private void tick(boolean reset){
        h.removeCallbacks(poll);
        boolean allowed=Settings.canDrawOverlays(this);
        if(!prefs.enabled() || !allowed){
            if(!allowed && prefs.enabled())problem="请重新允许悬浮窗";
            stopSelf();return;
        }
        long now=SystemClock.elapsedRealtime();
        boolean bed=prefs.bed(), active=bed||prefs.scheduled(), on=unlocked();
        boolean use=active && on && !MainActivity.visible;
        LocalDate date=prefs.night();
        boolean changed=reset||bed!=previousBed||!date.equals(day);
        if(monitoring) pendingMs+=Math.min(2000,Math.max(0,now-last));
        if(changed||!use||pendingMs>=10000)flush();
        if(!date.equals(day)){day=date;prefs.prune();}
        if(changed||!use||!monitoring){rhythm.reset();hide();}
        if(on && sleeping && active)prefs.add(day,0,1,0);
        sleeping=!on;
        boolean delay=prefs.pause()>0;
        watch(use && !delay && !bed && prefs.tilt() && prompt==null
                && prefs.p.getLong("noTiltUntil",0) <= System.currentTimeMillis());
        if(use && !delay && prompt==null && monitoring && !changed){
            Rhythm.Reason r=rhythm.advance(Math.min(2000,now-last),bed,lying && now-lastSensor<2000,
                    prefs.minutes(),prefs.seconds());
            if(paused)r=bed?Rhythm.Reason.BED:Rhythm.Reason.TIME;
            if(r!=null)show(r);
        }
        if(delay)rhythm.reset();
        previousBed=bed;monitoring=use;paused=delay;last=now;
        refresh(false);
        h.postDelayed(poll, use ? 500 : active ? (on?1000:30000) : 15000);
    }
    private void watch(boolean enable) {
        if(watching==enable || sensor==null)return;
        watching=enable;lying=false;
        if(enable)sensors.registerListener(this,sensor,SensorManager.SENSOR_DELAY_NORMAL);
        else sensors.unregisterListener(this);
    }
    @Override public void onAccuracyChanged(Sensor sensor,int accuracy){}
    @Override public void onSensorChanged(SensorEvent e){
        if(!watching)return;
        lastSensor=SystemClock.elapsedRealtime();
        lying=Rhythm.tilted(e.values[0],e.values[1],e.values[2],windows.getDefaultDisplay().getRotation());
    }
    private void show(Rhythm.Reason reason){
        if(!unlocked()||MainActivity.visible)return;
        watch(false);
        Ui u=new Ui(this);
        View v=u.prompt(reason,false,()->{
            closePrompt(0);
            try { startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
            catch(RuntimeException ex){ Toast.makeText(this,"请按电源键息屏",Toast.LENGTH_SHORT).show(); }
        },()->closePrompt(180000),()->{
            if(reason==Rhythm.Reason.TILT){
                prefs.p.edit().putLong("noTiltUntil",System.currentTimeMillis()+600000).apply();
                Toast.makeText(this,"10 分钟内不再判断躺姿，计时提醒照常",Toast.LENGTH_SHORT).show();
            }
            closePrompt(0);
        });
        int width=Math.min(u.dp(390),getResources().getDisplayMetrics().widthPixels-u.dp(28));
        WindowManager.LayoutParams lp=new WindowManager.LayoutParams(width,WRAP_CONTENT,TYPE_APPLICATION_OVERLAY,
                FLAG_NOT_FOCUSABLE|FLAG_NOT_TOUCH_MODAL,PixelFormat.TRANSLUCENT);
        lp.gravity=Gravity.CENTER;
        try{
            windows.addView(v,lp);prompt=v;
            prefs.add(day,0,0,1);h.postDelayed(timeout,45000);
        }catch(RuntimeException e){problem="悬浮窗无法显示，请检查权限";stopSelf();}
    }
    private void hide(){
        h.removeCallbacks(timeout);
        if(prompt!=null){try{windows.removeViewImmediate(prompt);}catch(IllegalArgumentException ignored){}prompt=null;}
    }
    private void closePrompt(long delay){
        hide();rhythm.reset();
        if(delay>0)prefs.p.edit().putLong("pause",System.currentTimeMillis()+delay).apply();
        tick(true);
    }
    @Override public void onDestroy(){
        h.removeCallbacksAndMessages(null);hide();watch(false);flush();
        unregisterReceiver(screen);stopForeground(STOP_FOREGROUND_REMOVE);
        alive=false;super.onDestroy();
    }
}
