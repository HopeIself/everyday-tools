package org.everydaytools.moonisle;

import android.content.Context;
import android.graphics.*;
import android.view.View;
import java.util.Random;

/** Drawn in a 390 by 380 artboard. No animation or frame timer. */
final class Lake extends View {
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Random rng = new Random();
    private Canvas c;
    Lake(Context context) { super(context); }
    private float rand(float n) { return rng.nextFloat()*n; }
    private void color(int ink) { p.setShader(null); p.setColor(ink); }
    private void gradient(int top, int bottom, int... colors) {
        color(0xffffffff);
        p.setShader(new LinearGradient(0,top,0,bottom,colors,null,Shader.TileMode.CLAMP));
        c.drawRect(0,top,390,bottom,p);
    }
    private void glow(float x,float y,float r,int ink) {
        color(0xffffffff);
        p.setShader(new RadialGradient(x,y,r,ink,ink&0xffffff, Shader.TileMode.CLAMP));
        c.drawCircle(x,y,r,p);
    }
    private void dot(float x,float y,float r,int ink){ color(ink); c.drawCircle(x,y,r,p); }
    private void rect(float x,float y,float w,float h,int ink){color(ink);c.drawRect(x,y,x+w,y+h,p);}
    private void shape(int ink, float... points) {
        Path path=new Path();
        path.moveTo(points[0],points[1]);
        for(int i=2;i<points.length;i+=2) path.lineTo(points[i],points[i+1]);
        path.close();color(ink);c.drawPath(path,p);
    }
    private void pine(float x,float y,float h,int ink) {
        rect(x-h*.012f,y-h,h*.025f,h,ink);
        for(int i=0;i<8;i++){
            float w=h*(.038f+.014f*i), top=y-h+i*.09f*h;
            shape(ink,x,top,x-w,top+h*.23f,x,top+h*.19f,x+w,top+h*.23f);
        }
    }
    private void shine(int x,int y,float r) {
        glow(x,y,r*3,0x44ffdaab);
        shape(0xffffe3bb,x,y-r,x+r*.24f,y-r*.22f,x+r*.78f,y,x+r*.24f,y+r*.22f,
                x,y+r,x-r*.24f,y+r*.22f,x-r*.78f,y,x-r*.24f,y-r*.22f);
    }
    private void ridge(float base, float slope, float phase, int ink, float trees) {
        Path path=new Path();path.moveTo(0,282);
        for(int i=0;i<=390;i++){
            float y=base+slope*i+(float)(Math.sin(i/38f+phase)*10+Math.sin(i/15f+phase)*3+Math.cos(i/6f)*.9)+rand(1);
            path.lineTo(i,y);
            if(trees>0 && i%2==0) pine(i,y+2,2+rand(trees),ink);
        }
        path.lineTo(390,282);path.close();color(ink);c.drawPath(path,p);
    }
    @Override protected void onDraw(Canvas canvas) {
        c=canvas; rng.setSeed(678);
        c.save(); c.scale(getWidth()/390f,getHeight()/380f);
        gradient(0,275,0xff10172f,0xff202956,0xff535d9f,0xffc291a4);
        glow(239,244,153,0x99ffb690);
        for(int i=0;i<173;i++){
            float x=rand(390),y=rand(227);
            if(y>58 && y<133 && x>56 && x<334) continue;
            dot(x,y,.22f+rand(.68f),((int)(42+rand(155))<<24)|0xffefdc);
        }
        shine(61,155,3.6f);shine(322,132,4);shine(167,182,2.7f);shine(92,52,2);shine(349,75,2);
        glow(244,191,99,0x6affc587);glow(244,191,54,0xaaffca88);
        dot(244,191,36,0x14fff1cf);dot(244,191,31,0x20fff0cd);
        dot(244,191,27,0xffffddb0);
        c.save();Path moon=new Path();moon.addCircle(244,191,27,Path.Direction.CW);c.clipPath(moon);
        gradient(164,219,0xfffff4d7,0xffffcb94);
        for(int i=0;i<60;i++) dot(217+rand(54),164+rand(54),rand(4),0x0be8a272);
        c.restore();
        for(int j=0;j<12;j++){
            float x=rand(400),y=188+rand(58);
            for(int i=0;i<4;i++) {
                float w=rand(46)+10;
                color(0x19ffdcc0);c.drawOval(x-w,y,x+w*.5f,y+rand(3),p);
                x+=rand(20)-10;y+=rand(3);
            }
        }
        ridge(222,.065f,0,0xff776b95,0);
        ridge(262,-.115f,1.7f,0xff575987,0);
        ridge(228,.119f,4.7f,0xff404578,7);
        ridge(295,-.136f,2.1f,0xff303863,11);
        gradient(270,380,0xffa58ba9,0xff535f99,0xff26345f,0xff10172e);
        glow(244,268,74,0x66ffbc8c);
        for(int i=0;i<315;i++){
            float x=rand(390), y=270+rand(85);
            rect(x,y,2+rand(27),.25f+rand(.7f),i%2==0?0x30c0bcdf:0x28292a5d);
        }
        for(int i=0;i<98;i++){
            float u=rand(1), x=244+(rand(2)-1)*(25-13*u);
            float w=2+rand(22)*(1-u);
            rect(x-w/2,270+u*u*64,w,.4f+rand(1),((int)(195-168*u)<<24)|0xffda9f);
        }
        shape(0xff1b254b,275,280,318,270,358,258,390,255,390,282);
        for(int i=0;i<62;i++){
            float x=301+rand(99);pine(x,280-(x-301)*.20f,5+rand(1)*(x-279)*.42f,0xff1b254b);
        }
        shape(0x66232d55,0,282,182,294,136,303,88,324,0,340);
        shape(0xff151e3b,0,238,51,264,89,272,138,281,181,293,84,296,0,300);
        for(int i=0;i<46;i++){
            float x=rand(93);pine(x,252+x*.39f,10+rand(32),0xff151e3b);
        }
        pine(64,275,71,0xff18213e);pine(39,271,57,0xff20294b);
        pine(149,287,36,0xff1b2444);pine(157,288,25,0xff1b2444);
        // A-frame cabin, eaves, wood siding, lit windows.
        rect(128,247,5,19,0xff241f38);
        shape(0xff47334b,89,268,105,248,132,248,145,270,145,284,89,284);
        shape(0xff262038,89,268,105,248,132,248,145,270,145,284,89,284);
        shape(0xff784859,89,268,105,248,120,269,120,284,89,284);
        for(int y=270;y<284;y+=3) rect(89,y,54,1,0x44bf7960);
        shape(0xff201f3c,83,270,104,242,134,242,151,270,118,270,104,250,89,270);
        shape(0xff545077,104,242,134,242,151,270,123,270);
        shape(0xffefae83,83,270,104,242,124,271,121,271,104,246,86,271);
        rect(99,267,11,17,0xffffb061);rect(100,267,8,12,0xffffdf93);
        rect(104,266,1,13,0xff9d4d42);rect(98,273,12,1,0xff9d4d42);
        rect(126,273,5,6,0xffffbd76);rect(133,273,5,6,0xffffd688);
        glow(105,274,24,0x85ff9442);glow(132,275,15,0x58ff923c);
        shape(0xff111a33,0,267,80,281,117,284,140,282,182,293,0,294);
        shape(0xffb0715b,99,284,110,284,126,286,116,288,141,292,126,292,106,288,116,286);
        for(int i=0;i<36;i++)rect(102+rand(32),296+rand(21),2+rand(10),rand(1.2f),0x77ffac66);
        for(int i=0;i<12;i++)pine(rand(51),309,42+rand(72),0xff0f1831);
        shape(0xff0e162e,0,292,96,321,140,350,248,353,295,334,390,294,390,380,0,380);
        for(int i=0;i<74;i++){
            float x=268+rand(124);
            pine(x,359-(x-268)*.39f,rand(1)*(x-263)*.62f,0xff101830);
        }
        pine(365,326,106,0xff0e152b);pine(380,333,93,0xff0e152b);
        gradient(308,380,0x000e1426,0xcf0e1426,0xff0e1426);
        c.restore(); c=null;
    }
}
