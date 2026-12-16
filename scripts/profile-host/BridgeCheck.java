package ru.chronograph.quiz;

import android.content.*;
import android.net.Uri;
import android.os.Handler;
import java.io.*;
import java.util.*;
import static android.app.Activity.*;

// Host-side contract test. Android classes in this folder are test doubles only.
public final class BridgeCheck {
    private static final class Documents extends ContentResolver {
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        boolean fail;
        int writes;
        public InputStream openInputStream(Uri uri) throws IOException {
            if (fail) throw new IOException();
            return new ByteArrayInputStream(data.toByteArray());
        }
        public OutputStream openOutputStream(Uri uri, String mode) {
            assert "wt".equals(mode);
            writes++;
            if (fail) return null;
            return data = new ByteArrayOutputStream();
        }
    }

    private static Intent result(String uri) {
        Intent reply = new Intent("result");
        reply.data = new Uri(uri);
        return reply;
    }

    public static void main(String[] args) throws Exception {
        if (!BridgeCheck.class.desiredAssertionStatus()) throw new IllegalStateException("Use -ea");
        String raw = ProfileDocument.read(System.in);
        Documents store = new Documents();
        MainActivity a = new MainActivity(store);
        ProfileTransfer source = new ProfileTransfer();
        source.attach(a);
        source.pageReady(a);
        source.exportProfile(raw);
        Handler.next();
        assert Intent.ACTION_CREATE_DOCUMENT.equals(a.picker.action);
        assert "application/json".equals(a.picker.type);
        assert "chronograph-profile.json".equals(a.picker.title);
        source.importProfile();
        Handler.next();
        assert a.launches == 1;
        Intent valid = result("content://documents/backup");
        source.result(a.code, RESULT_OK, valid);
        Handler.next();
        assert a.statuses.equals(Arrays.asList("exported"));
        assert Arrays.equals(store.data.toByteArray(), ProfileDocument.encode(raw));

        // Independent bridge, then recreate the activity while the file is being read.
        ProfileTransfer target = new ProfileTransfer();
        MainActivity b = new MainActivity(store);
        target.attach(b);
        target.pageReady(b);
        target.importProfile();
        Handler.next();
        assert Intent.ACTION_OPEN_DOCUMENT.equals(b.picker.action);
        assert Intent.CATEGORY_OPENABLE.equals(b.picker.category);
        target.result(b.code, RESULT_OK, valid);
        target.detach(b);
        Handler.next();
        MainActivity next = new MainActivity(store);
        target.attach(next);
        target.pageReady(b);
        assert next.statuses.isEmpty() && b.statuses.isEmpty();
        target.pageReady(next);
        target.pageReady(next);
        assert next.statuses.equals(Arrays.asList("imported"));
        assert raw.equals(next.payload);
        byte[] imported = ProfileDocument.encode(next.payload);

        target.importProfile();
        Handler.next();
        target.result(next.code, RESULT_CANCELED, null);
        next.unavailable = true;
        target.importProfile();
        Handler.next();
        next.unavailable = false;
        store.fail = true;
        target.importProfile();
        Handler.next();
        target.result(next.code, RESULT_OK, valid);
        Handler.next();
        target.exportProfile(raw);
        Handler.next();
        target.result(next.code, RESULT_OK, valid);
        Handler.next();
        store.fail = false;
        assert next.statuses.equals(Arrays.asList("imported", "cancel", "error", "error", "error"));
        assert next.payload.isEmpty();

        // Process death loses the pending export. Never overwrite the previous backup.
        ProfileTransfer restarted = new ProfileTransfer();
        restarted.attach(next);
        restarted.result(a.code, RESULT_OK, valid);
        restarted.pageReady(next);
        assert next.statuses.size() == 6 && "error".equals(next.statuses.get(5));
        assert store.writes == 2 && Arrays.equals(imported, store.data.toByteArray());
        restarted.importProfile();
        Handler.next();
        restarted.result(next.code, RESULT_OK, valid);
        Handler.next();
        assert raw.equals(next.payload) && "imported".equals(next.statuses.get(6));
        System.out.write(imported);
    }
}
