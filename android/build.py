#!/usr/bin/env python3
"""Builds the Silent City Android TV app (a screen saver plus a launcher entry).

No Android SDK is needed: it compiles against the Android framework jar from
Maven Central, dexes with dx, writes the binary AndroidManifest.xml itself,
zips the page in as an asset and signs with apksig. Needs Java 11+ and python3.

    node build.js && python3 android/build.py   ->  android/silent-city-tv.apk

Checked with apksig and androguard; not yet tried on a real device.
"""
import getpass, os, shutil, struct, subprocess, sys, urllib.request, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, '.cache')
OUT = os.path.join(HERE, 'silent-city-tv.apk')
PACKAGE = 'io.github.nadervafaii.silentcity'
VERSION_CODE, VERSION_NAME = 1, '1.0'
MIN_SDK, TARGET_SDK = 24, 30  # Android 7+: a v2 signature is enough
MAVEN = 'https://repo1.maven.org/maven2/'
DEPS = {
    'android.jar': 'org/robolectric/android-all/11-robolectric-6757853/android-all-11-robolectric-6757853.jar',
    'dx.jar': 'com/jakewharton/android/repackaged/dalvik-dx/16.0.1/dalvik-dx-16.0.1.jar',
    'apksig.jar': 'com/android/tools/build/apksig/2.3.0/apksig-2.3.0.jar',
}

# ---------------------------------------------------------------------------
# the manifest, written as Android's binary XML (what aapt would produce)
ANDROID_NS = 'http://schemas.android.com/apk/res/android'
ATTR_IDS = {  # android.R.attr
    'theme': 0x01010000, 'label': 0x01010001, 'name': 0x01010003, 'permission': 0x01010006,
    'exported': 0x01010010, 'screenOrientation': 0x0101001e, 'configChanges': 0x0101001f,
    'minSdkVersion': 0x0101020c, 'versionCode': 0x0101021b, 'versionName': 0x0101021c,
    'targetSdkVersion': 0x01010270, 'allowBackup': 0x01010280, 'required': 0x0101028e,
    'hardwareAccelerated': 0x010102d3,
}
THEME_BLACK_NOTITLEBAR_FULLSCREEN = 0x0103000a  # android.R.style
CONFIG_CHANGES = 0x0ff0  # keyboard|keyboardHidden|navigation|orientation|screenLayout|uiMode|screenSize|smallestScreenSize


class Ref(int):
  pass


class Hex(int):
  pass


def A(name, value):
  return ('android', name, value)


def manifest_tree():
  label = 'Silent City'
  return ('manifest', [A('versionCode', VERSION_CODE), A('versionName', VERSION_NAME), (None, 'package', PACKAGE)], [
      ('uses-sdk', [A('minSdkVersion', MIN_SDK), A('targetSdkVersion', TARGET_SDK)], []),
      ('uses-permission', [A('name', 'android.permission.INTERNET')], []),
      ('uses-feature', [A('name', 'android.software.leanback'), A('required', False)], []),
      ('uses-feature', [A('name', 'android.hardware.touchscreen'), A('required', False)], []),
      ('application', [A('theme', Ref(THEME_BLACK_NOTITLEBAR_FULLSCREEN)), A('label', label), A('allowBackup', False),
                       A('hardwareAccelerated', True)], [
          ('activity', [A('name', PACKAGE + '.MainActivity'), A('exported', True), A('screenOrientation', 0),
                        A('configChanges', Hex(CONFIG_CHANGES))], [
              ('intent-filter', [], [
                  ('action', [A('name', 'android.intent.action.MAIN')], []),
                  ('category', [A('name', 'android.intent.category.LAUNCHER')], []),
                  ('category', [A('name', 'android.intent.category.LEANBACK_LAUNCHER')], []),
              ]),
          ]),
          ('service', [A('name', PACKAGE + '.SilentCityDream'), A('label', label), A('exported', True),
                       A('permission', 'android.permission.BIND_DREAM_SERVICE')], [
              ('intent-filter', [], [
                  ('action', [A('name', 'android.service.dreams.DreamService')], []),
                  ('category', [A('name', 'android.intent.category.DEFAULT')], []),
              ]),
          ]),
      ]),
  ])


def binary_xml(tree):
  # string pool: attribute names with resource ids first (in resource-map order)
  attr_names, others = [], []

  def walk(node):
    tag, attrs, kids = node
    others.append(tag)
    for ns, name, val in attrs:
      if ns == 'android':
        if name not in attr_names: attr_names.append(name)
      else:
        others.append(name)
      if isinstance(val, str): others.append(val)
    for k in kids: walk(k)
  walk(tree)
  attr_names.sort(key=lambda n: ATTR_IDS[n])
  strings = list(attr_names)
  for s in ['android', ANDROID_NS] + others:
    if s not in strings: strings.append(s)
  idx = {s: i for i, s in enumerate(strings)}

  def chunk(ctype, header, body):
    return struct.pack('<HHI', ctype, len(header) + 8, len(header) + 8 + len(body)) + header + body

  data, offsets = b'', []
  for s in strings:
    offsets.append(len(data))
    u = s.encode('utf-16-le')
    data += struct.pack('<H', len(u) // 2) + u + b'\0\0'
  data += b'\0' * (-len(data) % 4)
  pool = chunk(0x0001, struct.pack('<IIIII', len(strings), 0, 0, 28 + 4 * len(strings), 0),
               b''.join(struct.pack('<I', o) for o in offsets) + data)
  resmap = chunk(0x0180, b'', b''.join(struct.pack('<I', ATTR_IDS[n]) for n in attr_names))

  NONE = 0xFFFFFFFF
  nodes, line = [], [1]

  def node(ctype, ext):
    line[0] += 1
    return chunk(ctype, struct.pack('<II', line[0], NONE), ext)

  def typed(val):
    if isinstance(val, bool): return NONE, 0x12, NONE if val else 0
    if isinstance(val, Ref): return NONE, 0x01, int(val)
    if isinstance(val, Hex): return NONE, 0x11, int(val)
    if isinstance(val, int): return NONE, 0x10, val
    return idx[val], 0x03, idx[val]

  def emit(n):
    tag, attrs, kids = n
    # attributes with resource ids sorted by id: the framework reads them in that order
    attrs = sorted(attrs, key=lambda a: (ATTR_IDS[a[1]] if a[0] == 'android' else 0x7fffffff, a[1]))
    body = b''
    for ns, name, val in attrs:
      raw, dt, d = typed(val)
      body += struct.pack('<IIIHBBI', idx[ANDROID_NS] if ns == 'android' else NONE, idx[name], raw, 8, 0, dt, d & 0xFFFFFFFF)
    nodes.append(node(0x0102, struct.pack('<IIHHHHHH', NONE, idx[tag], 20, 20, len(attrs), 0, 0, 0) + body))
    for k in kids: emit(k)
    nodes.append(node(0x0103, struct.pack('<II', NONE, idx[tag])))

  nodes.append(node(0x0100, struct.pack('<II', idx['android'], idx[ANDROID_NS])))
  emit(tree)
  nodes.append(node(0x0101, struct.pack('<II', idx['android'], idx[ANDROID_NS])))
  return chunk(0x0003, b'', pool + resmap + b''.join(nodes))


# ---------------------------------------------------------------------------
def fetch(name):
  path = os.path.join(CACHE, name)
  if not os.path.exists(path):
    os.makedirs(CACHE, exist_ok=True)
    print('downloading', DEPS[name])
    urllib.request.urlretrieve(MAVEN + DEPS[name], path + '.part')
    os.replace(path + '.part', path)
  return path


def run(*cmd):
  subprocess.run(cmd, check=True)


def main():
  page = os.path.join(ROOT, 'index.html')
  if not os.path.exists(page): sys.exit('build the page first: node build.js')
  android_jar, dx_jar, apksig_jar = fetch('android.jar'), fetch('dx.jar'), fetch('apksig.jar')
  work = os.path.join(CACHE, 'work')
  shutil.rmtree(work, ignore_errors=True)
  classes = os.path.join(work, 'classes')
  os.makedirs(classes)
  srcs = []
  for d, _, files in os.walk(os.path.join(HERE, 'src')):
    srcs += [os.path.join(d, f) for f in files if f.endswith('.java')]
  run('javac', '-nowarn', '--release', '8', '-cp', android_jar, '-d', classes, *sorted(srcs))
  dex = os.path.join(work, 'classes.dex')
  run('java', '-cp', dx_jar, 'com.android.dx.command.Main', '--dex', '--min-sdk-version=%d' % MIN_SDK, '--output=' + dex, classes)
  unsigned = os.path.join(work, 'unsigned.apk')
  with zipfile.ZipFile(unsigned, 'w', zipfile.ZIP_DEFLATED) as z:
    def add(name, data):
      info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)); info.compress_type = zipfile.ZIP_DEFLATED
      z.writestr(info, data)
    add('AndroidManifest.xml', binary_xml(manifest_tree()))
    add('classes.dex', open(dex, 'rb').read())
    add('assets/index.html', open(page, 'rb').read())
  # signing key: android/signing.p12 is in git, locked with a password only the
  # owner has (SILENTCITY_KEY_PASS, or typed in). Every version must be signed
  # with it, or the TV won't install it over the old one.
  ks = os.path.join(HERE, 'signing.p12')
  if os.path.exists(ks):
    pw = os.environ.get('SILENTCITY_KEY_PASS') or getpass.getpass('signing key password: ')
  else:  # no key yet: make a throwaway one
    ks, pw = os.path.join(CACHE, 'silentcity.p12'), 'silentcity'
  if not os.path.exists(ks):
    run('keytool', '-genkeypair', '-keystore', ks, '-storetype', 'PKCS12', '-alias', 'silentcity', '-keyalg', 'RSA',
        '-keysize', '2048', '-validity', '10000', '-dname', 'CN=Silent City', '-storepass', pw, '-keypass', pw)
  signer = os.path.join(work, 'signer')
  os.makedirs(signer)
  run('javac', '-nowarn', '-cp', apksig_jar, '-d', signer, os.path.join(HERE, 'Sign.java'))
  # v2 signature only (Android 7+). apksig 2.3, the one on Maven Central,
  # can't make v1 signatures on new JDKs; its classes still need this export.
  opens = ['--add-exports', 'java.base/sun.security.x509=ALL-UNNAMED']
  run('java', *opens, '-cp', signer + os.pathsep + apksig_jar, 'Sign', unsigned, OUT, ks, pw)
  print('built', os.path.relpath(OUT, ROOT), os.path.getsize(OUT) // 1024, 'KB')


if __name__ == '__main__':
  main()
