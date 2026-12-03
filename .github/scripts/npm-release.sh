#!/usr/bin/env bash
# `pack DIR` writes the tarballs of every package whose version is not yet the npm `latest`, plus
# their list, into DIR. `publish DIR` publishes them, tags them and moves `latest`.
# Each publish step is skipped when already done, so a failed run is finished by running it again.
set -euo pipefail

PACKAGES=(protocol isomorphic-fetch isomorphic-eventsource sdk ui ui-react)
WAIT_SECONDS="${WAIT_SECONDS:-1200}"
mode=$1
mkdir -p "$2"
out=$(cd "$2" && pwd)
list="$out/release.txt"

stray_entries() { tar -tzf "$1" | grep -v '^package/' || true; }
tagged_commit() { git ls-remote origin "refs/tags/$1^{}" | cut -f1; }
integrity() { node -p '"sha512-"+require("crypto").createHash("sha512").update(require("fs").readFileSync(process.argv[1])).digest("base64")' "$1"; }

field() { node -p 'require(process.argv[1])[process.argv[2]]' "$PWD/packages/$1/package.json" "$2"; }

pack() {
    mkdir -p "$out"
    : >"$list"
    for dir in "${PACKAGES[@]}"; do
        name=$(field "$dir" name)
        version=$(field "$dir" version)
        if [[ "$version" == *-* ]]; then
            echo "::error::$name: prerelease $version would become latest, publish it by hand under its own tag"
            exit 1
        fi
        if ! latest=$(npm view "$name" dist-tags.latest 2>"$out/npm-view.err"); then
            grep -q E404 "$out/npm-view.err" || { cat "$out/npm-view.err"; exit 1; }
            latest=""
        fi
        if [[ "$latest" == "$version" ]]; then
            continue
        fi
        if [[ -n "$latest" && "$(printf '%s\n%s\n' "$latest" "$version" | sort -V | tail -1)" != "$version" ]]; then
            echo "::error::$name: package.json has $version, older than latest $latest"
            exit 1
        fi
        # pnpm pack turns workspace:* into the exact versions the packages are published with.
        tgz=$(cd "packages/$dir" && pnpm pack --pack-destination "$out" | tail -1)
        echo "$dir $name $version $(basename "$tgz")" >>"$list"
    done
    rm -f "$out/npm-view.err"
    if [[ ! -s "$list" ]]; then
        echo "Every package is already latest on npm, nothing to release."
    fi
    cat "$list"
}

publish() {
    if [[ ! -s "$list" ]]; then
        echo "Nothing to release."
        exit 0
    fi

    # The list comes from the job that ran dependency code, so every field is checked before use.
    while read -r dir name version tgz; do
        [[ " ${PACKAGES[*]} " == *" $dir "* && "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] &&
            [[ "$tgz" =~ ^[a-z0-9.-]+\.tgz$ && -f "$out/$tgz" ]] &&
            [[ "$name" == "$(field "$dir" name)" && "$version" == "$(field "$dir" version)" ]] &&
            [[ -z "$(stray_entries "$out/$tgz")" ]] &&
            [[ "$(tar -xOzf "$out/$tgz" package/package.json | node -e 'const j=JSON.parse(require("fs").readFileSync(0));console.log(j.name+"@"+j.version)')" == "$name@$version" ]] || {
            echo "::error::release list entry does not match the repository: $dir $name $version $tgz"
            exit 1
        }
        # A version or tag that already exists must come from this very commit, or latest would
        # move to something this run did not build.
        tagged=$(tagged_commit "$name@$version")
        if [[ -n "$tagged" && "$tagged" != "$(git rev-parse HEAD)" ]]; then
            echo "::error::tag $name@$version already points to $tagged, not to this commit"
            exit 1
        fi
        if npm view "$name@$version" version >/dev/null 2>&1 && [[ -z "$tagged" ]]; then
            echo "::error::$name@$version is on npm without a git tag, so it was not published by this workflow"
            exit 1
        fi
        # latest is about to move to the bytes on npm, so they must be the bytes the gate approved.
        published=$(npm view "$name@$version" dist.integrity 2>/dev/null || true)
        if [[ -n "$published" && "$published" != "$(integrity "$out/$tgz")" ]]; then
            echo "::error::$name@$version is on npm with other bytes than this run built, re-run the failed job of the run that published it"
            exit 1
        fi
    done <"$list"

    # The release gate approves a digest of the tarballs it read from its own copy of the artifact.
    # Publishing only what this copy hashes to keeps the approval about these very bytes.
    digest=$(while read -r dir name version tgz; do
        printf '%s %s %s\n' "$name" "$version" "$(sha256sum "$out/$tgz" | cut -d' ' -f1)"
    done <"$list" | sha256sum | cut -d' ' -f1)
    if ! gh api "repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID/approvals" \
        --jq '.[] | select(.user.login == "tonconnect-release-gate[bot]" and .state == "approved") | .comment' |
        grep -qxF "Approved with the release passkey, attempt $GITHUB_RUN_ATTEMPT, manifest $digest"; then
        echo "::error::the release gate did not approve these tarballs (manifest $digest)"
        exit 1
    fi

    while read -r dir name version tgz; do
        tag="$name@$version"
        if npm view "$name@$version" version >/dev/null 2>&1; then
            echo "$tag is already published from this commit"
            continue
        fi
        npm publish "$out/$tgz" --tag next --access public --provenance --ignore-scripts
        if [[ -z "$(tagged_commit "$tag")" ]]; then
            git tag -a "$tag" -m "$tag"
            git push origin "refs/tags/$tag"
        fi
    done <"$list"

    # The packument lists a new version minutes before its tarball and the CDN copies answer;
    # moving latest earlier breaks every dApp that loads @latest.
    deadline=$((SECONDS + WAIT_SECONDS))
    while read -r dir name version tgz; do
        url="https://registry.npmjs.org/$name/-/${name#*/}-$version.tgz"
        until [[ "$(curl -s -o /dev/null -w '%{http_code}' "$url")" == 200 ]]; do
            (( SECONDS < deadline )) || { echo "::error::$url is not served yet, latest was not moved"; exit 1; }
            sleep 15
        done
        echo "$url is served"
        if [[ "$dir" == ui ]]; then
            cdn="https://cdn.jsdelivr.net/npm/$name@$version/dist/tonconnect-ui.min.js"
            until [[ "$(curl -s -o /dev/null -w '%{http_code} %{size_download}' "$cdn")" =~ ^200\ [0-9]{5,}$ ]]; do
                (( SECONDS < deadline )) || { echo "::error::$cdn is not served yet, latest was not moved"; exit 1; }
                curl -s "https://purge.jsdelivr.net/npm/$name@$version/dist/tonconnect-ui.min.js" >/dev/null || true
                sleep 15
            done
            echo "$cdn is served"
        fi
    done <"$list"

    while read -r dir name version tgz; do
        if [[ "$(npm view "$name@$version" dist.integrity)" != "$(integrity "$out/$tgz")" ]]; then
            echo "::error::$name@$version on npm is not the tarball the gate approved, latest was not moved"
            exit 1
        fi
    done <"$list"

    while read -r dir name version tgz; do
        npm dist-tag add "$name@$version" latest
        echo "$name: $(npm view "$name" dist-tags --json | tr -d '\n ')"
    done <"$list"
}

case "$mode" in
    pack) pack ;;
    publish) publish ;;
    *) echo "usage: $0 pack|publish DIR" >&2; exit 2 ;;
esac
