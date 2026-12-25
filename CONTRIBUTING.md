# Contributing

## Local Development

You need [Bun](https://bun.sh).

```bash
bun install
bun run dev       # Playground at /, components at /react, /svelte and /astro
bun run check     # Typecheck, Oxlint, Oxfmt check and tests
bun run test      # Tests only
bun run format    # Fix formatting
bun run build     # Build dist/ (ESM, .d.ts and styles.css)
```

The playground downloads its artwork while it runs, so it needs a network connection. Add `?pace=1.2` to its URL to slow every move down.

CI runs the same checks and the build on every pull request.

## Releasing

Releases are published by the [Release workflow](.github/workflows/release.yml) through npm [trusted publishing](https://docs.npmjs.com/trusted-publishers), so there is no `npm publish` step and no npm token. Nothing is public until a maintainer approves it with 2FA.

1. Bump the version, then merge it to `main` in a pull request:

   ```bash
   npm version <patch|minor|major> --no-git-tag-version
   ```

2. Tag the merged commit and push the tag:

   ```bash
   git switch main && git pull
   git tag v<version>
   git push origin v<version>
   ```

3. Wait for the Release workflow to finish. It stops if the tag does not match the version in `package.json` or is not on `main`. Then it runs the checks and the build, and stages the package on npm.

4. Review the staged version and approve it with 2FA, either in the Staged Packages tab on npmjs.com or with npm 11.15.0 or later:

   ```bash
   npm stage list @draguta/keepcase
   npm stage approve <stage-id>
   ```

To see which files a release will contain, run `npm pack --dry-run`.

Prerelease versions such as `1.0.0-beta.1` fail at the stage step, because npm needs an explicit `--tag` for them and the workflow does not pass one.

The package needs a trusted publisher on npmjs.com before the first release this way. [Pull request #8](https://github.com/vasiledraguta/keepcase/pull/8) lists the settings.
