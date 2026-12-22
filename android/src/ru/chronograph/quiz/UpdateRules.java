package ru.chronograph.quiz;

import java.net.URL;
import java.util.regex.*;

final class UpdateRules {
    static int version(String tag) {
        Matcher m = Pattern.compile("v([1-9][0-9]{0,2})\\.(0|[1-9][0-9]{0,2})\\.(0|[1-9][0-9]{0,2})").matcher(tag);
        if (!m.matches()) throw new IllegalArgumentException();
        return Integer.parseInt(m.group(1))*1000000+Integer.parseInt(m.group(2))*1000+Integer.parseInt(m.group(3));
    }
    static boolean trusted(URL url) {
        return "https".equals(url.getProtocol()) && url.getUserInfo()==null && url.getPort()==-1
            && url.getRef()==null && ("github.com".equals(url.getHost())
                || "release-assets.githubusercontent.com".equals(url.getHost())
                || "objects.githubusercontent.com".equals(url.getHost()));
    }
    static String hex(byte[] data) {
        StringBuilder s = new StringBuilder();
        for (byte b : data) s.append(Integer.toHexString((b & 255) | 256).substring(1));
        return s.toString();
    }
    static boolean valid(String app, String actual, int current, int requested, int received,
                         String signer, String candidate, long expected, long read, String digest, String calculated) {
        return app.equals(actual) && requested > current && received==requested && signer.equals(candidate)
            && signer.matches("[0-9a-f]{64}") && expected>0 && expected==read
            && calculated.matches("[0-9a-f]{64}") && digest.equals("sha256:"+calculated);
    }
}
