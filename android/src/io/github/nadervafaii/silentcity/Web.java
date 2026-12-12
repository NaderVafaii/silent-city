package io.github.nadervafaii.silentcity;

import android.content.Context;
import android.graphics.Color;
import android.net.Uri;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * The street in a full-screen WebView. The page is served from
 * https://appassets.androidplatform.net/ by the app itself: the newest page
 * (downloaded or bundled) and the cached photos. Nothing else is loaded from
 * that address; fonts and the weather come from the internet as usual.
 */
final class Web {
  private Web() {}

  static final String HOST = "appassets.androidplatform.net";

  /** onGone runs if the WebView's renderer dies (low memory); it should build a new one. */
  static WebView make(final Context context, String query, final Runnable onGone) {
    WebView web = new WebView(context);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.setBackgroundColor(Color.BLACK);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    web.addJavascriptInterface(new Bridge(context), "SilentCityApp");
    web.setWebViewClient(new WebViewClient() {
      @Override
      public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        return serve(context, request.getUrl());
      }

      @Override
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return !HOST.equals(request.getUrl().getHost()); // keep every page inside the app
      }

      @Override
      public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        Sync.unwatch(view);
        if (onGone != null) onGone.run();
        return true;
      }
    });
    Sync.watch(web);
    web.loadUrl("https://" + HOST + "/index.html" + query);
    return web;
  }

  static WebResourceResponse serve(Context c, Uri uri) {
    if (!HOST.equals(uri.getHost())) return null;
    String path = uri.getPath() == null ? "/" : uri.getPath();
    try {
      if (path.equals("/") || path.equals("/index.html")) return respond("text/html", "utf-8", 200, "OK", Sync.openPage(c));
      if (path.startsWith("/photos/")) {
        String name = path.substring(8);
        File f = new File(Sync.photoDir(c), name);
        if (name.matches("[A-Za-z0-9_]+(-bg)?\\.jpg") && f.isFile()) return respond("image/jpeg", null, 200, "OK", new FileInputStream(f));
      }
    } catch (IOException e) {
      // fall through to 404
    }
    return respond("text/plain", "utf-8", 404, "Not Found", new ByteArrayInputStream(new byte[0]));
  }

  private static WebResourceResponse respond(String mime, String enc, int code, String reason, InputStream body) {
    Map<String, String> h = new HashMap<String, String>();
    h.put("Cache-Control", "no-store");
    h.put("Access-Control-Allow-Origin", "*");
    return new WebResourceResponse(mime, enc, code, reason, h, body);
  }
}
