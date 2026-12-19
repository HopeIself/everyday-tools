package org.everydaytools.moonisle;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.hardware.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.*;
import java.time.*;
import java.util.Locale;
import static android.view.ViewGroup.LayoutParams.*;
import static org.everydaytools.moonisle.Ui.*;

public class MainActivity extends Activity {
    static boolean visible;
    private Ui u;
    private Prefs prefs;
    private FrameLayout screen;
    private int page, pending;
    private boolean waiting;
    private long startingUntil;
    private String shown;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final Runnable update=new Runnable(){
        @Override public void run(){
            if(!signature().equals(shown)) render();
            handler.postDelayed(this,1000);
        }
    };
    private String signature(){
        return prefs.bed()+"/"+prefs.scheduled()+"/"+(prefs.pause()+59999)/60000+"/"+NightService.alive+
            "/"+prefs.night()+"/"+NightService.problem+"/"+Settings.canDrawOverlays(this)+"/"+prefs.stat(prefs.night(),"ms")+"/"+starting();
    }
    private boolean starting(){
        return !NightService.alive && SystemClock.elapsedRealtime()<startingUntil;
    }
    @Override protected void onCreate(Bundle saved){
        super.onCreate(saved);
        prefs=new Prefs(this);u=new Ui(this);screen=new FrameLayout(this);
        screen.setBackgroundColor(BG);
        if(saved!=null){page=saved.getInt("page");pending=saved.getInt("pending");waiting=saved.getBoolean("wait");}
        if(Build.VERSION.SDK_INT>=30)getWindow().setDecorFitsSystemWindows(false);
        else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        screen.setOnApplyWindowInsetsListener((v,in)->{
            int bottom=Build.VERSION.SDK_INT>=30?in.getSystemWindowInsetBottom():0;
            v.setPadding(in.getSystemWindowInsetLeft(),in.getSystemWindowInsetTop(),in.getSystemWindowInsetRight(),bottom);
            return in;
        });
        setContentView(screen);
    }
    @Override protected void onSaveInstanceState(Bundle b){
        super.onSaveInstanceState(b);b.putInt("page",page);b.putInt("pending",pending);b.putBoolean("wait",waiting);
    }
    @Override protected void onResume(){
        super.onResume();visible=true;
        if(waiting){
            waiting=false;
            if(Settings.canDrawOverlays(this))enablePending();
            else{pending=0;toast("未开启提醒。允许「晚安屿」显示悬浮窗后再试。");}
        }else if(prefs.enabled() && !NightService.alive && Settings.canDrawOverlays(this))sync();
        render();handler.postDelayed(update,1000);
    }
    @Override protected void onPause(){
        visible=false;handler.removeCallbacks(update);super.onPause();
    }
    @Override public void onBackPressed(){if(page!=0)go(0);else super.onBackPressed();}
    private void go(int p){page=p;render();}
    private void toast(String t){Toast.makeText(this,t,Toast.LENGTH_LONG).show();}
    private void sync(){
        Intent i=new Intent(this,NightService.class);
        if(prefs.enabled() && Settings.canDrawOverlays(this)){
            if(!NightService.alive) startingUntil=SystemClock.elapsedRealtime()+4000;
            try {startForegroundService(i);}
            catch(RuntimeException e){NightService.problem="服务未能启动，请重试";}
        }else stopService(i);
    }
    private void change(){ sync();render(); }
    private void activate(int mode){
        pending=mode;
        if(Settings.canDrawOverlays(this)){enablePending();return;}
        new AlertDialog.Builder(this).setTitle("让提醒出现在其他应用上")
            .setMessage("在系统设置里找到「晚安屿」，允许显示悬浮窗，然后返回。这样刷视频或看消息时也能收到提醒。\n\n只在本机判断亮屏、解锁和手机角度，不读取屏幕内容。")
            .setPositiveButton("去允许",(d,w)->{
                waiting=true;
                try{startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,Uri.parse("package:"+getPackageName())));}
                catch(ActivityNotFoundException ex){
                    try{startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION));}
                    catch(ActivityNotFoundException err){waiting=false;toast("请在系统设置中允许晚安屿显示悬浮窗");}
                }
            }).setNegativeButton("稍后",null).show();
    }
    private void enablePending(){
        if(pending==1)prefs.setBed(true);
        if(pending==2)prefs.p.edit().putBoolean("auto",true).apply();
        pending=0;
        change();
        if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED
                && !prefs.p.getBoolean("asked",false)){
            prefs.p.edit().putBoolean("asked",true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},99);
        }
    }
    private void endBed(){
        new AlertDialog.Builder(this).setTitle("结束床上模式？")
            .setMessage(prefs.auto()?"仍会按设定时段进行普通夜间提醒。":"本次提醒将停止。")
            .setPositiveButton("结束",(d,w)->{prefs.setBed(false);change();})
            .setNegativeButton("继续",null).show();
    }
    private void render(){
        shown=signature();
        int old=screen.getChildCount()>0 && Integer.valueOf(page).equals(screen.getChildAt(0).getTag())?screen.getChildAt(0).getScrollY():0;
        screen.removeAllViews();
        ScrollView scroll=new ScrollView(this);scroll.setVerticalScrollBarEnabled(false);scroll.setTag(page);
        FrameLayout frame=new FrameLayout(this);scroll.addView(frame,MATCH_PARENT,WRAP_CONTENT);
        screen.addView(scroll,MATCH_PARENT,MATCH_PARENT);
        LinearLayout l=u.box(true);u.pad(l,22,0);
        if(page==0){
            int art=Math.max(330, Math.min(421, Math.round(getResources().getDisplayMetrics().widthPixels/getResources().getDisplayMetrics().density*.98f)));
            FrameLayout.LayoutParams lake=new FrameLayout.LayoutParams(MATCH_PARENT,u.dp(art),Gravity.TOP|Gravity.CENTER_HORIZONTAL);
            frame.addView(new Lake(this),lake);
            home(l,art);
        }else{
            header(l,page==1?"提醒设置":"近七晚",true);
            if(page==1)settings(l);else history(l);
        }
        u.gap(l,20);
        frame.addView(l,new FrameLayout.LayoutParams(Math.min(u.dp(510),getResources().getDisplayMetrics().widthPixels),WRAP_CONTENT,Gravity.TOP|Gravity.CENTER_HORIZONTAL));
        if(old>0)scroll.post(()->scroll.scrollTo(0,old));
    }
    private void header(LinearLayout l,String title,boolean back){
        LinearLayout h=u.box(false);h.setMinimumHeight(u.dp(58));
        if(back){
            ImageView arrow=u.icon(R.drawable.back,46,INK);u.pad(arrow,10,10);
            arrow.setContentDescription("返回");u.tap(arrow,0,18,()->go(0));h.addView(arrow,u.dp(46),u.dp(46));
        }else{h.addView(u.icon(R.drawable.moon,23,GOLD),u.dp(23),u.dp(23));u.gap(h,8);}
        u.flex(h,u.text(title,back?22:18,INK,true));
        if(!back){
            ImageView gear=u.icon(R.drawable.gear,45,INK);u.pad(gear,11,11);
            gear.setContentDescription("提醒设置");u.tap(gear,0x21c3cdfc,23,()->go(1));h.addView(gear,u.dp(45),u.dp(45));
        }
        u.add(l,h);
    }
    private void home(LinearLayout l,int art){
        boolean bed=prefs.bed(),delay=prefs.pause()>0;
        boolean failed=prefs.enabled() && (!Settings.canDrawOverlays(this)||NightService.problem!=null||(!NightService.alive && !starting()));
        header(l,"晚安屿",false);
        u.gap(l,Math.max(6,Math.round(art*.046f)));
        String title=failed?"提醒尚未启动":delay?"提醒暂缓中":bed?"晚安，明天见":prefs.scheduled()?"是时候收屏了":"今晚，早点睡";
        String sub=failed?"检查悬浮窗权限，重新开启提醒":delay?"还剩约 "+((prefs.pause()+59999)/60000)+" 分钟":bed?
                "床上模式已开启  ·  "+Rhythm.clock(prefs.end())+" 自动结束":"把手机放远一点，留些时间给睡眠";
        u.add(l,u.center(title,29,INK,true));u.gap(l,9);u.add(l,u.center(sub,14,0xffd5daf6,false));
        u.gap(l,Math.round(art*.58f));
        if(failed)u.add(l,u.action("检查并重试",R.drawable.gear,true,()->activate(3)));
        else if(delay)u.add(l,u.action("恢复提醒",R.drawable.clock,true,()->{prefs.p.edit().remove("pause").apply();change();}));
        else if(bed)u.add(l,u.action("回到桌面，放下手机",R.drawable.home,true,()->startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME))));
        else u.add(l,u.action("我上床了",R.drawable.bed,true,()->activate(1)));
        u.gap(l,10);
        String note=failed?"允许悬浮窗后，才能在其他应用中提醒":delay?"暂缓结束后，会自动恢复提醒":bed?
                "请按电源键息屏  ·  解锁使用 "+prefs.seconds()+" 秒后提醒":"开启床上模式，解锁使用 "+prefs.seconds()+" 秒后提醒";
        u.add(l,u.center(note,13,SUB,false));
        if(bed)u.add(l,u.action("结束床上模式",0,false,this::endBed));
        u.gap(l,bed?4:17);
        LinearLayout schedule=u.box(false);u.pad(schedule,17,12);u.tap(schedule,CARD,21,()->go(1));
        ImageView clock=u.icon(R.drawable.clock,40,LILAC);clock.setBackground(u.bg(0xff2b3558,14));u.pad(clock,9,9);
        schedule.addView(clock,u.dp(40),u.dp(40));u.gap(schedule,13);
        LinearLayout label=u.box(true);u.add(label,u.text("每晚自动提醒",16,INK,true));u.gap(label,5);
        u.add(label,u.text(prefs.range(),13,SUB,false));u.flex(schedule,label);
        u.add(schedule,toggle(prefs.auto(),"每晚自动提醒",this::toggleAuto));u.add(l,schedule);
        u.gap(l,12);
        LinearLayout record=u.box(true);u.tap(record,CARD,21,()->go(2));u.pad(record,18,14);
        LinearLayout head=u.box(false);u.flex(head,u.text("今晚记录",16,INK,true));
        u.add(head,u.text("近七晚",13,LILAC,false));u.gap(head,3);
        head.addView(u.icon(R.drawable.next,15,LILAC),u.dp(15),u.dp(15));
        u.add(record,head);u.gap(record,13);
        LinearLayout metrics=u.box(false);
        LocalDate day=prefs.night();
        metric(metrics,Prefs.duration(prefs.stat(day,"ms")),"亮屏使用");
        metric(metrics,prefs.stat(day,"pick")+" 次","解锁");
        metric(metrics,prefs.stat(day,"cue")+" 次","提醒");
        u.add(record,metrics);u.add(l,record);u.gap(l,3);
        if(!bed)u.add(l,u.action("预览提醒",R.drawable.eye,false,this::preview));
    }
    private void metric(LinearLayout l,String value,String title){
        if(l.getChildCount()>0){View divider=new View(this);divider.setBackgroundColor(LINE);l.addView(divider,u.dp(1),u.dp(32));}
        LinearLayout cell=u.box(true);
        u.add(cell,u.center(value,value.length()>7?15:19,INK,true));u.gap(cell,6);
        u.add(cell,u.center(title,13,SUB,false));u.flex(l,cell);
    }
    private Switch toggle(boolean on,String desc,Runnable action){
        Switch s=new Switch(this);s.setContentDescription(desc);s.setChecked(on);
        s.setShowText(false);s.setSwitchMinWidth(u.dp(49));s.setMinHeight(u.dp(46));
        s.setThumbTintList(ColorStateList.valueOf(on?GOLD:0xffc4cbe1));
        s.setTrackTintList(ColorStateList.valueOf(on?0xffab775e:0xff49526b));
        s.setOnClickListener(v->{s.setChecked(on);action.run();});return s;
    }
    private void toggleAuto(){
        if(!prefs.auto()){activate(2);return;}
        SharedPreferences.Editor e=prefs.p.edit().putBoolean("auto",false);
        if(!prefs.bed())e.remove("pause");
        e.apply();change();
    }
    private void preview(){
        Dialog d=new Dialog(this);d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        d.setContentView(u.prompt(Rhythm.Reason.BED,true,d::dismiss,d::dismiss,d::dismiss));
        d.getWindow().setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        d.getWindow().setDimAmount(.64f);d.show();
        d.getWindow().setLayout(Math.min(u.dp(390),getResources().getDisplayMetrics().widthPixels-u.dp(28)),WRAP_CONTENT);
    }
    private LinearLayout section(LinearLayout l,String name){
        u.gap(l,18);u.add(l,u.text(" "+name,14,LILAC,true));u.gap(l,10);
        LinearLayout b=u.box(true);u.pad(b,14,3);b.setBackground(u.bg(CARD,20));u.add(l,b);return b;
    }
    private void row(LinearLayout b,String label,String val,Runnable click){
        if(b.getChildCount()>0)u.line(b);
        LinearLayout r=u.box(false);u.pad(r,3,12);r.setMinimumHeight(u.dp(56));
        u.flex(r,u.text(label,16,INK,false));
        if(val!=null){
            u.add(r,u.text(val,15,GOLD,false));
            if(click!=null){u.gap(r,5);r.addView(u.icon(R.drawable.next,17,SUB),u.dp(17),u.dp(17));}
        }else u.add(r,toggle(label.equals("每晚自动提醒")?prefs.auto():prefs.tilt(),label,click));
        if(click!=null)u.tap(r,0,12,click);u.add(b,r);
    }
    private void hint(LinearLayout l,String txt){
        TextView t=u.text(txt,13,SUB,false);u.pad(t,4,8);t.setLineSpacing(u.dp(4),1);u.add(l,t);
    }
    private void settings(LinearLayout l){
        LinearLayout b=section(l,"普通夜间模式");
        row(b,"每晚自动提醒",null,this::toggleAuto);
        row(b,"开始时间",Rhythm.clock(prefs.start()),()->pickTime(true));
        row(b,"结束时间",Rhythm.clock(prefs.end()),()->pickTime(false));
        row(b,"连续使用后提醒",prefs.minutes()+" 分钟",()->choose(false));
        SensorManager sm=getSystemService(SensorManager.class);
        if(sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)!=null||sm.getDefaultSensor(Sensor.TYPE_GRAVITY)!=null)
            row(b,"躺姿提前提醒",null,()->{prefs.p.edit().putBoolean("tilt",!prefs.tilt()).apply();change();});
        else row(b,"躺姿提前提醒","设备不支持",null);
        hint(l,"连续使用从解锁开始计算。屏幕朝下倾斜或画面明显侧转约 20 秒，会提前提醒。仅凭角度估计，可能误判或漏判。");
        b=section(l,"床上模式");
        row(b,"解锁使用后提醒",prefs.seconds()+" 秒",()->choose(true));
        if(prefs.bed())row(b,"床上模式","立即结束",this::endBed);
        hint(l,"点「我上床了」可在任何时间开启，无需判断姿势。到下一个 "+Rhythm.clock(prefs.end())+" 自动结束。提醒时可暂缓 3 分钟。");
        b=section(l,"权限与运行");
        row(b,"悬浮窗",Settings.canDrawOverlays(this)?"已允许":"去允许",()->activate(3));
        row(b,"通知栏快捷操作",getSystemService(NotificationManager.class).areNotificationsEnabled()?"已允许":"去允许",()->
            startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName())));
        row(b,"后台运行",NightService.alive?"服务运行中":"应用信息",()->
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName()))));
        hint(l,"若收不到提醒，请在应用信息中检查悬浮窗、自启动和省电限制。重启后请确认服务仍在运行。");
        u.add(l,u.action("预览提醒",R.drawable.eye,false,this::preview));
        u.add(l,u.center("晚安屿  1.0.0   ·   数据只保存在本机",12,SUB,false));
    }
    private void choose(boolean bed){
        int[] choices=bed?new int[]{5,10,15,30,60}:new int[]{1,3,5,10,15,20,30};
        String[] labels=new String[choices.length];int selected=0;
        for(int i=0;i<choices.length;i++){
            labels[i]=choices[i]+(bed?" 秒":" 分钟");
            if(choices[i]==(bed?prefs.seconds():prefs.minutes()))selected=i;
        }
        new AlertDialog.Builder(this).setTitle(bed?"上床后多久提醒":"连续使用多久提醒")
            .setSingleChoiceItems(labels,selected,(d,i)->{
                prefs.p.edit().putInt(bed?"seconds":"minutes",choices[i]).apply();d.dismiss();change();
            }).setNegativeButton("取消",null).show();
    }
    private void pickTime(boolean start){
        int t=start?prefs.start():prefs.end();
        new TimePickerDialog(this,(v,h,m)->{
            int value=h*60+m;
            if(value==(start?prefs.end():prefs.start())){toast("开始和结束时间需要不同");return;}
            boolean inBed=prefs.bed();
            prefs.p.edit().putInt(start?"start":"end",value).apply();
            if(!start && inBed)prefs.setBed(true);
            change();
        },t/60,t%60,true).show();
    }
    private void history(LinearLayout l){
        prefs.prune();
        LinearLayout b=section(l,"按每晚开始的日期统计");
        for(int i=-1;i<7;i++){
            LocalDate date=prefs.night().minusDays(i);
            LinearLayout r=u.box(false);u.pad(r,0,17);
            String[] fields=i<0?new String[]{"日期","亮屏使用","解锁","提醒"}:
                new String[]{String.format(Locale.ROOT,"%02d/%02d",date.getMonthValue(),date.getDayOfMonth()),
                Prefs.duration(prefs.stat(date,"ms")),prefs.stat(date,"pick")+" 次",prefs.stat(date,"cue")+" 次"};
            for(int j=0;j<4;j++){
                TextView t=u.center(fields[j],14,i<0?SUB:i==0?GOLD:INK,i==0);
                r.addView(t,new LinearLayout.LayoutParams(0,WRAP_CONTENT,j==1?1.65f:1));
            }
            if(i>=0)u.line(b);u.add(b,r);
        }
        hint(l,"仅统计提醒开启期间的解锁和亮屏使用，不含锁屏和晚安屿内的时间。未监测时也会显示 0。提醒次数按发出计，部分系统页面可能隐藏提醒窗。数据只保存在本机。");
        u.add(l,u.action("清空记录",0,false,()->new AlertDialog.Builder(this).setTitle("清空所有夜间记录？")
            .setNegativeButton("取消",null).setPositiveButton("清空",(d,w)->{
                SharedPreferences.Editor e=prefs.p.edit();for(String k:prefs.p.getAll().keySet())if(k.contains("."))e.remove(k);
                e.apply();render();
            }).show()));
    }
}
