package io.github.kitsunexe.battlemonsters;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/** Der Fuchs ohne Hintergrund fuer den Startbildschirm. Hinter normale App-Icons setzt Android selbst eine Form. */
public class FoxWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        Intent start = new Intent(c, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.fox_widget);
        v.setOnClickPendingIntent(R.id.fox, PendingIntent.getActivity(c, 0, start, PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(ids, v);
    }
}
