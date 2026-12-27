package com.pshrinnovex.franchisemanager;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.BitmapFactory;
import android.os.Binder;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Parcel;
import android.os.Parcelable;
import android.os.RemoteException;
import java.security.MessageDigest;

/**
 * Chrome receives the site's alerts and hands them to this service, which shows them as alerts of this app.
 * The numbers and names below are the published ones of ITrustedWebActivityService and TrustedWebActivityService in
 * androidx.browser, and of NotificationDelegationExtraCommandHandler in Google's android-browser-helper.
 */
public class Alerts extends Service {
    static final String FACE = "android.support.customtabs.trusted.ITrustedWebActivityService", T = "android.support.customtabs.trusted.";
    static final int NOTIFY = 1, CANCEL = 2, ICON_ID = 3, ACTIVE = 4, ENABLED = 5, ICON = 6, EXTRA = 8, VERSION = 16777214;
    static final int ALLOW = 0, BLOCK = 1, ASK = 2;
    static final String STATUS = "permissionStatus", SAVED = "alerts";

    /** Remembers the browser that this app opened. Only that one, with the same signature, may use this service. */
    static void trust(Context c, String browser) {
        String sign = signature(c, browser);
        if (sign != null) c.getSharedPreferences(SAVED, 0).edit().putString("browser", browser).putString("sign", sign).apply();
    }

    @SuppressWarnings("deprecation")
    static String signature(Context c, String app) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(c.getPackageManager().getPackageInfo(app, PackageManager.GET_SIGNATURES).signatures[0].toByteArray());
            StringBuilder s = new StringBuilder();
            for (byte b : h) s.append(String.format("%02x", b));
            return s.toString();
        } catch (Exception e) { return null; }
    }

    static SharedPreferences saved(Context c) { return c.getSharedPreferences(SAVED, 0); }

    /** Whether alerts may be shown now, and if not, whether the phone can still ask. */
    static int status(Context c) {
        if (Loud.allowed(c)) { saved(c).edit().remove("no").apply(); return ALLOW; }
        return Build.VERSION.SDK_INT < 33 || saved(c).getBoolean("no", false) ? BLOCK : ASK;
    }

    private final Binder door = new Binder() {
        private int known = -1;

        private void check() {
            int who = getCallingUid();
            if (who == known) return;
            String browser = saved(Alerts.this).getString("browser", null), sign = saved(Alerts.this).getString("sign", null);
            String[] apps = getPackageManager().getPackagesForUid(who);
            if (browser != null && sign != null && apps != null) for (String a : apps) if (a.equals(browser) && sign.equals(signature(Alerts.this, a))) { known = who; return; }
            throw new SecurityException("Only the browser that this app opened may show alerts.");
        }

        @Override protected boolean onTransact(int code, Parcel in, Parcel out, int flags) throws RemoteException {
            if (code == INTERFACE_TRANSACTION) { if (out != null) out.writeString(FACE); return true; }
            int what = code - FIRST_CALL_TRANSACTION;
            if (what != NOTIFY && what != CANCEL && what != ICON_ID && what != ACTIVE && what != ENABLED && what != ICON && what != EXTRA && what != VERSION) return super.onTransact(code, in, out, flags);
            in.enforceInterface(FACE);
            if (what == VERSION) { out.writeNoException(); out.writeInt(1); return true; }
            check();
            String name = what == EXTRA ? in.readString() : null;
            Bundle a = (what == NOTIFY || what == CANCEL || what == ENABLED || what == EXTRA) && in.readInt() != 0 ? Bundle.CREATOR.createFromParcel(in) : Bundle.EMPTY;
            if (a != Bundle.EMPTY) a.setClassLoader(Notification.class.getClassLoader());
            NotificationManager m = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (what == CANCEL) { m.cancel(a.getString(T + "PLATFORM_TAG"), a.getInt(T + "PLATFORM_ID")); if (out != null) out.writeNoException(); return true; }
            if (what == ICON_ID) { out.writeNoException(); out.writeInt(R.drawable.ic_alert); return true; }
            Bundle r = new Bundle();
            if (what == ENABLED) r.putBoolean(T + "NOTIFICATION_SUCCESS", Loud.allowed(Alerts.this));
            if (what == ACTIVE) r.putParcelableArray(T + "ACTIVE_NOTIFICATIONS", m.getActiveNotifications());
            if (what == ICON) r.putParcelable(T + "SMALL_ICON_BITMAP", BitmapFactory.decodeResource(getResources(), R.drawable.ic_alert));
            if (what == NOTIFY) {
                boolean ok = Loud.allowed(Alerts.this);
                Notification n = ok ? (Notification) a.<Parcelable>getParcelable(T + "NOTIFICATION") : null;
                if (n != null) m.notify(a.getString(T + "PLATFORM_TAG"), a.getInt(T + "PLATFORM_ID"), Loud.prepare(Alerts.this, m, n));
                r.putBoolean(T + "NOTIFICATION_SUCCESS", n != null);
            }
            if (what == EXTRA) {
                boolean ask = "getNotificationPermissionRequestPendingIntent".equals(name), look = "checkNotificationPermission".equals(name);
                if (look) r.putInt(STATUS, status(Alerts.this));
                if (ask) r.putParcelable("notificationPermissionRequestPendingIntent", question());
                r.putBoolean("success", ask || look);
            }
            out.writeNoException();
            out.writeInt(1);
            r.writeToParcel(out, Parcelable.PARCELABLE_WRITE_RETURN_VALUE);
            return true;
        }
    };

    /** Chrome opens this when the person taps "Turn on alerts". It adds where the answer goes, so it has to be changeable (0x02000000 is FLAG_MUTABLE). */
    private PendingIntent question() {
        return PendingIntent.getActivity(getApplicationContext(), 0, new Intent(getApplicationContext(), AskAlerts.class), Build.VERSION.SDK_INT >= 31 ? 0x02000000 : 0);
    }

    @Override public IBinder onBind(Intent i) { return door; }
}
