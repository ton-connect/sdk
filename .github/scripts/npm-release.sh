#!/usr/bin/env bash
# Publishes every package whose package.json version is not yet the npm `latest`.
# Each step is skipped when already done, so a failed run is finished by running it again.
set -euo pipefail

PACKAGES=(protocol isomorphic-fetch isomorphic-eventsource sdk ui ui-react)
TARBALLS="${RUNNER_TEMP:-/tmp}/tarballs"
WAIT_SECONDS="${WAIT_SECONDS:-1200}"
mkdir -p "$TARBALLS"

field() { node -p "require('./packages/$1/package.json').$2"; }
tarball_url() { local name=$1 version=$2; echo "https://registry.npmjs.org/$name/-/${name#*/}-$version.tgz"; }

release=()
for dir in "${PACKAGES[@]}"; do
    name=$(field "$dir" name)
    version=$(field "$dir" version)
    if [[ "$version" == *-* ]]; then
        echo "::error::$name: prerelease $version would become latest, publish it by hand under its own tag"
        exit 1
    fi
    if ! latest=$(npm view "$name" dist-tags.latest 2>"$TARBALLS/npm-view.err"); then
        grep -q E404 "$TARBALLS/npm-view.err" || { cat "$TARBALLS/npm-view.err"; exit 1; }
        latest=""
    fi
    if [[ "$latest" == "$version" ]]; then
        continue
    fi
    if [[ -n "$latest" && "$(printf '%s\n%s\n' "$latest" "$version" | sort -V | tail -1)" != "$version" ]]; then
        echo "::error::$name: package.json has $version, older than latest $latest"
        exit 1
    fi
    release+=("$dir")
done

if [[ ${#release[@]} -eq 0 ]]; then
    echo "Every package is already latest on npm, nothing to release."
    exit 0
fi

for dir in "${release[@]}"; do
    name=$(field "$dir" name)
    version=$(field "$dir" version)
    tag="$name@$version"
    if npm view "$name@$version" version >/dev/null 2>&1; then
        echo "$name@$version is already published"
        if ! git ls-remote --exit-code --tags origin "refs/tags/$tag" >/dev/null; then
            echo "::warning::$tag was published by an earlier run but has no git tag, tag its commit by hand"
        fi
        continue
    fi

    echo "::group::publish $name@$version under next"
    # pnpm pack turns workspace:* into exact versions; npm publish then authenticates through OIDC.
    tgz=$(cd "packages/$dir" && pnpm pack --pack-destination "$TARBALLS" | tail -1)
    npm publish "$tgz" --tag next --access public --provenance
    echo "::endgroup::"
    git tag -a "$tag" -m "$tag"
    git push origin "refs/tags/$tag"
done

# The packument lists a new version minutes before its tarball and the CDN copies answer;
# moving latest earlier breaks every dApp that loads @latest.
deadline=$((SECONDS + WAIT_SECONDS))
for dir in "${release[@]}"; do
    name=$(field "$dir" name)
    version=$(field "$dir" version)
    url=$(tarball_url "$name" "$version")
    until [[ "$(curl -s -o /dev/null -w '%{http_code}' "$url")" == 200 ]]; do
        (( SECONDS < deadline )) || { echo "::error::$url is not served yet, latest was not moved"; exit 1; }
        sleep 15
    done
    echo "$url is served"

    if [[ "$dir" == ui ]]; then
        cdn="https://cdn.jsdelivr.net/npm/$name@$version/dist/tonconnect-ui.min.js"
        until [[ "$(curl -sf -r 0-199 "$cdn" || true)" == '!function'* ]]; do
            (( SECONDS < deadline )) || { echo "::error::$cdn is not served yet, latest was not moved"; exit 1; }
            curl -s "https://purge.jsdelivr.net/npm/$name@$version/dist/tonconnect-ui.min.js" >/dev/null || true
            sleep 15
        done
        echo "$cdn is served"
    fi
done

for dir in "${release[@]}"; do
    name=$(field "$dir" name)
    version=$(field "$dir" version)
    npm dist-tag add "$name@$version" latest
done

for dir in "${release[@]}"; do
    name=$(field "$dir" name)
    echo "$name: $(npm view "$name" dist-tags --json | tr -d '\n ')"
done
