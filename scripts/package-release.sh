#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Akshay Rao
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Build the app archive: cospend_crossproject-<version>.tar.gz with a single top-level directory.
# Usage: scripts/package-release.sh [outdir]   (default: ~/cospend-releases)
#
# Only committed files at HEAD plus a fresh build go in, and only the runtime paths listed below,
# so nothing from the working directory can leak into a public download. The archive is
# reproducible: the same commit and the same build give the same bytes.
set -euo pipefail
cd "$(dirname "$0")/.."
app=cospend_crossproject
outdir="${1:-$HOME/cospend-releases}"
runtime_paths=(appinfo lib img js css LICENSES README.md CHANGELOG.md)

version="$(grep -m1 -oP '(?<=<version>)[^<]+' appinfo/info.xml)"
[ -n "$version" ] || { echo "!! no <version> in appinfo/info.xml" >&2; exit 1; }
if [ -n "$(git status --porcelain)" ]; then
	echo "!! the working tree differs from HEAD; commit first so the archive matches a commit:" >&2
	git status --short >&2
	exit 1
fi

rm -rf js css  # the build writes into the app root and never cleans old chunks
npm run build >/dev/null

stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/all" "$stage/$app"
git archive --format=tar HEAD | tar -x -C "$stage/all"
cp -a js css "$stage/all/"
for p in "${runtime_paths[@]}"; do
	if [ -e "$stage/all/$p" ]; then cp -a "$stage/all/$p" "$stage/$app/"; fi
done
for p in appinfo/info.xml lib/AppInfo/Application.php js css; do
	[ -e "$stage/$app/$p" ] || { echo "!! $p is missing from the archive" >&2; exit 1; }
done

mkdir -p "$outdir"
tarball="$outdir/$app-$version.tar.gz"
tar --sort=name --format=gnu --mtime="$(git show -s --format=%cI HEAD)" \
	--owner=0 --group=0 --numeric-owner -cf - -C "$stage" "$app" | gzip -n -9 > "$tarball"

echo "built  $tarball"
echo "app    $app $version   (commit $(git rev-parse --short HEAD))"
echo "files  $(tar -tzf "$tarball" | grep -vc '/$')   size $(du -h "$tarball" | cut -f1)"
echo "sha256 $(sha256sum "$tarball" | cut -d' ' -f1)"
