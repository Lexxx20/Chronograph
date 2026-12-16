package ru.chronograph.quiz;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

// One user-selected document at a time. Never put profile bytes in an Intent or Bundle.
public final class ProfileTransfer {
    private static final int EXPORT = 832;
    private static final int IMPORT = 833;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private MainActivity owner;
    private boolean ready;
    private int request;
    private byte[] outgoing;
    private String status;
    private String payload;

    void attach(MainActivity activity) {
        owner = activity;
        ready = false;
    }

    void detach(MainActivity activity) {
        if (activity == owner) {
            owner = null;
            ready = false;
        }
    }

    void pageReady(MainActivity activity) {
        if (activity == owner) {
            ready = true;
            deliver();
        }
    }

    @JavascriptInterface
    public void exportProfile(String text) {
        byte[] bytes;
        try {
            bytes = ProfileDocument.encode(text);
        } catch (IOException invalid) {
            ui.post(() -> begin(EXPORT, null));
            return;
        }
        ui.post(() -> begin(EXPORT, bytes));
    }

    @JavascriptInterface
    public void importProfile() {
        ui.post(() -> begin(IMPORT, null));
    }

    private void begin(int code, byte[] bytes) {
        if (owner == null || !owner.onAppPage() || request != 0) return;
        request = code;
        outgoing = bytes;
        if (code == EXPORT && bytes == null) {
            finish("error", "");
            return;
        }
        Intent picker = new Intent(code == EXPORT ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json");
        if (code == EXPORT) picker.putExtra(Intent.EXTRA_TITLE, "chronograph-profile.json");
        try {
            owner.startActivityForResult(picker, code);
        } catch (RuntimeException unavailable) {
            finish("error", "");
        }
    }

    void result(int code, int resultCode, Intent data) {
        if (code != EXPORT && code != IMPORT) return;
        if (request == 0) {
            // Android may have killed the process while the system picker was open.
            // Never write a file if the original in-memory request was lost.
            request = code;
            finish(resultCode == Activity.RESULT_CANCELED ? "cancel" : "error", "");
            return;
        }
        if (request != code) return;
        if (resultCode == Activity.RESULT_CANCELED) {
            finish("cancel", "");
            return;
        }
        Uri uri = data == null ? null : data.getData();
        if (resultCode != Activity.RESULT_OK || uri == null ||
                !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme()) || uri.getAuthority() == null ||
                uri.getAuthority().startsWith(owner.getPackageName() + ".")) {
            finish("error", "");
            return;
        }

        ContentResolver resolver = owner.getApplicationContext().getContentResolver();
        byte[] bytes = outgoing;
        outgoing = null;
        new Thread(() -> {
            try {
                if (code == IMPORT) {
                    String text;
                    try (InputStream input = resolver.openInputStream(uri)) {
                        text = ProfileDocument.read(input);
                    }
                    ui.post(() -> finish("imported", text));
                } else {
                    try (OutputStream output = resolver.openOutputStream(uri, "wt")) {
                        if (output == null) throw new IOException();
                        output.write(bytes);
                    }
                    ui.post(() -> finish("exported", ""));
                }
            } catch (IOException | RuntimeException failure) {
                ui.post(() -> finish("error", ""));
            }
        }, "chronograph-profile").start();
    }

    private void finish(String outcome, String text) {
        outgoing = null;
        status = outcome;
        payload = text;
        deliver();
    }

    private void deliver() {
        if (owner == null || !ready || status == null) return;
        if (owner.onAppPage()) owner.reportProfile(status, payload);
        status = null;
        payload = null;
        request = 0;
    }
}
