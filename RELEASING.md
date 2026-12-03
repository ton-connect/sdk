# Releasing

Packages are published to npm by the `npm release` workflow, through npm trusted publishing: the workflow holds no npm token and needs no one-time password.

1. Every PR that changes a package adds a changeset (`pnpm changeset`).
2. To cut a release, run `pnpm changeset version` on a branch from `main`, commit the bumped `package.json` and `CHANGELOG.md` files as `chore: release <version>` and merge that PR.
3. Open Actions, pick `npm release` and press `Run workflow` on `main`, then open the release gate, read the packages the run will publish and approve it with the release passkey. An approval given in Actions is not enough, because the publish job checks that the gate approved the very tarballs it is about to publish and stops otherwise.

The workflow builds and tests `main`, then for every package whose version is not yet `latest` on npm it publishes under the `next` tag, pushes the `<name>@<version>` git tag, waits until npm serves the tarball and jsDelivr serves `tonconnect-ui.min.js`, and only then moves `latest`. A run that fails halfway is finished by running it again: every step that already happened is skipped.

A package that has never been on npm is published by hand the first time, since a trusted publisher can only be set up for an existing package. Prereleases are also published by hand under their own tag, and the workflow refuses them.

Check the result with `npm view @tonconnect/ui dist-tags`.
