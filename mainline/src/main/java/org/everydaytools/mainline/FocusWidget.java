package org.everydaytools.mainline;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import org.json.JSONObject;
import java.time.LocalDate;

public class FocusWidget extends AppWidgetProvider {
    public void onUpdate(Context c,AppWidgetManager m,int[] ids){ update(c); }
    static void update(Context c){
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        ComponentName name=new ComponentName(c,FocusWidget.class);
        if(m==null||m.getAppWidgetIds(name).length==0)return;
        JSONObject p=Coach.plan(c);
        boolean current=LocalDate.now().toString().equals(p.optString("day"));
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.widget);
        v.setTextViewText(R.id.heading,current?p.optString("heading"):"主线 · 今日");
        v.setTextViewText(R.id.task,current?p.optString("task"):"打开今日执行表");
        v.setOnClickPendingIntent(R.id.panel,Coach.open(c,"today"));
        m.updateAppWidget(name,v);
    }
}
