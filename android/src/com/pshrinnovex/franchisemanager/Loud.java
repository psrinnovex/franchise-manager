package com.pshrinnovex.franchisemanager;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;
import android.util.Log;

/**
 * Alerts that ring and show at the top of the screen, and a second kind without sound for the night.
 * Android 7 and 8 brought what is used here. The app is built with the tools of Android 6, so those calls are made by name.
 */
final class Loud {
    static final String RING = "alerts", CALM = "alerts_silent";
    private Loud() { }

    static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT < 24) return true;
        try {
            NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (!(Boolean) NotificationManager.class.getMethod("areNotificationsEnabled").invoke(m)) return false;
            if (Build.VERSION.SDK_INT < 26) return true;
            Object ch = NotificationManager.class.getMethod("getNotificationChannel", String.class).invoke(m, RING);
            return ch == null || (Integer) ch.getClass().getMethod("getImportance").invoke(ch) != 0;   // 0: the person switched this kind off
        } catch (Exception e) { Log.w(Main.TAG, "allowed", e); return false; }
    }

    /** From Android 8 every alert belongs to a kind that the person can change in the phone's settings. */
    static Notification prepare(Context c, NotificationManager m, Notification n) {
        if (Build.VERSION.SDK_INT < 26) return n;
        try {
            boolean calm = n.defaults == 0 && n.sound == null && n.vibrate == null;
            Class<?> kind = Class.forName("android.app.NotificationChannel");
            Object ch = kind.getConstructor(String.class, CharSequence.class, int.class).newInstance(calm ? CALM : RING, c.getString(calm ? R.string.calm : R.string.ring), calm ? 2 : 4);   // 2 is IMPORTANCE_LOW, 4 is IMPORTANCE_HIGH
            NotificationManager.class.getMethod("createNotificationChannel", kind).invoke(m, ch);
            Notification.Builder b = (Notification.Builder) Notification.Builder.class.getMethod("recoverBuilder", Context.class, Notification.class).invoke(null, c, n);
            Notification.Builder.class.getMethod("setChannelId", String.class).invoke(b, calm ? CALM : RING);
            if (!calm) Notification.Builder.class.getMethod("setGroupAlertBehavior", int.class).invoke(b, 0);   // 0 is GROUP_ALERT_ALL
            return b.build();
        } catch (Exception e) { Log.w(Main.TAG, "prepare", e); return n; }
    }
}
