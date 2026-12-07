package io.github.nadervafaii.silentcity;

import android.service.dreams.DreamService;
import android.webkit.WebView;

/**
 * The screen saver. Android TV lists it under Settings > Device Preferences >
 * Screen saver. Any key on the remote ends it.
 */
public class SilentCityDream extends DreamService {
  private WebView web;

  @Override
  public void onAttachedToWindow() {
    super.onAttachedToWindow();
    setInteractive(false);
    setFullscreen(true);
    setScreenBright(true);
    web = Web.make(this, "?tv=1");
    setContentView(web);
  }

  @Override
  public void onDreamingStarted() {
    super.onDreamingStarted();
    if (web != null) web.onResume();
  }

  @Override
  public void onDreamingStopped() {
    if (web != null) web.onPause();
    super.onDreamingStopped();
  }

  @Override
  public void onDetachedFromWindow() {
    if (web != null) {
      web.destroy();
      web = null;
    }
    super.onDetachedFromWindow();
  }
}
