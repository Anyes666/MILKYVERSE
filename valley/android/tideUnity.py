"""Verify the Unity main-world APK or prepare an isolated legacy test build."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

sys.dont_write_bytecode = True
from tide import ACTIVITY, ANDROID, JAR, ROOT, SRC, TOOLS, VALLEY, WORK, run, web

ASSETS = VALLEY.parent / 'Tide/Assets'
PLUGIN = ASSETS / 'Plugins/Android/OldValley.aar'
STREAMING = ASSETS / 'StreamingAssets/game'
PRODUCT_PACKAGE = web.PACKAGE + '.tideunity'
PRODUCT_VERSION = '1.3.2'
PRODUCT_CODE = 32
UNITY_ACTIVITY = 'com.unity3d.player.UnityPlayerActivity'
BRIDGE = """package game.milkwa.echovalley;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;

public final class OldValley {
    private OldValley() {}
    private static final String JOURNEY = "returnedJourney";

    private static SharedPreferences bridgeState(Activity host) {
        return host.getSharedPreferences("echo-pier-bridge", Activity.MODE_PRIVATE);
    }

    static boolean recordReturn(Activity host, int slot, String party) {
        if (slot < 1 || slot > 3) return false;
        Intent entry = host.getIntent();
        String site = entry.getIntExtra("journey", 0) == slot ? entry.getStringExtra("originalSite") : null;
        if (site != null && party != null) {
            try {
                org.json.JSONObject roster = new org.json.JSONObject(party);
                org.json.JSONObject point = new org.json.JSONObject(site);
                point.put("party", roster);
                site = point.toString();
            } catch (org.json.JSONException error) { return false; }
        }
        return bridgeState(host).edit().putInt(JOURNEY, slot).putString("site." + slot, site).commit();
    }

    public static int takeReturnedJourney(Activity host) {
        if (host == null) return 0;
        SharedPreferences state = bridgeState(host);
        int slot = state.getInt(JOURNEY, 0);
        if (slot < 1 || slot > 3) return 0;
        return state.edit().remove(JOURNEY).commit() ? slot : 0;
    }

    public static String takePosition(Activity host, int slot) {
        if (host == null || slot < 1 || slot > 3) return null;
        SharedPreferences state = bridgeState(host);
        String key = "site." + slot;
        String point = state.getString(key, null);
        return point != null && state.edit().remove(key).commit() ? point : null;
    }

    public static void open(final Activity host, final int slot) {
        if (!start(host, slot, null))
            throw new IllegalArgumentException("Expected an Activity and a journey in 1..3");
    }

    public static boolean openAt(final Activity host, final int slot, final String point) {
        return point != null && point.length() <= 512 && start(host, slot, point);
    }

    private static boolean start(final Activity host, final int slot, final String point) {
        if (host == null || slot < 1 || slot > 3 || host.isFinishing() || host.isDestroyed()) return false;
        host.runOnUiThread(() -> {
            if (!host.isFinishing() && !host.isDestroyed()) {
                Intent game = new Intent(host, ValleyActivity.class);
                game.putExtra("journey", slot);
                if (point != null) game.putExtra("originalSite", point);
                game.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
                host.startActivity(game);
            }
        });
        return true;
    }
}
"""
KEEP = """-keep class game.milkwa.echovalley.OldValley {
    public static void open(android.app.Activity,int);
    public static int takeReturnedJourney(android.app.Activity);
    public static boolean openAt(android.app.Activity,int,java.lang.String);
    public static java.lang.String takePosition(android.app.Activity,int);
}
-keep class game.milkwa.echovalley.ValleyActivity { *; }
-keepclassmembers class game.milkwa.echovalley.ValleyActivity$DisplaySettings {
    @android.webkit.JavascriptInterface <methods>;
}
"""


def activity_source():
    source = (SRC / 'java/game/milkwa/echovalley/ValleyActivity.java').read_text(encoding='utf8')
    replacements = [
        ('private boolean quitting, backPending;', '''private boolean quitting, backPending;
    private int pierJourney;
    private boolean arrivingFromPier;
    private volatile boolean siteUsed;
    private volatile String returningParty;

    private static int journey(Uri page) {
        String slot = page.getQueryParameter("journey");
        if (slot == null || "1".equals(slot)) return 1;
        if ("2".equals(slot)) return 2;
        return "3".equals(slot) ? 3 : 0;
    }

    private void returnToPier(int slot) {
        if (isFinishing() || isDestroyed()) return;
        if (OldValley.recordReturn(this, slot, returningParty)) { finish(); return; }
        if (game != null) game.evaluateJavascript("window.valleyPierReturnFailed && window.valleyPierReturnFailed()", null);
        Toast.makeText(this, "暂时无法保存返回记录，请再试一次。", Toast.LENGTH_SHORT).show();
    }

    private void flushAndReturn() {
        if (game == null) { returnToPier(pierJourney); return; }
        game.evaluateJavascript("window.valleyLeavePier && window.valleyLeavePier()", accepted -> {
            if (!"true".equals(accepted) && !isFinishing())
                Toast.makeText(this, "旅程正在准备，请稍后再试。", Toast.LENGTH_SHORT).show();
        });
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        state.putInt("pierJourney", pierJourney);
        state.putBoolean("siteUsed", siteUsed);
        super.onSaveInstanceState(state);
    }'''),
        ('super.onCreate(state);', '''super.onCreate(state);
        pierJourney = state == null ? getIntent().getIntExtra("journey", 1) : state.getInt("pierJourney", 1);
        if (pierJourney < 1 || pierJourney > 3) { finish(); return; }
        arrivingFromPier = state == null;
        siteUsed = state != null && state.getBoolean("siteUsed", false);'''),
        ('game.loadUrl(HOME);', '''String arrival = getIntent().hasExtra("originalSite") ? "&legacy=1" : arrivingFromPier ? "&fromPier=1" : "";
        arrivingFromPier = false;
        game.loadUrl(ADVENTURE + "?journey=" + pierJourney + arrival);'''),
        ('if ("event".equals(key)) {', '''if ("fromPier".equals(key) || "legacy".equals(key)) {
                if (title(uri) || uri.getQueryParameters(key).size() != 1 ||
                        !"1".equals(uri.getQueryParameter(key))) return false;
                continue;
            }
            if ("journey".equals(key) && (uri.getQueryParameters(key).size() != 1 || journey(uri) == 0)) return false;
            if ("event".equals(key)) {'''),
        ('@JavascriptInterface public String clockNs()', '''@JavascriptInterface public boolean isPierBridge() { return true; }
        @JavascriptInterface public boolean stagePierParty(int slot, String party) {
            if (!siteUsed || slot != getIntent().getIntExtra("journey", 0) ||
                    party == null || party.length() > 180) return false;
            returningParty = party;
            return true;
        }
        @JavascriptInterface public synchronized String takePierSite(int slot) {
            Intent entry = getIntent();
            if (slot != entry.getIntExtra("journey", 0) || !entry.hasExtra("originalSite")) return null;
            if (siteUsed) return "resume";
            siteUsed = true;
            return entry.getStringExtra("originalSite");
        }
        @JavascriptInterface public String clockNs()'''),
        ('return !req.isForMainFrame() || !playerPage(req.getUrl());', '''Uri destination = req.getUrl();
                if (req.isForMainFrame() && local(destination) && "/game/return-to-pier".equals(destination.getPath())) {
                    Uri current = view.getUrl() == null ? null : Uri.parse(view.getUrl());
                    int slot = journey(destination);
                    if (current != null && playerPage(current) && !title(current) &&
                            (!getIntent().hasExtra("originalSite") || getIntent().getIntExtra("journey", 0) == slot) &&
                            destination.getFragment() == null && destination.getQueryParameterNames().size() == 1 &&
                            destination.getQueryParameters("journey").size() == 1 && slot == journey(current))
                        returnToPier(slot);
                    else view.evaluateJavascript("window.valleyPierReturnFailed && window.valleyPierReturnFailed()", null);
                    return true;
                }
                if (getIntent().hasExtra("originalSite") && (!local(destination) || title(destination) ||
                        journey(destination) != getIntent().getIntExtra("journey", 0))) return true;
                return !req.isForMainFrame() || !playerPage(destination);'''),
        ('@Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {', '''@Override public void onPageFinished(WebView view, String url) {
                Uri page = Uri.parse(url);
                if (view == game && playerPage(page) && !title(page)) pierJourney = journey(page);
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {'''),
        ('.setNegativeButton("退出", (d,w) -> finish())', '.setNegativeButton("返回晾潮埠", (d,w) -> returnToPier(pierJourney))'),
        ('if (game == null || game.getUrl() == null) { finish(); return; }',
         'if (game == null) { returnToPier(pierJourney); return; }\n        if (game.getUrl() == null) return;'),
        ('if (!local(page)) { finish(); return; }', 'if (!local(page)) return;'),
        ('if (!"true".equals(handled) && game != null && url.equals(game.getUrl())) finish();',
         'if (!"true".equals(handled) && game != null && url.equals(game.getUrl())) returnToPier(pierJourney);'),
        ('new AlertDialog.Builder(this).setMessage("退出《风起千屿》？")',
         'new AlertDialog.Builder(this).setMessage("保存旅程并返回主世界？")'),
        ('.setPositiveButton("退出", (d,w) -> finish()).setNegativeButton("继续冒险", null)',
         '.setPositiveButton("保存并返回", (d,w) -> flushAndReturn()).setNegativeButton("继续冒险", null)'),
        ('''InputStream content = "game/app-icon.png".equals(name)
                    ? getResources().openRawResource(getApplicationInfo().icon)
                    : getAssets().open(name, AssetManager.ACCESS_STREAMING);''',
         'InputStream content = getAssets().open(name, AssetManager.ACCESS_STREAMING);'),
    ]
    for old, new in replacements:
        web.require(source.count(old) == 1, 'Review the changed WebView integration: ' + old[:60])
        source = source.replace(old, new)
    return source


def archive(path, files):
    # Fixed timestamps avoid making Unity reimport a byte-identical plug-in.
    with ZipFile(path, 'x') as output:
        for name, contents in sorted(files.items()):
            output.writestr(ZipInfo(name), contents, compress_type=ZIP_DEFLATED)


def library(work):
    ET.register_namespace('android', ANDROID)
    ns = '{%s}' % ANDROID
    original = ET.parse(SRC / 'AndroidManifest.xml')
    manifest = ET.Element('manifest', package=web.PACKAGE)
    ET.SubElement(manifest, 'uses-sdk', {ns + 'minSdkVersion': '26'})
    app = ET.SubElement(manifest, 'application')
    activity = ET.SubElement(app, 'activity', dict(original.find('application/activity').attrib))
    activity.set(ns + 'name', ACTIVITY)
    activity.set(ns + 'exported', 'false')
    for attr in ['theme', 'hardwareAccelerated', 'enableOnBackInvokedCallback']:
        activity.set(ns + attr, original.find('application').attrib[ns + attr])
    xml = ET.tostring(manifest, encoding='utf-8')
    (work / 'AndroidManifest.xml').write_bytes(xml)
    run(TOOLS / 'aapt2.exe', 'link', '-I', JAR, '--manifest', work / 'AndroidManifest.xml', '-o', work / 'check.apk')
    (work / 'ValleyActivity.java').write_text(activity_source(), encoding='utf8')
    (work / 'OldValley.java').write_text(BRIDGE, encoding='utf8')
    classes = work / 'classes'
    classes.mkdir()
    run('javac', '--release', '8', '-encoding', 'UTF-8', '-classpath', JAR, '-d', classes,
        work / 'OldValley.java', work / 'ValleyActivity.java')
    archive(work / 'classes.jar', {f.relative_to(classes).as_posix(): f.read_bytes() for f in classes.rglob('*.class')})
    run('java', '-cp', TOOLS / 'lib/d8.jar', 'com.android.tools.r8.D8', '--release', '--min-api', '26',
        '--lib', JAR, '--output', work / 'check.zip', work / 'classes.jar')
    with ZipFile(work / 'check.zip') as dex:
        data = dex.read('classes.dex')
        for marker in (b'OldValley;', b'&fromPier=1', b'/game/return-to-pier', b'window.valleyBack()',
                       b'takeReturnedJourney', b'isPierBridge', b'window.valleyLeavePier', b'stagePierParty',
                       b'android/app/Activity;', b'android/webkit/WebView;'):
            web.require(marker in data, 'Missing compiled bridge marker: ' + marker.decode())
    aar = work / PLUGIN.name
    archive(aar, {'AndroidManifest.xml': xml, 'classes.jar': (work / 'classes.jar').read_bytes(),
                  'proguard.txt': KEEP, 'R.txt': ''})
    return aar


def old_files(game):
    fixed = ['index.html', 'adventure.html', 'title.css', 'valley.css', 'journeyMenu.js',
             'app-icon.png', 'runtime/valley.js', 'runtime/Babylon-LICENSE.md']
    fixed.extend('runtime/draco/' + file for file in web.DRACO)
    script = (game / 'runtime/valley.js').read_text(encoding='utf8')
    versions = dict(web.ASSET_VERSION.findall(script))
    versions.update(re.findall(rf'"assets/({web.ASSET_PATH})\?v=([a-f0-9]{{12}})"', script))
    web.require({'valley.json', 'valley-roam-kit.glb', 'party-frog.glb'} <= versions.keys(),
                'Unexpected game bundle, rebuild before copying')
    # The original full terrain library remains in the version dictionary only
    # because build.mjs uses it to derive the smaller runtime roam library.
    if script.count('valley-kit.glb') == 1 and '"valley-kit.glb":"' in script:
        versions.pop('valley-kit.glb', None)
    # The four historical .glb archives in UNVERSIONED_ASSETS are not loaded.
    extras = {name for name in web.UNVERSIONED_ASSETS if not name.endswith('.glb')}
    names = fixed + ['assets/' + name for name in sorted(set(versions) | extras) if
                     name in versions or (game / 'assets' / name).is_file()]
    hashes = {}
    for name in names:
        path = game / name
        web.require(path.is_file() and path.resolve().is_relative_to(game), 'Invalid web resource ' + name)
        data = path.read_bytes()
        web.check_format(name, data)
        hashes[name] = web.digest(data)
        if name.startswith('assets/') and name[7:] in versions:
            web.require(hashes[name][:12] == versions[name[7:]], 'Outdated asset ' + name)

    class WebFiles:
        def read(self, key):
            return (game / key.removeprefix(web.PREFIX)).read_bytes()
    web.check_entries(WebFiles(), hashes, 'tide')
    return hashes


def stage(game, work, hashes, aar):
    STREAMING.mkdir(parents=True, exist_ok=True)
    PLUGIN.parent.mkdir(parents=True, exist_ok=True)
    for path in (STREAMING, PLUGIN.parent):
        web.require(path.resolve().is_relative_to(ASSETS.resolve()), 'Unexpected Unity target')
    existing = {p.relative_to(STREAMING).as_posix() for p in STREAMING.rglob('*')
                if p.is_file() and p.suffix != '.meta'}
    previous = WORK / 'unity-assets.json'
    owned = json.loads(previous.read_text(encoding='utf8')) if previous.exists() else {}
    unchanged = set()
    for name in existing:
        path = STREAMING / name
        web.require(path.resolve().is_relative_to(STREAMING.resolve()), 'Unexpected Unity resource link')
        digest = web.file_digest(path)
        web.require(digest in (owned.get(name), hashes.get(name)), 'Unexpected Unity resource ' + name)
        if digest == hashes.get(name):
            unchanged.add(name)
    changed = 0
    for name, digest in hashes.items():
        dest = STREAMING / name
        if name in unchanged:
            continue
        web.require(dest.resolve().is_relative_to(STREAMING.resolve()), 'Unexpected asset destination')
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = work / 'asset.tmp'
        tmp.write_bytes((game / name).read_bytes())
        web.require(web.file_digest(tmp) == digest, 'Source changed during staging: ' + name)
        tmp.replace(dest)
        changed += 1
    for name in existing - hashes.keys():
        # Retire only unchanged files that a previous run of this tool produced.
        (STREAMING / name).unlink()
    if not PLUGIN.is_file() or web.file_digest(PLUGIN) != web.file_digest(aar):
        aar.replace(PLUGIN)
    previous.write_text(json.dumps(hashes, indent=2), encoding='utf8')
    return dict(files=len(hashes), changed=changed, glb=sum(n.endswith('.glb') for n in hashes),
                bytes=sum((STREAMING / name).stat().st_size for name in hashes),
                runtimeSha256=hashes['runtime/valley.js'], aarSha256=web.file_digest(PLUGIN))


def verify_legacy_apk(apk, hashes):
    """Verify Unity merged the activity/bridge and kept every old game byte."""
    badging = subprocess.check_output([TOOLS / 'aapt.exe', 'dump', 'badging', apk]).decode('utf8', errors='replace')
    match = re.search(r"^package: name='([^']+)'", badging, re.MULTILINE)
    web.require(match is not None and match[1] in {web.PACKAGE + '.tideunity', web.PACKAGE + '.tideprobe'},
                'Unity APK needs its own application ID to keep existing installs separate')
    tree = subprocess.check_output([TOOLS / 'aapt.exe', 'dump', 'xmltree', apk, 'AndroidManifest.xml']).decode()
    web.require(ACTIVITY in tree, 'Old Valley activity is absent from the merged manifest')
    with ZipFile(apk) as package:
        names = [n for n in package.namelist() if n.startswith(web.PREFIX) and not n.endswith('/')]
        expected = {web.PREFIX + name for name in hashes}
        web.require(len(names) == len(expected) and set(names) == expected,
                    'Unity game assets differ: ' + web.describe_difference(set(names) ^ expected))
        for name, digest in hashes.items():
            web.require(web.digest(package.read(web.PREFIX + name)) == digest, 'Unity APK differs: ' + name)
        markers = {b'Lgame/milkwa/echovalley/OldValley;', b'Lgame/milkwa/echovalley/ValleyActivity;',
                   b'&fromPier=1', b'/game/return-to-pier', b'window.valleyBack()',
                   b'takeReturnedJourney', b'isPierBridge', b'window.valleyLeavePier'}
        for name in package.namelist():
            if re.fullmatch(r'classes\d*\.dex', name):
                data = package.read(name)
                markers = {m for m in markers if m not in data}
        web.require(not markers, 'Missing bridge symbols: ' + str(markers))
    version = re.search(r"^package: .*?versionCode='(\d+)'.*?versionName='([^']+)'", badging, re.MULTILINE)
    web.require(version is not None, 'No Android package version in aapt output')
    return dict(package=match[1], apkSha256=web.file_digest(apk), files=len(hashes),
                version=version[2], code=int(version[1]), bytes=Path(apk).stat().st_size,
                runtimeSha256=hashes['runtime/valley.js'], manifestActivity=ACTIVITY)


def verify_apk(apk):
    """Reject the old web runtime and platform bridge from a player APK."""
    badging = subprocess.check_output([TOOLS / 'aapt.exe', 'dump', 'badging', apk]).decode('utf8', errors='replace')
    version = re.search(r"^package: name='([^']+)'.*?versionCode='(\d+)'.*?versionName='([^']+)'", badging, re.MULTILINE)
    web.require(version is not None and version.groups() == (PRODUCT_PACKAGE, str(PRODUCT_CODE), PRODUCT_VERSION),
                f'Expected the Unity main-world application, version {PRODUCT_VERSION} ({PRODUCT_CODE})')
    launchers = re.findall(r"^launchable-activity: name='([^']+)'", badging, re.MULTILINE)
    web.require(launchers == [UNITY_ACTIVITY], 'Expected a single Unity launcher activity')
    tree = subprocess.check_output([TOOLS / 'aapt.exe', 'dump', 'xmltree', apk, 'AndroidManifest.xml']).decode('utf8', errors='replace')
    web.require('ValleyActivity' not in tree and 'OldValley' not in tree, 'Legacy Android bridge in manifest')
    markers = (
        b'Lgame/milkwa/echovalley/OldValley;', b'Lgame/milkwa/echovalley/ValleyActivity;',
        b'/game/return-to-pier', b'window.valleyBack()', b'window.valleyLeavePier',
    )
    with ZipFile(apk) as package:
        entries = package.namelist()
        disallowed = []
        for name in entries:
            lower = name.lower().rstrip('/')
            if (lower == 'assets/game' or lower.startswith('assets/game/')
                    or re.search(r'/streamingassets/game(?:/|$)', lower)
                    or lower.endswith(('/runtime/valley.js', '/journeymenu.js', '/adventure.html', '/oldvalley.aar'))):
                disallowed.append(name)
        web.require(not disallowed, 'Legacy resources in the Unity APK: ' + ', '.join(disallowed[:10]))
        dex_files = [name for name in entries if re.fullmatch(r'classes\d*\.dex', name)]
        web.require(bool(dex_files), 'Unity APK has no classes.dex')
        for name in dex_files:
            data = package.read(name)
            web.require(not any(marker in data for marker in markers), 'Legacy Android bridge in ' + name)
    certificate = subprocess.check_output(
        ['java', '-jar', TOOLS / 'lib/apksigner.jar', 'verify', '--print-certs', apk]
    ).decode('utf8', errors='replace')
    debug_certificate = bool(re.search(r'^Signer #\d+ certificate DN: .*\bCN=Android Debug\b', certificate, re.MULTILINE))
    return dict(package=PRODUCT_PACKAGE, apkSha256=web.file_digest(apk), version=PRODUCT_VERSION,
                code=PRODUCT_CODE, bytes=Path(apk).stat().st_size, manifestActivity=UNITY_ACTIVITY,
                legacyWebEntries=0, legacyDexBridge=False, signatureVerified=True, debugCertificate=debug_certificate)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--legacy-dev', action='store_true', help='Use legacy development resources and checks')
    parser.add_argument('--before', action='store_true', help='Use the historical legacy reference build')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true', help='Validate inputs and compile in scratch without importing')
    mode.add_argument('--verify-apk', type=Path, help='Verify the APK has only the Unity main-world player')
    args = parser.parse_args()
    if not args.legacy_dev:
        if not args.verify_apk or args.before or args.check:
            parser.error('Use --verify-apk for the main world, or --legacy-dev for the isolated old build.')
        print(json.dumps(verify_apk(args.verify_apk)))
        sys.exit(0)
    game = (ROOT / 'before/game' if args.before else VALLEY.parent / 'game').resolve()
    WORK.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=WORK, prefix='unity-') as tmp:
        working = Path(tmp)
        files = old_files(game)
        if args.verify_apk:
            print(json.dumps(verify_legacy_apk(args.verify_apk, files)))
        elif args.check:
            aar = library(working)
            print(len(files), 'old valley resources checked', web.file_digest(aar))
        else:
            aar = library(working)
            result = stage(game, working, files, aar)
            (WORK / 'unity-report.json').write_text(json.dumps(result, indent=2), encoding='utf8')
            print(json.dumps(result))
