package org.everydaytools.xingdong;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.media.*;
import android.os.*;
import android.view.*;
import android.webkit.*;
import java.io.*;
import android.widget.FrameLayout;

public final class MainActivity extends Activity {
    private static final String SITE="https://appassets.androidplatform.net/";
    private WebView view;
    private ToneGenerator tone;

    @Override @SuppressLint("SetJavaScriptEnabled")
    public void onCreate(Bundle state){
        super.onCreate(state);
        view=new WebView(this);
        view.setBackgroundColor(Color.rgb(245,246,242));
        FrameLayout frame=new FrameLayout(this);
        frame.addView(view);
        Window window=getWindow();
        window.setStatusBarColor(Color.rgb(245,246,242));
        window.setNavigationBarColor(Color.WHITE);
        window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if(Build.VERSION.SDK_INT>=35) {
            window.setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,in)->{
                android.graphics.Insets pad=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(pad.left,pad.top,pad.right,pad.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebSettings w=view.getSettings();
        w.setJavaScriptEnabled(true);
        w.setDomStorageEnabled(true);
        w.setBlockNetworkLoads(true);
        w.setAllowFileAccess(false);
        w.setAllowContentAccess(false);
        w.setSaveFormData(false);
        w.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        view.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        view.addJavascriptInterface(new Bridge(),"XD");
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                String u=req.getUrl().toString();
                if(u.startsWith(SITE)){
                    String name=u.substring(SITE.length());
                    if(name.matches("index\\.html|style\\.css|(app|art|data)\\.js")){
                        String type=name.endsWith("js")?"application/javascript":name.endsWith("css")?"text/css":name.endsWith("png")?"image/png":"text/html";
                        try{
                            WebResourceResponse res=new WebResourceResponse(type,"UTF-8",getAssets().open(name));
                            res.setResponseHeaders(java.util.Collections.singletonMap("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; base-uri 'none'; frame-src 'none'; form-action 'none'"));
                            return res;
                        }catch(IOException ignored){}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
        });
        setContentView(frame);
        view.loadUrl(SITE+"index.html");
    }

    private class Bridge {
        @JavascriptInterface public void awake(boolean yes){
            runOnUiThread(()->view.setKeepScreenOn(yes));
        }
        @JavascriptInterface public void beep(){
            runOnUiThread(()->{
                try{
                    if(tone==null)tone=new ToneGenerator(AudioManager.STREAM_MUSIC,45);
                    tone.startTone(ToneGenerator.TONE_PROP_BEEP,150);
                }catch(RuntimeException ignored){}
            });
        }
    }
    @Override public void onBackPressed(){
        view.evaluateJavascript("window.back && window.back()",v->{if(!"true".equals(v))finish();});
    }
    @Override protected void onPause(){
        view.evaluateJavascript("if(typeof page!=='undefined' && page===4 && data.session.phase!=='done'){pause();render()}",null);
        super.onPause();
    }
    @Override protected void onDestroy(){
        if(tone!=null)tone.release();
        view.destroy();
        super.onDestroy();
    }
}
