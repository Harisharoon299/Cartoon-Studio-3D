package com.cartoon.studio;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {
    private static final int FILE_CHOOSER = 1001;
    private static final int AUDIO_PERMISSION = 1002;
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://appassets.androidplatform.net/assets/index.html";

    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest pendingPermission;

    private OutputStream outStream;
    private Uri pendingUri;
    private boolean saveFailed;
    private String pendingMime = "video/mp4";
    private Uri lastUri;
    private String lastMime = "video/mp4";

    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html");
        MIME.put("htm", "text/html");
        MIME.put("js", "application/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("jpeg", "image/jpeg");
        MIME.put("webp", "image/webp");
        MIME.put("gif", "image/gif");
        MIME.put("wasm", "application/wasm");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("wav", "audio/wav");
        MIME.put("ogg", "audio/ogg");
        MIME.put("m4a", "audio/mp4");
        MIME.put("mp4", "video/mp4");
        MIME.put("webm", "video/webm");
        MIME.put("glb", "model/gltf-binary");
        MIME.put("gltf", "model/gltf+json");
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.parseColor("#0f0b24"));
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0f0b24"));
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " CartoonStudio3D/1.0");
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (url != null && ASSET_HOST.equals(url.getHost())) {
                    String path = url.getPath();
                    if (path == null) path = "/assets/index.html";
                    if (path.startsWith("/assets/")) path = path.substring("/assets/".length());
                    else if (path.startsWith("/")) path = path.substring(1);
                    if (path.isEmpty() || path.endsWith("/")) path += "index.html";
                    try {
                        InputStream is = getAssets().open(path);
                        return new WebResourceResponse(mimeFor(path), "UTF-8", is);
                    } catch (Exception e) {
                        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", new HashMap<String, String>(), null);
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (url != null && ASSET_HOST.equals(url.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (Exception ignored) {
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            boolean wantsAudio = false;
                            for (String resource : request.getResources()) {
                                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) wantsAudio = true;
                            }
                            if (wantsAudio && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                                pendingPermission = request;
                                requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, AUDIO_PERMISSION);
                            } else if (wantsAudio) {
                                request.grant(request.getResources());
                            } else {
                                request.deny();
                            }
                        } catch (Exception e) {
                            try { request.deny(); } catch (Exception ignored) {}
                        }
                    }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) {
                    try { fileCallback.onReceiveValue(null); } catch (Exception ignored) {}
                }
                fileCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    startActivityForResult(Intent.createChooser(intent, "Choose file"), FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                return super.onConsoleMessage(cm);
            }
        });

        webView.addJavascriptInterface(new Bridge(), "Android");
        if (savedInstanceState != null && webView.restoreState(savedInstanceState) != null) {
            // restored
        } else {
            webView.loadUrl(START_URL);
        }
    }

    private String mimeFor(String path) {
        int dot = path.lastIndexOf('.');
        if (dot >= 0 && dot < path.length() - 1) {
            String ext = path.substring(dot + 1).toLowerCase(Locale.US);
            String m = MIME.get(ext);
            if (m != null) return m;
        }
        return "application/octet-stream";
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onDestroy() {
        closeStreamQuietly();
        if (webView != null) {
            try {
                webView.removeJavascriptInterface("Android");
            } catch (Exception ignored) {}
        }
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER && fileCallback != null) {
            Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == AUDIO_PERMISSION && pendingPermission != null) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            try {
                if (granted) pendingPermission.grant(pendingPermission.getResources());
                else pendingPermission.deny();
            } catch (Exception ignored) {}
            pendingPermission = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript("(window.onAndroidBack && window.onAndroidBack()) ? 'true' : 'false'", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (!"\"true\"".equals(value)) {
                    MainActivity.super.onBackPressed();
                }
            }
        });
    }

    private void closeStreamQuietly() {
        if (outStream != null) {
            try { outStream.close(); } catch (Exception ignored) {}
            outStream = null;
        }
    }

    private class Bridge {
        @JavascriptInterface
        public String getVersion() {
            return "1.0";
        }

        @JavascriptInterface
        public boolean begin(String name, String mime) {
            saveFailed = false;
            closeStreamQuietly();
            pendingUri = null;
            pendingMime = (mime != null && mime.length() > 0) ? mime : "video/mp4";
            String safeName = (name != null && name.length() > 0) ? name : ("CartoonStudio-" + System.currentTimeMillis() + ".mp4");
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Video.Media.DISPLAY_NAME, safeName);
                v.put(MediaStore.Video.Media.MIME_TYPE, pendingMime);
                v.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/CartoonStudio");
                v.put(MediaStore.Video.Media.IS_PENDING, 1);
                pendingUri = getContentResolver().insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
                if (pendingUri == null) {
                    saveFailed = true;
                    return false;
                }
                outStream = getContentResolver().openOutputStream(pendingUri);
                if (outStream == null) {
                    saveFailed = true;
                    return false;
                }
                return true;
            } catch (Exception e) {
                saveFailed = true;
                pendingUri = null;
                return false;
            }
        }

        @JavascriptInterface
        public void chunk(String data) {
            if (saveFailed || outStream == null || data == null) return;
            try {
                outStream.write(Base64.decode(data, Base64.DEFAULT));
            } catch (Exception e) {
                saveFailed = true;
            }
        }

        @JavascriptInterface
        public String end() {
            boolean bad = saveFailed;
            closeStreamQuietly();
            if (pendingUri != null) {
                try {
                    if (!bad) {
                        ContentValues v = new ContentValues();
                        v.put(MediaStore.Video.Media.IS_PENDING, 0);
                        getContentResolver().update(pendingUri, v, null, null);
                        lastUri = pendingUri;
                        lastMime = pendingMime;
                    } else {
                        getContentResolver().delete(pendingUri, null, null);
                    }
                } catch (Exception e) {
                    bad = true;
                }
            }
            pendingUri = null;
            if (bad) return "Could not save the video.";
            return "Saved to Gallery: Movies/CartoonStudio";
        }

        @JavascriptInterface
        public String shareLast() {
            if (lastUri == null) return "Export a video first.";
            final Uri uri = lastUri;
            final String mime = lastMime;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent share = new Intent(Intent.ACTION_SEND);
                        share.setType(mime);
                        share.putExtra(Intent.EXTRA_STREAM, uri);
                        share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(share, "Share cartoon"));
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "No app is available to share this video.", Toast.LENGTH_SHORT).show();
                    }
                }
            });
            return "Opening share...";
        }
    }
}
