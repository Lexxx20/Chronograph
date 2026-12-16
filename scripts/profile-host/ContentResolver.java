package android.content;
import android.net.Uri;
import java.io.*;
public abstract class ContentResolver {
    public static final String SCHEME_CONTENT = "content";
    public abstract InputStream openInputStream(Uri uri) throws IOException;
    public abstract OutputStream openOutputStream(Uri uri, String mode) throws IOException;
}
