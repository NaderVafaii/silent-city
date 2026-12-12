package io.github.nadervafaii.silentcity;

import android.content.Context;
import android.content.pm.PackageManager;
import android.webkit.JavascriptInterface;

/** window.SilentCityApp in the page (see src/tv.js). */
final class Bridge {
  private final Context ctx;

  Bridge(Context c) { ctx = c.getApplicationContext(); }

  /** The cached photos: [{src, bg, name, w, h}] */
  @JavascriptInterface
  public String photos() { return Sync.photosJson(ctx); }

  /** Fetch new photos and the newest page now (the button in the settings). */
  @JavascriptInterface
  public void refresh() { Sync.start(ctx, 0); }

  @JavascriptInterface
  public String status() { return Sync.status(ctx, false, false); }

  /** The page's scripts ran: a downloaded page that gets here is kept. */
  @JavascriptInterface
  public void ready() { Sync.pageReady(ctx); }

  /** The same, as the 2.0 page calls it. */
  @JavascriptInterface
  public void ready(String ignored) { Sync.pageReady(ctx); }

  @JavascriptInterface
  public String version() {
    try {
      return ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionName;
    } catch (PackageManager.NameNotFoundException e) {
      return "";
    }
  }
}
