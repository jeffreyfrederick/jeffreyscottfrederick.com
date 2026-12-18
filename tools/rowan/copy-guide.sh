#!/usr/bin/env bash
# Copies Rowan's user guide from Rowan's repository (read only) to
# public/rowan/guide/, where the site serves it at /rowan/guide/. Run it again
# whenever the guide changes; it replaces the copy completely.
#
#   tools/rowan/copy-guide.sh <Rowan repository>
#
# The guide is plain HTML with relative links, so it works from any address.
# Its src/ folder (the pages' sources) is not copied.
set -euo pipefail

rowan=${1:?usage: copy-guide.sh <Rowan repository>}
from="$rowan/docs/guide"
to="$(cd "$(dirname "$0")/../.." && pwd)/public/rowan/guide"

[ -f "$from/index.html" ] || { echo "No guide at $from" >&2; exit 1; }
rm -rf "$to"
mkdir -p "$to"
(cd "$from" && tar --exclude=./src -cf - .) | (cd "$to" && tar -xf -)
echo "Copied the guide from $(git -C "$rowan" rev-parse --short HEAD) to $to ($(find "$to" -type f | wc -l) files)"
