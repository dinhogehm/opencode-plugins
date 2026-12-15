# Como contribuir

Para trabalhar na coleção atual, clone a branch principal e crie uma branch para a mudança.

~~~sh
git clone https://github.com/dinhogehm/opencode-plugins.git
cd opencode-plugins
git switch -c meu-plugin
~~~

## Adicionar um plugin

1. Crie uma pasta em **plugins/** com um identificador próprio, por exemplo **opencode-exemplo**. Use esse nome no pacote e nos registros do plugin. Escolha comandos e ferramentas que não conflitem com os existentes.
2. Mantenha o código, a versão e os testes na pasta do plugin. Defina no manifesto apenas as interfaces que ele oferece. Consulte a [documentação de plugins](https://opencode.ai/docs/plugins/) e o [manifesto do Cofre](plugins/opencode-vault/package.json).
3. Inclua um README com requisitos, instalação, primeiro uso, permissões necessárias e remoção. Documente o que acontece com os dados na desinstalação.
4. Teste o código do checkout e valide uma instalação limpa em ambiente isolado. Se houver instalador, preserve instalações anteriores. Use dados fictícios nos testes, exemplos e imagens.
5. Adicione uma linha ao catálogo do README principal. Abra um pull request descrevendo quais interfaces foram verificadas e como reproduzir os testes.

## Publicar uma versão

Cada plugin segue sua própria numeração. A tag combina o identificador, o prefixo **v** e a versão do manifesto. Por exemplo, a versão **2.0.0** do **opencode-vault** usa a tag **opencode-vault-v2.0.0**.

Depois dos testes no commit de destino, confira a lista de arquivos, crie a tag e publique uma release no GitHub com os requisitos e as mudanças daquele plugin. Inclua a licença MIT no pacote individual. Atualize a versão correspondente no catálogo. As tags já publicadas devem continuar apontando para os mesmos commits.

## Dados sensíveis

Nunca inclua credenciais reais, bases das Chaves, sessões, arquivos de configuração pessoais ou logs privados em issues, testes ou commits. Use apenas identificadores e valores fictícios. Se um segredo real for exposto, revogue-o no provedor.

## Verificar um pull request

Para mantenedores com Node.js 24 e GitHub CLI autenticada, o comando abaixo verifica um PR a partir de um checkout limpo no commit correspondente. Use uma cópia confiável e revise o código do script antes de executá-lo.

~~~sh
npm run pr:merge -- --pr 123
~~~

Sem a opção **--merge**, a verificação é somente leitura. Com essa opção, o comando solicita um squash merge ao GitHub, condicionado ao mesmo commit. O script confirma o repositório, a base, o estado do PR, as revisões exigidas, o resultado de todos os checks e a execução do GitHub Actions no commit. Não usa privilégios administrativos.
