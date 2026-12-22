package ru.chronograph.quiz;

import android.app.*;
import android.content.Intent;
import android.content.pm.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;
import java.io.*;
import java.net.URL;
import java.security.MessageDigest;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

final class AppUpdate {
    private static final int SETTINGS=9241, INSTALL=9242;
    private final MainActivity host;
    private Uri pending, granted;
    private volatile boolean stopped;
    private ProgressDialog dialog;
    private Thread worker;

    AppUpdate(MainActivity host) { this.host=host; }
    void confirm(Uri uri) {
        new AlertDialog.Builder(host).setTitle("Обновление Хронографа")
            .setMessage("Скачать обновление с GitHub?")
            .setNegativeButton("Отмена", null)
            .setPositiveButton("Скачать", (d,which)->start(uri)).show();
    }
    private void note(String text) { Toast.makeText(host,text,Toast.LENGTH_LONG).show(); }
    private boolean allowed() {
        return Build.VERSION.SDK_INT<26 || host.getPackageManager().canRequestPackageInstalls();
    }
    void start(Uri uri) {
        if (worker!=null || pending!=null || granted!=null || stopped || !host.onAppPage()) return;
        if (!allowed()) {
            new AlertDialog.Builder(host).setTitle("Разрешение Android")
                .setMessage("Для обновления Android запрашивает разрешение на установку из «Хронографа». После возвращения загрузка продолжится. Установку нужно подтвердить отдельно.")
                .setNegativeButton("Отмена",null)
                .setPositiveButton("Настройки",(d,w)->{
                    pending=uri;
                    try {
                        host.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:"+host.getPackageName())),SETTINGS);
                    } catch (RuntimeException e) { pending=null; note("Не удалось открыть настройки Android."); }
                }).show();
            return;
        }
        dialog=ProgressDialog.show(host,"Обновление","Скачиваем и проверяем APK…",true,true);
        dialog.setOnCancelListener(d->{ if(worker!=null) worker.interrupt(); });
        worker=new Thread(()->{
            try {
                Uri verified=fetch(uri);
                host.runOnUiThread(()->finish(verified));
            } catch (Exception e) { host.runOnUiThread(()->finish(null)); }
        },"chronograph-update");
        worker.start();
    }
    private void finish(Uri result) {
        if (stopped) return;
        boolean cancelled=worker.isInterrupted() || !dialog.isShowing();
        dialog.dismiss();
        worker=null;
        if (cancelled || !host.onAppPage()) return;
        if (result==null) {
            note("Не удалось скачать или проверить обновление. Установка отменена. Проверьте сеть и повторите проверку версии.");
            return;
        }
        try {
            if (!allowed()) throw new SecurityException();
            granted=result;
            Intent intent=new Intent(Intent.ACTION_INSTALL_PACKAGE,result)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                .putExtra(Intent.EXTRA_RETURN_RESULT,true);
            host.startActivityForResult(intent,INSTALL);
        } catch (RuntimeException e) { granted=null; note("Системный установщик недоступен."); }
    }
    boolean returned(int code) {
        if (code==SETTINGS) {
            Uri uri=pending;
            pending=null;
            if (uri!=null && allowed()) start(uri);
            else note("Обновление отменено.");
            return true;
        }
        if (code!=INSTALL) return false;
        if (granted!=null) host.revokeUriPermission(granted,Intent.FLAG_GRANT_READ_URI_PERMISSION);
        granted=null;
        return true;
    }
    void stop() {
        stopped=true;
        if (worker!=null) worker.interrupt();
        if (dialog!=null) dialog.dismiss();
    }
    private static String signer(PackageInfo info) throws Exception {
        Signature[] signs=Build.VERSION.SDK_INT>=28 ? info.signingInfo.getApkContentsSigners() : info.signatures;
        if (signs==null || signs.length!=1) throw new SecurityException();
        return UpdateRules.hex(MessageDigest.getInstance("SHA-256").digest(signs[0].toByteArray()));
    }
    private Uri fetch(Uri uri) throws Exception {
        String tag=uri.getPathSegments().get(4);
        int requested=UpdateRules.version(tag);
        PackageManager pm=host.getPackageManager();
        int flags=Build.VERSION.SDK_INT>=28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo current=pm.getPackageInfo(host.getPackageName(),flags);
        if (requested<=current.versionCode) throw new SecurityException();
        JSONObject release=new JSONObject(MainActivity.readLatestRelease());
        if (!tag.equals(release.getString("tag_name")) || release.getBoolean("draft")
                || release.getBoolean("prerelease")) throw new SecurityException();
        JSONArray files=release.getJSONArray("assets");
        if (files.length()!=1) throw new SecurityException();
        JSONObject file=files.getJSONObject(0);
        if (!"chronograph.apk".equals(file.getString("name")) || !"uploaded".equals(file.getString("state"))
                || !uri.toString().equals(file.getString("browser_download_url"))) throw new SecurityException();
        long length=file.getLong("size");
        String expected=file.getString("digest");
        if (length<=0 || !expected.matches("sha256:[a-f0-9]{64}")) throw new SecurityException();
        File dir=new File(host.getCacheDir(),"verified-updates");
        if (!dir.mkdirs() && !dir.isDirectory()) throw new IOException();
        File[] old=dir.listFiles();
        if (old!=null) for (File f:old) if (f.lastModified()<System.currentTimeMillis()-86400000L) f.delete();
        File tmp=File.createTempFile("pending-", ".apk",dir);
        try {
            MessageDigest hash=MessageDigest.getInstance("SHA-256");
            URL url=new URL(uri.toString());
            for(int i=0;i<5;i++){
                if (!UpdateRules.trusted(url) || Thread.currentThread().isInterrupted()) throw new SecurityException();
                HttpsURLConnection c=(HttpsURLConnection)url.openConnection();
                try {
                    c.setInstanceFollowRedirects(false);
                    c.setUseCaches(false);
                    c.setConnectTimeout(12000);
                    c.setReadTimeout(20000);
                    c.setRequestProperty("Accept-Encoding","identity");
                    int status=c.getResponseCode();
                    if (status==301 || status==302 || status==303 || status==307 || status==308) {
                        url=new URL(url,c.getHeaderField("Location"));
                        continue;
                    }
                    if(status!=200) throw new IOException();
                    try(InputStream in=c.getInputStream(); FileOutputStream out=new FileOutputStream(tmp)){
                        byte[] buf=new byte[65536];
                        long total=0;
                        for(int n;(n=in.read(buf))!=-1;){
                            if (Thread.currentThread().isInterrupted() || n>length-total) throw new IOException();
                            hash.update(buf,0,n);
                            out.write(buf,0,n);
                            total+=n;
                        }
                        if(total!=length) throw new IOException();
                    }
                } finally { c.disconnect(); }
                String actual=UpdateRules.hex(hash.digest());
                if (!expected.equals("sha256:"+actual)) throw new SecurityException();
                PackageInfo next=pm.getPackageArchiveInfo(tmp.getAbsolutePath(),flags);
                if (next==null || !tag.equals("v"+next.versionName)
                    || (Build.VERSION.SDK_INT>=28 && next.getLongVersionCode()!=requested)
                    || !UpdateRules.valid(current.packageName,next.packageName,current.versionCode,requested,next.versionCode,
                        signer(current),signer(next),length,tmp.length(),expected,actual)) throw new SecurityException();
                File target=new File(dir,actual+".apk");
                if (!tmp.renameTo(target)) throw new IOException();
                return Uri.parse(VerifiedApkProvider.ROOT+target.getName());
            }
            throw new IOException();
        } finally { tmp.delete(); }
    }
}
