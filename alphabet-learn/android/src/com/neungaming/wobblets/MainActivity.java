package com.neungaming.wobblets;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.TtsSpan;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A full-screen WebView showing the web app bundled in assets/, plus the two things a WebView
 * cannot do by itself: speak, and tick the vibration motor. Everything stops when the app is hidden.
 */
public class MainActivity extends Activity {
    /** Never reaches the network: shell() answers every request from the APK. https is what unlocks motion sensors. */
    private static final String HOST = "wobblets.app.invalid";
    private static final String HOME = "https://" + HOST + "/index.html";

    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady;
    private String waiting;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(0x7A, 0xD3, 0xFF));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(true);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return shell(r);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost()); // there is nowhere else to go
            }
        });
        web.addJavascriptInterface(new Bridge(), "WobbletsNative");
        setContentView(web, new ViewGroup.LayoutParams(-1, -1));

        tts = new TextToSpeech(getApplicationContext(), status -> runOnUiThread(() -> voiceReady(status)));
        web.loadUrl(HOME);
    }

    /** Serves assets/ as if it were a website; anything else is a 404. */
    private WebResourceResponse shell(WebResourceRequest r) {
        String path = r.getUrl().getPath();
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        try {
            if (!HOST.equals(r.getUrl().getHost()) || path == null) throw new IOException("outside the app");
            return new WebResourceResponse(mime(path), "utf-8", 200, "OK", headers, getAssets().open(path.substring(1)));
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
        }
    }

    private static String mime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    // ------------------------------------------------------------ voice and touch

    private void voiceReady(int status) {
        if (status != TextToSpeech.SUCCESS || tts == null) return;
        int ok = tts.setLanguage(Locale.US);
        if (ok == TextToSpeech.LANG_MISSING_DATA || ok == TextToSpeech.LANG_NOT_SUPPORTED) tts.setLanguage(Locale.ENGLISH);
        tts.setSpeechRate(0.85f);
        tts.setPitch(1.15f);
        ttsReady = true;
        if (waiting != null) {
            tts.speak(letters(waiting), TextToSpeech.QUEUE_FLUSH, null, "w");
            waiting = null;
        }
    }

    /** Marks every lone capital A as a letter, or the engine may read it as the word in "a dog". */
    private static CharSequence letters(String text) {
        SpannableString marked = new SpannableString(text);
        Matcher m = Pattern.compile("\\bA\\b").matcher(text);
        while (m.find()) marked.setSpan(new TtsSpan.VerbatimBuilder("A").build(), m.start(), m.end(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        return marked;
    }

    private final class Bridge {
        @JavascriptInterface
        public void speak(final String text) {
            runOnUiThread(() -> {
                if (ttsReady) tts.speak(letters(text), TextToSpeech.QUEUE_FLUSH, null, "w");
                else waiting = text;
            });
        }

        @JavascriptInterface
        public void hush() {
            runOnUiThread(() -> {
                waiting = null;
                if (ttsReady) tts.stop();
            });
        }

        @JavascriptInterface
        public void tick() {
            runOnUiThread(() -> web.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY));
        }
    }

    // ------------------------------------------------------------ life on screen

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        // Immersive: a stray swipe only peeks at the system bars.
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private void awake(boolean on) {
        web.evaluateJavascript("window.wobbletsAwake && wobbletsAwake(" + on + ")", null);
    }

    @Override
    protected void onPause() {
        awake(false);
        if (ttsReady) tts.stop();
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onStop() {
        web.pauseTimers(); // nothing at all runs while hidden
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.resumeTimers();
        web.onResume();
        awake(true);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.wobbletsBack ? wobbletsBack() : false", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            tts.shutdown();
            tts = null;
            ttsReady = false;
        }
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
