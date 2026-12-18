package ru.chronograph.quiz;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.util.Collections;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;
import org.json.JSONException;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String FEEDBACK_EMAIL = "lexxx20@ya.ru";
    private static final String START = "https://" + HOST + "/index.html";
    private static final String CONTENT_ROOT =
            "https://raw.githubusercontent.com/__RELEASE_REPOSITORY__/quiz-content/v1/";

    // Keep the WebView rule executable on the JVM without starting an Activity.
    static final class ContentRequest {
        static boolean allows(String method, String url) {
            return "GET".equals(method) && url.startsWith(CONTENT_ROOT)
                    && url.substring(CONTENT_ROOT.length()).matches(
                            "(?:latest|calendar|ui|ui-v2)[.]json|[a-f0-9]{64}[.](?:json|webp)");
        }
    }

    private static final String RELEASE_API =
            "https://api.github.com/repos/__RELEASE_REPOSITORY__/releases/latest";
    private static final Uri APP_ORIGIN = Uri.parse("https://" + HOST);
    private WebMessagePort channel;
    private boolean checkingRelease;
    private AppUpdate update;
    private WebView web;
    private FrameLayout root;
    private ProfileTransfer profile;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(246, 243, 235));

        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets safe = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                );
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return insets;
            });
        }

        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        if (Build.VERSION.SDK_INT >= 26) settings.setSafeBrowsingEnabled(true);
        Object retained = getLastNonConfigurationInstance();
        profile = retained instanceof ProfileTransfer ? (ProfileTransfer) retained : new ProfileTransfer();
        profile.attach(this);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                if (update != null) update.finish("cancelled");
                closeChannel();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (!onAppPage() || !isStart(Uri.parse(url)) || channel != null) return;
                // The platform transfers the port exclusively to the main document at APP_ORIGIN.
                WebMessagePort[] pair = view.createWebMessageChannel();
                channel = pair[0];
                channel.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort sender, WebMessage message) {
                        if (channel == pair[0] && onAppPage()) receive(message.getData());
                    }
                });
                view.postWebMessage(new WebMessage("chronograph-v1", new WebMessagePort[]{pair[1]}), APP_ORIGIN);
                profile.pageReady(MainActivity.this);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.isForMainFrame() || handleNavigation(request.getUrl(), request.hasGesture());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleNavigation(Uri.parse(url), false);
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String method = request.getMethod();
                if (request.isForMainFrame() && !isStart(uri)) return denied();
                if (ContentRequest.allows(method, uri.toString())) {
                    return null;
                }
                String file = uri.getLastPathSegment();
                if ("GET".equals(method) && isLocal(uri) && uri.getQuery() == null && file != null && uri.getPathSegments().size() == 1
                        && file.matches("[a-z0-9.-]+") && !file.equals(".") && !file.equals("..")) {
                    String mime = mimeType(file);
                    try {
                        return new WebResourceResponse(mime, mime.startsWith("image/") ? null : "UTF-8",
                                getAssets().open(file));
                    } catch (IOException ignored) {
                        // Return an empty response for unknown paths.
                    }
                }
                return denied();
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        if (state == null || web.restoreState(state) == null) web.loadUrl(START);
    }

    private static WebResourceResponse denied() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private void closeChannel() {
        if (channel != null) channel.close();
        channel = null;
    }

    private void receive(String data) {
        if (data == null || data.length() > 8 * 1024 * 1024 + 128) return;
        try {
            JSONObject request = new JSONObject(data);
            switch (request.getString("action")) {
                case "feedback":
                    if (request.length() == 3 && request.opt("title") instanceof String
                            && request.opt("body") instanceof String)
                        composeFeedback(request.getString("title"), request.getString("body"));
                    break;
                case "theme": applyTheme(request.getBoolean("dark")); break;
                case "cancelUpdate":
                    if (update != null && request.length() == 1) update.stopDownload();
                    break;
                case "release": checkRelease(request.getInt("id")); break;
                case "image": exportImage(request.getString("png"), request.getBoolean("copy")); break;
                case "export": profile.exportProfile(request.getString("text")); break;
                case "import": profile.importProfile(); break;
                default: break;
            }
        } catch (JSONException ignored) {
            // Unknown messages have no effect.
        }
    }

    private void composeFeedback(String title, String body) {
        if (isDestroyed() || isFinishing() || !onAppPage()) return;
        try {
            if (!title.startsWith("Хронограф · ") || title.length() > 140 || title.contains("\n")
                    || title.contains("\r") || title.indexOf(0) >= 0 || body.indexOf(0) >= 0
                    || body.trim().isEmpty() || body.length() > 750) throw new IllegalArgumentException();
            // The recipient is fixed here. Only the mail app can send the draft.
            Uri mail = Uri.parse("mailto:" + FEEDBACK_EMAIL
                    + "?subject=" + Uri.encode(title) + "&body=" + Uri.encode(body));
            Intent draft = new Intent(Intent.ACTION_SENDTO, mail);
            draft.putExtra(Intent.EXTRA_EMAIL, new String[]{FEEDBACK_EMAIL});
            draft.putExtra(Intent.EXTRA_SUBJECT, title);
            draft.putExtra(Intent.EXTRA_TEXT, body);
            startActivity(draft);
        } catch (RuntimeException unavailable) {
            if (channel != null && onAppPage()) channel.postMessage(new WebMessage("feedback:unavailable"));
        }
    }

    private void checkRelease(int id) {
        if (checkingRelease || id <= 0) return;
        checkingRelease = true;
        WebMessagePort target = channel;
        new Thread(() -> {
            String result = null;
            try {
                result = readLatestRelease();
            } catch (IOException ignored) {
                // A failed check must not imply the latest version is installed.
            }
            final String payload = result;
            runOnUiThread(() -> {
                checkingRelease = false;
                if (target == channel && onAppPage()) {
                    target.postMessage(new WebMessage("release:" + id + ":" + (payload == null ? "" : payload)));
                }
            });
        }, "chronograph-release-check").start();
    }

    private void exportImage(String png, boolean copy) {
        WebMessagePort target = channel;
        new Thread(() -> {
            Uri image = null;
            try {
                image = ResultImageProvider.save(this, png);
            } catch (IOException | RuntimeException ignored) {}
            final Uri result = image;
            runOnUiThread(() -> {
                if (target != channel || !onAppPage()) return;
                try {
                    if (result == null) throw new IllegalArgumentException();
                    ResultImageProvider.send(this, result, copy);
                    if (copy && Build.VERSION.SDK_INT < 33)
                        Toast.makeText(this, "Карточка скопирована", Toast.LENGTH_SHORT).show();
                } catch (RuntimeException error) {
                    Toast.makeText(this, "Не удалось передать карточку", Toast.LENGTH_SHORT).show();
                }
            });
        }, "chronograph-image").start();
    }

    private void applyTheme(boolean dark) {
        int background = dark ? Color.rgb(22, 33, 30) : Color.rgb(246, 243, 235);
        root.setBackgroundColor(background);
        web.setBackgroundColor(background);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = root.getWindowInsetsController();
            if (controller != null) {
                int flags = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(dark ? 0 : flags, flags);
            }
        }
    }

    static String readLatestRelease() throws IOException {
        HttpsURLConnection connection = (HttpsURLConnection) new URL(RELEASE_API).openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(5000);
        connection.setReadTimeout(5000);
        connection.setUseCaches(false);
        connection.setRequestProperty("Accept", "application/vnd.github+json");
        connection.setRequestProperty("User-Agent", "Chronograph-Android");
        try {
            if (connection.getResponseCode() != 200) throw new IOException("Release check failed");
            try (InputStream input = connection.getInputStream(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[4096];
                for (int count; (count = input.read(buffer)) != -1;) {
                    if (output.size() + count > 128 * 1024) throw new IOException("Release metadata is too large");
                    output.write(buffer, 0, count);
                }
                return output.toString("UTF-8");
            }
        } finally {
            connection.disconnect();
        }
    }

    boolean onAppPage() {
        if (isFinishing() || isDestroyed()) return false;
        String url = web.getUrl();
        return url != null && (START.equals(url) || url.startsWith(START + "#"));
    }

    void reportProfile(String status, String text) {
        if (channel != null && onAppPage()) channel.postMessage(new WebMessage("profile:" + status + ":" + text));
    }

    @Override
    public Object onRetainNonConfigurationInstance() {
        return profile;
    }

    @Override
    protected void onStop() {
        if (update != null) update.stopDownload();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        if (update != null) update.finish("cancelled");
        closeChannel();
        profile.detach(this);
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (update == null || !update.result(requestCode, resultCode)) profile.result(requestCode, resultCode, data);
    }

    private static boolean isStart(Uri uri) {
        return START.equals(uri.buildUpon().fragment(null).build().toString());
    }

    void updateStatus(String tag, String state) {
        if (channel != null && onAppPage()) channel.postMessage(new WebMessage("update:" + tag + ":" + state));
    }

    void updateFinished(AppUpdate task, String tag, String state) {
        if (task != update) return;
        update = null;
        updateStatus(tag, state);
    }

    private void beginUpdate(String tag) {
        if (update != null || !onAppPage() || channel == null) return;
        update = new AppUpdate(this, "__RELEASE_REPOSITORY__", tag);
        update.start();
    }

    private boolean handleNavigation(Uri uri, boolean gesture) {
        // Only a main-frame tap on this local route may request an update.
        // Never allow a script message to supply an APK URL or open the installer.
        String prefix = "https://" + HOST + "/update/";
        if (uri.toString().startsWith(prefix)) {
            String tag = uri.toString().substring(prefix.length());
            if (ReleaseDownload.versionCode(tag) == 0 || !onAppPage() || !hasWindowFocus() || update != null) return true;
            if (gesture) {
                beginUpdate(tag);
            } else if (Build.VERSION.SDK_INT < 24) {
                // Android 6 does not provide hasGesture on this callback.
                new android.app.AlertDialog.Builder(this)
                        .setMessage("Скачать обновление «Хронографа» " + tag.substring(1) + "?")
                        .setPositiveButton("Скачать", (dialog, which) -> beginUpdate(tag))
                        .setNegativeButton("Отмена", (dialog, which) -> updateStatus(tag, "cancelled"))
                        .setOnCancelListener(dialog -> updateStatus(tag, "cancelled")).show();
            } else updateStatus(tag, "cancelled");
            return true;
        }
        if (isLocal(uri)) return !isStart(uri);
        if (uri.getEncodedUserInfo() != null || uri.getPort() != -1) return true;
        String host = uri.getHost();
        String path = uri.getPath();
        boolean wiki = "ru.wikipedia.org".equals(host) && path != null && path.startsWith("/wiki/");
        boolean illustrationSource = ("www.metmuseum.org".equals(host) && path != null
                && path.matches("/art/collection/search/[0-9]+"))
                || ("www.naturalearthdata.com".equals(host) && "/about/terms-of-use/".equals(path));
        boolean githubPage = "github.com".equals(host) && path != null
                && ("/__RELEASE_REPOSITORY__/releases/latest".equals(path)
                    || path.matches("/__RELEASE_REPOSITORY__/releases/tag/v[0-9]+\\.[0-9]+\\.[0-9]+"));
        if ("https".equals(uri.getScheme()) && (wiki || githubPage || illustrationSource
                || CollectionSources.allows(uri.toString()))) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException ignored) {
                Toast.makeText(this, "Для открытия ссылки нужен браузер", Toast.LENGTH_SHORT).show();
            }
        }
        return true;
    }

    private static boolean isLocal(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getEncodedAuthority());
    }

    private static String mimeType(String name) {
        if (name.endsWith(".html")) return "text/html";
        if (name.endsWith(".js")) return "application/javascript";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".jpg")) return "image/jpeg";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".png")) return "image/png";
        return "application/manifest+json";
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        web.saveState(state);
        super.onSaveInstanceState(state);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
