package ru.chronograph.quiz;
import android.app.Activity;
import android.content.*;
import java.util.*;
final class MainActivity extends Activity {
    final ContentResolver resolver;
    boolean unavailable, local = true;
    int code, launches;
    Intent picker;
    final List<String> statuses = new ArrayList<>();
    String payload;
    MainActivity(ContentResolver store) { resolver = store; }
    void startActivityForResult(Intent i, int request) {
        if (unavailable) throw new IllegalStateException();
        launches++;
        picker = i;
        code = request;
    }
    boolean onAppPage() { return local; }
    String getPackageName() { return "ru.chronograph.quiz"; }
    MainActivity getApplicationContext() { return this; }
    ContentResolver getContentResolver() { return resolver; }
    void reportProfile(String status, String text) { statuses.add(status); payload = text; }
}
