package ru.chronograph.quiz;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

public final class VerifiedApkProvider extends ContentProvider {
    static final String MIME = "application/vnd.android.package-archive";
    static final String ROOT = "content://ru.chronograph.quiz.updates/";
    @Override public boolean onCreate() { return true; }
    private File resolve(Uri uri) {
        String name = uri.getLastPathSegment();
        if (name == null || !name.matches("[a-f0-9]{64}[.]apk") || !uri.toString().equals(ROOT + name))
            throw new SecurityException();
        return new File(new File(getContext().getCacheDir(), "verified-updates"), name);
    }
    @Override public String getType(Uri uri) { resolve(uri); return MIME; }
    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(resolve(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri uri, String[] fields, String where, String[] args, String order) {
        File f = resolve(uri);
        if (fields == null) fields = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor c = new MatrixCursor(fields);
        MatrixCursor.RowBuilder row = c.newRow();
        for (String field : fields) {
            if (OpenableColumns.SIZE.equals(field)) row.add(f.length());
            else if (OpenableColumns.DISPLAY_NAME.equals(field)) row.add("chronograph.apk");
            else row.add(null);
        }
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri u, ContentValues v, String w, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri u, String w, String[] a) { throw new UnsupportedOperationException(); }
}
