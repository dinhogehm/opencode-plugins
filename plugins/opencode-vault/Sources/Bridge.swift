import AppKit
import LocalAuthentication

func verifyOwner(_ reason: String) async throws {
  let auth = LAContext()
  guard try await auth.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) else {
    throw Problem("Autenticação cancelada.")
  }
}

final class NoRedirect: NSObject, URLSessionTaskDelegate {
  func urlSession(
    _ session: URLSession, task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse,
    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void
  ) {
    completionHandler(nil)
  }
}

struct Request: Decodable {
  let action: String
  let agent: String
  let name: String?
  let path: String?
}

struct Bridge {
  static let maxBytes = 16384
  static func redact(_ value: String, entry: Entry) -> String {
    var result = value
    let values = [entry.secret, entry.username, entry.username + ":" + entry.secret]
    var masks = Set<String>()
    for item in values where !item.isEmpty {
      masks.insert(item)
      masks.insert(Data(item.utf8).base64EncodedString())
      if let escaped = item.addingPercentEncoding(withAllowedCharacters: .alphanumerics) {
        masks.insert(escaped)
      }
      if let data = try? JSONEncoder().encode(item) {
        masks.insert(String(String(decoding: data, as: UTF8.self).dropFirst().dropLast()))
      }
    }
    for token in masks.sorted(by: { $0.count > $1.count }) {
      result = result.replacingOccurrences(of: token, with: "[oculto]")
    }
    return result
  }
  static func webRequest(_ url: URL, _ entry: Entry) -> URLRequest {
    var req = URLRequest(url: url)
    req.timeoutInterval = 25
    req.setValue("application/json", forHTTPHeaderField: "Accept")
    if entry.kind == .login {
      let data = Data((entry.username + ":" + entry.secret).utf8)
      req.setValue("Basic " + data.base64EncodedString(), forHTTPHeaderField: "Authorization")
    } else if entry.header == .bearer {
      req.setValue("Bearer " + entry.secret, forHTTPHeaderField: "Authorization")
    } else {
      req.setValue(entry.secret, forHTTPHeaderField: "X-API-Key")
    }
    return req
  }
  static func fetch(_ url: URL, _ entry: Entry) async throws -> (String, String) {
    let config = URLSessionConfiguration.ephemeral
    config.urlCache = nil
    config.httpCookieStorage = nil
    config.urlCredentialStorage = nil
    config.timeoutIntervalForResource = 35
    let session = URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
    defer { session.invalidateAndCancel() }
    let (bytes, response) = try await session.bytes(for: webRequest(url, entry))
    guard let http = response as? HTTPURLResponse else { throw Problem("Resposta inválida.") }
    let status = "HTTP \(http.statusCode)"
    guard (200...299).contains(http.statusCode) else { return (status, "") }
    var data = Data()
    for try await byte in bytes {
      if data.count >= maxBytes { return (status + " · resposta acima de 16 KB", "") }
      data.append(byte)
    }
    return (status, String(data: data, encoding: .utf8) ?? "")
  }
  static func run(_ entry: Entry) throws -> (String, String) {
    let child = Process()
    child.executableURL = URL(fileURLWithPath: entry.destination)
    child.arguments = entry.arguments.split(separator: "\n").map(String.init)
    child.environment = [
      "PATH": "/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin",
      "HOME": NSHomeDirectory(), "LANG": "en_US.UTF-8",
    ].merging(entry.environment) { _, v in v }
    child.currentDirectoryURL = URL(fileURLWithPath: "/")
    child.standardInput = FileHandle.nullDevice
    child.standardError = FileHandle.nullDevice
    let pipe = Pipe()
    child.standardOutput = pipe
    try child.run()
    let timer = DispatchWorkItem {
      if child.isRunning { kill(child.processIdentifier, SIGKILL) }
    }
    DispatchQueue.global().asyncAfter(deadline: .now() + 35, execute: timer)
    defer {
      timer.cancel()
      try? pipe.fileHandleForReading.close()
    }
    var data = Data()
    while let chunk = try pipe.fileHandleForReading.read(upToCount: 4096), !chunk.isEmpty {
      if data.count <= maxBytes { data.append(chunk) }
    }
    child.waitUntilExit()
    let status = "Código de saída \(child.terminationStatus)"
    guard data.count <= maxBytes else { return (status + " · saída acima de 16 KB", "") }
    return (status, String(data: data, encoding: .utf8) ?? "")
  }
  @MainActor static func confirm(
    _ title: String, detail: String, button: String, preview: String? = nil
  ) -> Bool {
    let alert = NSAlert()
    alert.messageText = title
    alert.informativeText = detail
    alert.addButton(withTitle: preview == nil ? "Negar" : "Só o status").keyEquivalent = "\r"
    alert.addButton(withTitle: button)
    if let text = preview {
      let scroll = NSScrollView(frame: NSRect(x: 0, y: 0, width: 480, height: 230))
      let view = NSTextView(frame: scroll.bounds)
      view.isEditable = false
      view.font = .monospacedSystemFont(ofSize: 12, weight: .regular)
      view.string = text
      scroll.documentView = view
      scroll.hasVerticalScroller = true
      alert.accessoryView = scroll
    }
    NSApp.activate(ignoringOtherApps: true)
    return alert.runModal() == .alertSecondButtonReturn
  }
  @MainActor static func respond(_ input: Request) async throws -> String {
    let store = Keychain()
    let allowed = try store.records().filter { $0.permits(input.agent) }
    if input.action == "list" {
      return String(decoding: try JSONEncoder().encode(allowed.map { $0.catalog() }), as: UTF8.self)
    }
    guard let entry = allowed.first(where: { $0.name == input.name }) else {
      throw Problem("Indisponível.")
    }
    let target: URL?
    let detail: String
    if input.action == "get", entry.access == .web, let path = input.path {
      let url = try entry.endpoint(path: path)
      target = url
      detail = "GET " + url.absoluteString
    } else if input.action == "run", entry.access == .program {
      target = nil
      detail =
        entry.destination + "\n" + entry.arguments + "\nO programa receberá "
        + entry.variables.joined(separator: ", ") + " e poderá acessar a rede."
    } else {
      throw Problem("Operação incompatível.")
    }
    guard
      confirm(
        "Usar \(entry.name) uma vez?", detail: "Agente informado: \(input.agent)\n\n\(detail)",
        button: "Autorizar uma vez")
    else { return "Uso negado." }
    try await verifyOwner("Autorizar o uso de \(entry.name) por \(input.agent)")
    guard try store.records().contains(entry) else {
      return "Credencial alterada. Tente novamente."
    }
    let result: (String, String)
    if let url = target {
      result = try await fetch(url, entry)
    } else {
      result = try await Task.detached { try run(entry) }.value
    }
    let (status, raw) = result
    let text = redact(raw, entry: entry)
    guard !text.isEmpty, !text.contains("\0"),
      confirm(
        "Compartilhar a resposta com \(input.agent)?",
        detail:
          "\(status). Confira o conteúdo. Dados enviados podem ficar no histórico do OpenCode e chegar ao modelo.",
        button: "Enviar conteúdo", preview: text)
    else { return status }
    return status + "\n" + text
  }
}
