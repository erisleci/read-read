#!/usr/bin/env bash
set -euo pipefail

# Packages a compiled macOS arm64 read-read binary into:
#   - <out_dir>/read-read.app
#   - <out_dir>/read-read-v<version>-macos-arm64.zip  (used by the auto-updater)
#   - <out_dir>/read-read-v<version>-macos-arm64.dmg  (drag-to-Applications installer)
#   - <out_dir>/SHA256SUMS.txt
#   - <out_dir>/latest.json
#
# Usage: scripts/package-macos.sh <binary_path> <version> <out_dir> [owner/repo]

if [ "$#" -lt 3 ] || [ "$#" -gt 4 ]; then
  echo "usage: $0 <binary_path> <version> <out_dir> [owner/repo]" >&2
  exit 2
fi

BINARY_PATH="$1"
VERSION="${2#v}"
OUT_DIR="$3"
REPO="${4:-erisleci/read-read}"
TAG="v${VERSION}"
SHORT_VERSION="${VERSION%%-*}"
BUNDLE_ID="com.erisleci.read-read"

if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "error: release version '${VERSION}' must be numeric MAJOR.MINOR.PATCH with optional -prerelease (no +build metadata)" >&2
  exit 1
fi

if [ ! -f "$BINARY_PATH" ]; then
  echo "error: binary not found at $BINARY_PATH" >&2
  exit 1
fi

ACTUAL_VER="$("$BINARY_PATH" --version)"
if [ "$ACTUAL_VER" != "read-read ${VERSION}" ]; then
  echo "error: binary reported '${ACTUAL_VER}', expected 'read-read ${VERSION}'" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

APP_DIR="${OUT_DIR}/read-read.app"
rm -rf "$APP_DIR"
mkdir -p "${APP_DIR}/Contents/MacOS" "${APP_DIR}/Contents/Resources"

# 1. Copy executable with +x permissions.
install -m 0755 "$BINARY_PATH" "${APP_DIR}/Contents/MacOS/read-read"

# 2. Generate crisp multi-resolution AppIcon.icns matching assets/icon.svg (Moonrise open book).
ICONSET_DIR="${WORK_DIR}/AppIcon.iconset"
mkdir -p "$ICONSET_DIR"
cat > "${WORK_DIR}/make_icon.swift" <<'SWIFT'
import AppKit
import CoreGraphics
import Foundation

func hexColor(_ hex: UInt32) -> CGColor {
    let r = CGFloat((hex >> 16) & 0xff) / 255.0
    let g = CGFloat((hex >> 8) & 0xff) / 255.0
    let b = CGFloat(hex & 0xff) / 255.0
    return CGColor(colorSpace: CGColorSpaceCreateDeviceRGB(), components: [r, g, b, 1.0])!
}

let outDir = CommandLine.arguments[1]
let specs: [(String, Int)] = [
    ("icon_16x16.png", 16),
    ("icon_16x16@2x.png", 32),
    ("icon_32x32.png", 32),
    ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128),
    ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256),
    ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512),
    ("icon_512x512@2x.png", 1024),
]

let cs = CGColorSpaceCreateDeviceRGB()

for (filename, px) in specs {
    guard let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: px,
        pixelsHigh: px,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    ) else {
        fputs("failed to allocate bitmap\n", stderr)
        exit(1)
    }
    rep.size = NSSize(width: px, height: px)
    NSGraphicsContext.saveGraphicsState()
    guard let nsCtx = NSGraphicsContext(bitmapImageRep: rep) else {
        fputs("failed to create graphics context\n", stderr)
        exit(1)
    }
    NSGraphicsContext.current = nsCtx
    let cg = nsCtx.cgContext
    let scale = CGFloat(px) / 128.0

    // Flip to SVG top-down coordinate space (viewBox 0 0 128 128).
    cg.translateBy(x: 0, y: CGFloat(px))
    cg.scaleBy(x: scale, y: -scale)

    // 1. Rounded sky background (#101b31 -> #22465a).
    let bgRect = CGRect(x: 0, y: 0, width: 128, height: 128)
    let bgPath = CGPath(roundedRect: bgRect, cornerWidth: 29, cornerHeight: 29, transform: nil)
    cg.saveGState()
    cg.addPath(bgPath)
    cg.clip()
    if let sky = CGGradient(colorsSpace: cs, colors: [hexColor(0x101b31), hexColor(0x22465a)] as CFArray, locations: [0.0, 1.0]) {
        cg.drawLinearGradient(sky, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: 128), options: [])
    }

    // 2. Crescent moon (#ffefd0 -> #ffbb74) matching assets/icon.svg.
    // Outer circle centered at (64, 46) radius 26 minus cutout shifted to (78, 36) radius 24.
    cg.saveGState()
    let moonOuter = CGMutablePath()
    moonOuter.addEllipse(in: CGRect(x: 38, y: 20, width: 52, height: 52))
    let moonCut = CGMutablePath()
    moonCut.addRect(bgRect)
    moonCut.addEllipse(in: CGRect(x: 56, y: 12, width: 48, height: 48))
    cg.addPath(moonCut)
    cg.clip(using: .evenOdd)
    cg.addPath(moonOuter)
    cg.clip()
    if let moonGrad = CGGradient(colorsSpace: cs, colors: [hexColor(0xffefd0), hexColor(0xffbb74)] as CFArray, locations: [0.0, 1.0]) {
        cg.drawLinearGradient(moonGrad, start: CGPoint(x: 64, y: 20), end: CGPoint(x: 64, y: 72), options: [])
    }
    cg.restoreGState()

    // 3. Four-point star (#fff1ce): M88 20 q1 10 10 11 -9 1 -10 11 -1 -10 -10 -11 9 -1 10 -11 Z
    let star = CGMutablePath()
    star.move(to: CGPoint(x: 88, y: 20))
    star.addQuadCurve(to: CGPoint(x: 98, y: 31), control: CGPoint(x: 89, y: 30))
    star.addQuadCurve(to: CGPoint(x: 88, y: 42), control: CGPoint(x: 89, y: 32))
    star.addQuadCurve(to: CGPoint(x: 78, y: 31), control: CGPoint(x: 87, y: 32))
    star.addQuadCurve(to: CGPoint(x: 88, y: 20), control: CGPoint(x: 87, y: 30))
    star.closeSubpath()
    cg.setFillColor(hexColor(0xfff1ce))
    cg.addPath(star)
    cg.fillPath()

    // 4. Mint star dot (#c5f7e6) at (29, 39) r=3.5.
    cg.setFillColor(hexColor(0xc5f7e6))
    cg.fillEllipse(in: CGRect(x: 25.5, y: 35.5, width: 7.0, height: 7.0))

    // 5. Book cover silhouette (#18384b): M14 52 Q42 52 64 69 Q86 52 114 52 V90 H14 Z
    let cover = CGMutablePath()
    cover.move(to: CGPoint(x: 14, y: 52))
    cover.addQuadCurve(to: CGPoint(x: 64, y: 69), control: CGPoint(x: 42, y: 52))
    cover.addQuadCurve(to: CGPoint(x: 114, y: 52), control: CGPoint(x: 86, y: 52))
    cover.addLine(to: CGPoint(x: 114, y: 90))
    cover.addLine(to: CGPoint(x: 14, y: 90))
    cover.closeSubpath()
    cg.setFillColor(hexColor(0x18384b))
    cg.addPath(cover)
    cg.fillPath()

    // 6. Left & right open pages (#f7f3df).
    let pages = CGMutablePath()
    pages.move(to: CGPoint(x: 17, y: 58))
    pages.addQuadCurve(to: CGPoint(x: 61, y: 74), control: CGPoint(x: 42, y: 58))
    pages.addLine(to: CGPoint(x: 61, y: 88))
    pages.addQuadCurve(to: CGPoint(x: 17, y: 73), control: CGPoint(x: 42, y: 73))
    pages.closeSubpath()
    pages.move(to: CGPoint(x: 111, y: 58))
    pages.addQuadCurve(to: CGPoint(x: 67, y: 74), control: CGPoint(x: 86, y: 58))
    pages.addLine(to: CGPoint(x: 67, y: 88))
    pages.addQuadCurve(to: CGPoint(x: 111, y: 73), control: CGPoint(x: 86, y: 73))
    pages.closeSubpath()
    cg.setFillColor(hexColor(0xf7f3df))
    cg.addPath(pages)
    cg.fillPath()

    // 7. Teal horizon ribbon (#94d9cd): M17 79 q26 0 47 17 21 -17 47 -17 v11 q-25 0 -47 17 -22 -17 -47 -17 Z
    let ribbon = CGMutablePath()
    ribbon.move(to: CGPoint(x: 17, y: 79))
    ribbon.addQuadCurve(to: CGPoint(x: 64, y: 96), control: CGPoint(x: 43, y: 79))
    ribbon.addQuadCurve(to: CGPoint(x: 111, y: 79), control: CGPoint(x: 85, y: 79))
    ribbon.addLine(to: CGPoint(x: 111, y: 90))
    ribbon.addQuadCurve(to: CGPoint(x: 64, y: 107), control: CGPoint(x: 86, y: 90))
    ribbon.addQuadCurve(to: CGPoint(x: 17, y: 90), control: CGPoint(x: 42, y: 90))
    ribbon.closeSubpath()
    cg.setFillColor(hexColor(0x94d9cd))
    cg.addPath(ribbon)
    cg.fillPath()

    cg.restoreGState()
    NSGraphicsContext.restoreGraphicsState()

    guard let png = rep.representation(using: .png, properties: [:]) else {
        fputs("failed to encode PNG\n", stderr)
        exit(1)
    }
    try png.write(to: URL(fileURLWithPath: outDir).appendingPathComponent(filename))
}
SWIFT
swift "${WORK_DIR}/make_icon.swift" "$ICONSET_DIR"
iconutil -c icns "$ICONSET_DIR" -o "${APP_DIR}/Contents/Resources/AppIcon.icns"

# 3. Write Info.plist with Finder document associations for .epub, .txt, and .md.
cat > "${APP_DIR}/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleDevelopmentRegion</key>
    <string>en</string>
    <key>CFBundleDisplayName</key>
    <string>read-read</string>
    <key>CFBundleExecutable</key>
    <string>read-read</string>
    <key>CFBundleIconFile</key>
    <string>AppIcon</string>
    <key>CFBundleIdentifier</key>
    <string>${BUNDLE_ID}</string>
    <key>CFBundleInfoDictionaryVersion</key>
    <string>6.0</string>
    <key>CFBundleName</key>
    <string>read-read</string>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
    <key>CFBundleShortVersionString</key>
    <string>${SHORT_VERSION}</string>
    <key>CFBundleVersion</key>
    <string>${SHORT_VERSION}</string>
    <key>ReadReadVersion</key>
    <string>${VERSION}</string>
    <key>LSApplicationCategoryType</key>
    <string>public.app-category.education</string>
    <key>LSMinimumSystemVersion</key>
    <string>15.0</string>
    <key>NSHighResolutionCapable</key>
    <true/>
    <key>NSSupportsAutomaticGraphicsSwitching</key>
    <true/>
    <key>CFBundleDocumentTypes</key>
    <array>
        <dict>
            <key>CFBundleTypeName</key>
            <string>EPUB Publication</string>
            <key>CFBundleTypeRole</key>
            <string>Viewer</string>
            <key>LSHandlerRank</key>
            <string>Alternate</string>
            <key>LSItemContentTypes</key>
            <array>
                <string>org.idpf.epub-container</string>
            </array>
            <key>CFBundleTypeExtensions</key>
            <array>
                <string>epub</string>
            </array>
        </dict>
        <dict>
            <key>CFBundleTypeName</key>
            <string>Plain Text Document</string>
            <key>CFBundleTypeRole</key>
            <string>Viewer</string>
            <key>LSHandlerRank</key>
            <string>Alternate</string>
            <key>LSItemContentTypes</key>
            <array>
                <string>public.plain-text</string>
            </array>
            <key>CFBundleTypeExtensions</key>
            <array>
                <string>txt</string>
            </array>
        </dict>
        <dict>
            <key>CFBundleTypeName</key>
            <string>Markdown Document</string>
            <key>CFBundleTypeRole</key>
            <string>Viewer</string>
            <key>LSHandlerRank</key>
            <string>Alternate</string>
            <key>LSItemContentTypes</key>
            <array>
                <string>net.daringfireball.markdown</string>
            </array>
            <key>CFBundleTypeExtensions</key>
            <array>
                <string>md</string>
                <string>markdown</string>
            </array>
        </dict>
    </array>
</dict>
</plist>
EOF
plutil -lint "${APP_DIR}/Contents/Info.plist"

# 4. Ad-hoc sign the bundle so Apple Silicon macOS accepts the signature cleanly.
codesign --force --deep --sign - "$APP_DIR"
codesign --verify --deep --strict "$APP_DIR"

# 5. Create clean auto-updater .zip (no __MACOSX resource clutter) preserving permissions and signature.
ZIP_NAME="read-read-${TAG}-macos-arm64.zip"
ZIP_PATH="${OUT_DIR}/${ZIP_NAME}"
rm -f "$ZIP_PATH"
ditto -c -k --norsrc --keepParent "$APP_DIR" "$ZIP_PATH"

# 6. Create drag-to-Applications .dmg.
DMG_NAME="read-read-${TAG}-macos-arm64.dmg"
DMG_PATH="${OUT_DIR}/${DMG_NAME}"
rm -f "$DMG_PATH"
DMG_STAGE="${WORK_DIR}/dmg"
mkdir -p "$DMG_STAGE"
ditto "$APP_DIR" "${DMG_STAGE}/read-read.app"
ln -s /Applications "${DMG_STAGE}/Applications"
hdiutil create -volname "read-read ${VERSION}" -srcfolder "$DMG_STAGE" -ov -format UDZO "$DMG_PATH"

# 7. Write SHA256SUMS.txt and latest.json manifest.
(
  cd "$OUT_DIR"
  shasum -a 256 "$ZIP_NAME" "$DMG_NAME" > SHA256SUMS.txt
)

ZIP_SHA256="$(shasum -a 256 "$ZIP_PATH" | awk '{print $1}')"
ZIP_SIZE="$(stat -f%z "$ZIP_PATH")"
PUBLISHED_AT="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

python3 - "$OUT_DIR/latest.json" "$VERSION" "$TAG" "$PUBLISHED_AT" "$REPO" "$ZIP_NAME" "$ZIP_SHA256" "$ZIP_SIZE" <<'PY'
import json, pathlib, sys
out_path, version, tag, published_at, repo, zip_name, zip_sha256, zip_size = sys.argv[1:]
manifest = {
    "version": version,
    "tag": tag,
    "published_at": published_at,
    "release_notes_url": f"https://github.com/{repo}/releases/tag/{tag}",
    "checksums_url": f"https://github.com/{repo}/releases/download/{tag}/SHA256SUMS.txt",
    "assets": {
        "macos-arm64": {
            "filename": zip_name,
            "url": f"https://github.com/{repo}/releases/download/{tag}/{zip_name}",
            "sha256": zip_sha256,
            "size": int(zip_size),
        }
    },
}
pathlib.Path(out_path).write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
PY

echo "Packaged macOS release artifacts in ${OUT_DIR}:"
echo "  - ${APP_DIR}"
echo "  - ${ZIP_PATH} (${ZIP_SIZE} bytes, sha256=${ZIP_SHA256})"
echo "  - ${DMG_PATH}"
echo "  - ${OUT_DIR}/SHA256SUMS.txt"
echo "  - ${OUT_DIR}/latest.json"
