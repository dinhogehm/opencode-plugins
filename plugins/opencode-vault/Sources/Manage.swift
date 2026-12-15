import Foundation

struct Mutation: Decodable {
  let action: String
  let item: Entry?
}

struct Reply: Encodable {
  var locked: Bool = false
  var records: [Entry] = []
  var error: String?
  init(locked: Bool = false, records: [Entry] = [], error: String? = nil) {
    self.locked = locked
    self.records = records.map { value in
      var copy = value
      copy.secret = ""
      return copy
    }
    self.error = error
  }
}

struct Management {
  let store: Keychain

  // Never send a saved password or token back to a client. Editing with an empty
  // password keeps it entirely in this process, including during renames.
  func apply(_ request: Mutation) throws -> Reply {
    let all = try store.records()
    if request.action == "unlock" { return Reply(records: all) }
    guard let item = request.item else { throw Problem("Faltam dados da credencial.") }
    let old = all.first { $0.id == item.id }
    switch request.action {
    case "create":
      guard old == nil else { throw Problem("O item já existe.") }
      try store.save(item.prepared(previous: nil, others: all), update: false)
    case "edit":
      guard let old, old.kind == item.kind else { throw Problem("O item mudou. Reabra o cofre.") }
      try store.save(item.prepared(previous: old, others: all), update: true)
    case "delete":
      guard let old, old.name == item.name else { throw Problem("O item mudou. Reabra o cofre.") }
      try store.remove(old)
    default: throw Problem("Ação desconhecida.")
    }
    return Reply(records: try store.records())
  }

  func handle(_ request: Mutation) async throws -> Reply {
    if request.action == "status" { return Reply(locked: try store.hasEntries()) }
    let action: String
    switch request.action {
    case "unlock": action = "abrir o cofre"
    case "create": action = "adicionar uma credencial"
    case "edit": action = "atualizar uma credencial"
    case "delete": action = "excluir uma credencial"
    default: throw Problem("Ação inválida.")
    }
    try await verifyOwner("OpenCode • \(action)")
    return try apply(request)
  }
}
