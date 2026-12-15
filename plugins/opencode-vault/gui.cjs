"use strict"
Object.defineProperty(exports, "__esModule", { value: true })
const { Plugin, Ipc, SettingsPage, Command } = require("@opencode/plugin/gui")
const { Schema } = require("effect")
const Channel = Ipc.define({
  id: "opencode-vault.local",
  methods: { manage: { input: Schema.String, output: Schema.String } },
})

// IPC stays local to the desktop. Never send management data through chat, a tool
// invocation, plugin stores, URLs, environment variables or command arguments.
function main(ctx) {
  const { execFile } = require("node:child_process")
  const { join } = require("node:path")
  const { homedir } = require("node:os")
  const { readdirSync } = require("node:fs")
  const home = homedir()
  const config = join(home, ".config/opencode")
  const binary = join(config, "plugins/opencode-vault/keychain")
  ctx.provide(Channel, {
    async manage(input, caller) {
      const names = new Set(["build", "general", "explore", "plan"])
      try {
        for (const f of readdirSync(join(config, "agents"))) {
          if (/^[\w.-]+\.md$/.test(f)) names.add(f.slice(0, -3))
        }
      } catch {}
      return new Promise((resolve) => {
        const fail = () =>
          resolve(
            JSON.stringify({
              error: "Não foi possível acessar as Chaves do Mac.",
            }),
          )
        const child = execFile(
          binary,
          ["--manage"],
          {
            signal: caller.signal,
            timeout: 120000,
            encoding: "utf8",
            maxBuffer: 2097152,
            env: { HOME: home, PATH: "/usr/bin:/bin" },
          },
          (error, stdout) => {
            if (error) return fail()
            try {
              resolve(
                JSON.stringify({
                  ...JSON.parse(stdout),
                  agents: [...names].sort(),
                }),
              )
            } catch {
              fail()
            }
          },
        )
        child.stdin.on("error", fail)
        child.stdin.end(input)
      })
    },
  })
}
const KEY = "Chave de API",
  LOGIN = "Login"
const PRIVATE = "Somente no cofre",
  WEB = "Consulta HTTPS",
  RUN = "Programa local"
const css = [
  ".ocv{--stroke:color-mix(in srgb,currentColor 13%,transparent);--sub:color-mix(in srgb,currentColor 67%,transparent);--wash:color-mix(in srgb,currentColor 4%,transparent);font:inherit;font-size:14px;line-height:1.45;display:grid;gap:16px;width:100%;padding-bottom:36px;user-select:text}",
  ".ocv *{box-sizing:border-box}.ocv .card{padding:22px;border:1px solid var(--stroke);border-radius:16px;display:grid;gap:18px;background:var(--wash)}",
  ".ocv .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.ocv .grow{flex:1;min-width:0}.ocv .stack{display:grid;gap:6px;min-width:0}",
  ".ocv h3{font-size:17px;font-weight:600;margin:0}.ocv small{display:block;font-size:13px;color:var(--sub);overflow-wrap:anywhere}",
  ".ocv button,.ocv input,.ocv select,.ocv textarea{font:inherit;color:inherit;line-height:1.4;border:1px solid var(--stroke);background:var(--wash);border-radius:9px;padding:10px 12px;outline:none}",
  ".ocv input:not([type=checkbox]),.ocv textarea,.ocv select{width:100%;min-width:0;user-select:text}.ocv .mono{font-family:ui-monospace,monospace}.ocv option{color:CanvasText;background:Canvas}.ocv textarea{resize:vertical;min-height:64px}",
  ".ocv :is(input,select,textarea,button):focus-visible{outline:2px solid #5489ff;outline-offset:1px}.ocv button,.ocv summary{font-weight:550;cursor:pointer}.ocv button:hover{background:var(--stroke)}.ocv button.primary{background:#2563eb;color:#fff;border-color:transparent}.ocv button.primary:hover{background:#1e55cd}",
  ".ocv .muted{color:var(--sub)}.ocv .danger{color:#f87171}.ocv .text{border-color:transparent;background:transparent}.ocv .entry{display:flex;gap:14px;align-items:center;text-align:left;padding:14px;width:100%}.ocv .entry b{overflow-wrap:anywhere}",
  ".ocv .tile{display:grid;place-items:center;border-radius:12px;color:#6296ff;background:#417cfa1a;width:40px;height:40px;flex:none}.ocv .empty{padding:38px 18px;text-align:center;justify-items:center}.ocv .empty .tile{height:58px;width:58px;border-radius:18px}",
  ".ocv details{border:1px solid var(--stroke);padding:12px;border-radius:10px}.ocv summary{font-weight:500}.ocv .checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:9px;padding:14px 0 4px}.ocv input[type=checkbox]{appearance:auto;width:15px;height:15px;accent-color:#2563eb}.ocv label{display:flex;align-items:center;gap:7px;cursor:pointer}.ocv .field{display:grid;gap:7px;font-weight:550}.ocv [hidden]{display:none!important}.ocv .rule{border-top:1px solid var(--stroke);padding-top:15px}",
  ".ocv .control{position:relative}.ocv .control input{padding-right:48px}.ocv .eye{position:absolute;right:3px;top:3px;border:0;background:transparent;padding:8px}.ocv svg{display:block;stroke:currentColor;stroke-width:1.7;fill:none;stroke-linecap:round;stroke-linejoin:round}",
].join("\n")
function element(tag, cls, ...children) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  node.append(...children)
  return node
}
function icon(name) {
  const ns = "http://www.w3.org/2000/svg"
  const svg = document.createElementNS(ns, "svg")
  svg.setAttribute("viewBox", "0 0 24 24")
  for (const k of ["width", "height"]) svg.setAttribute(k, "20")
  const p = document.createElementNS(ns, "path")
  p.setAttribute(
    "d",
    {
      key: "M10 14l11-11m-4 4 3 3m-6 0 2 2M11 17a4 4 0 1 0-8 0 4 4 0 1 0 8 0",
      login:
        "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2",
      eye: "M2 12Q12-3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
      lock: "M6 10h12a1 1 0 0 1 1 1v10H5V11a1 1 0 0 1 1-1M8 10V7a4 4 0 1 1 8 0v3m-4 5v2",
    }[name],
  )
  svg.append(p)
  return svg
}
function button(label, onClick, cls = "") {
  const b = element("button", cls, label)
  b.type = "button"
  b.addEventListener("click", onClick)
  return b
}
const row = (...nodes) => element("div", "row", ...nodes)
const space = () => element("div", "grow")
const small = (t) => element("small", "", t)
const tile = (k) => element("span", "tile", icon(k))
function input(value, placeholder, type = "text") {
  const i = element(type === "textarea" ? "textarea" : "input")
  if (type !== "textarea") i.type = type
  i.value = value
  i.placeholder = placeholder
  i.autocomplete = "off"
  i.spellcheck = false
  i.setAttribute("autocapitalize", "off")
  return i
}
function field(label, control, hint) {
  const box = element("div", "stack", element("b", "", label), control)
  if (hint) box.append(small(hint))
  control.setAttribute("aria-label", label)
  return box
}
function select(values, current) {
  const el = element("select")
  for (const v of values) el.append(new Option(v, v))
  el.value = current
  return el
}

function manager(ctx) {
  const { onCleanup } = require("solid-js")
  const client = ctx.main(Channel)
  const root = element("div", "ocv")
  const body = element("div", "ocv")
  root.append(element("style", "", css), body)
  let records = [],
    agents = [],
    timer,
    pending,
    disposed = false,
    generation = 0
  const message = element("div", "danger")
  message.setAttribute("role", "alert")
  function render(...nodes) {
    message.textContent = ""
    body.replaceChildren(...nodes, message)
  }
  function lock() {
    generation++
    body.inert = false
    pending?.abort()
    pending = null
    records = []
    render(
      element(
        "div",
        "card empty",
        tile("lock"),
        element("h3", "", "Cofre bloqueado"),
        small("Use a autenticação do Mac para continuar."),
        button("Desbloquear", () => request("unlock"), "primary"),
      ),
    )
  }
  function resetTimer() {
    clearTimeout(timer)
    timer = setTimeout(lock, 300000)
  }
  const blur = () => {
    clearTimeout(timer)
    timer = setTimeout(lock, 60000)
  }
  window.addEventListener("blur", blur)
  window.addEventListener("focus", resetTimer)
  root.addEventListener("input", resetTimer)
  root.addEventListener("click", resetTimer)
  root.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") e.stopPropagation()
  })
  onCleanup(() => {
    disposed = true
    pending?.abort()
    records = []
    root.replaceChildren()
    clearTimeout(timer)
    window.removeEventListener("blur", blur)
    window.removeEventListener("focus", resetTimer)
  })
  async function request(action, item) {
    if (pending || disposed) return
    const rev = generation
    pending = new AbortController()
    body.inert = true
    message.textContent = ""
    try {
      const res = JSON.parse(
        await client.manage(JSON.stringify({ action, item }), {
          signal: pending.signal,
        }),
      )
      if (disposed || rev !== generation) return
      if (res.error) {
        message.textContent = res.error
        return
      }
      agents = res.agents
      records = res.records
      resetTimer()
      if (res.locked) lock()
      else list()
    } catch {
      if (!disposed && rev === generation)
        message.textContent =
          "Não foi possível acessar o cofre. Verifique o plugin no OpenCode."
    } finally {
      if (rev === generation) {
        body.inert = false
        pending = null
      }
    }
  }
  function list() {
    const add = () =>
      row(
        button("+ Novo login", () => edit(LOGIN)),
        button("+ Nova chave de API", () => edit(KEY), "primary"),
      )
    const footer = row(
      icon("lock"),
      small("Chaves do macOS · Privado por padrão"),
      space(),
      button("Bloquear", lock, "text"),
    )
    if (!records.length) {
      render(
        element(
          "div",
          "card empty",
          tile("key"),
          element("h3", "", "Adicione sua primeira credencial"),
          small(
            "Escolha quais agentes podem solicitar o uso de cada login ou chave.",
          ),
          add(),
        ),
        footer,
      )
      return
    }
    const search = input("", "Buscar pelo nome", "search")
    const rows = element("div", "stack")
    function filter() {
      rows.replaceChildren()
      for (const x of records.filter((y) =>
        y.name.toLowerCase().includes(search.value.toLowerCase()),
      )) {
        const b = button(
          tile(x.kind === LOGIN ? "login" : "key"),
          () => edit(x.kind, x),
          "entry",
        )
        b.append(
          element(
            "span",
            "grow",
            element("b", "mono", x.name),
            small(
              x.kind +
                " · " +
                (x.agents.length
                  ? x.agents[0] === "*"
                    ? "Todos os agentes"
                    : x.agents.join(", ")
                  : "Privada"),
            ),
          ),
          "›",
        )
        rows.append(b)
      }
      if (!rows.childElementCount) rows.append(small("Nenhum resultado."))
    }
    search.oninput = filter
    filter()
    render(
      row(add(), space(), small(records.length + " no cofre")),
      search,
      rows,
      footer,
    )
  }
  function edit(kind, existing) {
    const login = kind === LOGIN
    const item = existing || {
      id: crypto.randomUUID(),
      kind,
      name: "",
      username: "",
      agents: [],
      access: PRIVATE,
      destination: "",
      arguments: "",
      notes: "",
      header: "Bearer",
    }
    const name = input(item.name, login ? "PORTAL" : "CLOUDFLARE_API_TOKEN")
    name.className = "mono"
    const user = input(item.username, "usuario@exemplo.com")
    const secret = input(
      "",
      existing ? "••••••••  salvo" : "Digite o valor",
      "password",
    )
    secret.autocomplete = "new-password"
    const toggle = button(
      icon("eye"),
      () => {
        secret.type = secret.type === "password" ? "text" : "password"
        toggle.title =
          secret.type === "password" ? "Mostrar novo valor" : "Ocultar valor"
      },
      "eye",
    )
    toggle.title = "Mostrar novo valor"
    toggle.setAttribute("aria-label", "Mostrar ou ocultar o novo valor")
    const notes = input(item.notes, "Anotações privadas", "textarea")
    const access = select([PRIVATE, WEB, RUN], item.access)
    const destination = input(item.destination, "")
    const args = input(
      item.arguments,
      "Um argumento fixo por linha",
      "textarea",
    )
    const header = select(["Bearer", "X-API-Key"], item.header)
    const card = element(
      "div",
      "card",
      row(
        tile(login ? "login" : "key"),
        element(
          "h3",
          "",
          existing
            ? login
              ? "Editar login"
              : "Editar chave de API"
            : login
              ? "Novo login"
              : "Nova chave de API",
        ),
        space(),
        button("Cancelar", list, "text"),
      ),
      field(
        login ? "Nome do login" : "Nome da variável",
        name,
        login
          ? "O programa recebe os sufixos _USERNAME e _PASSWORD."
          : "Os agentes encontram a chave por este nome.",
      ),
    )
    if (login) card.append(field("Usuário ou e-mail", user))
    secret.setAttribute("aria-label", login ? "Senha" : "Chave de API")
    card.append(
      field(
        login ? "Senha" : "Chave de API",
        element("div", "control", secret, toggle),
        existing ? "Deixe em branco para manter o valor salvo." : "",
      ),
      field("Notas", notes),
      field("Uso pelos agentes", access),
    )
    const extra = element("div", "stack")
    const selected = new Set(item.agents)
    const summary = element("summary")
    const checks = element("div", "checks")
    const picker = element("details", "", summary, checks)
    function paintChecks() {
      summary.textContent = selected.has("*")
        ? "Todos os agentes"
        : selected.size
          ? [...selected].join(", ")
          : "Selecionar agentes"
      checks.replaceChildren()
      for (const who of new Set(["*", ...agents, ...selected])) {
        const box = input("", "", "checkbox")
        box.checked = selected.has(who)
        box.onchange = () => {
          if (who === "*") selected.clear()
          else selected.delete("*")
          if (box.checked) selected.add(who)
          else selected.delete(who)
          paintChecks()
        }
        checks.append(
          element("label", "", box, who === "*" ? "Todos os agentes" : who),
        )
      }
    }
    paintChecks()
    const custom = input("", "Outro agente")
    custom.className = "grow"
    picker.append(
      row(
        custom,
        button("Adicionar", () => {
          const value = custom.value.trim()
          if (!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,79}$/.test(value)) return
          selected.delete("*")
          selected.add(value)
          custom.value = ""
          paintChecks()
        }),
      ),
    )
    function mode() {
      extra.replaceChildren()
      extra.hidden = access.value === PRIVATE
      if (extra.hidden) return
      const web = access.value === WEB
      destination.placeholder = web
        ? "https://api.exemplo.com"
        : "/caminho/do/executável"
      extra.append(
        field("Agentes", picker),
        field(
          web ? "Origem HTTPS" : "Executável",
          destination,
          web
            ? "Apenas GET na origem cadastrada, sem redirecionamentos."
            : "Escolha um programa confiável. Ele receberá a credencial.",
        ),
      )
      if (web)
        extra.append(
          login
            ? small("Autenticação HTTP Basic")
            : field("Autenticação", header),
        )
      else extra.append(field("Argumentos fixos", args))
    }
    access.onchange = () => {
      destination.value = ""
      args.value = ""
      mode()
    }
    mode()
    card.append(extra)
    const actions = row()
    if (existing)
      actions.append(
        button(
          "Excluir",
          () => {
            actions.replaceChildren(
              "Excluir " + item.name + "?",
              space(),
              button("Voltar", () => edit(kind, item)),
              button(
                "Confirmar exclusão",
                () => request("delete", item),
                "danger",
              ),
            )
          },
          "text danger",
        ),
      )
    const save = button(
      "Salvar",
      () => {
        if (
          !name.value.trim() ||
          (!existing && !secret.value) ||
          (login && !user.value.trim())
        ) {
          message.textContent = "Preencha o nome e os dados da credencial."
          return
        }
        if (access.value !== PRIVATE && !selected.size) {
          picker.open = true
          message.textContent = "Selecione ao menos um agente."
          return
        }
        request(existing ? "edit" : "create", {
          id: item.id,
          kind,
          name: name.value,
          username: user.value,
          secret: secret.value,
          notes: notes.value,
          agents: [...selected],
          access: access.value,
          destination: destination.value,
          arguments: args.value,
          header: header.value,
        })
      },
      "primary",
    )
    actions.append(space(), button("Cancelar", list, "text"), save)
    actions.classList.add("rule")
    card.append(actions)
    render(card)
    name.focus()
  }
  render(small("Abrindo cofre…"))
  request("status")
  return root
}

exports.default = Plugin.define({
  main,
  setup(ctx) {
    ctx.add(SettingsPage, {
      id: "opencode-vault",
      title: "Cofre",
      icon: "key",
      entries: [
        {
          id: "opencode-vault",
          title: "Cofre",
          keywords: "vault logins senhas chaves de API",
        },
      ],
      render: () =>
        ctx.ui.SettingsLayout({
          title: "Cofre",
          description: "Logins e chaves de API",
          children: manager(ctx),
        }),
    })
    ctx.add(Command, {
      id: "open",
      title: "Abrir cofre",
      group: "Cofre",
      keywords: "vault login senha chave API",
      slash: { name: "vault" },
      run: () => ctx.layout.settings("opencode-vault"),
    })
  },
})
