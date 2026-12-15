import Foundation
import Security

struct Problem: LocalizedError {
  let message: String
  init(_ message: String) { self.message = message }
  var errorDescription: String? { message }
}

enum Kind: String, Codable, CaseIterable {
  case key = "Chave de API"
  case login = "Login"
}
enum Access: String, Codable, CaseIterable {
  case disabled = "Somente no cofre"
  case web = "Consulta HTTPS"
  case program = "Programa local"
}
enum Header: String, Codable, CaseIterable {
  case bearer = "Bearer"
  case api = "X-API-Key"
}

struct Entry: Identifiable, Codable, Equatable {
  var id = UUID()
  var kind: Kind = .key
  var name = ""
  var username = ""
  var secret = ""
  var notes = ""
  var agents: [String] = []
  var access: Access = .disabled
  var destination = ""
  var arguments = ""
  var header = Header.bearer

  var variables: [String] {
    kind == .key ? [name] : [name + "_USERNAME", name + "_PASSWORD"]
  }
  var environment: [String: String] {
    kind == .key ? [name: secret] : [variables[0]: username, variables[1]: secret]
  }
  var agentLabel: String {
    if agents.contains("*") { return "Todos os agentes" }
    return agents.isEmpty ? "Nenhum agente" : agents.joined(separator: ", ")
  }
  static func isAgent(_ value: String) -> Bool {
    value.range(of: #"^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,79}\z"#, options: .regularExpression) != nil
  }
  func permits(_ agent: String) -> Bool {
    Self.isAgent(agent) && access != .disabled && (agents.contains("*") || agents.contains(agent))
  }
  func prepared(previous: Entry?, others: [Entry]) throws -> Entry {
    var x = self
    x.name = name.trimmingCharacters(in: .whitespacesAndNewlines)
    if secret.isEmpty { x.secret = previous?.secret ?? "" }
    guard x.name.range(of: #"^[A-Za-z_][A-Za-z_0-9]{0,95}\z"#, options: .regularExpression) != nil
    else { throw Problem("Use letras, números e _ no nome. Comece com uma letra ou _.") }
    guard
      !others.contains(where: {
        $0.id != id && ($0.name == x.name || !Set($0.variables).isDisjoint(with: x.variables))
      })
    else { throw Problem("Já existe uma credencial com esse nome ou variável.") }
    guard !x.secret.isEmpty, !x.secret.contains("\0"), !username.contains("\0") else {
      throw Problem("Informe o valor da credencial.")
    }
    if kind == .login && username.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
      throw Problem("Informe o usuário do login.")
    }
    if kind == .key { x.username = "" }
    if access == .disabled {
      x.agents = []
      x.destination = ""
      x.arguments = ""
    } else {
      guard !agents.isEmpty, agents == ["*"] || agents.allSatisfy(Self.isAgent)
      else { throw Problem("Escolha os agentes autorizados em Agentes.") }
      x.destination = destination.trimmingCharacters(in: .whitespacesAndNewlines)
      if access == .web {
        x.arguments = ""
        guard
          x.destination.range(
            of: #"^https://[a-zA-Z0-9.-]+(:[0-9]{1,5})?/?\z"#, options: .regularExpression) != nil,
          let u = URL(string: x.destination), let host = u.host, !host.isEmpty,
          (1...65535).contains(u.port ?? 443)
        else { throw Problem("Informe apenas a origem HTTPS, como https://api.exemplo.com.") }
        if x.destination.hasSuffix("/") { x.destination.removeLast() }
        guard !x.secret.unicodeScalars.contains(where: CharacterSet.controlCharacters.contains),
          kind != .login || !username.contains(":")
        else { throw Problem("Dados inválidos para autenticação HTTP.") }
      } else {
        guard x.destination.hasPrefix("/"), !x.destination.contains("\n"),
          !arguments.contains("\0"),
          FileManager.default.isExecutableFile(atPath: x.destination),
          (try? URL(fileURLWithPath: x.destination).resourceValues(forKeys: [.isRegularFileKey])
            .isRegularFile) == true
        else { throw Problem("Escolha um executável local com caminho absoluto.") }
        let reserved = [
          "PATH", "HOME", "TMPDIR", "SHELL", "USER", "LANG", "PWD", "IFS", "ENV", "BASH_ENV",
          "ZDOTDIR", "NODE_OPTIONS", "RUBYOPT", "PERL5OPT", "JAVA_TOOL_OPTIONS",
        ]
        guard
          !x.variables.contains(where: { key in
            reserved.contains(key)
              || ["DYLD_", "LD_", "PYTHON", "LC_"].contains(where: key.hasPrefix)
          })
        else { throw Problem("Esse nome é reservado pelo sistema. Escolha outro.") }
      }
    }
    guard try JSONEncoder().encode(x).count <= 12000 else {
      throw Problem("Reduza a credencial e as notas para até 12 KB.")
    }
    return x
  }
  func endpoint(path: String) throws -> URL {
    guard access == .web, path.hasPrefix("/"), !path.hasPrefix("//"), !path.contains("\\"),
      !path.contains("#"), path.utf8.count <= 2048,
      path.utf8.allSatisfy({ $0 > 32 && $0 < 127 }),
      let base = URL(string: destination), let url = URL(string: destination + path),
      url.scheme == "https", url.host == base.host, url.port == base.port, url.user == nil,
      url.password == nil
    else { throw Problem("Use um caminho relativo à origem permitida, começando com /.") }
    return url
  }
  func catalog() -> [String: String] {
    ["name": name, "kind": kind.rawValue, "mode": access == .web ? "GET" : "run"]
  }
}

// One generic password per record. No credentials or notes in item attributes.
struct Keychain {
  let service: String
  init(service: String = "local.opencode.vault.v1") { self.service = service }
  private var base: [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service,
      kSecAttrSynchronizable as String: false,
    ]
  }
  private func check(_ status: OSStatus) throws {
    guard status == errSecSuccess else {
      throw Problem("Acesso às Chaves do macOS indisponível (\(status)).")
    }
  }
  func hasEntries() throws -> Bool {
    let status = SecItemCopyMatching(base as CFDictionary, nil)
    if status == errSecItemNotFound { return false }
    try check(status)
    return true
  }
  func records() throws -> [Entry] {
    var q = base
    q[kSecReturnAttributes as String] = true
    q[kSecMatchLimit as String] = kSecMatchLimitAll
    var value: CFTypeRef?
    let status = SecItemCopyMatching(q as CFDictionary, &value)
    if status == errSecItemNotFound { return [] }
    try check(status)
    guard let attrs = value as? [[String: Any]] else {
      throw Problem("Falha na leitura das Chaves.")
    }
    return try attrs.map { item -> Entry in
      guard let account = item[kSecAttrAccount as String] as? String else {
        throw Problem("Item sem identificador.")
      }
      var query = base
      query[kSecAttrAccount as String] = account
      query[kSecReturnData as String] = true
      var raw: CFTypeRef?
      try check(SecItemCopyMatching(query as CFDictionary, &raw))
      guard let data = raw as? Data else { throw Problem("Item sem dados.") }
      let x = try JSONDecoder().decode(Entry.self, from: data)
      guard x.id.uuidString == account else { throw Problem("Identificador inconsistente.") }
      return x
    }.sorted { $0.name < $1.name }
  }
  func save(_ x: Entry, update: Bool) throws {
    var q = base
    q[kSecAttrAccount as String] = x.id.uuidString
    let data = try JSONEncoder().encode(x)
    if update {
      try check(SecItemUpdate(q as CFDictionary, [kSecValueData as String: data] as CFDictionary))
    } else {
      q[kSecAttrLabel as String] = "OpenCode Vault"
      q[kSecValueData as String] = data
      try check(SecItemAdd(q as CFDictionary, nil))
    }
  }
  func remove(_ x: Entry) throws {
    var q = base
    q[kSecAttrAccount as String] = x.id.uuidString
    try check(SecItemDelete(q as CFDictionary))
  }
}
