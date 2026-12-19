package org.everydaytools.daytrace;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.util.AtomicFile;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import org.json.*;

public class MainActivity extends Activity {
    WebView view;
    AtomicFile file;
    final ExecutorService io=Executors.newSingleThreadExecutor();
    SharedPreferences prefs;

    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        prefs=getSharedPreferences(Signals.PREF,0);
        file=new AtomicFile(new File(getFilesDir(),"trace.json"));
        FrameLayout frame=new FrameLayout(this);
        view=new WebView(this);
        frame.addView(view);
        setContentView(frame);
        if(Build.VERSION.SDK_INT>=35){
            frame.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets p=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(p.left,p.top,p.right,p.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setTextZoom(100);
        view.setBackgroundColor(0xfff6f7f3);
        view.setWebChromeClient(new WebChromeClient());
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){return true;}
        });
        view.addJavascriptInterface(new Bridge(),"Phone");
        view.loadUrl("file:///android_asset/index.html");
    }
    void js(String script){
        runOnUiThread(()->{if(view!=null&&!isDestroyed()) view.evaluateJavascript(script,null);});
    }
    void notifyUser(String msg){js("window.toast?.("+JSONObject.quote(msg)+")");}
    @Override protected void onResume(){
        super.onResume();
        view.onResume();
        if(WalkService.wanted(this)&&WalkService.granted(this)&&!WalkService.running) setWalk(true);
        js("window.resumeApp?.()");
    }
    @Override protected void onPause(){view.onPause();super.onPause();}
    @Override public void onBackPressed(){
        view.evaluateJavascript("window.goBack?.()",answer->{if(!"true".equals(answer))moveTaskToBack(true);});
    }
    @Override protected void onDestroy(){view.destroy();view=null;io.shutdown();super.onDestroy();}
    private void setWalk(boolean on){
        if(on && !WalkService.granted(this)){
            requestPermissions(new String[]{Manifest.permission.ACTIVITY_RECOGNITION},8);
            return;
        }
        if(on && WalkService.sensor(this)==null){notifyUser("这台设备没有可用的计步传感器");return;}
        prefs.edit().putBoolean("walk",on).apply();
        Intent service=new Intent(this,WalkService.class);
        if(on){
            try{
                startForegroundService(service);
                if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},9);
            } catch(RuntimeException ex){
                prefs.edit().putBoolean("walk",false).apply();notifyUser("无法启动，请检查后台运行权限");
            }
        }else stopService(service);
        view.postDelayed(()->js("window.resumeApp?.()"),750);
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==8){
            if(WalkService.granted(this))setWalk(true);
            else notifyUser("请允许身体活动权限后再开启步行识别");
        }
    }
    class Bridge {
        @JavascriptInterface public String load(){
            try{return new String(file.readFully(),StandardCharsets.UTF_8);}
            catch(FileNotFoundException e){return "";}
            catch(IOException e){return "error";}
        }
        @JavascriptInterface public synchronized boolean save(String text){
            FileOutputStream os=null;
            try {
                os=file.startWrite();
                os.write(text.getBytes(StandardCharsets.UTF_8));
                file.finishWrite(os);
                return true;
            } catch(Exception e){ if(os!=null)file.failWrite(os);return false; }
        }
        @JavascriptInterface public String status() throws JSONException {
            MainActivity c=MainActivity.this;
            return new JSONObject().put("usage",Signals.enabled(c)).put("access",Signals.access(c))
                .put("sensor",getPackageManager().hasSystemFeature(PackageManager.FEATURE_SENSOR_STEP_COUNTER)||
                    getPackageManager().hasSystemFeature(PackageManager.FEATURE_SENSOR_STEP_DETECTOR)||WalkService.sensor(c)!=null)
                .put("walk",WalkService.running&&WalkService.granted(c)).toString();
        }
        @JavascriptInterface public void usage(boolean on){
            MainActivity c=MainActivity.this;
            prefs.edit().putBoolean("usage",on).apply();
            CollectJob.schedule(c,on);
            if(on&&!Signals.access(c))runOnUiThread(()->{
                try {startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS,Uri.parse("package:"+getPackageName())));}
                catch(Exception e){
                    try {startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));}
                    catch(Exception ignored){notifyUser("请在系统设置中搜索「使用情况访问权限」");}
                }
            });
        }
        @JavascriptInterface public void walk(boolean on){runOnUiThread(()->setWalk(on));}
        @JavascriptInterface public void scan(long since){
            io.execute(()->{
                try{
                    Signals db=Signals.get(MainActivity.this);
                    db.scan(MainActivity.this);
                    JSONArray result=db.read(since);
                    js("window.receive?.("+result+")");
                } catch(Exception ex){js("window.receive?.(null)");}
            });
        }
        @JavascriptInterface public void prune(long until){
            io.execute(()->Signals.get(MainActivity.this).prune(until));
        }
        @JavascriptInterface public void document(boolean backup,String name){
            runOnUiThread(()->{
                Intent i=new Intent(backup?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType(backup?"application/json":"*/*");
                if(backup)i.putExtra(Intent.EXTRA_TITLE,name);
                try {startActivityForResult(i,backup?1:2);}
                catch(Exception e){notifyUser("未找到系统文件选择器");}
            });
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(result!=RESULT_OK||data==null||data.getData()==null)return;
        Uri uri=data.getData();
        io.execute(()->{
            try {
                if(code==1) {
                    byte[] bytes=file.readFully();
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){out.write(bytes);}
                    notifyUser("备份已保存");
                } else if(code==2){
                    try(InputStream in=getContentResolver().openInputStream(uri);ByteArrayOutputStream out=new ByteArrayOutputStream()){
                        byte[] buf=new byte[8192];int n;
                        while((n=in.read(buf))!=-1){
                            if(out.size()+n>48*1024*1024)throw new IOException();
                            out.write(buf,0,n);
                        }
                        js("window.restore?.("+JSONObject.quote(out.toString("UTF-8"))+")");
                    }
                }
            } catch(Exception e){notifyUser("文件读写失败，请检查文件或存储空间");}
        });
    }
}
