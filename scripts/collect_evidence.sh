#!/usr/bin/env bash
# =====================================================================
# AudioSin evidence collector
# ---------------------------------------------------------------------
# Runs the automated tests and checks, gathers the evidence you have
# already collected, and writes ONE report:
#
#     evidence/EVIDENCE_REPORT.md      <- upload this file to Copilot
#
# Usage (from anywhere inside the repository):
#     bash scripts/collect_evidence.sh                # everything
#     bash scripts/collect_evidence.sh --skip-tests   # do not re-run test suites
#     bash scripts/collect_evidence.sh --skip-scans   # no npm/pip audit, gitleaks
#
# Optional: `export TOKEN` (an admin JWT) first to also run the 50 MB
# upload check (SR-04.2).
#
# The report contains counts and test summaries only. Passwords, JWTs,
# database URLs and .env contents are never written to it.
# Full logs stay in evidence/ for your own reference.
# =====================================================================
set -u -o pipefail

RUN_TESTS=1; RUN_SCANS=1
for a in "$@"; do
  case "$a" in
    --skip-tests) RUN_TESTS=0 ;;
    --skip-scans) RUN_SCANS=0 ;;
    -h|--help) sed -n '2,22p' "$0"; exit 0 ;;
    *) echo "Unknown option: $a"; exit 2 ;;
  esac
done

ROOT=$(git rev-parse --show-toplevel 2>/dev/null || (cd "$(dirname "$0")/.." && pwd))
BACK="$ROOT/backend"; FRONT="$ROOT/frontend"; EV="$ROOT/evidence"
REPORT="$EV/EVIDENCE_REPORT.md"; PY="$BACK/ai/venv/bin/python"
API="${AUDIOSIN_API:-http://localhost:5000}"
mkdir -p "$EV"
[ -x "$PY" ] || PY=python3

IDS=(); STATUS=(); NOTES=()
record() { IDS+=("$1"); STATUS+=("$2"); NOTES+=("$3"); printf '  %-9s %-8s %s\n' "$1" "$2" "$3"; }
redact() {
  sed -E -e 's#(postgres(ql)?://)[^[:space:]"]+#\1***#g' \
         -e 's#eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}#***JWT***#g' \
         -e 's#((password|PASSWORD|secret|SECRET|JWT_SECRET)[^=:[:space:]]*[=:][[:space:]]*)[^[:space:],}]+#\1***#g'
}
section() { echo; echo "== $1"; }
http() { curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$@" 2>/dev/null || echo 000; }

{
echo "# AudioSin evidence report"
echo
echo "Generated: $(date -u '+%Y-%m-%d %H:%M UTC')  "
echo "Options: tests=$RUN_TESTS scans=$RUN_SCANS"
} > "$REPORT.body"
add() { echo "$@" >> "$REPORT.body"; }
addfile() { echo '```' >> "$REPORT.body"; redact < "$1" | head -n "${2:-200}" >> "$REPORT.body"; echo '```' >> "$REPORT.body"; }

# ---------------------------------------------------------------- 1
section "1. Environment"
ENVF="$EV/environment_auto.txt"
{
  echo "commit: $(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null) ($(git -C "$ROOT" branch --show-current 2>/dev/null))"
  echo "uncommitted files: $(git -C "$ROOT" status --porcelain 2>/dev/null | wc -l)"
  echo "os: $(uname -srm)"
  echo "cpu: $(grep -m1 'model name' /proc/cpuinfo 2>/dev/null | cut -d: -f2 | xargs) x$(nproc)"
  echo "memory: $(free -h 2>/dev/null | awk '/Mem:/{print $2}')"
  echo "node: $(node -v 2>/dev/null)  npm: $(npm -v 2>/dev/null)"
  echo "python (analysis): $("$PY" --version 2>&1)"
  echo "ffmpeg: $(ffmpeg -version 2>/dev/null | head -1 | cut -d' ' -f1-3)"
  echo "torch/torchvggish: $("$PY" -c 'import torch, torchvggish; print("installed, torch", torch.__version__)' 2>/dev/null || echo 'NOT installed')"
  echo "essentia: $("$PY" -c 'import essentia; print("installed", essentia.__version__)' 2>/dev/null || echo 'NOT installed (NumPy fallback will be used)')"
  echo "AUDIOSIN_ANALYSIS_MOCK in shell: ${AUDIOSIN_ANALYSIS_MOCK:-not set}"
  echo "AUDIOSIN_ANALYSIS_MOCK in backend/.env: $(grep -q '^AUDIOSIN_ANALYSIS_MOCK=1' "$BACK/.env" 2>/dev/null && echo 'SET (must be removed for the evaluation)' || echo 'not set')"
  echo "AUDIOSIN_DISABLE_ESSENTIA: ${AUDIOSIN_DISABLE_ESSENTIA:-not set}"
} > "$ENVF"
cat "$ENVF"
add; add "## 1. Environment"; addfile "$ENVF"
[ -f "$EV/environment.txt" ] && { add "Your environment.txt:"; addfile "$EV/environment.txt" 40; }
if [ -n "${AUDIOSIN_ANALYSIS_MOCK:-}" ] || grep -q '^AUDIOSIN_ANALYSIS_MOCK=1' "$BACK/.env" 2>/dev/null; then
  record ENV-MOCK FAIL "Mock embedding is enabled; unset it before the evaluation"
else record ENV-MOCK PASS "Mock embedding not enabled"; fi
if "$PY" -c 'import torch, torchvggish' 2>/dev/null; then record ENV-VGG PASS "torch + torchvggish installed"; else record ENV-VGG FAIL "torchvggish not importable from $PY"; fi

# ---------------------------------------------------------------- 2
section "2. Backend status"
HEALTH=$(http "$API/health")
add; add "## 2. Backend"; add; add "Health ($API/health): HTTP $HEALTH"
if [ "$HEALTH" = "200" ]; then record BACKEND PASS "Backend reachable at $API"
else record BACKEND "NOT RUN" "Backend not running: HTTP-based checks and e2e skipped (start: cd backend && npm run dev)"; fi

# ---------------------------------------------------------------- 3
section "3. Database state"
DBJSON=$(cd "$BACK" && timeout 60 node scripts/evidenceDb.js 2>/dev/null | tail -1)
add; add "## 3. Database state (counts only)"; add '```json'; echo "${DBJSON:-{\"ok\":false,\"error\":\"script failed\"}}" | redact >> "$REPORT.body"; add '```'
DBV=$(DB="$DBJSON" node -e '
  let d={}; try{d=JSON.parse(process.env.DB||"{}")}catch{}
  if(!d.ok){console.log("ERR|"+(d.error||"no output"));process.exit()}
  const m=d.embeddingModels||{}, mock=Object.keys(m).filter(k=>k!=="VGGISH_TORCHVGGISH");
  const b=Object.keys(d.descriptorBackends||{}).filter(k=>k!=="null");
  console.log(["OK",d.assets,mock.join(","),d.duplicateGroups,b.join(","),d.taggedAssets,d.contextTags].join("|"))' 2>/dev/null)
IFS='|' read -r DBOK NASSETS MOCKM DUPS BACKS NTAG NCTX <<< "$DBV"
if [ "$DBOK" = "OK" ]; then
  record DB PASS "$NASSETS assets, $NTAG tagged, $NCTX vocabulary tags"
  if [ "$NASSETS" = "0" ]; then record EMB-REAL INFO "No assets yet"
  elif [ -z "$MOCKM" ]; then record EMB-REAL PASS "All embeddings are VGGISH_TORCHVGGISH"
  else record EMB-REAL FAIL "Non-VGGish embeddings found ($MOCKM); delete those assets before the evaluation"; fi
  [ "$DUPS" = "0" ] && record DUPLICATES PASS "No exact duplicates" || record DUPLICATES WARN "$DUPS duplicate groups (npm run assets:hashes)"
  case "$BACKS" in *,*) record DESC-BACKEND WARN "Mixed descriptor backends: $BACKS (re-run analysis:backfill -- --all)";;
    "") record DESC-BACKEND INFO "No descriptors yet";; *) record DESC-BACKEND PASS "Descriptor backend: $BACKS";; esac
  [ "$NCTX" = "40" ] && record FR-01.1 PASS "40 vocabulary tags in database" || record FR-01.1 WARN "$NCTX vocabulary tags (expected 40; start the backend once)"
else record DB FAIL "Database query failed: ${DBOK#ERR}"; fi

# ---------------------------------------------------------------- 4
add; add "## 4. Automated test suites"
if [ "$RUN_TESTS" = "1" ]; then
  section "4. Test suites (this takes a few minutes)"
  (cd "$BACK" && timeout 900 npm test) > "$EV/unit.txt" 2>&1
  P=$(grep -oE '(ℹ|#) pass [0-9]+' "$EV/unit.txt" | grep -oE '[0-9]+' | tail -1); F=$(grep -oE '(ℹ|#) fail [0-9]+' "$EV/unit.txt" | grep -oE '[0-9]+' | tail -1)
  if [ -n "$P" ] && [ "${F:-1}" = "0" ]; then record UNIT PASS "$P passed, 0 failed"; else record UNIT FAIL "pass=${P:-?} fail=${F:-?} (see evidence/unit.txt)"; fi
  (cd "$BACK" && timeout 900 npm run test:python) > "$EV/python.txt" 2>&1
  R=$(grep -oE 'Ran [0-9]+ tests' "$EV/python.txt" | tail -1)
  if grep -qE '^OK' "$EV/python.txt"; then record PYTHON PASS "$R, OK $(grep -oE 'skipped=[0-9]+' "$EV/python.txt" | tail -1)"; else record PYTHON FAIL "${R:-no result} (see evidence/python.txt)"; fi
  if [ "$HEALTH" = "200" ]; then
    (cd "$BACK" && timeout 900 npm run test:e2e) > "$EV/e2e.txt" 2>&1
    E=$(grep -oE '[0-9]+/[0-9]+ checks passed' "$EV/e2e.txt" | tail -1)
    if [ -n "$E" ] && [ "${E%%/*}" = "$(echo "$E" | cut -d/ -f2 | cut -d' ' -f1)" ]; then record E2E PASS "$E"
    else record E2E FAIL "${E:-aborted} (see evidence/e2e.txt)"; fi
  else record E2E "NOT RUN" "Backend not running"; fi
else
  section "4. Test suites (re-using existing logs)"
  for f in unit python e2e; do [ -f "$EV/$f.txt" ] || record "${f^^}" "NOT RUN" "evidence/$f.txt missing"; done
  [ -f "$EV/unit.txt" ] && { F=$(grep -oE '(ℹ|#) fail [0-9]+' "$EV/unit.txt" | grep -oE '[0-9]+' | tail -1); P=$(grep -oE '(ℹ|#) pass [0-9]+' "$EV/unit.txt" | grep -oE '[0-9]+' | tail -1); [ "${F:-1}" = "0" ] && record UNIT PASS "$P passed (existing log)" || record UNIT FAIL "pass=${P:-?} fail=${F:-?}"; }
  [ -f "$EV/python.txt" ] && { grep -qE '^OK' "$EV/python.txt" && record PYTHON PASS "$(grep -oE 'Ran [0-9]+ tests' "$EV/python.txt" | tail -1) (existing log)" || record PYTHON FAIL "see python.txt"; }
  [ -f "$EV/e2e.txt" ] && { E=$(grep -oE '[0-9]+/[0-9]+ checks passed' "$EV/e2e.txt" | tail -1); [ -n "$E" ] && [ "${E%%/*}" = "$(echo "$E" | cut -d/ -f2 | cut -d' ' -f1)" ] && record E2E PASS "$E (existing log)" || record E2E FAIL "${E:-aborted}"; }
fi
for f in unit python e2e; do
  [ -f "$EV/$f.txt" ] || continue
  add; add "**$f** – summary and failures:"; add '```'
  grep -E '(ℹ|#) (tests|pass|fail)|^Ran |^OK|^FAILED|checks passed|^FAIL|not ok|Error|aborted|Worker ready|MOCK' "$EV/$f.txt" | redact | head -60 >> "$REPORT.body"
  add '```'
done

# ---------------------------------------------------------------- 5
section "5. HTTP and code checks"
add; add "## 5. HTTP and code checks"
if [ "$HEALTH" = "200" ]; then
  c=$(http "$API/uploads/anything.wav"); [ "$c" = "404" ] && record SR-10.1 PASS "/uploads/<file> -> 404" || record SR-10.1 FAIL "/uploads -> HTTP $c"
  c=$(http "$API/api/assets"); [ "$c" = "401" ] && record SR-02.1 PASS "no token -> 401" || record SR-02.1 FAIL "no token -> HTTP $c"
  body=$(curl -s --max-time 10 -X POST "$API/api/auth/login" -H 'Content-Type: application/json' -d '{bad' -w '|%{http_code}')
  [ "${body##*|}" = "400" ] && echo "$body" | grep -qi 'invalid json' && record SR-06.3 PASS "malformed JSON -> 400 Invalid JSON body" || record SR-06.3 FAIL "malformed JSON -> ${body##*|}: ${body%|*}"
  body=$(curl -s --max-time 10 "$API/api/unknown-route" -w '|%{http_code}')
  [ "${body##*|}" = "404" ] && echo "$body" | grep -q 'Route not found' && record SR-08.3 PASS "unknown route -> JSON 404" || record SR-08.3 FAIL "unknown route -> ${body##*|}"
  H=$(curl -sI --max-time 10 "$API/health" | tr 'A-Z' 'a-z')
  miss=""; for h in content-security-policy x-content-type-options x-frame-options strict-transport-security; do echo "$H" | grep -q "^$h:" || miss="$miss $h"; done
  if [ -z "$miss" ] && ! echo "$H" | grep -q '^x-powered-by:'; then record SR-10.3 PASS "Helmet headers present, no X-Powered-By"; else record SR-10.3 FAIL "missing:$miss $(echo "$H" | grep -q '^x-powered-by:' && echo '(X-Powered-By present)')"; fi
  add; add "Response headers of /health:"; add '```'; echo "$H" | head -25 >> "$REPORT.body"; add '```'
  if [ -n "${TOKEN:-}" ]; then
    BIG=/tmp/audiosin_big.wav
    [ -f "$BIG" ] || ffmpeg -hide_banner -v error -y -f lavfi -i anoisesrc=d=300 -ar 48000 -ac 2 "$BIG"
    c=$(http -H "Authorization: Bearer $TOKEN" -F title=big -F "audio=@$BIG;type=audio/wav" "$API/api/assets/upload")
    [ "$c" = "413" ] && record SR-04.2 PASS "57 MB upload -> 413" || record SR-04.2 FAIL "57 MB upload -> HTTP $c"
  else record SR-04.2 "NOT RUN" "export TOKEN=<admin JWT> to include the 50 MB check"; fi
else
  for id in SR-10.1 SR-02.1 SR-06.3 SR-08.3 SR-10.3 SR-04.2; do record "$id" "NOT RUN" "backend not running"; done
fi
g=$(grep -rnE 'queryRaw|executeRaw' "$BACK/src" 2>/dev/null | wc -l)
[ "$g" = "0" ] && record SR-06.1 PASS "no raw SQL in backend/src" || record SR-06.1 FAIL "$g raw SQL uses in backend/src"
t=$(git -C "$ROOT" ls-files | grep -cE '(^|/)\.env$')
gi=$(cat "$ROOT/.gitignore" "$BACK/.gitignore" 2>/dev/null | grep -cE '^/?\.env$|^\.env\b|^\*\.env|^backend/\.env')
[ "$t" = "0" ] && [ "$gi" -gt 0 ] && record SR-07.1 PASS ".env not tracked and listed in .gitignore" || record SR-07.1 FAIL "tracked .env files: $t; .gitignore entries: $gi"
first=$(grep -m1 -E '^import' "$BACK/src/server.js" 2>/dev/null)
echo "$first" | grep -q 'dotenv/config' && record SR-07.2 PASS "server.js loads dotenv/config first" || record SR-07.2 FAIL "first import: $first"
u=$(grep -l 'prisma' "$BACK"/src/utils/*.js 2>/dev/null | wc -l)
[ "$u" = "0" ] && record QR-04.1 PASS "utilities have no database access" || record QR-04.1 FAIL "$u utility files import prisma"
s=$(cd "$BACK" && node -e 'const s=require("./package.json").scripts||{};console.log(["test","test:python","test:e2e"].filter(k=>!s[k]).join(","))' 2>/dev/null)
[ -z "$s" ] && record QR-04.3 PASS "test, test:python, test:e2e scripts exist" || record QR-04.3 FAIL "missing scripts: $s"
add; add "Git history (QR-04.4):"; add '```'; git -C "$ROOT" log --oneline -20 2>/dev/null >> "$REPORT.body"; add '```'
n=$(git -C "$ROOT" log --oneline 2>/dev/null | wc -l)
[ "$n" -ge 4 ] && record QR-04.4 PASS "$n commits (increments listed in report)" || record QR-04.4 WARN "only $n commits"

# ---------------------------------------------------------------- 6
add; add "## 6. Security scans"
if [ "$RUN_SCANS" = "1" ]; then
  section "6. Security scans"
  for part in backend frontend; do
    dir="$ROOT/$part"; [ -d "$dir" ] || continue
    (cd "$dir" && timeout 300 npm audit --omit=dev --json) > "$EV/npm_audit_$part.json" 2>/dev/null
    sum=$(node -e 'try{const v=require(process.argv[1]).metadata.vulnerabilities;console.log(`critical ${v.critical}, high ${v.high}, moderate ${v.moderate}, low ${v.low}`)}catch{console.log("could not parse")}' "$EV/npm_audit_$part.json")
    case "$sum" in "critical 0, high 0"*) st=PASS;; "could not parse") st=WARN;; *) st=WARN;; esac
    record "AUDIT-${part:0:5}" "$st" "npm audit $part: $sum"
  done
  if [ -x "$BACK/ai/venv/bin/pip-audit" ]; then
    timeout 600 "$BACK/ai/venv/bin/pip-audit" > "$EV/pip_audit.txt" 2>&1; rc=$?
    [ $rc = 0 ] && record PIP-AUDIT PASS "no known vulnerabilities" || record PIP-AUDIT WARN "findings: $(grep -cE '^[a-zA-Z0-9_.-]+ +[0-9]' "$EV/pip_audit.txt") (see evidence/pip_audit.txt)"
    add; add "pip-audit:"; addfile "$EV/pip_audit.txt" 40
  else record PIP-AUDIT "NOT RUN" "install: backend/ai/venv/bin/pip install pip-audit"; fi
  GL=$(command -v gitleaks || ls /tmp/gitleaks 2>/dev/null)
  if [ -n "$GL" ]; then
    "$GL" detect --source "$ROOT" --redact --no-banner -f json -r "$EV/gitleaks.json" > /dev/null 2>&1; rc=$?
    cnt=$(node -e 'try{console.log(require(process.argv[1]).length)}catch{console.log(0)}' "$EV/gitleaks.json")
    [ "$cnt" = "0" ] && record GITLEAKS PASS "no secrets found in history" || record GITLEAKS WARN "$cnt possible secrets (redacted list: evidence/gitleaks.json)"
    node -e 'try{for(const f of require(process.argv[1]).slice(0,20))console.log(`${f.RuleID}  ${f.File}:${f.StartLine}  commit ${String(f.Commit).slice(0,7)}`)}catch{}' "$EV/gitleaks.json" > "$EV/gitleaks_summary.txt"
    [ -s "$EV/gitleaks_summary.txt" ] && { add; add "gitleaks findings (rule, file, line; secrets redacted):"; addfile "$EV/gitleaks_summary.txt" 20; }
  else record GITLEAKS "NOT RUN" "download gitleaks to /tmp/gitleaks (github.com/gitleaks/gitleaks/releases)"; fi
else
  section "6. Security scans (skipped)"
  for part in backend frontend; do [ -f "$EV/npm_audit_$part.json" ] && record "AUDIT-${part:0:5}" INFO "$(node -e 'try{const v=require(process.argv[1]).metadata.vulnerabilities;console.log(`critical ${v.critical}, high ${v.high}, moderate ${v.moderate}, low ${v.low} (existing)`)}catch{console.log("existing file")}' "$EV/npm_audit_$part.json")"; done
fi
if [ -f "$EV/zap_report.html" ]; then
  z=$(grep -oE 'riskcode[^0-9]*[0-9]' "$EV/zap_report.html" | grep -oE '[0-9]$' | sort | uniq -c | tr '\n' ' ')
  record ZAP INFO "zap_report.html found (risk-code counts: ${z:-see report})"
  grep -oE '<h3[^>]*>[^<]+</h3>|class="risk-[a-z]+"[^>]*>[^<]+' "$EV/zap_report.html" | sed -E 's/<[^>]+>//g;s/class="[^"]*"[^>]*>//' | head -30 > "$EV/zap_summary.txt"
  add; add "ZAP report headings:"; addfile "$EV/zap_summary.txt" 30
else record ZAP "NOT RUN" "needs Docker; see Step 6 in the guide"; fi
for f in "$EV"/npm_audit_*.json; do [ -f "$f" ] && { add; add "$(basename "$f") summary:"; add '```'; node -e 'try{const j=require(process.argv[1]);console.log(JSON.stringify(j.metadata.vulnerabilities));for(const [n,v] of Object.entries(j.vulnerabilities||{}).slice(0,15))console.log(`${v.severity.padEnd(9)} ${n}  ${(v.via||[]).map(x=>typeof x==="string"?x:x.title).join("; ").slice(0,90)}`)}catch(e){console.log("not parseable")}' "$f" >> "$REPORT.body"; add '```'; }; done

# ---------------------------------------------------------------- 7
section "7. Evaluation files"
add; add "## 7. Evaluation files"
E="$BACK/evaluation"
CSVJS='const {parseCsvObjects}=await import(process.cwd()+"/src/utils/csv.js");const fs=await import("node:fs");'
if [ -f "$E/queries.json" ]; then
  q=$(node -e 'const q=require(process.argv[1]);console.log(`${q.length} queries (${q.filter(x=>x.assetId).length} library, ${q.filter(x=>x.file).length} file)`)' "$E/queries.json" 2>/dev/null)
  record QUERIES PASS "$q"
else record QUERIES "NOT RUN" "evaluation/queries.json missing (buildQueries.js)"; fi
if [ -f "$E/relevance.csv" ]; then
  r=$(cd "$BACK" && node --input-type=module -e "$CSVJS const r=parseCsvObjects(fs.readFileSync('evaluation/relevance.csv','utf8'));const j=r.filter(x=>x.relevance!=='');const d={0:0,1:0,2:0};j.forEach(x=>d[x.relevance]=(d[x.relevance]||0)+1);console.log(j.length+'/'+r.length+' judged (0: '+d[0]+', 1: '+d[1]+', 2: '+d[2]+')')" 2>/dev/null)
  case "$r" in "") record JUDGED WARN "relevance.csv not readable";; *) a=${r%%/*}; b=${r#*/}; b=${b%% *}; [ "$a" = "$b" ] && record JUDGED PASS "$r" || record JUDGED WARN "$r";; esac
else record JUDGED "NOT RUN" "relevance.csv missing (npm run eval:pool)"; fi
if [ -f "$E/descriptor_labels.csv" ]; then
  l=$(cd "$BACK" && node --input-type=module -e "$CSVJS const r=parseCsvObjects(fs.readFileSync('evaluation/descriptor_labels.csv','utf8'));console.log(r.filter(x=>x.reference_bpm!=='').length+' BPM labels, '+r.filter(x=>x.reference_key!=='').length+' key labels, '+r.filter(x=>/none/i.test(x.reference_bpm+x.reference_key)).length+' none')" 2>/dev/null)
  record LABELS INFO "${l:-not readable}"
else record LABELS "NOT RUN" "descriptor_labels.csv missing (eval:library -- --labels-template)"; fi
nb=$(ls "$E/benchmark_audio" 2>/dev/null | grep -ciE '\.(wav|mp3|flac)$'); record BENCH-AUDIO INFO "${nb:-0} files in evaluation/benchmark_audio"
for f in retrieval_summary.md descriptor_summary.md benchmark.md; do
  if [ -f "$E/results/$f" ]; then record "${f%%.*}" PASS "results/$f ($(date -r "$E/results/$f" '+%Y-%m-%d %H:%M'))"; add; add "### $f"; add; redact < "$E/results/$f" | head -150 >> "$REPORT.body"
  else record "${f%%.*}" "NOT RUN" "results/$f not produced yet"; fi
done
[ -f "$E/results/retrieval_per_query.csv" ] && { add; add "retrieval_per_query.csv:"; addfile "$E/results/retrieval_per_query.csv" 40; }

# ---------------------------------------------------------------- 8
section "8. Manual evidence, walkthrough and screenshots"
add; add "## 8. Manual evidence"
for f in manual.txt walkthrough.txt usability.txt benchmark.txt; do
  [ -f "$EV/$f" ] && { add; add "### $f"; addfile "$EV/$f" 200; }
done
for f in "$EV/manual.txt" "$EV/walkthrough.txt"; do
  [ -f "$f" ] || continue
  while IFS= read -r line; do
    id=$(echo "$line" | grep -oE '^(BR|FR|QR|SR)-[0-9]{2}\.[0-9]+'); st=$(echo "$line" | grep -oE '\b(PASS|FAIL)\b' | head -1)
    [ -n "$id" ] && [ -n "$st" ] && record "$id" "$st" "manual: $(echo "${line#*: }" | redact | cut -c1-90)"
  done < "$f"
done
shots=$(ls "$EV"/screenshots 2>/dev/null | grep -ciE '\.(png|jpe?g)$')
record SCREENSHOTS INFO "${shots:-0} image files in evidence/screenshots (15 needed)"
[ "${shots:-0}" -gt 0 ] && { add; add "Screenshots:"; add '```'; ls "$EV/screenshots" >> "$REPORT.body"; add '```'; }

# ---------------------------------------------------------------- summary
{
  echo "# AudioSin evidence report"
  echo
  echo "Upload this file to Copilot. It contains counts and summaries only; secrets are redacted."
  echo
  echo "## Summary"
  echo
  echo "| Check | Status | Detail |"; echo "|---|---|---|"
  for i in "${!IDS[@]}"; do echo "| ${IDS[$i]} | ${STATUS[$i]} | ${NOTES[$i]//|//} |"; done
  echo
  echo "Totals: PASS $(printf '%s\n' "${STATUS[@]}" | grep -c '^PASS$'), FAIL $(printf '%s\n' "${STATUS[@]}" | grep -c '^FAIL$'), WARN $(printf '%s\n' "${STATUS[@]}" | grep -c '^WARN$'), NOT RUN $(printf '%s\n' "${STATUS[@]}" | grep -c '^NOT RUN$'), INFO $(printf '%s\n' "${STATUS[@]}" | grep -c '^INFO$')"
  echo
  echo "## Still to do"
  echo
  todo=0
  for i in "${!IDS[@]}"; do case "${STATUS[$i]}" in FAIL|"NOT RUN"|WARN) echo "- **${IDS[$i]}** (${STATUS[$i]}): ${NOTES[$i]}"; todo=1;; esac; done
  [ $todo = 0 ] && echo "- Nothing flagged."
  echo "- Browser walkthrough (Step 5): write one line per check into evidence/walkthrough.txt, e.g. \`FR-01.4 PASS: 4th mood chip disabled\`, then re-run this script."
  echo "- Usability notes: evidence/usability.txt (one block per participant)."
  echo
  sed -n '4,$p' "$REPORT.body"
} > "$REPORT"
rm -f "$REPORT.body"
echo
echo "Report written: $REPORT"
echo "Size: $(du -h "$REPORT" | cut -f1). Download it (right-click > Download) and upload it to Copilot."
