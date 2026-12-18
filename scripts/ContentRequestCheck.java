package ru.chronograph.quiz;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Exercise the WebView rule with the actual packaged client before signing. */
public final class ContentRequestCheck {
    private static void check(boolean expected, String method, String url) {
        if (MainActivity.ContentRequest.allows(method, url) != expected) {
            throw new AssertionError(method + " " + url);
        }
    }

    public static void main(String[] args) throws Exception {
        String root = "https://raw.githubusercontent.com/" + args[0] + "/quiz-content/v1/";
        String js = new String(Files.readAllBytes(Paths.get(args[1])), StandardCharsets.UTF_8);
        Matcher ui = Pattern.compile("/quiz-content/v1/([a-z0-9.-]+[.]json)'").matcher(js);
        if (!ui.find()) throw new AssertionError("Missing UI configuration URL in app.js");
        check(true, "GET", root + ui.group(1));
        String hash = String.join("", java.util.Collections.nCopies(4, "0123456789abcdef"));
        for (String file : new String[]{"calendar.json", "latest.json", "ui.json", "ui-v2.json",
                hash + ".json", hash + ".webp"}) {
            String url = root + file;
            check(true, "GET", url);
            check(false, "POST", url);
            check(false, "GET", url + "?x=1");
            check(false, "GET", url.replace("https://", "http://"));
            check(false, "GET", url.replace("/v1/", "/v2/"));
            check(false, "GET", url.replace("raw.githubusercontent.com", "example.invalid"));
        }
        for (String file : new String[]{"ui-v3.json", "ui-v2.js", "../ui-v2.json", "dir/ui-v2.json",
                "ui-v2.json#x", hash + ".apk", hash + ".js", hash.substring(1) + ".webp"}) {
            check(false, "GET", root + file);
        }
        System.out.println("Android WebView content URLs OK: " + ui.group(1));
    }
}
