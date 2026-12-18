package ru.chronograph.quiz;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InterruptedIOException;
import java.net.URL;
import java.util.Arrays;

public final class ReleaseDownloadCheck {
    private static final String REPO = "example/Chronograph";
    private static final String ASSET = "https://github.com/" + REPO + "/releases/download/v1.2.79/chronograph.apk";
    private static final String HASH = "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    private interface Test { void run() throws Exception; }
    private static void rejects(Test test) throws Exception {
        try {
            test.run();
            throw new AssertionError("Invalid input accepted");
        } catch (IOException expected) {}
    }
    private static void expect(boolean ok) {
        if (!ok) throw new AssertionError("Release check failed");
    }

    public static void main(String[] args) throws Exception {
        ReleaseDownload release = new ReleaseDownload(REPO, "v1.2.79", 1002078, 3, HASH, ASSET);
        for (String tag : new String[]{"v1.2.78", "v1.2.5", "v1.2.079", "1.2.80", "v1.2.80-rc1", "v1.2.80/../x"}) {
            rejects(() -> new ReleaseDownload(REPO, tag, 1002078, 3, HASH, ASSET.replace("v1.2.79", tag)));
        }
        rejects(() -> new ReleaseDownload(REPO, "v1.2.79", 1002078, 3, null, ASSET));
        rejects(() -> new ReleaseDownload(REPO, "v1.2.79", 1002078, 0, HASH, ASSET));
        rejects(() -> new ReleaseDownload(REPO, "v1.2.79", 1002078, 3, HASH, ASSET.replace("example", "other")));
        for (String url : new String[]{"http://github.com", "https://github.com.example.com",
                "https://user@github.com", "https://github.com:444", "https://example.com/#github.com"}) {
            expect(!ReleaseDownload.trustedHost(new URL(url)));
        }
        expect(ReleaseDownload.trustedHost(new URL(ASSET)));
        expect(ReleaseDownload.trustedHost(new URL("https://release-assets.githubusercontent.com/file?x=1")));
        ByteArrayOutputStream target = new ByteArrayOutputStream();
        byte[] abc = {97, 98, 99};
        release.copy(new ByteArrayInputStream(abc), target, p -> expect(p == 100));
        expect(Arrays.equals(target.toByteArray(), abc));
        for (byte[] bytes : new byte[][]{{97, 98}, {97, 98, 100}, {97, 98, 99, 99}}) {
            rejects(() -> release.copy(new ByteArrayInputStream(bytes), new ByteArrayOutputStream(), p -> {}));
        }
        rejects(() -> release.copy(new ByteArrayInputStream(abc), target, p -> {throw new InterruptedIOException();}));
        expect(release.matches("self", "self", 1002079, "1.2.79", abc, abc));
        expect(!release.matches("self", "other", 1002079, "1.2.79", abc, abc));
        expect(!release.matches("self", "self", 1002078, "1.2.79", abc, abc));
        expect(!release.matches("self", "self", 1002079, "1.2.80", abc, abc));
        expect(!release.matches("self", "self", 1002079, "1.2.79", abc, new byte[]{1, 2, 3}));
        expect(!release.matches("self", "self", 1002079, "1.2.79", null, null));
        System.out.println("Update rules OK: origin, version, SHA-256, length, cancellation, package and signer");
    }
}
