package ru.chronograph.quiz;

import java.io.*;

public final class UpdateStreamCheck {
    private static void test(File apk, long expected, boolean valid) throws Exception {
        try (InputStream input = new FileInputStream(apk)) {
            final long[] written = {0};
            OutputStream sink = new OutputStream() {
                public void write(int b) { written[0]++; }
                public void write(byte[] b, int off, int len) { written[0] += len; }
            };
            try {
                UpdateStream.copy(input, sink, expected);
                if (!valid || written[0] != apk.length()) throw new AssertionError();
            } catch (IOException e) {
                if (valid || written[0] > expected) throw e;
            }
        }
    }
    public static void main(String[] args) throws Exception {
        File apk = new File(args[0]);
        if (apk.length() <= 16L * 1024 * 1024) throw new AssertionError("Need a large APK fixture");
        test(apk, apk.length(), true);
        test(apk, apk.length()-1, false);
        test(apk, apk.length()+1, false);
        test(apk, 0, false);
        System.out.println("Large APK accepted, length errors rejected");
    }
}
