package com.pshrinnovex.franchisemanager;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Binder;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Parcel;
import android.os.RemoteException;
import android.util.Log;
import android.util.SparseArray;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.TextView;
import java.util.List;

/**
 * The Owner app and the Staff app are both this class; only the name, icon, colour and first page differ (see staff/res).
 * Opens the live site full screen in the phone's Chrome (a "Trusted Web Activity"), so there is no address bar and
 * every update to the site is in the app at once. Chrome checks that this app and the site belong together through
 * /.well-known/assetlinks.json. If anything is missing, the site still opens, in an ordinary browser window.
 */
public class Main extends Activity {
    static final String HOST = "pshr-franchise-manager.netlify.app", TAG = "FranchiseManager", CHROME = "com.android.chrome";
    static final String TABS = "android.support.customtabs.action.CustomTabsService", FULL = "androidx.browser.trusted.category.TrustedWebActivities";
    static final String SERVICE = "android.support.customtabs.ICustomTabsService", CALLBACK = "android.support.customtabs.ICustomTabsCallback";
    static final int WARMUP = IBinder.FIRST_CALL_TRANSACTION + 1, NEW_SESSION = IBinder.FIRST_CALL_TRANSACTION + 2, ASK_REMOVE = 4;

    private final Handler timer = new Handler();
    private final Quiet session = new Quiet();
    private ServiceConnection link;
    private Uri page;
    private boolean opened;

    /** Chrome reports page events to this. Nothing needs them, so every one gets a plain "fine". */
    static class Quiet extends Binder {
        @Override protected boolean onTransact(int code, Parcel in, Parcel out, int flags) throws RemoteException {
            if (code == INTERFACE_TRANSACTION) { if (out != null) out.writeString(CALLBACK); return true; }
            if (code < FIRST_CALL_TRANSACTION || code > LAST_CALL_TRANSACTION) return super.onTransact(code, in, out, flags);
            if (out != null) { out.writeNoException(); out.writeInt(0); }
            return true;
        }
    }

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if (saved != null && saved.getBoolean("opened")) { finish(); return; }   // the site was closed while the phone had put us away
        if (moveToOwnTask()) { finish(); return; }
        Uri u = getIntent().getData();
        page = u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost()) ? u : Uri.parse("https://" + HOST + getString(R.string.start) + "?v=2");   // tells the site that this app can show alerts
        showLogo();
        if (askRemoveOld()) return;   // the phone asks about Chrome's own copy first; onActivityResult opens the app
        start();
    }

    /** Opens the site in the phone's Chrome, the first time the app is opened. */
    private void start() {
        if (opened) return;
        askMic();
        String browser = pickFullScreen();
        if (browser == null) { openPlain(); return; }
        connect(browser);
    }

    /** Chrome's own "Install app" of this site (a WebAPK), if the phone still has one. It can never use the microphone. */
    private String oldWebApk() {
        try {
            Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse("https://" + HOST + getString(R.string.start))).addCategory(Intent.CATEGORY_BROWSABLE);
            for (ResolveInfo r : getPackageManager().queryIntentActivities(view, PackageManager.MATCH_DEFAULT_ONLY))
                if (r.activityInfo != null && r.activityInfo.packageName.startsWith("org.chromium.webapk.")) return r.activityInfo.packageName;
        } catch (RuntimeException e) { Log.w(TAG, "webapk", e); }
        return null;
    }

    /** What this app takes over from, if the phone still has it: Chrome's own copy of the site (a WebAPK) and the old app (3.0). */
    private java.util.ArrayList<String> oldOnes() {
        java.util.ArrayList<String> out = new java.util.ArrayList<String>();
        String w = oldWebApk(); if (w != null) out.add(w);
        try {
            String o = getString(R.string.old_package);
            if (o != null && o.length() > 0 && !o.equals(getPackageName())) { getPackageManager().getPackageInfo(o, 0); out.add(o); }
        } catch (PackageManager.NameNotFoundException e) { } catch (RuntimeException e) { Log.w(TAG, "old", e); }
        return out;
    }

    private final java.util.ArrayList<String> removing = new java.util.ArrayList<String>();

    /** The phone's own question for the next one to remove; when the list is empty the app opens. An app cannot remove another one by itself. */
    private void askNextOld() {
        if (removing.isEmpty()) { start(); return; }
        String p = removing.remove(0);
        try { startActivityForResult(new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + p)), ASK_REMOVE); }
        catch (RuntimeException e) { Log.w(TAG, "remove", e); askNextOld(); }
    }

    /** Once: the phone's own questions about removing the copies that are left. Asked once, then this app opens as usual. */
    private boolean askRemoveOld() {
        removing.clear(); removing.addAll(oldOnes());
        if (removing.isEmpty()) return false;
        // Once a day while a copy is still there. 3.2 asked once for the WebAPK alone and marked it done for good, so 3.3 never asked about the old app.
        java.util.Collections.sort(removing);
        String day = new java.text.SimpleDateFormat("yyyyMMdd", java.util.Locale.US).format(new java.util.Date()), sig = day + " " + android.text.TextUtils.join(",", removing);
        if (sig.equals(getPreferences(MODE_PRIVATE).getString("remove-asked", ""))) return false;
        getPreferences(MODE_PRIVATE).edit().putString("remove-asked", sig).apply();
        askNextOld(); return true;
    }

    @Override protected void onActivityResult(int req, int res, Intent data) { super.onActivityResult(req, res, data); if (req == ASK_REMOVE) askNextOld(); }

    /** The phone's own question about the microphone, once, as soon as the app opens: the character listens to what the person says.
     *  Without RECORD_AUDIO in this app's manifest Chrome may not hand the microphone to the page. */
    private void askMic() {
        if (Build.VERSION.SDK_INT < 23) return;
        try {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) return;
            requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, 2);
        } catch (RuntimeException e) { Log.w(TAG, "mic", e); }
    }

    /** A link opened from another app must not live inside that app's own window. */
    private boolean moveToOwnTask() {
        int f = getIntent().getFlags();
        if ((f & Intent.FLAG_ACTIVITY_NEW_TASK) != 0 && (f & Intent.FLAG_ACTIVITY_NEW_DOCUMENT) == 0) return false;
        Intent again = new Intent(getIntent());
        again.setFlags((f | Intent.FLAG_ACTIVITY_NEW_TASK) & ~Intent.FLAG_ACTIVITY_NEW_DOCUMENT);
        startActivity(again);
        return true;
    }

    private void showLogo() {
        float dp = getResources().getDisplayMetrics().density;
        FrameLayout box = new FrameLayout(this);
        box.setBackgroundColor(getResources().getColor(R.color.brand));
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.splash);
        box.addView(logo, new FrameLayout.LayoutParams((int) (220 * dp), (int) (220 * dp), Gravity.CENTER));
        setContentView(box);
    }

    /** Chrome first, because that is where people log in; otherwise any browser that can show a site full screen. */
    private String pickFullScreen() {
        List<ResolveInfo> all = getPackageManager().queryIntentServices(new Intent(TABS), PackageManager.GET_RESOLVED_FILTER);
        String other = null;
        for (ResolveInfo r : all) {
            if (r.serviceInfo == null || r.filter == null || !r.filter.hasCategory(FULL)) continue;
            if (CHROME.equals(r.serviceInfo.packageName)) return CHROME;
            if (other == null) other = r.serviceInfo.packageName;
        }
        return other;
    }

    private void connect(final String browser) {
        link = new ServiceConnection() {
            @Override public void onServiceConnected(ComponentName name, IBinder chrome) {
                if (opened || isFinishing()) return;
                boolean ok = false;
                try { ask(chrome, WARMUP); ok = ask(chrome, NEW_SESSION); } catch (Exception e) { Log.w(TAG, "session", e); }
                if (ok) openFull(browser); else openPlain();
            }
            @Override public void onServiceDisconnected(ComponentName name) { }
        };
        boolean bound = false;
        try { bound = bindService(new Intent(TABS).setPackage(browser), link, Context.BIND_AUTO_CREATE | Context.BIND_WAIVE_PRIORITY); } catch (RuntimeException e) { Log.w(TAG, "bind", e); }
        if (!bound) { openPlain(); return; }
        timer.postDelayed(new Runnable() { @Override public void run() { if (!opened && !isFinishing()) openPlain(); } }, 10000);
    }

    private boolean ask(IBinder chrome, int what) throws RemoteException {
        Parcel in = Parcel.obtain(), out = Parcel.obtain();
        try {
            in.writeInterfaceToken(SERVICE);
            if (what == WARMUP) in.writeLong(0); else in.writeStrongBinder(session);
            if (!chrome.transact(what, in, out, 0)) return false;
            out.readException();
            return out.readInt() != 0;
        } finally { in.recycle(); out.recycle(); }
    }

    private void openFull(String browser) {
        Alerts.trust(this, browser);
        Bundle b = new Bundle();
        b.putBinder("android.support.customtabs.extra.SESSION", session);
        SparseArray<Bundle> dark = new SparseArray<Bundle>();
        dark.put(2, colours("#130C1D"));
        b.putSparseParcelableArray("androidx.browser.customtabs.extra.COLOR_SCHEME_PARAMS", dark);
        b.putAll(colours("#FFFFFF"));
        b.putInt("androidx.browser.customtabs.extra.COLOR_SCHEME", 0);
        b.putBoolean("android.support.customtabs.extra.LAUNCH_AS_TRUSTED_WEB_ACTIVITY", true);
        go(new Intent(Intent.ACTION_VIEW, page).setPackage(browser).putExtras(b));
    }

    private Bundle colours(String bottom) {
        Bundle b = new Bundle();
        b.putInt("android.support.customtabs.extra.TOOLBAR_COLOR", getResources().getColor(R.color.brand));
        b.putInt("androidx.browser.customtabs.extra.NAVIGATION_BAR_COLOR", Color.parseColor(bottom));
        return b;
    }

    /** An ordinary browser window. The browser is named, so the link does not come straight back to this app. */
    private void openPlain() {
        if (opened) return;
        PackageManager pm = getPackageManager();
        Intent any = new Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com/")).addCategory(Intent.CATEGORY_BROWSABLE);
        String pick = null;
        for (ResolveInfo r : pm.queryIntentActivities(any, 0)) {
            String p = r.activityInfo.packageName;
            if (p.equals(getPackageName())) continue;
            if (pick == null || CHROME.equals(p)) pick = p;
        }
        ResolveInfo d = pm.resolveActivity(any, PackageManager.MATCH_DEFAULT_ONLY);
        if (!CHROME.equals(pick) && d != null && !"android".equals(d.activityInfo.packageName) && !d.activityInfo.packageName.equals(getPackageName())) pick = d.activityInfo.packageName;
        if (pick == null) { needChrome(); return; }
        go(new Intent(Intent.ACTION_VIEW, page).addCategory(Intent.CATEGORY_BROWSABLE).setPackage(pick));
    }

    private void go(Intent i) {
        try { startActivity(i); opened = true; } catch (ActivityNotFoundException e) { Log.w(TAG, "open", e); needChrome(); }
    }

    private void needChrome() {
        TextView t = new TextView(this);
        int pad = (int) (28 * getResources().getDisplayMetrics().density);
        t.setPadding(pad, pad, pad, pad);
        t.setGravity(Gravity.CENTER);
        t.setTextSize(20);
        t.setTextColor(Color.WHITE);
        t.setBackgroundColor(getResources().getColor(R.color.brand));
        t.setText(R.string.need);
        t.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + CHROME))); } catch (ActivityNotFoundException e) { Log.w(TAG, "store", e); } }
        });
        setContentView(t);
    }

    /** Coming back here means the site was closed, so close the app too. */
    @Override protected void onRestart() { super.onRestart(); if (opened) finish(); }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); out.putBoolean("opened", opened); }
    @Override protected void onDestroy() {
        timer.removeCallbacksAndMessages(null);
        if (link != null) try { unbindService(link); } catch (IllegalArgumentException e) { Log.w(TAG, "unbind", e); }
        super.onDestroy();
    }
}
