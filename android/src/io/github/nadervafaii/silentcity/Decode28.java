package io.github.nadervafaii.silentcity;

import android.graphics.Bitmap;
import android.graphics.ImageDecoder;

import java.io.File;
import java.io.IOException;

/**
 * Android 9+: ImageDecoder reads HEIC/HEIF, WebP and the rest, turns photos
 * upright from their EXIF data and scales while decoding (little memory).
 * Kept in its own class so older Androids never load it.
 */
final class Decode28 {
  private Decode28() {}

  static Bitmap decode(File f, final int maxW, final int maxH) throws IOException {
    return ImageDecoder.decodeBitmap(ImageDecoder.createSource(f), new ImageDecoder.OnHeaderDecodedListener() {
      @Override
      public void onHeaderDecoded(ImageDecoder d, ImageDecoder.ImageInfo info, ImageDecoder.Source src) {
        int w = info.getSize().getWidth(), h = info.getSize().getHeight();
        double k = Math.min(1.0, Math.min((double) maxW / w, (double) maxH / h));
        d.setTargetSize(Math.max(1, (int) Math.round(w * k)), Math.max(1, (int) Math.round(h * k)));
        d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
        d.setMemorySizePolicy(ImageDecoder.MEMORY_POLICY_LOW_RAM);
      }
    });
  }
}
