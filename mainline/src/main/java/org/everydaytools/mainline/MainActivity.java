package org.everydaytools.mainline;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.time.LocalDate;
import java.util.*;
import static java.nio.charset.StandardCharsets.UTF_8;

public class MainActivity extends Activity {
    WebView web;
    String route="",out="",incoming="";
    boolean ready;
    SharedPreferences prefs;
    void js(String s){runOnUiThread(()->{if(!isDestroyed()&&ready)web.evaluateJavascript(s,null);});}
    void event(String name,String data){js("window.fromDevice("+JSONObject.quote(name)+","+JSONObject.quote(data)+")");}
    void route(Intent intent){
        String a=intent.getAction();
        if(Intent.ACTION_SEND.equals(a)&&"text/plain".equals(intent.getType())){
            String text=intent.getStringExtra(Intent.EXTRA_TEXT);
            if(text!=null&&text.length()<=8000)incoming=text;
            if(ready){event("incoming",incoming);incoming="";}
        }
        if(a!=null&&a.startsWith("mainline.")&&prefs.getString("nonce","?").equals(intent.getStringExtra("nonce")))route=a.substring(9);
        if(ready&&!route.isEmpty()){event("route",route);route="";}
    }
    @Override protected void onNewIntent(Intent i){super.onNewIntent(i);route(i);}
    @Override protected void onCreate(Bundle b){
        super.onCreate(b);
        prefs=Coach.prefs(this);
        if(!prefs.contains("nonce"))prefs.edit().putString("nonce",UUID.randomUUID().toString()).apply();
        Coach.channel(this);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags&android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)!=0);
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(0xfff6f7f2);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,w)->{
                android.graphics.Insets r=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(r.left,r.top,r.right,r.bottom);return WindowInsets.CONSUMED;
            });
        }
        web=new WebView(this);frame.addView(web);setContentView(frame);
        WebSettings w=web.getSettings();w.setJavaScriptEnabled(true);
        w.setAllowFileAccess(false);w.setAllowContentAccess(false);
        w.setBlockNetworkLoads(true);w.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(),"Host");
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();String path=u.getPath();
                if("https".equals(u.getScheme())&&"app.local".equals(u.getHost())&&path!=null&&path.matches("/[a-zA-Z0-9.-]+")){
                    try{
                        String mime=path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":path.endsWith(".svg")?"image/svg+xml":"text/html";
                        return new WebResourceResponse(mime,"UTF-8",getAssets().open(path.substring(1)));
                    }catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
            public void onPageFinished(WebView v,String url){
                ready=true;if(!route.isEmpty()){event("route",route);route="";}
                if(!incoming.isEmpty()){event("incoming",incoming);incoming="";}
            }
        });
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::back);
        route(getIntent());web.loadUrl("https://app.local/index.html");
    }
    void back(){web.evaluateJavascript("window.goBack && window.goBack()",v->{if(!"true".equals(v))moveTaskToBack(true);});}
    @Override public void onBackPressed(){back();}
    @Override protected void onResume(){
        super.onResume();
        if(prefs.contains("plan"))Coach.refresh(this);
        if(ready)event("resume","");
    }
    @Override protected void onDestroy(){ready=false;web.destroy();super.onDestroy();}
    @Override public void onRequestPermissionsResult(int r,String[] p,int[] results){super.onRequestPermissionsResult(r,p,results);event("resume","");}
    void launch(Intent i,int code){
        try{if(code==0)startActivity(i);else startActivityForResult(i,code);}
        catch(Exception e){event("msg","此设备未提供这个入口，请到系统设置操作");}
    }
    @Override protected void onActivityResult(int request,int result,Intent i){
        super.onActivityResult(request,result,i);
        if(result!=RESULT_OK||i==null||i.getData()==null){out="";return;}
        Uri u=i.getData();
        if(!"content".equals(u.getScheme()))return;
        if(request==4){
            new Thread(()->fingerprint(u),"local-evidence").start();
            return;
        }
        try{
            if(request==1){
                if(out.isEmpty()){event("msg","导出已中断，请重新选择目标文件");return;}
                try(OutputStream os=getContentResolver().openOutputStream(u,"wt")){
                    os.write(out.getBytes(UTF_8));event("msg","已导出到选择的位置");
                }
            } else event(request==2?"restore":"calendar",Planner.read(getContentResolver().openInputStream(u),4*1024*1024));
        }catch(Exception e){event("msg","文件无法读写或超过 4 MB");}
        finally{out="";}
    }

    void fingerprint(Uri u){
        try(InputStream in=getContentResolver().openInputStream(u)){
            String name="本地文件";
            String field=android.provider.OpenableColumns.DISPLAY_NAME;
            try(android.database.Cursor cursor=getContentResolver().query(u,new String[]{field},null,null,null)){
                if(cursor!=null&&cursor.moveToFirst())name=cursor.getString(0);
            }
            java.security.MessageDigest hash=java.security.MessageDigest.getInstance("SHA-256");
            int n,total=0;
            byte[] bytes=new byte[32768];
            while((n=in.read(bytes))!=-1){
                total+=n;
                if(total>64*1024*1024){event("msg","请选择不超过 64 MB 的文件");return;}
                hash.update(bytes,0,n);
            }
            if(total==0){event("msg","所选文件为空");return;}
            StringBuilder hex=new StringBuilder();
            for(byte v:hash.digest())hex.append(String.format(Locale.ROOT,"%02x",v&255));
            event("evidence",name+" · "+total+" 字节\nSHA-256 "+hex);
        }catch(Exception e){event("msg","未能读取所选文件");}
    }

    public final class Bridge {
        @JavascriptInterface public String read(){return prefs.getString("data","");}
        @JavascriptInterface public String previous(){return prefs.getString("previous","");}
        @JavascriptInterface public boolean save(String raw,String plan){
            if(raw.getBytes(UTF_8).length>4*1024*1024)return false;
            try{
                new JSONObject(raw);new JSONObject(plan);
                boolean change=!plan.equals(prefs.getString("plan",""));
                if(!prefs.edit().putString("previous",read()).putString("data",raw).putString("plan",plan).commit())return false;
                if(change)Coach.refresh(MainActivity.this);
                return true;
            }catch(Exception e){return false;}
        }
        @JavascriptInterface public String info(){
            try{
                return new JSONObject().put("notify",Coach.allowed(MainActivity.this)).put("exact",Coach.exact(MainActivity.this))
                 .put("next",prefs.getString("next","")).put("last",prefs.getString("last",""))
                 .put("asked",prefs.getBoolean("asked",false)).toString();
            }catch(Exception e){return "{}";}
        }
        @JavascriptInterface public void system(String action){
            runOnUiThread(()->{
                Uri u=Uri.parse("package:"+getPackageName());
                switch(action){
                    case "notify":
                        if(Build.VERSION.SDK_INT>=33&&!prefs.getBoolean("asked",false)&&!Coach.allowed(MainActivity.this)){
                            prefs.edit().putBoolean("asked",true).apply();
                            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},7);
                        }else launch(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()),0);
                        break;
                    case "exact":
                        if(Build.VERSION.SDK_INT>=31)launch(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,u),0);
                        break;
                    case "details":launch(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,u),0);break;
                    case "test":
                        Coach.set(MainActivity.this,System.currentTimeMillis()+12000,Coach.alarm(MainActivity.this,true,"","test",""));break;
                    case "widget":
                        AppWidgetManager a=getSystemService(AppWidgetManager.class);
                        if(a!=null&&a.isRequestPinAppWidgetSupported())a.requestPinAppWidget(new ComponentName(MainActivity.this,FocusWidget.class),null,null);
                        else event("msg","长按桌面，从小组件列表添加「主线」");
                        break;
                    case "clear":getSystemService(NotificationManager.class).cancel(41);break;
                }
            });
        }
        @JavascriptInterface public void file(String kind,String content){
            runOnUiThread(()->{
                if(kind.startsWith("export")){
                    out=content;boolean md=kind.endsWith("MD");
                    launch(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(md?"text/markdown":"application/json").putExtra(Intent.EXTRA_TITLE,"主线-"+LocalDate.now()+(md?".md":".json")),1);
                }else launch(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),kind.equals("restore")?2:kind.equals("evidence")?4:3);
            });
        }
        @JavascriptInterface public void copy(String text){
            runOnUiThread(()->getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("主线",text)));
        }
    }
}
