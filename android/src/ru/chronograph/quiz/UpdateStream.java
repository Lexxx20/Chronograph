package ru.chronograph.quiz;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

final class UpdateStream {
    static void copy(InputStream input, OutputStream output, long expected) throws IOException {
        if (expected <= 0) throw new IOException("Missing APK size");
        byte[] buffer = new byte[16384];
        long remaining = expected;
        int count;
        while ((count = input.read(buffer)) != -1) {
            if (count > remaining) throw new IOException("Unexpected APK length");
            output.write(buffer, 0, count);
            remaining -= count;
        }
        if (remaining != 0) throw new IOException("Incomplete APK");
    }
}
