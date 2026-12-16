package ru.chronograph.quiz;

import java.io.IOException;
import java.io.InputStream;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

public final class ProfileDocumentCheck {
    private interface Attempt { void run() throws IOException; }

    private static void reject(Attempt attempt) {
        try {
            attempt.run();
            throw new AssertionError("Invalid input accepted");
        } catch (IOException expected) {}
    }

    private static String read(byte[] b) throws IOException {
        return ProfileDocument.read(new ByteArrayInputStream(b));
    }

    public static void main(String[] args) throws IOException {
        if (!ProfileDocumentCheck.class.desiredAssertionStatus()) throw new IllegalStateException("Use -ea");
        if (args.length == 1 && "--round-trip".equals(args[0])) {
            // Forward a real exported file through the same codec as the Android picker.
            System.out.write(ProfileDocument.encode(ProfileDocument.read(System.in)));
            System.out.flush();
            return;
        }
        String value = "{\"название\":\"Хронограф 📜\"}";
        assert value.equals(read(ProfileDocument.encode(value)));
        assert value.equals(read(ProfileDocument.encode("\uFEFF" + value)));
        byte[] full = new byte[4*1024*1024];
        Arrays.fill(full, (byte)'x');
        assert ProfileDocument.encode(read(full)).length == full.length;
        reject(() -> read(Arrays.copyOf(full, full.length+1)));
        reject(() -> ProfileDocument.encode(read(full)+"x"));
        String wide = new String(full, 0, full.length/2, StandardCharsets.UTF_8).replace("x", "я");
        reject(() -> ProfileDocument.encode(wide+"я"));
        reject(() -> ProfileDocument.encode(null));
        reject(() -> read(new byte[0]));
        reject(() -> read(new byte[]{(byte)0xD0}));
        reject(() -> ProfileDocument.read(null));
        reject(() -> ProfileDocument.read(new InputStream(){
            @Override public int read() throws IOException { throw new IOException(); }
        }));
        reject(() -> read(ProfileDocument.encode("\uFEFF")));
        reject(() -> ProfileDocument.read(new ByteArrayInputStream(new byte[]{1}){
            @Override public int read(byte[] b, int offset, int length) { return 0; }
        }));
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < 8191; i++) text.append('x');
        text.append("📜");
        assert text.toString().equals(read(ProfileDocument.encode(text.toString())));
        System.out.println("ProfileDocument: 14 checks passed");
    }
}
