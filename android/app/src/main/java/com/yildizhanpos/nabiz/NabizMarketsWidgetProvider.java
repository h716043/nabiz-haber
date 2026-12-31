package com.yildizhanpos.nabiz;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

public class NabizMarketsWidgetProvider extends AppWidgetProvider {

    private static final String MARKETS_API = "https://haber.yildizhanpos.com/api/markets";
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            updateAsync(context, manager, id);
        }
    }

    private void updateAsync(Context context, AppWidgetManager manager, int widgetId) {
        final PendingResult pending = goAsync();
        EXECUTOR.execute(() -> {
            try {
                HttpURLConnection conn = (HttpURLConnection) new URL(MARKETS_API).openConnection();
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(6000);
                if (conn.getResponseCode() == 200) {
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = br.readLine()) != null) sb.append(line);
                    }
                    JSONArray items = new JSONObject(sb.toString()).optJSONArray("items");
                    String usd = "—", eur = "—", gold = "—", btc = "—";
                    if (items != null) {
                        for (int i = 0; i < items.length(); i++) {
                            JSONObject o = items.optJSONObject(i);
                            if (o == null) continue;
                            String id = o.optString("id");
                            double price = o.optDouble("price", 0);
                            if ("USD".equals(id)) usd = String.format("%.2f ₺", price);
                            else if ("EUR".equals(id)) eur = String.format("%.2f ₺", price);
                            else if ("GAU".equals(id)) gold = String.format("%.0f ₺", price);
                            else if ("BTC".equals(id)) btc = String.format("$%.0f", price);
                        }
                    }
                    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_markets);
                    views.setTextViewText(R.id.wm_usd, usd);
                    views.setTextViewText(R.id.wm_eur, eur);
                    views.setTextViewText(R.id.wm_gold, gold);
                    views.setTextViewText(R.id.wm_btc, btc);
                    Intent open = new Intent(context, MainActivity.class);
                    open.putExtra("nabiz_action", "portfolio");
                    views.setOnClickPendingIntent(
                        R.id.wm_root,
                        PendingIntent.getActivity(context, 10, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)
                    );
                    manager.updateAppWidget(widgetId, views);
                }
                conn.disconnect();
            } catch (Exception ignored) {
            } finally {
                pending.finish();
            }
        });
    }
}
