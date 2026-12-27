package com.pshrinnovex.franchisemanager;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.graphics.BitmapFactory;
import android.os.Binder;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Parcel;
import android.os.Parcelable;
import android.os.RemoteException;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Locale;
import java.util.TreeSet;

/**
 * Shows the site's alerts under this app's own name and icon. Chrome receives an alert, also when the app is closed, and hands it
 * to this service, because the app and the site belong together (/.well-known/assetlinks.json). Nothing here uses the internet, and there is no Firebase in it.
 * The calls and their names are those of Android's TrustedWebActivityService (androidx.browser). They are written out here, because the app is built without libraries.
 */
public class Alerts extends Service {
    static final String FACE = "android.support.customtabs.trusted.ITrustedWebActivityService", KEY = "android.support.customtabs.trusted.", DONE = "androidx.browser.trusted.SUCCESS";
    static final int SHOW = 2, CANCEL = 3, ICON = 4, SHOWING = 5, ALLOWED = 6, PICTURE = 7, EXTRA = 9, VERSION = 16777215;   // the number of each call; the first is 1
    static final String ASK = "android.permission.POST_NOTIFICATIONS", CHANNEL = "notificationChannelName", STATUS = "permissionStatus", KEPT = "alerts";
    static final int YES = 0, NO = 1, NOT_ASKED = 2, T = 33, O = 26, S = 31, MUTABLE = 0x02000000, NONE = 0, NORMAL = 3;

    private final Binder calls = new Binder() {
        { attachInterface(null, FACE); }
        @Override protected boolean onTransact(int code, Parcel in, Parcel out, int flags) throws RemoteException {
            if (code == INTERFACE_TRANSACTION) { if (out != null) out.writeString(FACE); return true; }
            if (code < FIRST_CALL_TRANSACTION || code > LAST_CALL_TRANSACTION) return super.onTransact(code, in, out, flags);
            in.enforceInterface(FACE);
            if (code == VERSION) { out.writeNoException(); out.writeInt(1); return true; }
            Bundle answer = null; int icon = 0;
            try {
                if (!ours(getCallingUid())) throw new SecurityException("Only the browser that this app opened may use this");
                if (code == SHOW) {
                    Bundle b = bundle(in); Notification n = b.getParcelable(KEY + "NOTIFICATION"); String name = b.getString(KEY + "CHANNEL_NAME");
                    answer = done(n != null && name != null && show(b.getString(KEY + "PLATFORM_TAG"), b.getInt(KEY + "PLATFORM_ID"), n, name));
                } else if (code == CANCEL) {
                    Bundle b = bundle(in); manager(Alerts.this).cancel(b.getString(KEY + "PLATFORM_TAG"), b.getInt(KEY + "PLATFORM_ID"));
                } else if (code == ICON) icon = R.drawable.bell;
                else if (code == SHOWING) { StatusBarNotification[] all = manager(Alerts.this).getActiveNotifications(); answer = new Bundle(); answer.putParcelableArray(KEY + "ACTIVE_NOTIFICATIONS", Arrays.copyOf(all, all.length, Parcelable[].class)); }
                else if (code == ALLOWED) answer = done(allowed(Alerts.this, bundle(in).getString(KEY + "CHANNEL_NAME")));
                else if (code == PICTURE) { answer = new Bundle(); answer.putParcelable(KEY + "SMALL_ICON_BITMAP", BitmapFactory.decodeResource(getResources(), R.drawable.bell)); }
                else if (code == EXTRA) { String what = in.readString(); answer = extra(what, bundle(in)); }
                else return super.onTransact(code, in, out, flags);
            } catch (RuntimeException e) { Log.w(Main.TAG, "alert", e); if (out != null) out.writeException(e instanceof SecurityException ? e : new IllegalStateException(String.valueOf(e.getMessage()))); return true; }
            if (out == null) return true;
            out.writeNoException();
            if (code == ICON) out.writeInt(icon);
            else if (code != CANCEL) { if (answer == null) out.writeInt(0); else { out.writeInt(1); answer.writeToParcel(out, Parcelable.PARCELABLE_WRITE_RETURN_VALUE); } }
            return true;
        }
    };

    @Override public IBinder onBind(Intent i) { return calls; }

    private Bundle bundle(Parcel in) { Bundle b = in.readInt() == 0 ? new Bundle() : Bundle.CREATOR.createFromParcel(in); b.setClassLoader(getClassLoader()); return b; }
    private static Bundle done(boolean ok) { Bundle b = new Bundle(); b.putBoolean(KEY + "NOTIFICATION_SUCCESS", ok); return b; }

    /** What Chrome asks beside showing: may alerts be shown, and the way to ask the person. Status 2 lets the site ask. */
    private Bundle extra(String what, Bundle args) {
        Bundle b = new Bundle(); String name = args.getString(CHANNEL); b.putBoolean(DONE, false); if (name == null || name.isEmpty()) return b;
        if ("checkNotificationPermission".equals(what)) { b.putInt(STATUS, status(this, name)); b.putBoolean(DONE, true); }
        else if ("getNotificationPermissionRequestPendingIntent".equals(what)) {
            Intent ask = new Intent(this, Allow.class).putExtra(CHANNEL, name);
            b.putParcelable("notificationPermissionRequestPendingIntent", PendingIntent.getActivity(this, 0, ask, Build.VERSION.SDK_INT >= S ? MUTABLE : 0));   // Chrome adds where the answer goes, so it may be changed
            b.putBoolean(DONE, true);
        }
        return b;
    }

    static int status(Context c, String name) {
        boolean ok = allowed(c, name); if (ok) said(c, false);
        return ok ? YES : Build.VERSION.SDK_INT < T || c.getSharedPreferences(KEPT, 0).getBoolean("no", false) ? NO : NOT_ASKED;
    }
    /** Remembers that Android will not ask again. */
    static void said(Context c, boolean no) { c.getSharedPreferences(KEPT, 0).edit().putBoolean("no", no).apply(); }

    private boolean show(String tag, int id, Notification n, String name) {
        if (!allowed(this, name)) return false;
        if (Build.VERSION.SDK_INT >= O) n = New.onto(this, n, name);
        manager(this).notify(tag, id, n); return true;
    }

    static NotificationManager manager(Context c) { return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); }
    static String channel(String name) { return name.toLowerCase(Locale.ROOT).replace(' ', '_') + "_channel_id"; }

    static boolean allowed(Context c, String name) {
        if (Build.VERSION.SDK_INT < 24) return true;   // Android 6 has no question to ask
        try { return New.on(c) && (Build.VERSION.SDK_INT < O || name == null || New.open(c, name)); } catch (RuntimeException e) { Log.w(Main.TAG, "allowed", e); return false; }
    }

    /** Calls that are newer than the Android this is built with, so they are looked up by name. */
    static class New {
        static Object call(Object on, String what, Class<?>[] kinds, Object... with) { try { return on.getClass().getMethod(what, kinds).invoke(on, with); } catch (Exception e) { throw new IllegalStateException(what, e); } }
        static boolean on(Context c) { return (Boolean) call(manager(c), "areNotificationsEnabled", new Class<?>[0]); }
        static boolean open(Context c, String name) { Object ch = call(manager(c), "getNotificationChannel", new Class<?>[] { String.class }, channel(name)); return ch == null || (Integer) call(ch, "getImportance", new Class<?>[0]) != NONE; }
        static Notification onto(Context c, Notification n, String name) {
            try {
                Class<?> k = Class.forName("android.app.NotificationChannel"); Object ch = k.getConstructor(String.class, CharSequence.class, int.class).newInstance(channel(name), c.getString(R.string.alerts), NORMAL + 1);   // high, so it also shows over other apps
                call(manager(c), "createNotificationChannel", new Class<?>[] { k }, ch);
                Notification.Builder b = (Notification.Builder) Notification.Builder.class.getMethod("recoverBuilder", Context.class, Notification.class).invoke(null, c, n);
                call(b, "setChannelId", new Class<?>[] { String.class }, channel(name)); return b.build();
            } catch (Exception e) { throw new IllegalStateException("channel", e); }
        }
    }

    /* ---------- who may use this: only the browser that this app itself opened, with the same signature as then ---------- */
    static void trust(Context c, String browser) { String s = signature(c, browser); if (s != null) c.getSharedPreferences(KEPT, 0).edit().putString("browser", browser).putString("signature", s).apply(); }
    private boolean ours(int uid) {
        String b = getSharedPreferences(KEPT, 0).getString("browser", null), s = getSharedPreferences(KEPT, 0).getString("signature", null); String[] all = getPackageManager().getPackagesForUid(uid);
        return b != null && s != null && all != null && Arrays.asList(all).contains(b) && s.equals(signature(this, b));
    }
    @SuppressWarnings("deprecation")
    static String signature(Context c, String app) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(app, PackageManager.GET_SIGNATURES); if (p.signatures == null || p.signatures.length == 0) return null;
            TreeSet<String> all = new TreeSet<String>(); for (Signature x : p.signatures) { StringBuilder h = new StringBuilder(); for (byte b : MessageDigest.getInstance("SHA-256").digest(x.toByteArray())) h.append(String.format(Locale.ROOT, "%02x", b)); all.add(h.toString()); }
            return all.toString();
        } catch (Exception e) { Log.w(Main.TAG, "signature", e); return null; }
    }
}
