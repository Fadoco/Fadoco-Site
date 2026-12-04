package com.fadoco.starhub;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private static final long MAX_APK_BYTES = 300L * 1024L * 1024L;
    private static final String APK_NAME = "Fadoco-Star-Hub.apk";
    private static final String APK_HOST = "fadoco.github.io";
    private static final String APK_PATH = "/Fadoco-Site/updates/Fadoco-Star-Hub.apk";

    private final AtomicBoolean downloadInProgress = new AtomicBoolean(false);

    @PluginMethod
    public void getAppVersion(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0);
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;

            JSObject result = new JSObject();
            result.put("versionName", info.versionName == null ? "0.0.0" : info.versionName);
            result.put("versionCode", versionCode);
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Não foi possível identificar a versão instalada.", exception);
        }
    }

    @PluginMethod
    public void downloadUpdate(PluginCall call) {
        String downloadUrl = call.getString("url");
        String expectedSha256 = call.getString("sha256");

        if (!isValidReleaseUrl(downloadUrl)
            || expectedSha256 == null
            || !expectedSha256.matches("(?i)[a-f0-9]{64}")) {
            call.reject("O link ou a verificação de integridade do APK é inválido.");
            return;
        }

        if (!downloadInProgress.compareAndSet(false, true)) {
            call.reject("O download de uma atualização já está em andamento.");
            return;
        }

        new Thread(() -> downloadApk(call, downloadUrl, expectedSha256), "star-hub-update-download").start();
    }

    @PluginMethod
    public void installDownloadedUpdate(PluginCall call) {
        File apkFile = new File(new File(getContext().getCacheDir(), "updates"), APK_NAME);
        if (!apkFile.isFile()) {
            call.reject("O APK da atualização não está disponível. Baixe-o novamente.");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            && !getContext().getPackageManager().canRequestPackageInstalls()) {
            try {
                Intent settingsIntent = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())
                );
                getActivity().startActivity(settingsIntent);
                JSObject result = new JSObject();
                result.put("status", "permission_required");
                call.resolve(result);
            } catch (Exception exception) {
                call.reject("Não foi possível abrir as configurações de instalação do Android.", exception);
            }
            return;
        }

        try {
            Uri apkUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                apkFile
            );
            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(installIntent);

            JSObject result = new JSObject();
            result.put("status", "installer_opened");
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Não foi possível abrir o instalador do Android.", exception);
        }
    }

    @Override
    protected void handleOnResume() {
        JSObject result = new JSObject();
        result.put("timestamp", System.currentTimeMillis());
        notifyListeners("appResumed", result);
    }

    private void downloadApk(PluginCall call, String downloadUrl, String expectedSha256) {
        File updatesDirectory = new File(getContext().getCacheDir(), "updates");
        File temporaryFile = new File(updatesDirectory, APK_NAME + ".part");
        File apkFile = new File(updatesDirectory, APK_NAME);
        HttpURLConnection connection = null;

        try {
            if (!updatesDirectory.isDirectory() && !updatesDirectory.mkdirs()) {
                throw new IllegalStateException("Não foi possível preparar o armazenamento da atualização.");
            }

            connection = (HttpURLConnection) new URL(downloadUrl).openConnection();
            connection.setRequestMethod("GET");
            connection.setUseCaches(false);
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(30000);
            connection.setInstanceFollowRedirects(true);
            connection.setRequestProperty("Cache-Control", "no-cache");
            connection.setRequestProperty("Accept", "application/vnd.android.package-archive");
            connection.setRequestProperty("User-Agent", "Fadoco-Star-Hub-Android-Updater");

            int responseCode = connection.getResponseCode();
            URL finalUrl = connection.getURL();
            if (responseCode != HttpURLConnection.HTTP_OK
                || !isAllowedDownloadUrl(finalUrl)) {
                throw new IllegalStateException("O GitHub não forneceu um arquivo de atualização válido.");
            }

            long contentLength = connection.getContentLengthLong();
            if (contentLength > MAX_APK_BYTES) {
                throw new IllegalStateException("O arquivo de atualização excede o tamanho permitido.");
            }

            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            long totalBytes = 0;
            long lastProgressAt = 0;
            byte[] buffer = new byte[16384];

            try (InputStream input = connection.getInputStream();
                 FileOutputStream output = new FileOutputStream(temporaryFile, false)) {
                int bytesRead;
                while ((bytesRead = input.read(buffer)) != -1) {
                    totalBytes += bytesRead;
                    if (totalBytes > MAX_APK_BYTES) {
                        throw new IllegalStateException("O arquivo de atualização excede o tamanho permitido.");
                    }

                    digest.update(buffer, 0, bytesRead);
                    output.write(buffer, 0, bytesRead);

                    long now = System.currentTimeMillis();
                    if (now - lastProgressAt >= 250) {
                        notifyDownloadProgress(totalBytes, contentLength);
                        lastProgressAt = now;
                    }
                }
            }

            if (totalBytes == 0) {
                throw new IllegalStateException("O arquivo de atualização recebido está vazio.");
            }

            String actualSha256 = toHex(digest.digest());
            if (!actualSha256.equalsIgnoreCase(expectedSha256)) {
                throw new IllegalStateException(
                    "A verificação de integridade do APK falhou. O arquivo não será instalado."
                );
            }

            Files.move(
                temporaryFile.toPath(),
                apkFile.toPath(),
                StandardCopyOption.REPLACE_EXISTING
            );
            notifyDownloadProgress(totalBytes, contentLength);
            call.resolve();
        } catch (Exception exception) {
            if (temporaryFile.exists() && !temporaryFile.delete()) {
                exception.addSuppressed(new IllegalStateException("Não foi possível remover o download incompleto."));
            }
            call.reject(
                exception.getMessage() == null ? "Não foi possível baixar a atualização." : exception.getMessage(),
                exception
            );
        } finally {
            downloadInProgress.set(false);
            if (connection != null) {
                connection.disconnect();
            }
        }
    }

    private void notifyDownloadProgress(long downloaded, long total) {
        JSObject progress = new JSObject();
        progress.put("downloaded", downloaded);
        progress.put("total", total);

        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> notifyListeners("downloadProgress", progress));
        }
    }

    private boolean isValidReleaseUrl(String value) {
        if (value == null || !value.startsWith("https://" + APK_HOST + APK_PATH + "?v=")) {
            return false;
        }

        try {
            URL url = new URL(value);
            return isAllowedDownloadUrl(url)
                && url.getQuery() != null
                && url.getQuery().matches("v=[1-9][0-9]*");
        } catch (Exception exception) {
            return false;
        }
    }

    private boolean isAllowedDownloadUrl(URL url) {
        return "https".equalsIgnoreCase(url.getProtocol())
            && APK_HOST.equalsIgnoreCase(url.getHost())
            && (url.getPort() == -1 || url.getPort() == 443)
            && APK_PATH.equals(url.getPath())
            && url.getUserInfo() == null
            && url.getRef() == null;
    }

    private String toHex(byte[] bytes) {
        StringBuilder result = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) {
            result.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        }
        return result.toString();
    }
}
