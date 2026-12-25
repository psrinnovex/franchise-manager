package com.pshrinnovex.franchisemanager;

import android.app.Activity;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.os.Messenger;
import android.os.RemoteException;
import android.util.Log;

/** Shows the phone's own question about alerts over the app, and tells Chrome the answer. */
public class AskAlerts extends Activity {
    static final String ALLOW = "android.permission.POST_NOTIFICATIONS";
    private Messenger back;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        back = getIntent().getParcelableExtra("messenger");
        if (back == null) { finish(); return; }
        if (saved != null) return;   // the phone was turned while the question was open: its answer still comes
        if (Build.VERSION.SDK_INT < 33) { answer(Alerts.status(this)); return; }
        requestPermissions(new String[] { ALLOW }, 1);
    }

    @Override public void onRequestPermissionsResult(int code, String[] asked, int[] said) {
        boolean yes = said.length > 0 && said[0] == PackageManager.PERMISSION_GRANTED || Loud.allowed(this);
        // After a second "Don't allow" the phone does not ask again. Then only its settings help, and the app says so.
        int s = yes ? Alerts.ALLOW : asked.length == 0 || shouldShowRequestPermissionRationale(ALLOW) ? Alerts.ASK : Alerts.BLOCK;
        Alerts.saved(this).edit().putBoolean("no", s == Alerts.BLOCK).apply();
        answer(s);
    }

    private void answer(int s) {
        Bundle b = new Bundle(); b.putInt(Alerts.STATUS, s);
        Message m = Message.obtain(); m.setData(b);
        try { back.send(m); } catch (RemoteException e) { Log.w(Main.TAG, "answer", e); }
        finish();
    }
}
