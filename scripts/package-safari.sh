#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${DEVELOPER_DIR:-}" && -d /Applications/Xcode.app/Contents/Developer ]]; then
  export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
if xcrun --find safari-web-extension-packager >/dev/null 2>&1; then
  tool=safari-web-extension-packager
elif xcrun --find safari-web-extension-converter >/dev/null 2>&1; then
  tool=safari-web-extension-converter
else
  echo 'Full Xcode is required. Install Xcode, select its developer directory, then rerun npm run package:safari.' >&2
  exit 1
fi
xcrun "$tool" "$PWD/extension" --project-location "$PWD/build" --app-name 'Stream Switch' --bundle-identifier com.streamswitch.safari --swift --macos-only --no-open

# Xcode 27's converter can leave the containing app with a template identifier.
# Keep the parent identifier consistent with the generated extension identifier.
project="$PWD/build/Stream Switch/Stream Switch.xcodeproj/project.xcproj"
if [[ -f "$project" ]]; then
  plutil -replace targets.0.build-settings.PRODUCT_BUNDLE_IDENTIFIER -string com.streamswitch.safari "$project"
fi
