# Contributing

You need [Bun](https://bun.sh).

```bash
bun install
bun run dev       # Playground at /, components at /react, /svelte and /astro
bun run check     # Types, lint, formatting and tests
bun run format    # Fix formatting
bun run build     # Build dist/
```

The playground downloads its artwork while it runs. Add `?pace=1.2` to its URL to slow every move down.

## Releasing

Pushing a version tag runs the [Release workflow](.github/workflows/release.yml), which stages the package on npm. It is public only after a maintainer approves it with 2FA.

1. Bump the version and merge it to `main` in a pull request:

   ```bash
   npm version <patch|minor|major> --no-git-tag-version
   ```

2. Tag the merged commit:

   ```bash
   git switch main && git pull
   git tag v<version>
   git push origin v<version>
   ```

3. When the workflow finishes, approve the version in the Staged Packages tab on npmjs.com, or with npm 11.15.0 or later:

   ```bash
   npm stage list @draguta/keepcase
   npm stage approve <stage-id>
   ```

Prerelease versions such as `1.0.0-beta.1` fail, because the workflow does not pass the `--tag` npm needs for them.

The package needs a trusted publisher on npmjs.com before the first release this way. [Pull request #8](https://github.com/vasiledraguta/keepcase/pull/8) lists the settings.
