package io.github.nadervafaii.silentcity;

import android.app.Activity;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebView;

/**
 * Opens the street from the TV's app list. The remote: OK opens the settings,
 * up changes the time of day, down the weather, right makes a new street, left
 * goes back to the last one; with photos, left and right page through them.
 * Back closes the settings, then the app.
 */
public class MainActivity extends Activity {
  private WebView web;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    build();
  }

  private void build() {
    if (web != null) {
      Sync.unwatch(web);
      web.destroy();
    }
    web = Web.make(this, "?tv=1&remote=1", new Runnable() {
      @Override
      public void run() {
        if (!isFinishing()) build();
      }
    });
    setContentView(web);
    web.requestFocus();
  }

  private static String keyName(int code) {
    switch (code) {
      case KeyEvent.KEYCODE_DPAD_UP: return "up";
      case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
      case KeyEvent.KEYCODE_DPAD_LEFT: return "left";
      case KeyEvent.KEYCODE_DPAD_RIGHT: return "right";
      case KeyEvent.KEYCODE_DPAD_CENTER:
      case KeyEvent.KEYCODE_ENTER:
      case KeyEvent.KEYCODE_NUMPAD_ENTER:
      case KeyEvent.KEYCODE_BUTTON_A: return "ok";
      case KeyEvent.KEYCODE_MENU:
      case KeyEvent.KEYCODE_SETTINGS:
      case KeyEvent.KEYCODE_INFO: return "menu";
      case KeyEvent.KEYCODE_BACK:
      case KeyEvent.KEYCODE_ESCAPE:
      case KeyEvent.KEYCODE_BUTTON_B: return "back";
      default: return null;
    }
  }

  // the remote goes to the page (App.remote in src/main.js); a back the page
  // does not use closes the app
  @Override
  public boolean dispatchKeyEvent(KeyEvent e) {
    final String k = keyName(e.getKeyCode());
    if (k == null || web == null) return super.dispatchKeyEvent(e);
    if (e.getAction() != KeyEvent.ACTION_DOWN) return true;
    boolean arrow = k.equals("up") || k.equals("down") || k.equals("left") || k.equals("right");
    if (e.getRepeatCount() > 0 && !arrow) return true;
    String js = "(function(){try{return App.remote('" + k + "')===true}catch(e){return false}})()";
    web.evaluateJavascript(js, !k.equals("back") ? null : new ValueCallback<String>() {
      @Override
      public void onReceiveValue(String used) {
        if (!"true".equals(used)) finish();
      }
    });
    return true;
  }

  @Override
  protected void onResume() {
    super.onResume();
    web.onResume();
    Sync.start(this, 15 * 1000L); // each time it is shown: the newest page and photos
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override
  protected void onPause() {
    web.onPause();
    super.onPause();
  }

  @Override
  protected void onDestroy() {
    Sync.unwatch(web);
    web.destroy();
    web = null;
    super.onDestroy();
  }
}
