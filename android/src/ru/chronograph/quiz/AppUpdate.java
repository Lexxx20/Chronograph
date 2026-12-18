package ru.chronograph.quiz;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** One foreground, user-requested update. The WebView never provides a download URL or an APK. */
final class AppUpdate {
    private static final int SETTINGS = 834;
    private static final int INSTALL = 835;
    private final MainActivity owner;
    private final String repository;
    private final String tag;
    private final Thread worker;
    private File verified;
    private int waiting;
    private volatile boolean cancelled;

    AppUpdate(MainActivity owner, String repository, String tag) {
        this.owner = owner;
        this.repository = repository;
        this.tag = tag;
        worker = new Thread(this::download, "chronograph-update");
    }

    void start() {
        owner.updateStatus(tag, "checking");
        worker.start();
    }

    void stopDownload() {
        if (waiting == 0) finish("cancelled");
    }

    void finish(String state) {
        if (cancelled) return;
        cancelled = true;
        worker.interrupt();
        if (verified != null) {
            if (waiting == INSTALL) {
                try {
                    owner.revokeUriPermission(VerifiedApkProvider.uri(owner, verified), Intent.FLAG_GRANT_READ_URI_PERMISSION);
                } catch (SecurityException ignored) {
                    // Android may already have revoked the transient grant.
                }
            }
            verified.delete();
        }
        owner.updateFinished(this, tag, state);
    }

    private void report(String state) {
        owner.runOnUiThread(() -> {
            if (!cancelled) owner.updateStatus(tag, state);
        });
    }

    static ReleaseDownload parseRelease(JSONObject release, String repository, String tag, long installed)
            throws JSONException, ReleaseDownload.Invalid {
        if (!Boolean.FALSE.equals(release.opt("draft")) || !Boolean.FALSE.equals(release.opt("prerelease"))
                || !tag.equals(release.getString("tag_name"))) throw new ReleaseDownload.Invalid();
        JSONArray assets = release.getJSONArray("assets");
        ReleaseDownload found = null;
        for (int i = 0; i < assets.length(); i++) {
            JSONObject item = assets.getJSONObject(i);
            if (!"chronograph.apk".equals(item.optString("name"))) continue;
            if (found != null || !"uploaded".equals(item.optString("state"))) throw new ReleaseDownload.Invalid();
            found = new ReleaseDownload(repository, tag, installed, item.getLong("size"),
                    item.getString("digest"), item.getString("browser_download_url"));
        }
        if (found == null) throw new ReleaseDownload.Invalid();
        return found;
    }

    @SuppressWarnings("deprecation")
    private void download() {
        File partial = null;
        String error = "network";
        try {
            PackageManager pm = owner.getPackageManager();
            int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
            PackageInfo current = pm.getPackageInfo(owner.getPackageName(), flags);
            ReleaseDownload offer = parseRelease(new JSONObject(MainActivity.readLatestRelease()),
                    repository, tag, code(current));
            if (cancelled) return;
            File cache = owner.getCacheDir();
            // The process may have been replaced while Android had the previous APK open.
            File[] old = cache.listFiles((dir, name) -> name.matches("(?:verified-[a-f0-9]{32}[.]apk|release-[0-9-]+[.]apk)"));
            if (old != null) for (File file : old) {
                if (System.currentTimeMillis() - file.lastModified() > 86400000L) file.delete();
            }
            if (cache.getUsableSpace() < offer.size) {
                owner.runOnUiThread(() -> finish("space"));
                return;
            }
            partial = File.createTempFile("release-", ".apk", cache);
            report("progress-0");
            try (FileOutputStream stream = new FileOutputStream(partial)) {
                offer.fetch(stream, percent -> report("progress-" + percent));
            }
            if (cancelled) return;
            report("verifying");
            error = "invalid";
            PackageInfo candidate = pm.getPackageArchiveInfo(partial.getAbsolutePath(), flags);
            if (candidate == null || !offer.matches(current.packageName, candidate.packageName,
                    code(candidate), candidate.versionName, signer(current), signer(candidate))) {
                throw new ReleaseDownload.Invalid();
            }
            File apk = new File(cache, "verified-" + UUID.randomUUID().toString().replace("-", "") + ".apk");
            if (!partial.renameTo(apk)) throw new IOException("Cannot store APK");
            owner.runOnUiThread(() -> handoff(apk));
            return;
        } catch (JSONException | ReleaseDownload.Invalid | PackageManager.NameNotFoundException failure) {
            error = "invalid";
        } catch (IOException | RuntimeException failure) {
            // Report the stage without exposing release URLs or temporary paths.
        } finally {
            if (partial != null) partial.delete();
        }
        final String state = error;
        owner.runOnUiThread(() -> finish(state));
    }

    @SuppressWarnings("deprecation")
    private static long code(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }

    @SuppressWarnings("deprecation")
    private static byte[] signer(PackageInfo info) {
        Signature[] values = Build.VERSION.SDK_INT >= 28
                ? (info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners()) : info.signatures;
        return values != null && values.length == 1 ? values[0].toByteArray() : null;
    }

    private void handoff(File apk) {
        if (cancelled) { apk.delete(); return; }
        verified = apk;
        if (!owner.onAppPage() || !owner.hasWindowFocus()) { finish("cancelled"); return; }
        try {
            if (Build.VERSION.SDK_INT >= 26 && !owner.getPackageManager().canRequestPackageInstalls()) {
                waiting = SETTINGS;
                owner.updateStatus(tag, "permission");
                owner.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + owner.getPackageName())), SETTINGS);
            } else {
                openInstaller();
            }
        } catch (RuntimeException unavailable) {
            finish("unavailable");
        }
    }

    @SuppressWarnings("deprecation")
    private void openInstaller() {
        waiting = INSTALL;
        owner.updateStatus(tag, "confirm");
        Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE)
                .setDataAndType(VerifiedApkProvider.uri(owner, verified), VerifiedApkProvider.MIME)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                .putExtra(Intent.EXTRA_RETURN_RESULT, true);
        owner.startActivityForResult(intent, INSTALL);
    }

    boolean result(int request, int result) {
        if (request != waiting || waiting == 0 || cancelled) return false;
        if (request == SETTINGS) {
            try {
                if (owner.onAppPage() && Build.VERSION.SDK_INT >= 26 && owner.getPackageManager().canRequestPackageInstalls()) {
                    openInstaller();
                } else finish("declined");
            } catch (RuntimeException unavailable) {
                finish("unavailable");
            }
        } else {
            finish(result == android.app.Activity.RESULT_OK ? "done" : "stopped");
        }
        return true;
    }
}
