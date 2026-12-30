package com.yildizhanpos.nabiz;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final Pattern URL_PATTERN = Pattern.compile("https?://[^\\s\"'<>]+");

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        createNotificationChannels();
        handleShareIntent(getIntent(), true);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShareIntent(intent, false);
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

    private void handleShareIntent(Intent intent, boolean delayed) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (sharedText == null || sharedText.isEmpty()) return;

        Matcher matcher = URL_PATTERN.matcher(sharedText);
        if (!matcher.find()) return;
        String url = matcher.group(0);

        String quotedUrl = JSONObject.quote(url);
        String js = "window.__NABIZ_SHARED_URL__=" + quotedUrl + ";" +
            "window.dispatchEvent(new CustomEvent('nabiz-share-url',{detail:" + quotedUrl + "}));";

        Handler handler = new Handler(Looper.getMainLooper());
        Runnable dispatch = () -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                WebView webView = getBridge().getWebView();
                webView.evaluateJavascript(js, null);
            }
        };
        handler.postDelayed(dispatch, delayed ? 1500 : 250);
    }
}
