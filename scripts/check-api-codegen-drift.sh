#!/usr/bin/env bash
set -euo pipefail

generated_paths=(
  "lib/api-client-react/src/generated"
  "lib/api-zod/src/generated"
)

current_generated_status() {
  git status --short --untracked-files=all -- "${generated_paths[@]}"
}

if [[ -n "$(current_generated_status)" ]]; then
  echo "API generated sources must be clean before checking codegen drift." >&2
  echo >&2
  current_generated_status >&2
  exit 1
fi

repo_root="$(git rev-parse --show-toplevel)"
temp_dir="$(mktemp -d "${TMPDIR:-/tmp}/api-codegen-drift.XXXXXX")"
worktree_dir="${temp_dir}/checkout"

cleanup() {
  git worktree remove --force "$worktree_dir" >/dev/null 2>&1 || true
  rm -rf "$temp_dir"
}
trap cleanup EXIT

git worktree add --quiet --detach "$worktree_dir" HEAD
ln -s "$repo_root/node_modules" "$worktree_dir/node_modules"

for package_dir in "$repo_root"/lib/*; do
  if [[ -d "$package_dir/node_modules" ]]; then
    package_path="${package_dir#"$repo_root"/}"
    ln -s "$package_dir/node_modules" "$worktree_dir/$package_path/node_modules"
  fi
done

generated_status() {
  git -C "$worktree_dir" status --short --untracked-files=all -- "${generated_paths[@]}"
}

echo "Regenerating API clients and schemas in a clean worktree..."
(
  cd "$worktree_dir"
  pnpm --filter @workspace/api-spec run codegen
)

if [[ -n "$(generated_status)" ]]; then
  echo >&2
  echo "API generated sources are out of date. Run the codegen command and commit the result:" >&2
  echo "  pnpm --filter @workspace/api-spec run codegen" >&2
  echo >&2
  generated_status >&2
  git -C "$worktree_dir" diff -- "${generated_paths[@]}" >&2
  exit 1
fi

echo "API generated sources are reproducible."
echo "Building library declarations, then typechecking artifacts..."
pnpm run typecheck