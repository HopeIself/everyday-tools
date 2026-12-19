package org.everydaytools.daytrace;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.hardware.*;
import android.os.*;

public class WalkService extends Service implements SensorEventListener {
    static volatile boolean running;
    private SensorManager manager;
    private HandlerThread worker;
    private long start,last,saved;
    private int hits,base=-1;
    static boolean granted(Context c) {
        return Build.VERSION.SDK_INT<29||c.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION)==PackageManager.PERMISSION_GRANTED;
    }
    static boolean wanted(Context c) {return c.getSharedPreferences(Signals.PREF,0).getBoolean("walk",false);}
    static Sensor sensor(Context c) {
        SensorManager sm=c.getSystemService(SensorManager.class);
        Sensor detector=sm.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
        return detector!=null?detector:sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
    }
    public int onStartCommand(Intent i,int flags,int id) {
        if(!wanted(this)||!granted(this)) {stopSelf();return START_NOT_STICKY;}
        if(running) return START_STICKY;
        try {
            getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel("walking","步行识别",NotificationManager.IMPORTANCE_LOW));
            PendingIntent home=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class)
                .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE);
            startForeground(31,new Notification.Builder(this,"walking").setSmallIcon(R.drawable.mark)
                .setContentTitle("时迹 · 正在识别步行").setContentText("仅使用计步传感器，点此管理自动记录")
                .setOngoing(true).setContentIntent(home).build());
            manager=getSystemService(SensorManager.class);
            Sensor sensor=sensor(this);
            worker=new HandlerThread("step-events");worker.start();
            running=sensor!=null && manager.registerListener(this,sensor,SensorManager.SENSOR_DELAY_NORMAL,new Handler(worker.getLooper()));
        } catch(RuntimeException ignored) { running=false; }
        if(!running) {
            getSharedPreferences(Signals.PREF,0).edit().putBoolean("walk",false).apply();
            stopSelf(); return START_NOT_STICKY;
        }
        return START_STICKY;
    }
    public synchronized void onSensorChanged(SensorEvent e) {
        if(!running) return;
        long t=System.currentTimeMillis()-(SystemClock.elapsedRealtimeNanos()-e.timestamp)/1000000L;
        int amount=1;
        if(e.sensor.getType()==Sensor.TYPE_STEP_COUNTER){
            int value=(int)e.values[0],old=base; base=value;
            if(old<0||value<=old)return;
            amount=value-old;
        }
        if(t-last>18000 || t<last){
            flush();
            start=t-Math.min(12000,(amount-1)*600L);
            hits=0;saved=0;
        }
        last=t;hits+=amount;
        if(last-saved>=10000)flush();
    }
    private void flush(){
        if(hits>=8 && last-start>=4000 && last>saved) {
            Signals.get(this).put(start,last,"@walk","",0); saved=last;
        }
    }
    public void onAccuracyChanged(Sensor s,int i){}
    public synchronized void onDestroy(){
        running=false;
        if(manager!=null)manager.unregisterListener(this);
        if(worker!=null)worker.quitSafely();
        flush();
        super.onDestroy();
    }
    public IBinder onBind(Intent i){return null;}
}
