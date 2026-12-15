import Foundation

@main struct Tests {
  static func rejects<T>(_ f: @autoclosure () throws -> T) {
    do {
      _ = try f()
      fatalError("Unexpected success")
    } catch {}
  }
  static func main() throws {
    let store = Keychain(service: "local.opencode.vault.test." + UUID().uuidString)
    var a = Entry(name: "FAKE_TOKEN", secret: "fixture-123", notes: "private")
    let initial = try a.prepared(previous: nil, others: [])
    try store.save(initial, update: false)
    defer { try? store.remove(a) }
    let exists = try store.hasEntries()
    precondition(exists)
    let first = try store.records()
    precondition(first == [initial])
    precondition(!initial.permits("developer"))
    rejects(try Entry(name: a.name, secret: "duplicate").prepared(previous: nil, others: first))
    a.secret = ""
    a.name = "RENAMED"
    a.access = .web
    a.destination = "https://example.invalid/"
    rejects(try a.prepared(previous: initial, others: first))
    a.agents = ["developer"]
    let b = try a.prepared(previous: initial, others: first)
    precondition(
      b.secret == initial.secret && b.permits("developer") && !b.permits("qa") && !b.permits("*"))
    precondition(!b.catalog().values.contains("private") && !b.catalog().values.contains(initial.secret))
    try store.save(b, update: true)
    let edited = try store.records()
    precondition(edited == [b])
    let url = try b.endpoint(path: "/v1/test?q=1")
    precondition(url.host == "example.invalid")
    for path in ["//other", "https://other", "/\\other", "/a#b", "/\n"] {
      rejects(try b.endpoint(path: path))
    }
    a.destination = "https://user@evil.invalid"
    rejects(try a.prepared(previous: b, others: edited))
    var c = Entry(
      kind: .login, name: "ACME", username: "demo", secret: "fixture-pass", agents: ["*"],
      access: .program, destination: "/usr/bin/true")
    c = try c.prepared(previous: nil, others: edited)
    precondition(
      c.environment == ["ACME_USERNAME": "demo", "ACME_PASSWORD": "fixture-pass"] && c.permits("qa")
        && !c.permits(""))
    try store.save(c, update: false)
    defer { try? store.remove(c) }
    let both = try store.records()
    precondition(both == [c, b])
    try store.remove(c)
    try store.remove(b)
    let empty = try store.records()
    let remaining = try store.hasEntries()
    precondition(empty.isEmpty && !remaining)
    let req = Bridge.webRequest(url, b)
    precondition(req.value(forHTTPHeaderField: "Authorization") == "Bearer " + initial.secret)
    let basic = Bridge.webRequest(url, c).value(forHTTPHeaderField: "Authorization")!
    precondition(
      basic.hasPrefix("Basic ")
        && !Bridge.redact(basic, entry: c).contains(String(basic.dropFirst(6))))
    c.destination = "/usr/bin/printenv"
    c.arguments = "ACME_PASSWORD"
    let result = try Bridge.run(c)
    precondition(
      result.1 == c.secret + "\n" && !Bridge.redact(result.1, entry: c).contains(c.secret))
    precondition(!Bridge.redact(initial.secret, entry: initial).contains(initial.secret))
    let manager = Management(store: store)
    var newer = Entry(name: "SAMPLE", secret: "fixture-password")
    let created = try manager.apply(Mutation(action: "create", item: newer))
    let text = String(decoding: try JSONEncoder().encode(created), as: UTF8.self)
    precondition(!text.contains(newer.secret) && created.records[0].secret.isEmpty)
    newer.secret = ""
    newer.name = "RENAMED"
    _ = try manager.apply(Mutation(action: "edit", item: newer))
    let stored = try store.records()
    precondition(
      stored.count == 1 && stored[0].name == newer.name && stored[0].secret == "fixture-password")
    let deleted = try manager.apply(Mutation(action: "delete", item: newer))
    precondition(deleted.records.isEmpty)
    rejects(try manager.apply(Mutation(action: "edit", item: newer)))
    print("OK: Keychain, CRUD, permissões, nomes e origens HTTPS")
  }
}
