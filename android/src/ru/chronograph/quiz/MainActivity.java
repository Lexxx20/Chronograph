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
import android.webkit.JavascriptInterface;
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

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String FEEDBACK = "https://chronograph-feedback.cloudflare-chronograph.workers.dev/feedback";
    private static final String START = "https://" + HOST + "/index.html";
    private static final String CONTENT_ROOT =
            "https://raw.githubusercontent.com/__RELEASE_REPOSITORY__/quiz-content/v1/";
    private static final String RELEASE_API =
            "https://api.github.com/repos/__RELEASE_REPOSITORY__/releases/latest";
    private static final String RELEASE_DOWNLOADS =
            "https://github.com/__RELEASE_REPOSITORY__/releases/download/";
    private WebView web;
    private FrameLayout root;
    private UpdateInstaller updater;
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
        updater = new UpdateInstaller(this, RELEASE_DOWNLOADS, (message, retry) ->
                web.evaluateJavascript("window.reportInstallStatus(" + JSONObject.quote(message) + "," + retry + ")", null));
        web.addJavascriptInterface(new AndroidControls(), "ChronographAndroid");
        Object retained = getLastNonConfigurationInstance();
        profile = retained instanceof ProfileTransfer ? (ProfileTransfer) retained : new ProfileTransfer();
        profile.attach(this);
        web.addJavascriptInterface(profile, "ChronographProfile");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                if (onAppPage()) profile.pageReady(MainActivity.this);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleNavigation(request.getUrl());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleNavigation(Uri.parse(url));
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String method = request.getMethod();
                if (RELEASE_API.equals(uri.toString()) && ("GET".equals(method) || "OPTIONS".equals(method))) {
                    return null;
                }
                if ("GET".equals(method) && uri.toString().startsWith(CONTENT_ROOT)
                        && uri.toString().substring(CONTENT_ROOT.length()).matches("(?:latest|calendar|ui)[.]json|[a-f0-9]{64}[.](?:json|webp)")) {
                    return null;
                }
                if (FEEDBACK.equals(uri.toString()) && ("POST".equals(method) || "OPTIONS".equals(method))) {
                    return null;
                }
                String file = uri.getLastPathSegment();
                if (isLocal(uri) && file != null && uri.getPathSegments().size() == 1
                        && file.matches("[a-z0-9.-]+") && !file.equals(".") && !file.equals("..")) {
                    String mime = mimeType(file);
                    try {
                        return new WebResourceResponse(mime, mime.startsWith("image/") ? null : "UTF-8",
                                getAssets().open(file));
                    } catch (IOException ignored) {
                        // Return an empty response for unknown paths.
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                        Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        if (state == null || web.restoreState(state) == null) web.loadUrl(START);
    }

    public final class AndroidControls {
        @JavascriptInterface
        public void checkLatestRelease(int requestId) {
            new Thread(() -> {
                String release = null;
                try {
                    release = readLatestRelease();
                } catch (IOException ignored) {
                    // The dialog also offers the release page when the API is unavailable.
                }
                String payload = release == null ? "null" : JSONObject.quote(release);
                runOnUiThread(() -> {
                    if (!isDestroyed()) {
                        web.evaluateJavascript("window.reportLatestRelease(" + requestId + "," + payload + ")", null);
                    }
                });
            }, "chronograph-release-check").start();
        }

        @JavascriptInterface
        public boolean exportResultImage(String png, boolean copy) {
            try {
                Uri image = ResultImageProvider.save(MainActivity.this, png);
                runOnUiThread(() -> {
                    try {
                        ResultImageProvider.send(MainActivity.this, image, copy);
                        if (copy && Build.VERSION.SDK_INT < 33) {
                            Toast.makeText(MainActivity.this, "Карточка скопирована", Toast.LENGTH_SHORT).show();
                        }
                    } catch (RuntimeException error) {
                        Toast.makeText(MainActivity.this, "Не удалось передать карточку", Toast.LENGTH_SHORT).show();
                    }
                });
                return true;
            } catch (IOException | IllegalArgumentException error) {
                return false;
            }
        }

        @JavascriptInterface
        public void installRelease(String tag, long size) {
            runOnUiThread(() -> updater.download(tag, size));
        }

        @JavascriptInterface
        public void setDarkTheme(boolean dark) {
            runOnUiThread(() -> {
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
            });
        }
    }

    private static String readLatestRelease() throws IOException {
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
        String quoted = JSONObject.quote(text).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
        web.evaluateJavascript("window.profileTransferResult && window.profileTransferResult("
                + JSONObject.quote(status) + "," + quoted + ")", null);
    }

    @Override
    public Object onRetainNonConfigurationInstance() {
        return profile;
    }

    @Override
    protected void onDestroy() {
        profile.detach(this);
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == UpdateInstaller.SETTINGS_REQUEST) updater.afterPermission();
        else profile.result(requestCode, resultCode, data);
    }

    private boolean handleNavigation(Uri uri) {
        if (isLocal(uri)) return false;
        String host = uri.getHost();
        String path = uri.getPath();
        boolean wiki = "ru.wikipedia.org".equals(host) && path != null && path.startsWith("/wiki/");
        boolean illustrationSource = ("www.metmuseum.org".equals(host) && path != null
                && path.matches("/art/collection/search/[0-9]+"))
                || ("www.naturalearthdata.com".equals(host) && "/about/terms-of-use/".equals(path));
        boolean githubPage = "github.com".equals(host) && path != null
                && ("/__RELEASE_REPOSITORY__/releases/latest".equals(path)
                    || path.matches("/__RELEASE_REPOSITORY__/releases/tag/v[0-9]+\\.[0-9]+\\.[0-9]+"));
        if ("https".equals(uri.getScheme()) && (wiki || githubPage || illustrationSource)) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException ignored) {
                Toast.makeText(this, "Для открытия ссылки нужен браузер", Toast.LENGTH_SHORT).show();
            }
        }
        return true;
    }

    private static boolean isLocal(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost());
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
