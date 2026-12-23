package io.github.kitsunexe.battlemonsters;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.regex.Pattern;

/** Zeigt die Spieldatei im Vollbild. Die Datei selbst wird nie veraendert. */
public class MainActivity extends Activity {
    // Nie aendern: an dieser Adresse haengen die Spielstaende. Sie wird nur in der App beantwortet, nie im Internet.
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final long START_ANYWAY_MS = 20000;   // bei langsamem Internet startet so lange spaeter die alte Version
    private static final int PICK_FILE = 1;
    private static final Pattern FONT_IMPORT = Pattern.compile(
        "@import url\\((['\"])https://fonts\\.googleapis\\.com/css2\\?family=Press\\+Start\\+2P[^'\"]*\\1\\)");

    private FrameLayout root;
    private WebView web;
    private TextView splash;
    private boolean started;
    private long lastBack;
    private ValueCallback<Uri[]> fileCallback;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        root.addView(web);
        splash = new TextView(this);
        splash.setGravity(Gravity.CENTER);
        splash.setBackgroundColor(0xFF050508);
        splash.setTextColor(0xFFFBBF24);
        splash.setTextSize(18);
        splash.setText(R.string.starting);
        root.addView(splash);
        setContentView(root);

        // Kamera-Ausschnitt und Bildschirmtastatur duerfen das Spiel nicht verdecken.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            }
            return insets;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "BMAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        root.postDelayed(this::startGame, START_ANYWAY_MS);
        new Thread(() -> {
            Updater.run(getApplicationContext(), () -> runOnUiThread(() -> splash.setText(R.string.updating)));
            runOnUiThread(this::startGame);
        }).start();
    }

    private void startGame() {
        if (started || isDestroyed()) return;
        started = true;
        web.loadUrl(ORIGIN + "/");
    }

    private final class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!ORIGIN.equals(u.getScheme() + "://" + u.getHost())) return null;
            try {
                String path = u.getPath();
                if ("/".equals(path)) {
                    String html;
                    try (InputStream in = Updater.openGame(MainActivity.this)) { html = new String(Updater.readAll(in), StandardCharsets.UTF_8); }
                    // Die Schrift kommt aus der App statt aus dem Internet, android.js bringt Speichern und Teilen mit.
                    html = FONT_IMPORT.matcher(html).replaceAll("@import url('/font.css')");
                    int head = html.indexOf("<head>") + 6;
                    if (head > 5) html = html.substring(0, head) + "<script src=\"/android.js\"></script>" + html.substring(head);
                    return answer("text/html", new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)));
                }
                if ("/android.js".equals(path)) return answer("text/javascript", getAssets().open("android.js"));
                if ("/font.css".equals(path)) return answer("text/css", getAssets().open("font.css"));
                if ("/latin.woff2".equals(path) || "/latin-ext.woff2".equals(path)) return answer("font/woff2", getAssets().open(path.substring(1)));
            } catch (IOException e) { /* unten: nicht gefunden */ }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
        private WebResourceResponse answer(String type, InputStream in) {
            return new WebResourceResponse(type, "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), in);
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (ORIGIN.equals(u.getScheme() + "://" + u.getHost())) return false;
            if ("https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* kein Browser da */ }
            return true;
        }
        @Override public void onPageFinished(WebView v, String url) { splash.setVisibility(View.GONE); }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            root.removeView(web);
            web.destroy();
            web = null;
            recreate();
            return true;
        }
    }

    private final class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = done;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try { startActivityForResult(i, PICK_FILE); return true; }
            catch (Exception e) { fileCallback = null; return false; }
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK_FILE || fileCallback == null) return;
        fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        fileCallback = null;
    }

    /** Wird von android.js aufgerufen. */
    private final class Bridge {
        @JavascriptInterface public void save(String name, String type, String base64) {
            String text;
            try {
                String clean = name.replaceAll("[\\\\/:*?\"<>|]", "_");
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, clean);
                v.put(MediaStore.Downloads.MIME_TYPE, type.isEmpty() ? "application/octet-stream" : type);
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                try (OutputStream out = getContentResolver().openOutputStream(u)) { out.write(Base64.decode(base64, Base64.DEFAULT)); }
                text = getString(R.string.saved, clean);
            } catch (Exception e) { text = getString(R.string.not_saved); }
            String message = text;
            runOnUiThread(() -> Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show());
        }
        @JavascriptInterface public boolean share(String title, String text) {
            try {
                startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text), null));
                return true;
            } catch (Exception e) { return false; }
        }
    }

    /** Zurueck wirkt wie Esc im Spiel. Reagiert das Spiel nicht darauf, beendet ein zweites Zurueck die App. */
    @Override public void onBackPressed() {
        if (!started || web == null) { finish(); return; }
        web.evaluateJavascript("window.bmBack ? bmBack() : false", handled -> {
            if ("true".equals(handled)) return;
            long now = SystemClock.elapsedRealtime();
            if (now - lastBack < 2500) { finish(); return; }
            lastBack = now;
            Toast.makeText(this, R.string.back_again, Toast.LENGTH_SHORT).show();
        });
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (!focus) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { if (web != null) { root.removeView(web); web.destroy(); web = null; } super.onDestroy(); }
}
