package org.everydaytools.daytrace;
import android.content.*;
public class Boot extends BroadcastReceiver {
    public void onReceive(Context c,Intent i) {
        if(Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())&&WalkService.wanted(c)&&WalkService.granted(c))
            try {c.startForegroundService(new Intent(c,WalkService.class));} catch(RuntimeException ignored){}
    }
}
