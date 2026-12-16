package android.net;
public class Uri {
    private final java.net.URI uri;
    public Uri(String value) { uri = java.net.URI.create(value); }
    public String getScheme() { return uri.getScheme(); }
    public String getAuthority() { return uri.getAuthority(); }
}
