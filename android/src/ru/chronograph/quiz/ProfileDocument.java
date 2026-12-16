package ru.chronograph.quiz;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;

// The web client validates the profile schema and asks before replacing local data.
final class ProfileDocument {
    private static final int LIMIT = 4 * 1024 * 1024;

    private ProfileDocument() {}

    static byte[] encode(String text) throws IOException {
        if (text == null || text.isEmpty() || text.length() > LIMIT) throw new IOException();
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > LIMIT) throw new IOException();
        return bytes;
    }

    static String read(InputStream input) throws IOException {
        if (input == null) throw new IOException();
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        for (int n; (n = input.read(buffer)) != -1;) {
            if (n == 0 || data.size() + n > LIMIT) throw new IOException();
            data.write(buffer, 0, n);
        }
        byte[] bytes = data.toByteArray();
        String text = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
        if (text.startsWith("\uFEFF")) text = text.substring(1);
        if (text.isEmpty()) throw new IOException();
        return text;
    }
}
