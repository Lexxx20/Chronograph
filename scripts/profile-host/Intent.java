package android.content;
import android.net.Uri;
public class Intent {
    public static final String ACTION_CREATE_DOCUMENT = "create", ACTION_OPEN_DOCUMENT = "open",
        CATEGORY_OPENABLE = "openable", EXTRA_TITLE = "title";
    public String action, category, type, title;
    public Uri data;
    public Intent(String value) { action = value; }
    public Intent addCategory(String value) { category = value; return this; }
    public Intent setType(String value) { type = value; return this; }
    public Intent putExtra(String key, String value) { assert EXTRA_TITLE.equals(key); title = value; return this; }
    public Uri getData() { return data; }
}
