// Maintainer command. Run only from a trusted checkout and never with admin overrides.
import { execFileSync } from "node:child_process"
import { strict as assert } from "node:assert"
import { parseArgs } from "node:util"

const { values } = parseArgs({
  options: { pr: { type: "string" }, merge: { type: "boolean", default: false } },
})
assert.match(values.pr ?? "", /^[1-9][0-9]*$/, "Informe --pr N")
const repo = "dinhogehm/opencode-plugins"
const run = (command, ...args) =>
  execFileSync(command, args, { encoding: "utf8" }).trim()
const github = (...args) => JSON.parse(run("gh", ...args))
const api = path => github("api", "repos/" + repo + "/" + path)
const git = (...args) => run("git", ...args)

assert.equal(git("status", "--porcelain"), "", "Há mudanças locais")
assert.equal(run("gh", "repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"), repo)
const head = git("rev-parse", "HEAD")
const pr = github("pr", "view", values.pr, "--repo", repo, "--json",
  "state,isDraft,baseRefName,baseRefOid,headRefOid,mergeStateStatus,reviewDecision,statusCheckRollup")
assert.equal(pr.state, "OPEN")
assert.equal(pr.isDraft, false)
assert.equal(pr.baseRefName, "main")
assert.equal(pr.headRefOid, head, "O checkout precisa corresponder ao commit do PR")
assert.equal(pr.mergeStateStatus, "CLEAN", "Resolva os bloqueios do GitHub")
assert.ok(["", "APPROVED"].includes(pr.reviewDecision), "Revisão pendente")
assert.ok(pr.statusCheckRollup.length, "Nenhuma verificação encontrada")
for (const check of pr.statusCheckRollup) {
  assert.equal(check.conclusion ?? check.state, "SUCCESS", "Verificação pendente ou sem sucesso")
}

// A successful check name alone is insufficient. Match the GitHub Actions run
// to this repository, event, commit and the PR's current checks.
const runs = api("actions/runs?event=pull_request&head_sha=" + head + "&per_page=100")
const verified = runs.workflow_runs.some(r =>
  r.head_repository?.full_name === repo && r.head_sha === head &&
  r.event === "pull_request" && r.status === "completed" && r.conclusion === "success" &&
  r.path.startsWith(".github/workflows/") &&
  pr.statusCheckRollup.some(c => c.detailsUrl?.startsWith(r.html_url + "/job/")))
assert.ok(verified, "O commit não tem um fluxo de CI confirmado para este PR")
assert.equal(api("commits/main").sha, pr.baseRefOid, "A branch principal mudou")
git("diff", "--check", pr.baseRefOid + "..." + head)
console.log("PR #" + values.pr + " verificado em " + head)
if (values.merge) {
  execFileSync("gh", ["pr", "merge", values.pr, "--repo", repo, "--squash",
    "--match-head-commit", head], { stdio: "inherit" })
}
