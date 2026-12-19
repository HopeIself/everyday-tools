package org.everydaytools.daytrace;
import android.app.job.*;
import android.content.*;
public class CollectJob extends JobService {
    static void schedule(Context c,boolean on){
        JobScheduler scheduler=c.getSystemService(JobScheduler.class);
        if(!on) {scheduler.cancel(21);return;}
        if(scheduler.getPendingJob(21)==null) scheduler.schedule(new JobInfo.Builder(21,
            new ComponentName(c,CollectJob.class)).setPeriodic(6*3600000L).setPersisted(true).build());
    }
    public boolean onStartJob(JobParameters p) {
        new Thread(()->{
            boolean retry=false;
            try { Signals.get(this).scan(this); } catch(Exception e){retry=true;}
            jobFinished(p,retry);
        }).start();
        return true;
    }
    public boolean onStopJob(JobParameters p){return true;}
}
