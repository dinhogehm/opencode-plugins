import { Plugin } from "@opencode/plugin/tui"
import { createSignal } from "solid-js"
import { execFile } from "node:child_process"
import { homedir } from "node:os"
import { join } from "node:path"
import { randomUUID } from "node:crypto"

const KEY = "Chave de API",
  LOGIN = "Login"
const PRIVATE = "Somente no cofre",
  WEB = "Consulta HTTPS",
  RUN = "Programa local"
type Item = {
  id: string
  kind: string
  name: string
  username: string
  notes: string
  access: string
  agents: string[]
  destination: string
  header: string
  arguments: string
  secret: string
}
type Reply = { error?: string; locked?: boolean; records: Item[] }
function manage(action: string, item?: Item): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error("Não foi possível acessar o cofre."))
    const bin = join(
      homedir(),
      ".config/opencode/plugins/opencode-vault/keychain",
    )
    const proc = execFile(
      bin,
      ["--manage"],
      {
        timeout: 120000,
        maxBuffer: 2097152,
        encoding: "utf8",
        env: { HOME: homedir(), PATH: "/usr/bin:/bin" },
      },
      (err, output) => {
        if (err) return fail()
        try {
          resolve(JSON.parse(output))
        } catch {
          fail()
        }
      },
    )
    proc.stdin?.on("error", fail)
    proc.stdin?.end(JSON.stringify({ action, item }))
  })
}

export default Plugin.define({
  id: "opencode-vault",
  setup(ctx) {
    const dialog = ctx.ui.dialog
    let open = false
    // No editable text buffer is ever rendered for this field.
    function password(title: string): Promise<string | undefined> {
      return new Promise((resolve) => {
        let value = ""
        const [dots, setDots] = createSignal("")
        const update = (next: string) => {
          value = next.slice(0, 12000)
          setDots("•".repeat(Math.min(42, Array.from(value).length)))
        }
        const finish = (answer?: string) => {
          resolve(answer)
          value = ""
          dialog.clear()
        }
        dialog.show(
          () => (
            <box
              paddingX={2}
              paddingY={1}
              gap={1}
              focusable={true}
              focused={true}
              onKeyDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
                if (e.name === "return" || e.name === "enter") finish(value)
                else if (e.name === "escape") finish()
                else if (e.name === "backspace")
                  update(Array.from(value).slice(0, -1).join(""))
                else if (e.ctrl && e.name === "u") update("")
                else if (
                  !e.ctrl &&
                  !e.meta &&
                  !e.super &&
                  e.sequence &&
                  !/[\x00-\x1f\x7f]/.test(e.sequence)
                )
                  update(value + e.sequence)
              }}
              onPaste={(e) => {
                e.preventDefault()
                e.stopPropagation()
                const pasted = new TextDecoder()
                  .decode(e.bytes)
                  .replace(/\r?\n$/, "")
                if (!/[\r\n\0]/.test(pasted)) update(value + pasted)
              }}
            >
              <text>
                <b>{title}</b>
              </text>
              <text fg="#82aeff">{dots() || "Digite ou cole o valor"}</text>
              <text>Enter confirma · Ctrl+U limpa · Esc cancela</text>
            </box>
          ),
          () => {
            value = ""
            resolve(undefined)
          },
        )
      })
    }

    function choose(
      title: string,
      options: [string, string, string?][],
      current?: string,
    ) {
      return dialog.select({
        title,
        current,
        placeholder: "Filtrar…",
        options: options.map(([value, title, description]) => ({
          value,
          title,
          description,
        })),
      })
    }

    async function editor(
      old: Item | undefined,
      kind: string,
    ): Promise<Reply | undefined> {
      const item: Item = old
        ? { ...old, agents: [...old.agents] }
        : {
            id: randomUUID(),
            kind,
            name: "",
            secret: "",
            username: "",
            notes: "",
            access: PRIVATE,
            header: "Bearer",
            destination: "",
            agents: [],
            arguments: "",
          }
      const login = kind === LOGIN
      let current = "name"
      while (true) {
        const options: [string, string, string?][] = [
          [
            "name",
            login ? "Nome do login" : "Nome da variável",
            item.name || "Obrigatório",
          ],
        ]
        if (login)
          options.push([
            "username",
            "Usuário ou e-mail",
            item.username || "Obrigatório",
          ])
        options.push(
          [
            "secret",
            login ? "Senha" : "Chave de API",
            item.secret
              ? "••••••••  novo valor"
              : old
                ? "••••••••  salvo"
                : "Obrigatório",
          ],
          ["notes", "Notas", item.notes ? "Editar" : "Opcional"],
          ["access", "Uso pelos agentes", item.access],
        )
        if (item.access !== PRIVATE) {
          options.push(
            [
              "agents",
              "Agentes",
              item.agents[0] === "*"
                ? "Todos os agentes"
                : item.agents.join(", ") || "Selecionar",
            ],
            [
              "destination",
              item.access === WEB ? "Origem HTTPS" : "Executável",
              item.destination || "Obrigatório",
            ],
          )
          if (item.access === RUN)
            options.push([
              "arguments",
              "Argumentos fixos",
              item.arguments ? "Editar" : "Opcional",
            ])
          else if (!login) options.push(["header", "Autenticação", item.header])
        }
        options.push(["save", "Salvar"], ["back", "Cancelar"])
        if (old) options.push(["delete", "Excluir credencial"])
        const field = await choose(
          "Cofre  /  " +
            (old ? "Editar " : "Adicionar ") +
            (login ? "login" : "chave de API"),
          options,
          current,
        )
        if (!field || field === "back") return
        current = field
        if (field === "secret") {
          const v = await password(login ? "Senha" : "Chave de API")
          if (v !== undefined) item.secret = v
        } else if (field === "access" || field === "header") {
          const values =
            field === "access" ? [PRIVATE, WEB, RUN] : ["Bearer", "X-API-Key"]
          const v = await choose(
            "Cofre  /  " +
              (field === "access" ? "Uso pelos agentes" : "Autenticação"),
            values.map((x) => [x, x]),
            item[field],
          )
          if (v && v !== item[field]) {
            item[field] = v
            if (field === "access") {
              item.destination = ""
              item.arguments = ""
            }
          }
        } else if (field === "agents") {
          const names =
            ctx.data.location.agent.list(ctx.location)?.map((a) => a.id) ?? []
          const agents = new Set([
            ...names,
            ...item.agents,
            "build",
            "general",
            "plan",
            "explore",
          ])
          agents.delete("*")
          const chosen = new Set(item.agents)
          while (true) {
            const v = await choose("Cofre  /  Agentes", [
              [":done", "Concluir seleção"],
              ["*", (chosen.has("*") ? "✓ " : "") + "Todos os agentes"],
              ...[...agents]
                .sort()
                .map(
                  (a) =>
                    [a, (chosen.has(a) ? "✓ " : "") + a] as [string, string],
                ),
              [":other", "Outro agente…"],
            ])
            if (!v) break
            if (v === ":done") {
              item.agents = [...chosen]
              break
            }
            if (v === "*") {
              const all = chosen.has("*")
              chosen.clear()
              if (!all) chosen.add("*")
              continue
            }
            const name =
              v === ":other"
                ? await dialog.prompt({ title: "Identificador do agente" })
                : v
            if (name && /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,79}$/.test(name)) {
              chosen.delete("*")
              agents.add(name)
              if (chosen.has(name)) chosen.delete(name)
              else chosen.add(name)
            }
          }
        } else if (field === "save" || field === "delete") {
          if (
            field === "delete" &&
            (!old ||
              !(await dialog.confirm({
                title: "Excluir " + old.name + "?",
                message: "O item será removido das Chaves do Mac.",
                label: { confirm: "Excluir", cancel: "Cancelar" },
              })))
          )
            continue
          if (
            field === "save" &&
            (!item.name ||
              (!item.secret && !old) ||
              (login && !item.username) ||
              (item.access !== PRIVATE &&
                (!item.destination || !item.agents.length)))
          ) {
            await dialog.alert({
              title: "Cofre",
              message:
                "Preencha os campos obrigatórios e selecione os agentes se o acesso estiver ativo.",
            })
            continue
          }
          const res = await manage(
            field === "delete" ? "delete" : old ? "edit" : "create",
            field === "delete" ? old : item,
          )
          if (!res.error) return res
          await dialog.alert({ title: "Cofre", message: res.error })
        } else {
          const key = field as
            "name" | "username" | "notes" | "destination" | "arguments"
          const args = key === "arguments"
          const result = await dialog.prompt({
            title: options.find((o) => o[0] === field)![1],
            description: args
              ? "Separe os argumentos por \\n. Não inclua segredos."
              : key === "destination"
                ? item.access === WEB
                  ? "Exemplo: https://api.exemplo.com"
                  : "Caminho absoluto de um programa confiável."
                : undefined,
            value: args ? item[key].replaceAll("\n", "\\n") : item[key],
          })
          if (result !== undefined)
            item[key] = args ? result.replaceAll("\\n", "\n") : result
        }
      }
    }

    async function show() {
      if (open) return
      open = true
      try {
        let response = await manage("status")
        if (response.locked) response = await manage("unlock")
        while (true) {
          if (response.error) {
            await dialog.alert({ title: "Cofre", message: response.error })
            return
          }
          const all = response.records
          const result = await choose("Cofre  /  Logins e chaves de API", [
            ["new-key", "+ Nova chave de API"],
            ["new-login", "+ Novo login"],
            ...all.map(
              (i) =>
                [i.id, i.name, i.kind + " · " + i.access] as [
                  string,
                  string,
                  string,
                ],
            ),
            ["close", "Bloquear e fechar"],
          ])
          if (!result || result === "close") return
          const old = all.find((x) => x.id === result)
          const updated = await editor(
            old,
            old?.kind ?? (result === "new-login" ? LOGIN : KEY),
          )
          if (updated) response = updated
        }
      } catch {
        await dialog.alert({
          title: "Cofre",
          message: "Falha ao acessar o cofre local.",
        })
      } finally {
        open = false
      }
    }
    ctx.keymap.layer(() => ({
      mode: "global",
      priority: 10,
      commands: [
        {
          id: "opencode-vault.open",
          title: "Abrir cofre de logins e chaves de API",
          group: "Cofre",
          palette: true,
          slash: { name: "vault" },
          run: () => void show(),
        },
      ],
      bindings: ["opencode-vault.open"],
    }))
  },
})
