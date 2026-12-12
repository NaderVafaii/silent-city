package io.github.nadervafaii.silentcity;

import android.os.Handler;
import android.os.Looper;
import android.service.dreams.DreamService;
import android.webkit.WebView;

/**
 * The screen saver. Android TV lists it under Settings > Device Preferences >
 * Screen saver. It shows what it has at once, then fetches the page from
 * GitHub and the photos, and again every 30 minutes. Any key on the remote ends it; the
 * settings are only in the app.
 */
public class SilentCityDream extends DreamService {
  private static final long RESYNC = 30 * 60 * 1000L;
  private WebView web;
  private final Handler handler = new Handler(Looper.getMainLooper());
  private final Runnable resync = new Runnable() {
    @Override
    public void run() {
      Sync.start(SilentCityDream.this, 15 * 1000L);
      handler.postDelayed(this, RESYNC);
    }
  };

  @Override
  public void onAttachedToWindow() {
    super.onAttachedToWindow();
    setInteractive(false);
    setFullscreen(true);
    setScreenBright(true);
    build();
  }

  private void build() {
    if (web != null) {
      Sync.unwatch(web);
      web.destroy();
    }
    web = Web.make(this, "?tv=1", new Runnable() {
      @Override
      public void run() { build(); }
    });
    setContentView(web);
  }

  @Override
  public void onDreamingStarted() {
    super.onDreamingStarted();
    if (web != null) web.onResume();
    handler.removeCallbacks(resync);
    resync.run(); // now, then every 30 minutes
  }

  @Override
  public void onDreamingStopped() {
    handler.removeCallbacks(resync);
    if (web != null) web.onPause();
    super.onDreamingStopped();
  }

  @Override
  public void onDetachedFromWindow() {
    handler.removeCallbacks(resync);
    if (web != null) {
      Sync.unwatch(web);
      web.destroy();
      web = null;
    }
    super.onDetachedFromWindow();
  }
}
