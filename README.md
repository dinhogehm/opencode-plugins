# OpenCode Plugins

Plugins independentes para o [OpenCode](https://opencode.ai/), com interfaces em português no Desktop e no terminal. Cada plugin tem sua própria pasta, versão e instalação. Você pode instalar apenas o que precisa.

## Catálogo

| Plugin | O que faz | Compatibilidade | Versão |
| --- | --- | --- | --- |
| [Cofre](plugins/opencode-vault/) | Guarda logins e chaves de API nas Chaves do macOS. Permite escolher os agentes e confirmar cada uso. | OpenCode V2 · macOS 14+ | [2.0.0](https://github.com/dinhogehm/opencode-plugins/releases/tag/opencode-vault-v2.0.0) |

## Instalar o Cofre

Com o OpenCode V2 e as ferramentas de desenvolvimento do Xcode disponíveis no Mac, execute os comandos abaixo. O instalador compila o auxiliar localmente e preserva instalações existentes.

~~~sh
git clone --depth 1 --branch opencode-vault-v2.0.0 https://github.com/dinhogehm/opencode-plugins.git
cd opencode-plugins/plugins/opencode-vault
./install.sh
~~~

Abra **Configurações → Cofre** no Desktop ou digite **/vault** no terminal do OpenCode. Cadastre os valores somente nos campos do cofre. Cada item começa privado.

Consulte o [guia do Cofre](plugins/opencode-vault/README.md) para configurar agentes, entender as permissões e remover o plugin.

## Acompanhar e contribuir

- [Versões publicadas](https://github.com/dinhogehm/opencode-plugins/releases) — escolha a versão pelo nome do plugin.
- [Como adicionar um plugin](CONTRIBUTING.md) — estrutura, testes e publicação independente.
- [Relatar um problema](https://github.com/dinhogehm/opencode-plugins/issues) — use exemplos fictícios e remova dados privados.

[Licença MIT](LICENSE)
