#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${DEVELOPER_DIR:-}" && -d /Applications/Xcode.app/Contents/Developer ]]; then
  export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
project='build/Stream Switch/Stream Switch.xcodeproj'
if [[ ! -d "$project" ]]; then
  bash scripts/package-safari.sh
fi
xcrun swift scripts/generate-icons.swift
xcodebuild -project "$project" -scheme 'Stream Switch' -configuration Debug \
  -derivedDataPath build/DerivedData CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= build
