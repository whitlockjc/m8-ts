# Releasing m8-ts

1. Update the package and lockfile versions together, write release notes under
   `docs/releases/`, and get Verify passing on the release commit.
2. With release approval, create an annotated tag matching the package version
   and push it to GitHub. For the first release, on the approved commit:

   ```sh
   git tag -a v0.1.0 -m "m8-ts 0.1.0"
   git push origin refs/tags/v0.1.0
   ```

3. Wait for both Node jobs on the tag's Verify run to pass and confirm its
   commit matches the tag. Download the `m8-ts-review` artifact from that run.
   It contains the same npm tarball installed by the Node 22 package test and
   the generated API reference. Keep the tarball intact.
4. Create a draft GitHub pre-release using the existing tag and the tested
   tarball. In the command below, supply the downloaded tarball's path.

   ```sh
   gh release create v0.1.0 /path/to/m8-ts-0.1.0.tgz \
     --verify-tag --draft --prerelease --title "m8-ts 0.1.0" \
     --notes-file docs/releases/0.1.0.md
   ```

   Confirm the draft has the npm tarball as a release asset alongside GitHub's
   source archives. After publication, smoke-test installing the public asset
   URL in a fresh Node project.
5. npm publication is a separate operation. Check name availability and sign in
   to the publishing account. Confirm access with `npm whoami`. Once publication
   is separately approved, run `npm publish /path/to/m8-ts-0.1.0.tgz --access public`
   with the tested tarball. Verify `npm install m8-ts@0.1.0` in a fresh project.
   CI currently uploads verification artifacts only. See
   [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for
   configuring later releases without a long-lived token.

Use the pinned m8-lib source and compiler versions for all source builds. For a
patch firmware update with unchanged file layouts, keep the existing registry.
Record exact firmware compatibility in m8-lib once device-saved samples establish
it. Check the header, parser routing and byte-for-byte round trips.
