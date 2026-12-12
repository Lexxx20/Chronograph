package ru.chronograph.quiz;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Base64;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.UUID;

public final class ResultImageProvider extends ContentProvider {
    private static final String MIME = "image/png";
    private static final String NAME = "chronograph-result.png";
    private static final long KEEP_MS = 48L * 60 * 60 * 1000;

    static Uri save(Activity activity, String encoded) throws IOException {
        if (encoded == null || encoded.length() > 2_000_000) throw new IOException("Invalid result image size");
        byte[] image = Base64.decode(encoded, Base64.NO_WRAP);
        if (image.length < 8 || image[0] != (byte) 137 || image[1] != 'P'
                || image[2] != 'N' || image[3] != 'G') throw new IOException("Invalid PNG");
        File folder = new File(activity.getCacheDir(), "result-images");
        if (!folder.isDirectory() && !folder.mkdirs() && !folder.isDirectory()) throw new IOException("Cannot create image cache");
        File[] expired = folder.listFiles(file -> file.lastModified() < System.currentTimeMillis() - KEEP_MS);
        if (expired != null) for (File file : expired) file.delete();
        File file = new File(folder, UUID.randomUUID() + ".png");
        try (FileOutputStream stream = new FileOutputStream(file)) {
            stream.write(image);
        } catch (IOException error) {
            file.delete();
            throw error;
        }
        return new Uri.Builder().scheme("content").authority(activity.getPackageName() + ".result")
                .appendPath(file.getName()).build();
    }

    static void send(Activity activity, Uri uri, boolean copy) {
        ClipData image = ClipData.newUri(activity.getContentResolver(), NAME, uri);
        if (copy) {
            activity.getSystemService(ClipboardManager.class).setPrimaryClip(image);
            return;
        }
        Intent intent = new Intent(Intent.ACTION_SEND).setType(MIME)
                .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        intent.setClipData(image);
        activity.startActivity(Intent.createChooser(intent, null));
    }

    private File image(Uri uri) {
        String name = uri.getLastPathSegment();
        if (uri.getPathSegments().size() != 1 || name == null
                || !name.matches("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\\.png")) return null;
        File file = new File(new File(getContext().getCacheDir(), "result-images"), name);
        return file.isFile() ? file : null;
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return image(uri) == null ? null : MIME; }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] args, String order) {
        String[] columns = projection != null ? projection : new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor cursor = new MatrixCursor(columns);
        File file = image(uri);
        if (file != null) {
            Object[] row = new Object[columns.length];
            for (int i = 0; i < columns.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(columns[i])) row[i] = NAME;
                if (OpenableColumns.SIZE.equals(columns[i])) row[i] = file.length();
            }
            cursor.addRow(row);
        }
        return cursor;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        File file = image(uri);
        if (file == null || !"r".equals(mode)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues values, String selection, String[] args) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String selection, String[] args) { throw new UnsupportedOperationException(); }
}
