package com.yildizhanpos.nabiz;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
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
import org.json.JSONObject;

public class NabizWidgetProvider extends AppWidgetProvider {

    private static final String ACTION_REFRESH = "com.yildizhanpos.nabiz.WIDGET_REFRESH";
    private static final String WIDGET_API = "https://haber.yildizhanpos.com/api/widget";
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            updateWidgetAsync(context, manager, id);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (ACTION_REFRESH.equals(intent.getAction())) {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, NabizWidgetProvider.class));
            for (int id : ids) {
                updateWidgetAsync(context, manager, id);
            }
        }
    }

    private void updateWidgetAsync(Context context, AppWidgetManager manager, int widgetId) {
        RemoteViews loadingViews = buildBaseViews(context);
        manager.updateAppWidget(widgetId, loadingViews);

        final PendingResult pending = goAsync();
        EXECUTOR.execute(() -> {
            try {
                URL url = new URL(WIDGET_API);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(6000);
                conn.setRequestProperty("Accept", "application/json");
                conn.setRequestProperty("User-Agent", "NABIZ-Android-Widget/1.0.4");

                if (conn.getResponseCode() == 200) {
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader br = new BufferedReader(
                        new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8)
                    )) {
                        String line;
                        while ((line = br.readLine()) != null) sb.append(line);
                    }
                    JSONObject obj = new JSONObject(sb.toString());
                    RemoteViews views = buildBaseViews(context);
                    views.setTextViewText(R.id.widget_headline, obj.optString("headline", "NABIZ canlı haber akışı"));
                    views.setTextViewText(R.id.widget_source, obj.optString("source", "NABIZ"));
                    views.setTextViewText(R.id.widget_usd, "USD " + obj.optString("usd", "—"));
                    views.setTextViewText(R.id.widget_gold, "G.Altın " + obj.optString("gold", "—"));
                    String quake = obj.optString("quake", "");
                    views.setTextViewText(R.id.widget_quake, quake.isEmpty() ? "CANLI" : quake);
                    manager.updateAppWidget(widgetId, views);
                }
                conn.disconnect();
            } catch (Exception ignored) {
                // Keep last rendered text gracefully on offline/network failure
            } finally {
                pending.finish();
            }
        });
    }

    private RemoteViews buildBaseViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_nabiz);

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPending = PendingIntent.getActivity(
            context,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, openPending);

        Intent refreshIntent = new Intent(context, NabizWidgetProvider.class);
        refreshIntent.setAction(ACTION_REFRESH);
        PendingIntent refreshPending = PendingIntent.getBroadcast(
            context,
            1,
            refreshIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_refresh, refreshPending);

        return views;
    }
}
