package com.neungaming.wobblets;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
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
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * A full-screen WebView showing the web app bundled in assets/, plus what a WebView cannot
 * do by itself: speak, listen, and tick the vibration motor. Everything stops when the app is hidden.
 */
public class MainActivity extends Activity {
    /** Never reaches the network: shell() answers every request from the APK. https is what unlocks motion sensors. */
    private static final String HOST = "wobblets.app.invalid";
    private static final String HOME = "https://" + HOST + "/index.html";

    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady;
    private String waiting;
    private int line; // counts sentences, so that the end of an old one is not taken for the end of this one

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
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { over(id); }
            @Override public void onError(String id) { over(id); }
        });
        ttsReady = true;
        if (waiting != null) {
            speakNow(waiting);
            waiting = null;
        }
    }

    private void speakNow(String text) {
        line += 1;
        tts.speak(letters(text), TextToSpeech.QUEUE_FLUSH, null, "w" + line);
    }

    private void over(String id) {
        runOnUiThread(() -> { if (id.equals("w" + line)) tell("quiet", "true"); });
    }

    /** Tells the web app something; `json` is the value as JSON. */
    private void tell(String kind, String json) {
        web.evaluateJavascript("window.wobbletsHear && wobbletsHear(" + JSONObject.quote(kind) + "," + json + ")", null);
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
                if (ttsReady) speakNow(text);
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
        public boolean canListen() {
            return SpeechRecognizer.isRecognitionAvailable(MainActivity.this) || onThisPhone();
        }

        @JavascriptInterface
        public void allowListening() {
            runOnUiThread(() -> {
                if (mayListen()) tell("allowed", "true");
                else requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, 1);
            });
        }

        @JavascriptInterface
        public void listen(final String word) {
            runOnUiThread(() -> startEars(word));
        }

        /** The child has stopped talking: answer with what was heard. */
        @JavascriptInterface
        public void finishListening() {
            runOnUiThread(() -> { if (ears != null) ears.stopListening(); });
        }

        @JavascriptInterface
        public void stopListening() {
            runOnUiThread(() -> stopEars());
        }

        @JavascriptInterface
        public void tick() {
            runOnUiThread(() -> web.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY));
        }
    }

    // ------------------------------------------------------------ listening, for the speaking game

    private SpeechRecognizer ears;
    /** 0: recognised on this phone (Android 12+). 1: the usual recogniser, asked to stay offline. 2: whatever works. */
    private int way;

    private boolean mayListen() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean onThisPhone() {
        return Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        tell("allowed", String.valueOf(mayListen()));
    }

    private void stopEars() {
        if (ears == null) return;
        SpeechRecognizer old = ears;
        ears = null; // first, so that its last words are ignored
        old.destroy();
    }

    private void startEars(String word) {
        stopEars();
        if (!mayListen()) { tell("end", "\"blocked\""); return; }
        if (way == 0 && !onThisPhone()) way = 1;
        if (way > 0 && !SpeechRecognizer.isRecognitionAvailable(this)) { tell("end", "\"broken\""); return; }
        ears = way == 0 ? SpeechRecognizer.createOnDeviceSpeechRecognizer(this) : SpeechRecognizer.createSpeechRecognizer(this);
        ears.setRecognitionListener(new Ears(ears, word));
        Intent ask = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_WEB_SEARCH) // short phrases
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 10)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, way < 2);
        if (Build.VERSION.SDK_INT >= 33) {
            ask.putStringArrayListExtra(RecognizerIntent.EXTRA_BIASING_STRINGS, new ArrayList<>(Collections.singletonList(word)));
        }
        ears.startListening(ask);
    }

    private final class Ears implements RecognitionListener {
        private final SpeechRecognizer mine;
        private final String word;
        private long told;

        Ears(SpeechRecognizer mine, String word) {
            this.mine = mine;
            this.word = word;
        }

        private void guesses(String kind, Bundle b) {
            ArrayList<String> list = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (mine == ears && list != null) tell(kind, new JSONArray(list).toString());
        }

        private void end(String why) {
            if (mine != ears) return;
            stopEars();
            tell("end", JSONObject.quote(why));
        }

        @Override public void onReadyForSpeech(Bundle b) { if (mine == ears) tell("ready", "true"); }
        @Override public void onBeginningOfSpeech() { if (mine == ears) tell("spoke", "true"); }
        @Override public void onPartialResults(Bundle b) { guesses("maybe", b); }
        @Override public void onResults(Bundle b) { guesses("text", b); end("done"); }
        @Override public void onBufferReceived(byte[] b) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onEvent(int type, Bundle b) { }

        @Override public void onRmsChanged(float db) {
            long now = System.currentTimeMillis();
            if (mine != ears || now - told < 90) return;
            told = now;
            tell("loud", String.valueOf(Math.max(0, Math.min(1, (db + 2) / 12))));
        }

        @Override public void onError(int code) {
            if (mine != ears) return;
            if (code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT || code == SpeechRecognizer.ERROR_NO_MATCH) { end("silence"); return; }
            if (code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) { end("blocked"); return; }
            if (way < 2 && code != SpeechRecognizer.ERROR_AUDIO && code != SpeechRecognizer.ERROR_RECOGNIZER_BUSY) {
                way += 1; // no English on this phone, most likely: try the next way, now and from here on
                startEars(word);
                return;
            }
            end("broken");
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
        stopEars();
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
        stopEars();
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
