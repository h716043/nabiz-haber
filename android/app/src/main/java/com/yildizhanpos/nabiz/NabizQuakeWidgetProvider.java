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

public class NabizQuakeWidgetProvider extends AppWidgetProvider {

    private static final String QUAKE_API = "https://haber.yildizhanpos.com/api/earthquakes";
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
                HttpURLConnection conn = (HttpURLConnection) new URL(QUAKE_API).openConnection();
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(6000);
                if (conn.getResponseCode() == 200) {
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = br.readLine()) != null) sb.append(line);
                    }
                    JSONObject root = new JSONObject(sb.toString());
                    JSONArray items = root.optJSONArray("items");
                    JSONObject first = (items != null && items.length() > 0) ? items.optJSONObject(0) : null;
                    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quake);
                    if (first != null) {
                        views.setTextViewText(R.id.wq_mag, String.format("M %.1f", first.optDouble("magnitude", 0)));
                        views.setTextViewText(R.id.wq_loc, first.optString("location", "—"));
                        views.setTextViewText(R.id.wq_depth, String.format("Derinlik %.1f km · %s", first.optDouble("depth", 0), root.optString("provider", "AFAD")));
                    }
                    Intent open = new Intent(context, MainActivity.class);
                    open.putExtra("nabiz_action", "quakes");
                    views.setOnClickPendingIntent(
                        R.id.wq_root,
                        PendingIntent.getActivity(context, 11, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)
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
