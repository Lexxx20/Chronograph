package ru.chronograph.quiz;

import android.app.Activity;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.provider.Settings;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

import javax.net.ssl.HttpsURLConnection;

public final class UpdateInstaller {
    static final int SETTINGS_REQUEST = 831;
    static final String APK_NAME = "chronograph-update.apk";
    private static final String CONTENT_TYPE = "application/vnd.android.package-archive";
    private static final Set<String> DOWNLOAD_HOSTS = new HashSet<>(Arrays.asList(
            "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"));
    private final Activity activity;
    private final String releaseDownloads;
    private final Status status;
    private boolean downloading;

    interface Status {
        void show(String text, boolean retry);
    }

    UpdateInstaller(Activity activity, String releaseDownloads, Status status) {
        this.activity = activity;
        this.releaseDownloads = releaseDownloads;
        this.status = status;
    }

    void download(String tag, long expected) {
        if (downloading) return;
        if (expected <= 0 || tag == null || !tag.matches("v[0-9]+\\.[0-9]+\\.[0-9]+")) {
            status.show("Не удалось определить версию обновления. Откройте страницу выпуска.", false);
            return;
        }
        downloading = true;
        new Thread(() -> {
            File partial = new File(activity.getCacheDir(), "chronograph-update-pending.apk");
            File apk = new File(activity.getCacheDir(), APK_NAME);
            try {
                if (partial.getParentFile().getUsableSpace() < expected) {
                    activity.runOnUiThread(() -> {
                        downloading = false;
                        status.show("Для обновления не хватает места на устройстве.", true);
                    });
                    return;
                }
                fetchApk(partial, releaseDownloads + tag + "/chronograph.apk", expected);
                verifyApk(partial, tag.substring(1));
                if (apk.exists() && !apk.delete()) throw new IOException("Cannot replace update");
                if (!partial.renameTo(apk)) throw new IOException("Cannot save update");
                activity.runOnUiThread(() -> {
                    downloading = false;
                    requestInstall();
                });
            } catch (PackageManager.NameNotFoundException | IOException | RuntimeException error) {
                partial.delete();
                activity.runOnUiThread(() -> {
                    downloading = false;
                    status.show("Не удалось скачать или проверить обновление. Попробуйте ещё раз.", true);
                });
            }
        }, "chronograph-update").start();
    }

    private void fetchApk(File target, String url, long expected) throws IOException {
        URL next = new URL(url);
        for (int attempt = 0; attempt < 5; attempt++) {
            if (!"https".equals(next.getProtocol()) || !DOWNLOAD_HOSTS.contains(next.getHost())
                    || next.getUserInfo() != null || (next.getPort() != -1 && next.getPort() != 443)) {
                throw new IOException("Unexpected download location");
            }
            HttpsURLConnection connection = (HttpsURLConnection) next.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(20000);
            try {
                int code = connection.getResponseCode();
                if (code >= 300 && code < 400) {
                    String redirect = connection.getHeaderField("Location");
                    if (redirect == null) throw new IOException("Missing download location");
                    next = new URL(next, redirect);
                    continue;
                }
                if (code != 200) throw new IOException("Download failed");
                try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(target)) {
                    UpdateStream.copy(input, output, expected);
                }
                return;
            } finally {
                connection.disconnect();
            }
        }
        throw new IOException("Too many redirects");
    }

    @SuppressWarnings("deprecation")
    private void verifyApk(File file, String expectedVersion) throws IOException, PackageManager.NameNotFoundException {
        PackageManager manager = activity.getPackageManager();
        PackageInfo running = manager.getPackageInfo(activity.getPackageName(), PackageManager.GET_SIGNATURES);
        PackageInfo update = manager.getPackageArchiveInfo(file.getAbsolutePath(), PackageManager.GET_SIGNATURES);
        if (update == null || !expectedVersion.equals(update.versionName) || !running.packageName.equals(update.packageName)
                || update.versionCode <= running.versionCode || running.signatures == null || update.signatures == null
                || !new HashSet<Signature>(Arrays.asList(running.signatures))
                  .equals(new HashSet<Signature>(Arrays.asList(update.signatures)))) {
            throw new IOException("APK identity, version or signature does not match");
        }
    }

    private void requestInstall() {
        try {
            if (Build.VERSION.SDK_INT >= 26 && !activity.getPackageManager().canRequestPackageInstalls()) {
                status.show("Разрешите установку обновлений для «Хронографа», затем вернитесь в приложение.", false);
                activity.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + activity.getPackageName())), SETTINGS_REQUEST);
                return;
            }
            openInstaller();
        } catch (RuntimeException error) {
            status.show("Не удалось открыть установщик Android. Попробуйте ещё раз.", true);
        }
    }

    void afterPermission() {
        if (Build.VERSION.SDK_INT >= 26 && activity.getPackageManager().canRequestPackageInstalls()) {
            try {
                openInstaller();
                return;
            } catch (RuntimeException ignored) {
                // Leave the user the option to try again.
            }
        }
        status.show("Установка не запущена. Можно попробовать ещё раз.", true);
    }

    private void openInstaller() {
        Uri apk = Uri.parse("content://" + activity.getPackageName() + ".update/" + APK_NAME);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(apk, CONTENT_TYPE);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        activity.startActivity(intent);
        status.show("Подтвердите установку в Android.", true);
    }

    public static final class ApkProvider extends ContentProvider {
        @Override public boolean onCreate() { return true; }
        @Override public String getType(Uri uri) { return CONTENT_TYPE; }

        @Override
        public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
            File file = apkFile(uri);
            if (file == null) return null;
            String[] columns = projection != null ? projection : new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
            MatrixCursor cursor = new MatrixCursor(columns);
            Object[] row = new Object[columns.length];
            for (int i = 0; i < columns.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(columns[i])) row[i] = APK_NAME;
                if (OpenableColumns.SIZE.equals(columns[i])) row[i] = file.length();
            }
            cursor.addRow(row);
            return cursor;
        }

        @Override
        public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
            File file = apkFile(uri);
            if (file == null || !"r".equals(mode)) throw new FileNotFoundException();
            return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
        }

        private File apkFile(Uri uri) {
            return ("/" + APK_NAME).equals(uri.getPath()) ? new File(getContext().getCacheDir(), APK_NAME) : null;
        }

        @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
        @Override public int update(Uri uri, ContentValues values, String selection, String[] args) { throw new UnsupportedOperationException(); }
        @Override public int delete(Uri uri, String selection, String[] args) { throw new UnsupportedOperationException(); }
    }
}
