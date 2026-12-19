package org.everydaytools.moonisle;

import android.content.*;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.*;
import android.view.*;
import android.widget.*;
import static android.view.ViewGroup.LayoutParams.*;

class Ui {
    static final int BG=0xff0e1426, CARD=0xff192139, INK=0xfff7f5fb, SUB=0xffaab4d0,
            GOLD=0xffffd2a2, DARK=0xff332439, LILAC=0xffb9c4ff, LINE=0xff2b3450;
    final Context c;
    Ui(Context c){this.c=c;}
    int dp(float n){return Math.round(c.getResources().getDisplayMetrics().density*n);}
    LinearLayout box(boolean vertical){
        LinearLayout l=new LinearLayout(c);
        l.setOrientation(vertical?LinearLayout.VERTICAL:LinearLayout.HORIZONTAL);
        l.setGravity(vertical?Gravity.CENTER_HORIZONTAL:Gravity.CENTER_VERTICAL);
        return l;
    }
    void pad(View v,int h,int y){v.setPadding(dp(h),dp(y),dp(h),dp(y));}
    void add(LinearLayout l,View v){l.addView(v,new LinearLayout.LayoutParams(l.getOrientation()==LinearLayout.VERTICAL?MATCH_PARENT:WRAP_CONTENT,WRAP_CONTENT));}
    void flex(LinearLayout l,View v){l.addView(v,new LinearLayout.LayoutParams(0,WRAP_CONTENT,1));}
    void gap(LinearLayout l,int size){l.addView(new Space(c),dp(size),dp(size));}
    void line(LinearLayout l){
        View v=new View(c);v.setBackgroundColor(LINE);l.addView(v,MATCH_PARENT,dp(1));
    }
    GradientDrawable bg(int fill,int radius){
        GradientDrawable d=new GradientDrawable();d.setCornerRadius(dp(radius));d.setColor(fill);return d;
    }
    void tap(View v,int fill,int radius,Runnable go){
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x32ffffff),bg(fill,radius),bg(INK,radius)));
        v.setOnClickListener(x->go.run());
    }
    TextView text(String s,int size,int col,boolean bold) {
        TextView t=new TextView(c);t.setText(s);t.setTextSize(size);t.setTextColor(col);
        t.setIncludeFontPadding(false); t.setGravity(Gravity.CENTER_VERTICAL);
        if(bold)t.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        return t;
    }
    TextView center(String s,int size,int col,boolean bold){
        TextView t=text(s,size,col,bold);t.setGravity(Gravity.CENTER);return t;
    }
    ImageView icon(int res,int size,int col){
        ImageView v=new ImageView(c);v.setImageResource(res);v.setColorFilter(col);
        v.setScaleType(ImageView.ScaleType.FIT_CENTER);v.setAdjustViewBounds(true);
        v.setMaxHeight(dp(size));v.setMaxWidth(dp(size));return v;
    }
    LinearLayout action(String label,int res,boolean primary,Runnable go){
        LinearLayout a=box(false);int col=primary?DARK:LILAC;
        a.setGravity(Gravity.CENTER);a.setMinimumHeight(dp(primary?58:48));pad(a,10,9);
        if(res!=0){a.addView(icon(res,22,col),dp(22),dp(22));gap(a,9);}
        add(a,center(label,primary?18:15,col,primary));
        tap(a,primary?GOLD:0,primary?21:14,go);return a;
    }
    ScrollView prompt(Rhythm.Reason reason,boolean preview,Runnable away,Runnable pause,Runnable dismiss){
        ScrollView outer=new ScrollView(c);outer.setBackground(bg(0xff181f38,28));
        LinearLayout b=box(true);pad(b,22,19);outer.addView(b,MATCH_PARENT,WRAP_CONTENT);
        LinearLayout badge=box(false);badge.setGravity(Gravity.CENTER);
        badge.addView(icon(R.drawable.moon,20,GOLD),dp(20),dp(20));gap(badge,7);
        add(badge,text(preview?"晚安屿  ·  提醒预览":reason==Rhythm.Reason.BED?"晚安屿  ·  床上模式":"晚安屿  ·  夜间提醒",14,GOLD,true));add(b,badge);
        gap(b,17);
        add(b,center(reason==Rhythm.Reason.TILT?"躺着刷手机吗？":reason==Rhythm.Reason.TIME?"先歇一会儿吧":"已经上床了，晚安",23,INK,true));
        gap(b,9);
        TextView detail=center("按电源键息屏，把手机放远一点。\n剩下的，明天再看。",15,SUB,false);
        detail.setLineSpacing(dp(4),1);add(b,detail);gap(b,21);
        add(b,action("回到桌面，放下手机",R.drawable.home,true,away));gap(b,5);
        LinearLayout controls=box(false);
        flex(controls,action("再用 3 分钟",0,false,pause));
        flex(controls,action(reason==Rhythm.Reason.TILT?"我没躺着":"先关闭",0,false,dismiss));add(b,controls);
        return outer;
    }
}
