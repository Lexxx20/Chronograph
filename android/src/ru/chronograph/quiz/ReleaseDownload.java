package ru.chronograph.quiz;

import java.io.IOException;
import java.io.InputStream;
import java.io.InterruptedIOException;
import java.io.OutputStream;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import javax.net.ssl.HttpsURLConnection;

/** Only an official release of this app can be downloaded. No WebView URL is accepted. */
final class ReleaseDownload {
    final String tag;
    final int code;
    final long size;
    final String digest;
    private final String url;

    static int versionCode(String tag) {
        if (tag == null || !tag.matches("v(?:0|[1-9][0-9]{0,2})(?:[.](?:0|[1-9][0-9]{0,2})){2}")) return 0;
        String[] parts = tag.substring(1).split("[.]");
        return Integer.parseInt(parts[0]) * 1000000 + Integer.parseInt(parts[1]) * 1000 + Integer.parseInt(parts[2]);
    }

    static final class Invalid extends IOException {}

    ReleaseDownload(String repository, String tag, long installed, long size, String digest,
                    String assetUrl) throws Invalid {
        this.tag = tag;
        code = versionCode(tag);
        this.size = size;
        this.digest = digest;
        url = "https://github.com/" + repository + "/releases/download/" + tag + "/chronograph.apk";
        if (code <= installed || size <= 0 || !url.equals(assetUrl) || digest == null
                || !digest.matches("sha256:[a-f0-9]{64}")) throw new Invalid();
    }

    boolean matches(String packageName, String candidateName, long candidateCode, String version,
                    byte[] currentSigner, byte[] candidateSigner) {
        return packageName.equals(candidateName) && code == candidateCode && tag.substring(1).equals(version)
                && currentSigner != null && currentSigner.length > 0 && Arrays.equals(currentSigner, candidateSigner);
    }

    static boolean trustedHost(URL address) {
        String host = address.getHost();
        return "https".equals(address.getProtocol()) && address.getUserInfo() == null
                && (address.getPort() == -1 || address.getPort() == 443) && address.getRef() == null
                && ("github.com".equals(host) || "release-assets.githubusercontent.com".equals(host)
                    || "objects.githubusercontent.com".equals(host));
    }

    interface Progress {
        void report(int percent) throws InterruptedIOException;
    }

    void fetch(OutputStream out, Progress progress) throws IOException {
        URL next = new URL(url);
        for (int attempt = 0; attempt < 5; attempt++) {
            if (!trustedHost(next)) throw new Invalid();
            if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
            HttpsURLConnection con = (HttpsURLConnection) next.openConnection();
            con.setInstanceFollowRedirects(false);
            con.setConnectTimeout(15000);
            con.setReadTimeout(20000);
            con.setUseCaches(false);
            con.setRequestProperty("User-Agent", "Chronograph-Android");
            con.setRequestProperty("Accept-Encoding", "identity");
            try {
                int status = con.getResponseCode();
                if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                    String location = con.getHeaderField("Location");
                    if (location == null) throw new IOException("Missing redirect");
                    next = new URL(next, location);
                    continue;
                }
                if (status != 200) throw new IOException("HTTP " + status);
                try (InputStream input = con.getInputStream()) {
                    copy(input, out, progress);
                }
                return;
            } finally {
                con.disconnect();
            }
        }
        throw new IOException("Too many redirects");
    }

    void copy(InputStream input, OutputStream output, Progress progress) throws IOException {
        MessageDigest sha;
        try {
            sha = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException impossible) {
            throw new IOException(impossible);
        }
        byte[] buffer = new byte[32768];
        long read = 0;
        int previous = -1;
        for (int n; (n = input.read(buffer)) != -1;) {
            if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
            if (n > size - read) throw new Invalid();
            output.write(buffer, 0, n);
            sha.update(buffer, 0, n);
            read += n;
            int percent = (int) (100.0 * read / size);
            if (percent != previous) {
                progress.report(percent);
                previous = percent;
            }
        }
        if (read != size) throw new IOException("Incomplete APK");
        StringBuilder actual = new StringBuilder("sha256:");
        for (byte b : sha.digest()) actual.append(Integer.toHexString((b & 255) | 256).substring(1));
        if (!actual.toString().equals(digest)) throw new Invalid();
    }
}
