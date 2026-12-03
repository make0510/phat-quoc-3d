#!/bin/zsh
set -e
cd -- "${0:A:h}"
# Use the existing Codex runtime only when Node is not installed on this Mac.
if ! command -v node >/dev/null 2>&1; then
  PHATQUOC_RUNTIME="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies"
  if [[ -x "$PHATQUOC_RUNTIME/node/bin/node" ]]; then
    export PATH="$PHATQUOC_RUNTIME/node/bin:$PHATQUOC_RUNTIME/bin/fallback:$PATH"
  else
    print 'Cần cài Node.js 22.12+ hoặc 24 LTS, rồi chạy lại.'
    read '?Nhấn Enter để đóng…'
    exit 1
  fi
fi
if [[ ! -d node_modules ]]; then
  if command -v pnpm >/dev/null 2>&1; then
    pnpm install --frozen-lockfile
  elif command -v npm >/dev/null 2>&1; then
    npm install
  else
    print 'Cần npm hoặc pnpm để cài thư viện. Xem README.md.'
    exit 1
  fi
fi
print 'Mở http://localhost:5173 trên trình duyệt. Ctrl+C để dừng.'
exec node --import tsx scripts/dev.ts
