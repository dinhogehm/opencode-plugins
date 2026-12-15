import type { Plugin } from "@opencode/plugin"
import { execFile } from "node:child_process"
import { homedir } from "node:os"
import { join } from "node:path"

const binary = join(
  homedir(),
  ".config/opencode/plugins/opencode-vault/keychain",
)
const env = { HOME: homedir(), PATH: "/usr/bin:/bin" }
const schema = (properties: Record<string, { type: string }>) => ({
  type: "object" as const,
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const str = { type: "string" }

function call(
  request: Record<string, string>,
  signal: AbortSignal,
): Promise<string> {
  return new Promise((resolve) => {
    const child = execFile(
      binary,
      ["--bridge"],
      { env, signal, timeout: 180000, maxBuffer: 131072, encoding: "utf8" },
      (error, stdout) =>
        resolve(
          error
            ? "Cofre indisponível, uso negado ou operação interrompida."
            : stdout.trim(),
        ),
    )
    child.stdin?.on("error", () => {})
    child.stdin?.end(JSON.stringify(request))
  })
}

const vault: Plugin.Plugin = {
  id: "opencode-vault",
  async setup(ctx) {
    await ctx.tool.transform((tools) => {
      tools.add({
        name: "vault_list",
        description:
          "Liste os nomes e modos das credenciais autorizadas para este agente. Nunca solicite senhas no chat. Use /vault para gerenciar.",
        input: schema({}),
        async execute(_, context) {
          return {
            content: await call(
              { action: "list", agent: context.agent },
              context.signal,
            ),
          }
        },
      })
      for (const action of ["get", "run"] as const) {
        const name = "vault_" + action
        tools.add({
          name,
          description:
            action === "get"
              ? "Consulta HTTPS GET com credencial de modo GET. Informe name e path iniciado por / sem domínio ou segredo. Requer autorização local."
              : "Solicite o programa fixo de uma credencial de modo run pelo name. Sem comandos, argumentos ou segredos no chat. Requer autorização local.",
          input:
            action === "get"
              ? schema({ name: str, path: str })
              : schema({ name: str }),
          async execute(input, context) {
            const args = input as { name: string; path?: string }
            if (
              typeof args.name !== "string" ||
              (action === "get" && typeof args.path !== "string")
            ) {
              return { content: "Parâmetros inválidos." }
            }
            await ctx.permission.assert({
              sessionID: context.sessionID,
              agent: context.agent,
              action: name,
              resources: [args.name],
              source: {
                type: "tool",
                id: context.id,
                messageID: context.messageID,
              },
            })
            const request: Record<string, string> = {
              action,
              name: args.name,
              agent: context.agent,
            }
            if (action === "get") request.path = args.path!
            return { content: await call(request, context.signal) }
          },
        })
      }
    })
  },
}

export default vault
