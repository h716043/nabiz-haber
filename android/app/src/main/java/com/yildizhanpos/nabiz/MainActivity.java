package com.yildizhanpos.nabiz;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final Pattern URL_PATTERN = Pattern.compile("https?://[^\\s\"'<>]+");
    private volatile boolean canGoBackInApp = false;
    private long lastBackPressMs = 0L;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        createNotificationChannels();
        setupNativeBridgeAndClient();
        setupBackNavigation();
        handleIncomingIntent(getIntent(), true);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent, false);
    }

    private void setupNativeBridgeAndClient() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebView webView = getBridge().getWebView();
        webView.addJavascriptInterface(new NabizJsBridge(), "NabizNative");

        // Ensure external publisher links open in Chrome Custom Tabs with a clear close/back button
        // and NEVER hijack NABIZ's own WebView (so Back always returns right back to NABIZ).
        webView.setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && isExternalHttpUri(uri)) {
                    openInCustomTab(uri.toString());
                    return true;
                }
                return super.shouldOverrideUrlLoading(view, request);
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null) {
                    Uri uri = Uri.parse(url);
                    if (isExternalHttpUri(uri)) {
                        openInCustomTab(url);
                        return true;
                    }
                }
                return super.shouldOverrideUrlLoading(view, url);
            }
        });
    }

    private boolean isExternalHttpUri(Uri uri) {
        String scheme = uri.getScheme();
        if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
            return false;
        }
        String host = uri.getHost();
        if (host == null) return false;
        String lower = host.toLowerCase();
        return !lower.equals("localhost") && !lower.equals("127.0.0.1");
    }

    private void setupBackNavigation() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = (getBridge() != null) ? getBridge().getWebView() : null;
                if (canGoBackInApp && webView != null) {
                    webView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('nabiz-back-button'));",
                        null
                    );
                    return;
                }
                if (webView != null && webView.canGoBack()) {
                    webView.goBack();
                    return;
                }
                long now = System.currentTimeMillis();
                if (now - lastBackPressMs < 2000L) {
                    finish();
                } else {
                    lastBackPressMs = now;
                    Toast.makeText(
                        MainActivity.this,
                        "Uygulamadan çıkmak için tekrar geri basın",
                        Toast.LENGTH_SHORT
                    ).show();
                }
            }
        });
    }

    public void openInCustomTab(String rawUrl) {
        if (rawUrl == null || (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://"))) return;
        runOnUiThread(() -> {
            try {
                Uri uri = Uri.parse(rawUrl);
                CustomTabColorSchemeParams colors = new CustomTabColorSchemeParams.Builder()
                    .setToolbarColor(Color.parseColor("#111317"))
                    .build();
                CustomTabsIntent customTabsIntent = new CustomTabsIntent.Builder()
                    .setDefaultColorSchemeParams(colors)
                    .setShowTitle(true)
                    .setShareState(CustomTabsIntent.SHARE_STATE_ON)
                    .build();
                customTabsIntent.launchUrl(MainActivity.this, uri);
            } catch (Exception e) {
                try {
                    Intent viewIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(rawUrl));
                    viewIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(viewIntent);
                } catch (Exception ignored) {
                    Toast.makeText(MainActivity.this, "Bağlantı açılamadı.", Toast.LENGTH_SHORT).show();
                }
            }
        });
    }

    private class NabizJsBridge {
        @JavascriptInterface
        public void openExternal(String url) {
            openInCustomTab(url);
        }

        @JavascriptInterface
        public void setCanGoBack(boolean canGoBack) {
            canGoBackInApp = canGoBack;
        }
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;

        NotificationChannel quake = new NotificationChannel(
            "nabiz_quake",
            "Deprem Uyarıları (M4.5+)",
            NotificationManager.IMPORTANCE_HIGH
        );
        quake.setDescription("Büyük Türkiye depremleri için anlık yüksek öncelikli uyarılar.");
        quake.enableVibration(true);

        NotificationChannel flash = new NotificationChannel(
            "nabiz_flash",
            "Flaş / Son Dakika",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        flash.setDescription("Takip edilen kelimeler ve kritik son dakika başlıkları.");

        NotificationChannel price = new NotificationChannel(
            "nabiz_price",
            "Fiyat Hedef Alarmları",
            NotificationManager.IMPORTANCE_HIGH
        );
        price.setDescription("Döviz, altın ve kripto hedef fiyat bildirimleri.");

        NotificationChannel morning = new NotificationChannel(
            "nabiz_morning",
            "Sabah Özeti (08:00)",
            NotificationManager.IMPORTANCE_LOW
        );
        morning.setDescription("Her sabah öne çıkan manşetlerin kısa özeti.");

        nm.createNotificationChannel(quake);
        nm.createNotificationChannel(flash);
        nm.createNotificationChannel(price);
        nm.createNotificationChannel(morning);
    }

    private void handleIncomingIntent(Intent intent, boolean delayed) {
        if (intent == null) return;

        String js = null;
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (sharedText != null && !sharedText.isEmpty()) {
                Matcher matcher = URL_PATTERN.matcher(sharedText);
                if (matcher.find()) {
                    String quotedUrl = JSONObject.quote(matcher.group(0));
                    js = "window.__NABIZ_SHARED_URL__=" + quotedUrl + ";" +
                        "window.dispatchEvent(new CustomEvent('nabiz-share-url',{detail:" + quotedUrl + "}));";
                }
            }
        } else if (intent.hasExtra("nabiz_action")) {
            String action = intent.getStringExtra("nabiz_action");
            if (action != null && !action.isEmpty()) {
                String quoted = JSONObject.quote(action);
                js = "window.__NABIZ_ACTION__=" + quoted + ";" +
                    "window.dispatchEvent(new CustomEvent('nabiz-action',{detail:" + quoted + "}));";
            }
        } else if (intent.getData() != null && "https".equals(intent.getData().getScheme())) {
            String action = intent.getData().getQueryParameter("action");
            if (action != null && !action.isEmpty()) {
                String quoted = JSONObject.quote(action);
                js = "window.__NABIZ_ACTION__=" + quoted + ";" +
                    "window.dispatchEvent(new CustomEvent('nabiz-action',{detail:" + quoted + "}));";
            }
        }

        if (js == null) return;
        final String script = js;
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(script, null);
            }
        }, delayed ? 1500 : 250);
    }
}
