package io.github.nadervafaii.silentcity;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.WeakHashMap;

/**
 * Fetches in the background: the photos of the public podspace folder, and a
 * newer Silent City page from GitHub. What is already cached is shown first;
 * open pages hear about new things through window.SC_onSync(status).
 */
final class Sync {
  private Sync() {}

  static final String FOLDER = "PGBOLWZHCWP1ZQQ7";
  static final String LIST_URL = "https://podspace.pod.ir/api/folders/" + FOLDER + "/children?size=100";
  static final String FILE_URL = "https://podspace.pod.ir/api/files/";
  // a newer page is taken from whichever of these has the newest build stamp
  static final String[] PAGE_URLS = {
      "https://nadervafaii.github.io/silent-city/index.html",
      "https://raw.githubusercontent.com/NaderVafaii/silent-city/claude/ascii-street-scene-t8e7jl/index.html",
      "https://raw.githubusercontent.com/NaderVafaii/silent-city/HEAD/index.html",
  };
  static final int MAX_W = 1920, MAX_H = 1080, MAX_PHOTOS = 200;
  static final long MAX_FILE = 60L << 20, MAX_PAGE = 8L << 20;
  static final String[] IMAGE_EXT = {"jpg", "jpeg", "png", "webp", "gif", "heic", "heif", "bmp", "avif"};

  private static volatile boolean busy;
  private static final Set<WebView> views = Collections.newSetFromMap(new WeakHashMap<WebView, Boolean>());
  private static long bundled = -1;

  // ---------------------------------------------------------------------------
  static void watch(WebView v) { views.add(v); }

  static void unwatch(WebView v) { views.remove(v); }

  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("sync", Context.MODE_PRIVATE); }

  static File photoDir(Context c) {
    File d = new File(c.getFilesDir(), "photos");
    if (!d.isDirectory()) d.mkdirs();
    return d;
  }

  static File pageFile(Context c) { return new File(new File(c.getFilesDir(), "page"), "index.html"); }

  static File listFile(Context c) { return new File(c.getFilesDir(), "photos.json"); }

  /** Start a fetch unless one is running or the last one began less than minGapMs ago. */
  static synchronized void start(Context ctx, long minGapMs) {
    final Context app = ctx.getApplicationContext();
    long now = System.currentTimeMillis();
    if (busy || now - prefs(app).getLong("lastTry", 0) < minGapMs) return;
    busy = true;
    prefs(app).edit().putLong("lastTry", now).apply();
    notifyViews(app, false, false); // pages can show "fetching"
    new Thread(new Runnable() {
      @Override
      public void run() { work(app); }
    }, "silentcity-sync").start();
  }

  private static void work(Context c) {
    boolean pageChanged = false, photosChanged = false;
    String error = null;
    try {
      try {
        pageChanged = syncPage(c);
      } catch (Exception e) {
        // GitHub out of reach: keep the page we have
      }
      try {
        photosChanged = syncPhotos(c);
      } catch (IOException e) {
        error = "net";
      } catch (Exception e) {
        error = "list";
      }
      SharedPreferences.Editor ed = prefs(c).edit();
      if (error == null) ed.putLong("lastOk", System.currentTimeMillis()).remove("error");
      else ed.putString("error", error);
      ed.apply();
    } finally {
      busy = false;
    }
    notifyViews(c, pageChanged, photosChanged);
  }

  private static void notifyViews(final Context c, final boolean pageChanged, final boolean photosChanged) {
    new Handler(Looper.getMainLooper()).post(new Runnable() {
      @Override
      public void run() {
        String js = "window.SC_onSync&&SC_onSync(" + status(c, pageChanged, photosChanged) + ")";
        for (WebView v : new ArrayList<WebView>(views)) v.evaluateJavascript(js, null);
      }
    });
  }

  static String status(Context c, boolean pageChanged, boolean photosChanged) {
    SharedPreferences p = prefs(c);
    JSONObject o = new JSONObject();
    try {
      o.put("busy", busy);
      o.put("ok", p.getString("error", null) == null);
      o.put("lastOk", p.getLong("lastOk", 0));
      o.put("lastTry", p.getLong("lastTry", 0));
      o.put("error", p.getString("error", ""));
      o.put("photos", p.getInt("photos", 0));
      o.put("page", usePage(c) ? "downloaded" : "bundled");
      o.put("build", Math.max(bundledBuild(c), usePage(c) ? p.getLong("pageBuild", 0) : 0));
      o.put("pageChanged", pageChanged);
      o.put("photosChanged", photosChanged);
    } catch (JSONException e) {
      // cannot happen with these values
    }
    return o.toString();
  }

  // -- the page ---------------------------------------------------------------
  /** The build stamp a page carries: <!--sc-build:1797098540844--> */
  static long buildOf(String html) {
    int i = html.indexOf("<!--sc-build:");
    if (i < 0) return 0;
    i += 13;
    int j = i;
    while (j < html.length() && j < i + 19 && Character.isDigit(html.charAt(j))) j++;
    try {
      return j > i ? Long.parseLong(html.substring(i, j)) : 0;
    } catch (NumberFormatException e) {
      return 0;
    }
  }

  /** Only a whole page made for this app replaces the one we have. */
  static boolean validPage(String html) {
    return html.length() > 100_000 && buildOf(html) > 0 && html.contains("SilentCityApp") && html.trim().endsWith("</html>");
  }

  static synchronized long bundledBuild(Context c) {
    if (bundled < 0) {
      bundled = 0;
      try (InputStream in = c.getAssets().open("index.html")) {
        byte[] head = new byte[256];
        int n = in.read(head);
        if (n > 0) bundled = buildOf(new String(head, 0, n, "UTF-8"));
      } catch (IOException e) {
        // no asset: keep 0
      }
    }
    return bundled;
  }

  /** The downloaded page is used if it is newer than the bundled one and has not failed to start three times. */
  static boolean usePage(Context c) {
    SharedPreferences p = prefs(c);
    return pageFile(c).isFile() && p.getLong("pageBuild", 0) > bundledBuild(c) && p.getInt("pageTries", 0) < 3;
  }

  static InputStream openPage(Context c) throws IOException {
    if (usePage(c)) {
      SharedPreferences p = prefs(c);
      p.edit().putInt("pageTries", p.getInt("pageTries", 0) + 1).commit();
      return new FileInputStream(pageFile(c));
    }
    return c.getAssets().open("index.html");
  }

  /** The page started (it calls this once its scripts ran): it can be kept. */
  static void pageReady(Context c, String build) {
    try {
      SharedPreferences p = prefs(c);
      if (Long.parseLong(build) == p.getLong("pageBuild", -1)) p.edit().putInt("pageTries", 0).apply();
    } catch (NumberFormatException e) {
      // not a number: ignore
    }
  }

  private static boolean syncPage(Context c) throws IOException {
    SharedPreferences p = prefs(c);
    long current = Math.max(bundledBuild(c), usePage(c) ? p.getLong("pageBuild", 0) : 0);
    String best = null;
    long bestBuild = current;
    for (int i = 0; i < PAGE_URLS.length; i++) {
      try {
        HttpURLConnection h = open(PAGE_URLS[i]);
        String etag = p.getString("etag" + i, null);
        if (etag != null) h.setRequestProperty("If-None-Match", etag);
        int code = h.getResponseCode();
        if (code != 200) {
          h.disconnect();
          continue;
        }
        String html = new String(readAll(h.getInputStream(), MAX_PAGE), "UTF-8");
        String tag = h.getHeaderField("ETag");
        h.disconnect();
        long b = buildOf(html);
        if (validPage(html) && b > bestBuild) {
          best = html;
          bestBuild = b;
        }
        if (tag != null) p.edit().putString("etag" + i, tag).apply();
      } catch (IOException e) {
        // try the next source
      }
    }
    if (best == null) return false;
    File f = pageFile(c);
    f.getParentFile().mkdirs();
    writeAtomic(f, best.getBytes("UTF-8"));
    p.edit().putLong("pageBuild", bestBuild).putInt("pageTries", 0).commit();
    return true;
  }

  // -- photos -----------------------------------------------------------------
  static String photosJson(Context c) {
    File f = listFile(c);
    if (!f.isFile()) return "[]";
    try (InputStream in = new FileInputStream(f)) {
      return new String(readAll(in, 4L << 20), "UTF-8");
    } catch (IOException e) {
      return "[]";
    }
  }

  static boolean isImage(String type, String ext) {
    if (type != null && type.startsWith("image/") && !type.contains("svg")) return true;
    for (String e : IMAGE_EXT) if (e.equalsIgnoreCase(ext)) return true;
    return false;
  }

  /** name.no.jpg (or name.no) is not shown. */
  static boolean hidden(String name) {
    String n = name == null ? "" : name.trim().toLowerCase(Locale.ROOT);
    boolean cut = true;
    while (cut) {
      cut = false;
      for (String e : IMAGE_EXT) {
        if (n.endsWith("." + e)) {
          n = n.substring(0, n.length() - e.length() - 1);
          cut = true;
        }
      }
    }
    return n.endsWith(".no");
  }

  /** The folder listing, filtered: images only, no hidden ones. Each item: {hash, name, key}. */
  static List<JSONObject> parseList(String json) throws JSONException {
    JSONObject root = new JSONObject(json);
    JSONObject result = root.optJSONObject("result");
    JSONArray list = result != null ? result.optJSONArray("list") : root.optJSONArray("list");
    if (list == null) throw new JSONException("no list");
    List<JSONObject> out = new ArrayList<JSONObject>();
    Set<String> seen = new HashSet<String>();
    for (int i = 0; i < list.length() && out.size() < MAX_PHOTOS; i++) {
      JSONObject o = list.optJSONObject(i);
      if (o == null) continue;
      String hash = o.optString("hash", "");
      if (!hash.matches("[A-Za-z0-9]{4,64}") || !seen.add(hash)) continue;
      if (!isImage(o.optString("type", ""), o.optString("extension", ""))) continue;
      String name = o.optString("name", "");
      if (hidden(name)) continue;
      String sha = o.optString("sha256", "").replaceAll("[^A-Za-z0-9]", "");
      String ver = sha.length() >= 12 ? sha.substring(0, 12) : Long.toString(o.optLong("updated", o.optLong("size", 0)), 36);
      JSONObject item = new JSONObject();
      item.put("hash", hash);
      item.put("name", name);
      item.put("key", hash + "_" + ver);
      out.add(item);
    }
    return out;
  }

  private static boolean syncPhotos(Context c) throws IOException, JSONException {
    HttpURLConnection h = open(LIST_URL);
    h.setRequestProperty("Accept", "application/json");
    int code = h.getResponseCode();
    if (code != 200) {
      h.disconnect();
      throw new IOException("list " + code);
    }
    String json = new String(readAll(h.getInputStream(), 8L << 20), "UTF-8");
    h.disconnect();
    List<JSONObject> items = parseList(json);
    File dir = photoDir(c);
    JSONArray shown = new JSONArray();
    Set<String> keep = new HashSet<String>();
    for (JSONObject it : items) {
      String key = it.getString("key");
      File img = new File(dir, key + ".jpg"), bg = new File(dir, key + "-bg.jpg");
      try {
        if (!img.isFile() || !bg.isFile()) fetchPhoto(it.getString("hash"), img, bg, dir);
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(img.getPath(), o);
        if (o.outWidth <= 0) continue;
        JSONObject e = new JSONObject();
        e.put("src", "/photos/" + img.getName());
        e.put("bg", "/photos/" + bg.getName());
        e.put("name", it.getString("name"));
        e.put("w", o.outWidth);
        e.put("h", o.outHeight);
        shown.put(e);
        keep.add(img.getName());
        keep.add(bg.getName());
      } catch (IOException | RuntimeException | OutOfMemoryError e) {
        // one photo that will not download or decode: skip it
        img.delete();
        bg.delete();
      }
    }
    String now = shown.toString();
    boolean changed = !now.equals(photosJson(c));
    if (changed) writeAtomic(listFile(c), now.getBytes("UTF-8"));
    prefs(c).edit().putInt("photos", shown.length()).apply();
    File[] files = dir.listFiles();
    if (files != null) for (File f : files) if (!keep.contains(f.getName())) f.delete();
    return changed;
  }

  private static void fetchPhoto(String hash, File img, File bg, File dir) throws IOException {
    File tmp = new File(dir, img.getName() + ".dl");
    try {
      HttpURLConnection h = open(FILE_URL + hash);
      int code = h.getResponseCode();
      if (code != 200) {
        h.disconnect();
        throw new IOException("file " + code);
      }
      try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(tmp)) {
        copy(in, out, MAX_FILE);
      } finally {
        h.disconnect();
      }
      Bitmap b = decode(tmp, MAX_W, MAX_H);
      if (b == null) throw new IOException("not an image");
      try {
        writeJpeg(b, img, 88);
        Bitmap small = blurred(b);
        writeJpeg(small, bg, 80);
        small.recycle();
      } finally {
        b.recycle();
      }
    } finally {
      tmp.delete();
    }
  }

  /** Decode any image the device can read, upright (EXIF), no bigger than maxW x maxH. */
  static Bitmap decode(File f, int maxW, int maxH) throws IOException {
    if (Build.VERSION.SDK_INT >= 28) {
      try {
        return fit(Decode28.decode(f, maxW, maxH), maxW, maxH);
      } catch (IOException | RuntimeException e) {
        // fall back to BitmapFactory
      }
    }
    BitmapFactory.Options o = new BitmapFactory.Options();
    o.inJustDecodeBounds = true;
    BitmapFactory.decodeFile(f.getPath(), o);
    if (o.outWidth <= 0 || o.outHeight <= 0) return null;
    int rot = 0;
    try {
      int or = new ExifInterface(f.getPath()).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
      rot = or == ExifInterface.ORIENTATION_ROTATE_90 ? 90 : or == ExifInterface.ORIENTATION_ROTATE_180 ? 180 : or == ExifInterface.ORIENTATION_ROTATE_270 ? 270 : 0;
    } catch (IOException | RuntimeException e) {
      // no EXIF
    }
    int w = rot % 180 == 0 ? o.outWidth : o.outHeight, h = rot % 180 == 0 ? o.outHeight : o.outWidth;
    int sample = 1;
    while (w / (sample * 2) >= maxW || h / (sample * 2) >= maxH) sample *= 2;
    BitmapFactory.Options o2 = new BitmapFactory.Options();
    o2.inSampleSize = sample;
    Bitmap b = BitmapFactory.decodeFile(f.getPath(), o2);
    if (b == null) return null;
    if (rot != 0) {
      Matrix m = new Matrix();
      m.postRotate(rot);
      Bitmap r = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);
      if (r != b) b.recycle();
      b = r;
    }
    return fit(b, maxW, maxH);
  }

  static Bitmap fit(Bitmap b, int maxW, int maxH) {
    double k = Math.min(1.0, Math.min((double) maxW / b.getWidth(), (double) maxH / b.getHeight()));
    if (k >= 0.999) return b;
    Bitmap s = Bitmap.createScaledBitmap(b, Math.max(1, (int) Math.round(b.getWidth() * k)), Math.max(1, (int) Math.round(b.getHeight() * k)), true);
    if (s != b) b.recycle();
    return s;
  }

  /** A tiny blurred copy for the background around a fitted photo. */
  static Bitmap blurred(Bitmap b) {
    int w = 64, h = Math.max(1, Math.round(64f * b.getHeight() / b.getWidth()));
    if (h > 64) {
      h = 64;
      w = Math.max(1, Math.round(64f * b.getWidth() / b.getHeight()));
    }
    Bitmap s = Bitmap.createScaledBitmap(b, w, h, true);
    int[] px = new int[w * h];
    s.getPixels(px, 0, w, 0, 0, w, h);
    if (s != b) s.recycle();
    for (int pass = 0; pass < 3; pass++) {
      px = boxBlur(px, w, h, 3, true);
      px = boxBlur(px, w, h, 3, false);
    }
    return Bitmap.createBitmap(px, w, h, Bitmap.Config.ARGB_8888);
  }

  private static int[] boxBlur(int[] src, int w, int h, int r, boolean horizontal) {
    int[] dst = new int[src.length];
    int len = horizontal ? w : h, lines = horizontal ? h : w;
    for (int l = 0; l < lines; l++) {
      for (int i = 0; i < len; i++) {
        int rs = 0, gs = 0, bs = 0, n = 0;
        for (int k = -r; k <= r; k++) {
          int j = Math.min(len - 1, Math.max(0, i + k));
          int p = horizontal ? src[l * w + j] : src[j * w + l];
          rs += (p >> 16) & 255;
          gs += (p >> 8) & 255;
          bs += p & 255;
          n++;
        }
        int idx = horizontal ? l * w + i : i * w + l;
        dst[idx] = 0xff000000 | ((rs / n) << 16) | ((gs / n) << 8) | (bs / n);
      }
    }
    return dst;
  }

  private static void writeJpeg(Bitmap b, File f, int quality) throws IOException {
    File tmp = new File(f.getPath() + ".tmp");
    try (OutputStream out = new FileOutputStream(tmp)) {
      if (!b.compress(Bitmap.CompressFormat.JPEG, quality, out)) throw new IOException("jpeg");
    }
    if (!tmp.renameTo(f)) throw new IOException("rename");
  }

  // -- http and files ---------------------------------------------------------
  static HttpURLConnection open(String url) throws IOException {
    HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
    h.setConnectTimeout(15000);
    h.setReadTimeout(30000);
    h.setInstanceFollowRedirects(true);
    h.setRequestProperty("User-Agent", "SilentCityTV/2");
    return h;
  }

  static byte[] readAll(InputStream in, long max) throws IOException {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    try {
      copy(in, out, max);
    } finally {
      in.close();
    }
    return out.toByteArray();
  }

  static void copy(InputStream in, OutputStream out, long max) throws IOException {
    byte[] buf = new byte[64 * 1024];
    long total = 0;
    int n;
    while ((n = in.read(buf)) > 0) {
      total += n;
      if (total > max) throw new IOException("too big");
      out.write(buf, 0, n);
    }
  }

  static void writeAtomic(File f, byte[] data) throws IOException {
    File tmp = new File(f.getPath() + ".tmp");
    try (OutputStream out = new FileOutputStream(tmp)) {
      out.write(data);
    }
    if (!tmp.renameTo(f)) throw new IOException("rename");
  }
}
