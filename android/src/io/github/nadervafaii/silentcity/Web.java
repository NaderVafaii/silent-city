package io.github.nadervafaii.silentcity;

import android.content.Context;
import android.graphics.Color;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** The street itself: the bundled index.html in a full-screen WebView. */
final class Web {
  private Web() {}

  static WebView make(Context context, String query) {
    WebView web = new WebView(context);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    web.setBackgroundColor(Color.BLACK);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    web.setWebViewClient(new WebViewClient()); // keep every page inside the app
    web.loadUrl("file:///android_asset/index.html" + query);
    return web;
  }
}
