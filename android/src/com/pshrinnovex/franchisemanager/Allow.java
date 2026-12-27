package com.pshrinnovex.franchisemanager;

import android.app.Activity;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.os.Messenger;
import android.os.RemoteException;
import android.util.Log;

/** Asks Android's own question, "Allow this app to send you notifications?", after "Turn on alerts" is tapped, and gives Chrome the answer. Nothing else is seen of it. */
public class Allow extends Activity {
    private Messenger back; private String name; private boolean told;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved); name = getIntent().getStringExtra(Alerts.CHANNEL); back = getIntent().getParcelableExtra("messenger");
        if (name == null || back == null) { finish(); return; }
        if (saved != null) return;   // the phone was turned while the question was open: its answer still comes
        if (Build.VERSION.SDK_INT < Alerts.T) { tell(Alerts.allowed(this, name) ? Alerts.YES : Alerts.NO); finish(); return; }
        requestPermissions(new String[] { Alerts.ASK }, 1);
    }

    /** No answer, or a first no: the site may ask again. After a second no Android itself stops asking. */
    @Override public void onRequestPermissionsResult(int request, String[] asked, int[] answers) {
        boolean yes = answers.length > 0 && answers[0] == PackageManager.PERMISSION_GRANTED || Alerts.allowed(this, name);
        int s = yes ? Alerts.YES : answers.length == 0 || shouldShowRequestPermissionRationale(Alerts.ASK) ? Alerts.NOT_ASKED : Alerts.NO;
        Alerts.said(this, s == Alerts.NO); tell(s); finish();
    }

    private void tell(int status) {
        if (told || back == null) return; told = true; Bundle b = new Bundle(); b.putInt(Alerts.STATUS, status); Message m = Message.obtain(); m.setData(b);
        try { back.send(m); } catch (RemoteException e) { Log.w(Main.TAG, "answer", e); }
    }
}
