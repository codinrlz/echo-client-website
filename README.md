# Echo Client: website and public builds

The [Echo Client homepage](https://codinrlz.github.io/echo-client-website/) is the public download and setup hub. The website discovers versioned packages from this repository, so there is no version number or download button to edit for each build.

## Publish an update

Choose an archive that is ready to be public. Check the archive first: keep source and required assets, but exclude credentials, local configuration, account data, and logs.

**One upload, no terminal:** [Upload a build to downloads/](https://github.com/codinrlz/echo-client-website/upload/main/downloads), then commit to `main` or open and merge a pull request. GitHub keeps the versioned archive and commit; after Pages deploys, the same homepage automatically offers the highest version. Do not overwrite an existing version: use a new version number. Keep the bundled README current.

Use one of these names (use the real version in place of `0.9.0`):
- `EchoClient-v0.9.0-python.zip`
- `EchoClient-v0.9.0-macos-setup.zip`
- `EchoClient-v0.9.0-macos.dmg`

**For release notes, or files too large for browser uploads:** [Publish a GitHub Release](https://github.com/codinrlz/echo-client-website/releases/new) with a version tag such as `v0.9.0`, attach the correctly named artifact, and add the notes. The site also picks these up. **For the installed launcher’s updater**, publish a regular release marked Latest (not a draft or prerelease), and attach the root-level payload named exactly `EchoClient-v0.9.0.zip` with the real version. GitHub adds the checksum. The homepage recognizes the same asset, so no duplicate ZIP is needed. Draft releases, bare tags, GitHub's generated source-code archives, and differently named files are ignored. Both stable and prerelease GitHub entries can be intentionally published using a numeric tag. A commit or release updates the repository; no private chat ZIP is fetched or published automatically.

This changes the website's download links, not the updater inside the installed Mac app. Users without JavaScript or a working GitHub API connection can use the permanent Latest stable release link. The v0.8.1 ZIP and its instructions are retained as clearly labeled archives.

## Test the feed locally

Run `node --test tests/release-feed.test.mjs`.
