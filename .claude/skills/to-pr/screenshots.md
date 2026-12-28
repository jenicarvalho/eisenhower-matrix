# Before/after screenshots

Step 6 of the `to-pr` skill. It runs after step 5 (everything is committed and reviewed) and before step 7 (push and open the PR).

When the change alters what the user sees, capture the same scene on the base branch (before) and on this branch (after) with the Playwright MCP, publish the images to the orphan `screenshots` branch, and show them side by side in the PR body.

## 1. Decide whether it applies

List the changed files with `git diff --name-only origin/<base>...HEAD`.

- **Applies:** anything that changes rendered output. That covers `src/components/**`, `src/App.tsx`, `src/index.css`, `index.html`, `public/**` and `messages/*.json`, plus data or logic changes with a visible effect (for example, a rule that changes which badge shows).
- **Skip:** test-only changes, tooling, docs, CI, and logic with no visible effect. Note the reason for the report in step 8.
- **When unsure, capture.**

## 2. Plan the scenes

- Choose 1 or 2 scenes from the issue and its parent spec that show the change best. Each scene is captured once before and once after.
- Write each scene as a short list of UI steps, then run the exact same steps on both servers. Drive the UI rather than seeding storage: the base branch may store data in a different shape.
- Use neutral demo data in English, such as "Write quarterly report" or "Book dentist". Never use real names or personal data: the images are public.
- Set dates relative to today, because Overdue depends on the current date.
- **Viewport:** desktop `1280x800`. Add mobile `390x844` only when the change touches layout at small widths.
- **Theme:** the app's default, unless the change is about theme.
- If the feature doesn't exist on the base, "before" is the same screen at the same step without it. That contrast is the point.

## 3. Start both servers

Use Node 24 (`source ~/.nvm/nvm.sh && nvm use 24`). The shell's default Node 22 breaks installs.

- **After:** use the current checkout. Run `pnpm install --frozen-lockfile` first, even if `node_modules` exists, because it may be stale.
- **Before:** `git worktree add --detach "${TMPDIR:-/tmp}/to-pr-before-<id>" origin/<base>`, then `pnpm install --frozen-lockfile` inside it. For a stacked PR, `<base>` is the parent's branch, which is correct.
- Other sessions share this machine, so give each server its own free port:

  ```
  PORT=$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1])')
  pnpm exec vite --port $PORT --strictPort --host 127.0.0.1
  ```

  Run each server in the background, and read its output for the `ready` line. If Vite reports dependencies that "could not be resolved", the install didn't run in that checkout.

## 4. Capture

For each server, run these steps in order, before first:

1. `browser_navigate` to `http://127.0.0.1:<port>/`.
2. Reset the app state, then navigate again:

   ```js
   async () => {
     for (const r of (await navigator.serviceWorker?.getRegistrations()) ?? []) await r.unregister();
     const dbs = await indexedDB.databases();
     await Promise.all(dbs.map(d => new Promise(res => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = () => res(); })));
     localStorage.clear(); sessionStorage.clear();
   }
   ```

3. `browser_resize` to the viewport.
4. Run the scene's steps. Let animations settle with `browser_wait_for` (about 0.5 s), and close toasts or menus the scene doesn't need.
5. `browser_take_screenshot` with `type: "png"`, `scale: "css"`, and `filename: ".playwright-mcp/to-pr-<id>-<before|after>-<scene>-<desktop|mobile>.png"`.
   - The Playwright MCP only writes inside the session's working directory, and it doesn't create folders. Keep this exact flat name inside `.playwright-mcp/`, which already exists after the first navigate.
6. Open the image with Read and check it: it shows the change, has no Vite error overlay, and nothing is clipped. If it fails a check, fix the steps and capture again.

Then clean up:

- `browser_close`.
- Stop both servers by their task ids. Stop only the processes you started.
- `git worktree remove --force "${TMPDIR:-/tmp}/to-pr-before-<id>"`.

## 5. Publish to the orphan `screenshots` branch

The `screenshots` branch shares no history with `main`, so the images never enter the code. Never merge it, and never base a PR on it. The script builds the commit through a temporary index, so the working tree, the current branch and the other worktrees stay untouched. The first run creates the branch.

Put `<branch>` and the image files in literally, without variables, and end the commit message with the attribution trailer from the session's instructions:

```bash
git fetch origin screenshots 2>/dev/null || true
idx=$(mktemp); export GIT_INDEX_FILE=$idx
parent=$(git rev-parse -q --verify refs/remotes/origin/screenshots || true)
if [ -n "$parent" ]; then git read-tree "$parent"; else git read-tree --empty; fi
dir="<branch>"   # e.g. feat/7-some-slug
for f in .playwright-mcp/to-pr-<id>-*.png; do
  name=${f#.playwright-mcp/to-pr-<id>-}
  git update-index --add --cacheinfo "100644,$(git hash-object -w "$f"),$dir/$name"
done
tree=$(git write-tree)
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "screenshots: $dir

<attribution trailer>")
rm -f "$idx"; unset GIT_INDEX_FILE
git push origin "$commit:refs/heads/screenshots" && echo "$commit"
```

- If the push is rejected as non-fast-forward, another session pushed first. Run the whole block again: it rebuilds the commit on top of the new tip.
- **Re-runs:** capturing again after a fix overwrites the same paths in a new commit. Use the new SHA in the URLs.

Each image's URL is `https://raw.githubusercontent.com/<owner>/<repo>/<commit>/<branch>/<name>`. Get `<owner>/<repo>` from `gh repo view --json nameWithOwner`. Pin the URL to the commit SHA, not to `screenshots`, so later pushes never change an open PR's images.

Check each URL with `curl -sfI <url>`: each must return 200. Then delete `.playwright-mcp/to-pr-<id>-*.png`.

## 6. Hand off to the PR

Keep the image URLs for the **Screenshots** section of [pr-description.md](pr-description.md) and for the step 8 report.
