# Publish the PiMost user guide with GitHub Pages

The ready-to-publish site is `docs/index.html` on branch `codex/pimost-user-guide`. It is a standalone HTML guide with its images embedded, so the published guide has no external asset paths or build dependencies. `docs/.nojekyll` tells GitHub to serve these static files directly.

## Enable the site once

1. Open [MOST Explorer → Settings → Pages](https://github.com/rhysmorgan134/most-explorer/settings/pages). You need repository admin or maintainer permissions.
2. Under **Build and deployment → Source**, select **Deploy from a branch**.
3. Select branch **codex/pimost-user-guide**.
4. Select folder **/docs**, then press **Save**.
5. Open the repository's **Actions** tab and wait for **pages build and deployment** to complete successfully. No Pi/self-hosted runner is required.
6. Return to Settings → Pages and use **Visit site**. The expected URL is [https://rhysmorgan134.github.io/most-explorer/](https://rhysmorgan134.github.io/most-explorer/).

Do not choose **GitHub Actions** as the Source for this setup; the site uses GitHub's built-in branch publishing. An ordinary push to the selected branch republishes changes in `/docs` automatically. A new app release or release tag is not needed.

## Edit the guide later

- Text: `docs/pimost-user-guide/README.md`.
- Images: `docs/pimost-user-guide/assets/`.
- HTML styling and vector connector/polarity diagram: `scripts/build-pimost-guide.py`.
- Published output: `docs/index.html`.

After editing, run from the repository root:

```sh
python3 scripts/build-pimost-guide.py
```

Review `docs/index.html` in a browser, then commit and push the source, changed assets and regenerated HTML to `codex/pimost-user-guide`. The builder needs only Python's standard library. There is no Node install, application build, API key or additional runner to configure.

## If the site does not appear

- Confirm the publishing branch and folder are exactly `codex/pimost-user-guide` and `/docs`.
- Check that `docs/index.html` is present on that branch.
- Inspect the **pages build and deployment** run for a build/deployment error.
- Use the URL displayed by Settings → Pages; allow the first deployment to finish and refresh after updates.

GitHub's reference: [Configure a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
