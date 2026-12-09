#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Akshay Rao
# SPDX-License-Identifier: AGPL-3.0-or-later
#
# Print the app store signature of a release archive (base64, safe to paste; the key never leaves this machine).
# Usage: scripts/sign-release.sh <cospend_crossproject-x.y.z.tar.gz>
#
# One-time setup, from https://nextcloudappstore.readthedocs.io/en/latest/developer.html:
#   1. mkdir -p ~/.nextcloud/certificates && cd ~/.nextcloud/certificates
#      openssl req -nodes -newkey rsa:4096 -keyout cospend_crossproject.key -out cospend_crossproject.csr -subj "/CN=cospend_crossproject"
#   2. Submit cospend_crossproject.csr: paste it at https://apps.nextcloud.com/developer/apps/submit, or open a PR on
#      nextcloud/app-certificate-requests adding cospend_crossproject/cospend_crossproject.csr.
#      Save the signed certificate they return as ~/.nextcloud/certificates/cospend_crossproject.crt.
#   3. Register the app at https://apps.nextcloud.com/developer/apps/new?app_id=cospend_crossproject with the
#      certificate and this signature of the app id:
#      echo -n "cospend_crossproject" | openssl dgst -sha512 -sign ~/.nextcloud/certificates/cospend_crossproject.key | openssl base64
# Each release: upload the archive as a GitHub release asset, then give its download URL and this script's output
# at https://apps.nextcloud.com/developer/apps/releases/new.
set -euo pipefail
key="$HOME/.nextcloud/certificates/cospend_crossproject.key"
tarball="${1:-}"
[ -f "$tarball" ] || { echo "!! usage: $0 <release archive>" >&2; exit 1; }
[ -f "$key" ] || { echo "!! no signing key at $key (see the setup steps in this script)" >&2; exit 1; }
top="$(tar -tzf "$tarball" | cut -d/ -f1 | sort -u)"
[ "$top" = cospend_crossproject ] || { echo "!! the archive must hold one top-level folder cospend_crossproject, found: $top" >&2; exit 1; }
openssl dgst -sha512 -sign "$key" "$tarball" | openssl base64
