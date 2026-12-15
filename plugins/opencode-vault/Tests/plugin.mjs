import assert from "node:assert/strict"
import vault from "../vault.ts"

const commands = new Map()
const tools = new Map()
const domain = map => ({
  transform(fn) { fn({ add(item) { map.set(item.name, item) } }) }
})
const requests = []
await vault.setup({
  tool: domain(tools), command: domain(commands),
  permission: { async assert(request) { requests.push(request); throw new Error("denied") } },
})
assert.deepEqual([...tools.keys()].sort(), ["vault_get", "vault_list", "vault_run"])
assert.equal(commands.size,0) // /vault belongs to the GUI and TUI only
const context = { agent: "developer", signal: AbortSignal.timeout(5000) }
for (const name of ["vault_get", "vault_run"]) {
  assert.equal(tools.get(name).input.additionalProperties, false)
  await assert.rejects(tools.get(name).execute({name: "SAMPLE", path: "/", agent: "another"},context),/denied/)
  assert.equal(requests.at(-1).agent, "developer")
  assert.equal(requests.at(-1).action, name)
  assert.deepEqual(requests.at(-1).resources, ["SAMPLE"])
}
assert.equal(requests.length, 2)
console.log("OK: comando, ferramentas, identidade do agente e recusa de permissão")
