#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Build and copy the app into a local Nextcloud container, then enable it.
# Usage: scripts/install-dev.sh [container]   (default: nextcloud-dev-nextcloud-1)
set -euo pipefail
cd "$(dirname "$0")/.."
container=${1:-nextcloud-dev-nextcloud-1}
target=/var/www/html/custom_apps/cospend_crossproject

rm -rf js css  # the build writes into the app root and never cleans old chunks
npm run build >/dev/null 2>&1
docker exec "$container" rm -rf "$target"
docker exec "$container" mkdir -p "$target"
tar -c appinfo lib js css | docker exec -i "$container" tar -x -C "$target"
docker exec "$container" chown -R www-data:www-data "$target"
docker exec -u www-data "$container" php occ app:enable cospend_crossproject
