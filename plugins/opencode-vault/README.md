# Cofre para OpenCode V2

Gerencie logins e chaves de API no OpenCode. Os agentes podem solicitar uma consulta HTTPS ou a execução de um programa local autorizado. Cada credencial começa privada.

## Instalação

Requer **macOS 14 ou superior**, sessão gráfica local, **OpenCode V2** e as ferramentas do Xcode com Swift. O plugin foi testado com o OpenCode e o SDK **2.5.1**. A interface do Desktop usa a API experimental de plugins. A versão 1 do OpenCode não é compatível.

Baixe o pacote individual na [release do Cofre](https://github.com/dinhogehm/opencode-plugins/releases/tag/opencode-vault-v2.0.0), descompacte e execute na pasta que contém este README. Também é possível [instalar pelo Git](https://github.com/dinhogehm/opencode-plugins#instalar-o-cofre).

~~~sh
./install.sh
~~~

O instalador compila e assina o auxiliar localmente e instala apenas este plugin em `~/.config/opencode/plugins/opencode-vault`. Ele recusa substituir uma instalação existente. O OpenCode fornece o SDK em tempo de execução. A instalação não baixa pacotes npm. Se o comando não aparecer, reabra o OpenCode.

## Abrir o cofre

**Desktop** — Abra **Configurações → Cofre** ou selecione **Abrir cofre** na paleta de comandos. A página também está disponível pelo comando **/vault**.

**Terminal** — Inicie `opencode`, digite `/vault` e pressione Enter. Use as setas e Enter para abrir os campos do formulário. O campo de senha mostra apenas marcadores. Ctrl+U limpa o campo e Esc cancela. Escolha **Salvar** ao terminar. Use **Bloquear e fechar** para sair.

## Primeiros passos

1. Escolha **Novo login** ou **Nova chave de API**. Dê um nome como `PORTAL` ou `CLOUDFLARE_API_TOKEN`. Esse identificador pode aparecer no chat. Digite o valor secreto somente no campo de senha ou de chave do cofre.
2. Em **Uso pelos agentes**, mantenha **Somente no cofre** para guardar o item privado. Para permitir solicitações, escolha um dos dois modos de uso e selecione os **Agentes**. **Todos os agentes** inclui agentes futuros. O Desktop lista os agentes em `~/.config/opencode/agents` e aceita outros identificadores.
3. Para editar, selecione o item. Deixe o campo de senha ou chave vazio para preservar o valor atual. O ícone de olho do Desktop mostra apenas o novo valor digitado. O plugin não envia o segredo anterior à interface de edição.
4. O macOS pede autenticação ao abrir um cofre com itens, salvar ou excluir. **Excluir** remove o registro local. A revogação com o provedor é independente. O painel do Desktop bloqueia após cinco minutos de inatividade ou um minuto em segundo plano. Edições pendentes são descartadas ao bloquear.

## Uso pelo OpenCode

| Ferramenta | O que o agente pode solicitar |
| --- | --- |
| `vault_list` | Nomes, tipos e modos autorizados para o agente atual. Os nomes são identificadores públicos para esse fim. |
| `vault_get` | GET com `name` e `path` no endereço HTTPS definido no painel. Use uma origem sem caminho, como `https://api.exemplo.com`. A chave usa Bearer ou X-API-Key. Logins usam HTTP Basic. O cofre bloqueia redirecionamentos. |
| `vault_run` | Execução pelo `name` de um programa previamente escolhido por você. Use o caminho absoluto e um argumento fixo por linha. O programa roda a partir de `/` com ambiente reduzido. A chave recebe o nome cadastrado. Um login `PORTAL` gera `PORTAL_USERNAME` e `PORTAL_PASSWORD`. |

Exemplo de pedido no OpenCode após configurar um item de teste com modo HTTPS

> Liste as credenciais permitidas com vault_list. Use vault_get com o nome API_DE_TESTE e o caminho /v1/status. Informe apenas o status.

Confira o agente, a URL completa ou o programa na janela de confirmação. Cada uso exige autorização e autenticação local. Por padrão o agente recebe só o status. Para respostas textuais de até 16 KB, há uma prévia antes do envio opcional do conteúdo. A ocultação de valores conhecidos é parcial. Verifique a prévia, pois a resposta pode conter outros segredos ou dados pessoais. O conteúdo enviado pode chegar ao modelo e ficar no histórico.

## Limites de confiança

- Cada registro, incluindo notas e regras, fica em um item de senha genérica das Chaves do macOS, no serviço `local.opencode.vault.v1`. O auxiliar de acesso às Chaves usa assinatura local ad hoc. Recompilar o auxiliar pode gerar novos pedidos de acesso às Chaves.
- O plugin usa o agente informado pelo OpenCode. A lista de agentes é um filtro funcional. Um processo local executado na mesma conta pode chamar o auxiliar indicando outro nome. O auxiliar exige confirmação e autenticação para usar uma credencial. Nunca aprove solicitações inesperadas.
- O programa escolhido e seus subprocessos recebem o segredo e podem gravá-lo ou transmiti-lo. Escolha executáveis confiáveis, fora de projetos editáveis por agentes. Evite interpretadores, scripts genéricos e argumentos com segredos. O modo HTTPS envia a credencial à origem cadastrada. Confira o caminho e use permissões mínimas.
- Use o servidor local do OpenCode em sessão gráfica do Mac. O gerenciador integrado acessa as Chaves localmente. Um servidor remoto não recebe essas credenciais. As confirmações de uso, prévia de resposta e autenticação usam diálogos nativos do Mac. A integração de login cobre HTTP Basic e variáveis de ambiente. Não preenche formulários de navegador automaticamente.

## Atualizar ou desinstalar

Feche o OpenCode e mova a pasta **opencode-vault** para fora de **~/.config/opencode/plugins/**. Para atualizar, rode o instalador da nova versão e reabra o OpenCode. Guarde a pasta anterior até validar a atualização.

Remover os arquivos do plugin preserva as credenciais nas Chaves do macOS. Se quiser apagá-las, exclua os itens na página **Cofre** antes de remover a pasta.

## Testes de desenvolvimento

Na pasta do plugin, use Node.js 24 com npm, macOS e as ferramentas do Xcode.

~~~sh
npm test
~~~

Os testes usam credenciais fictícias em um serviço temporário separado nas Chaves. Também verificam se o instalador preserva instalações existentes e se o plugin respeita as recusas de permissão. A autenticação interativa e as interfaces visuais precisam de validação em uma sessão gráfica.

[Plugins do OpenCode](https://opencode.ai/docs/plugins/) · [Chaves do macOS](https://developer.apple.com/documentation/security/keychain-services) · [Autenticação local](https://developer.apple.com/documentation/LocalAuthentication/LAPolicy/deviceOwnerAuthentication)
