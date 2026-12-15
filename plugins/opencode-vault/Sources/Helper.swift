import AppKit

@main struct Helper {
  @MainActor static func main() {
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    Task { @MainActor in
      let data = FileHandle.standardInput.readDataToEndOfFile()
      guard data.count <= 65536 else { exit(1) }
      let args = CommandLine.arguments.dropFirst()
      if args.first == "--manage" {
        let reply: Reply
        do {
          let request = try JSONDecoder().decode(Mutation.self, from: data)
          reply = try await Management(store: Keychain()).handle(request)
        } catch let problem as Problem { reply = Reply(error: problem.message) } catch {
          reply = Reply(error: "Autenticação cancelada ou dados inválidos.")
        }
        guard let out = try? JSONEncoder().encode(reply) else { exit(1) }
        FileHandle.standardOutput.write(out)
        exit(0)
      }
      guard args.first == "--bridge", data.count <= 8192 else { exit(1) }
      do {
        let response = try await Bridge.respond(JSONDecoder().decode(Request.self, from: data))
        FileHandle.standardOutput.write(Data(response.utf8))
        exit(0)
      } catch { exit(1) }
    }
    app.run()
  }
}
