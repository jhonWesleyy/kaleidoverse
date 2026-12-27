# Kaleidoverse

Experiência audiovisual generativa e imersiva que roda inteira no navegador.

A página inicial mostra a abertura de um caleidoscópio. Ao entrar, a abertura cresce e leva ao **Kaleidoscope**, a primeira experiência: um corredor infinito de vitrais espelhados, desenhado ao vivo por shaders.

## Rodar no computador

Precisa do Node 22.13 ou mais novo.

```sh
npm ci
npm run dev
```

| Comando | O que faz |
| --- | --- |
| `npm run check` | Lint, tipos, testes de lógica e build |
| `npm run test:e2e` | Testes no navegador. Na primeira vez, rode antes `npx playwright install chromium` |
| `npx playwright test --project=firefox` | Os mesmos testes no Firefox. `safari` e `iphone` usam o motor do Safari. No GitHub rodam sozinhos |
| `npm run build` | Gera o site em `dist/` |

## Publicação

O site é só de arquivos estáticos e fica na Vercel. Com o repositório importado lá, cada mudança na `main` publica o site e cada pull request ganha um endereço de teste. As opções ficam em `vercel.json`.

## Como o código se organiza

- `src/app` e `src/ui`: telas e controles, em React.
- `src/store`: escolhas da pessoa, lembradas no navegador.
- `src/stage`: o palco. Cuida do laço de quadros, da entrada e da qualidade automática, sem passar pelo React.
- `src/audio`: liga, silencia e adormece o som, que só toca se a pessoa pedir.
- `src/experiences/kaleidoscope`: a experiência, que segue o contrato de `src/stage/experience.ts`. O som dela é gerado ao vivo em `score.ts`, sem arquivos de áudio, e acende peças de vidro por meio de `pieceLights.ts`.
- `prototype`: o protótipo original, guardado como referência visual.

## Controles

| Ação | Computador | Celular |
| --- | --- | --- |
| Entrar | Botão Entrar ou clique na abertura | Botão Entrar ou toque na abertura |
| Apressar a entrada | Qualquer tecla ou clique | Toque |
| Viajar | Scroll ou setas para cima e para baixo | Arrastar na vertical ou pinça |
| Girar | Arrastar ou setas para os lados | Arrastar na horizontal |
| Pausar | Espaço | Botão Pausar |
| Embaralhar as peças | E | Botão Embaralhar |
| Ligar ou desligar o som | S ou botão do alto-falante | Botão do alto-falante |
| Ajustes, com o volume | A | Botão Ajustes |
| Sair | Esc ou Voltar do navegador | Botão Sair ou Voltar do navegador |

## Aviso de fotossensibilidade

Há movimento contínuo, cores intensas e padrões repetitivos. O brilho muda de forma gradual para reduzir flashes, mas isso não garante segurança para quem tem epilepsia fotossensível. O modo de movimento reduzido é a opção mais suave.

## Licença

**Todos os direitos reservados.** O código está visível para consulta, mas não é código aberto. É proibido distribuir, vender, usar comercialmente ou modificar sem autorização por escrito. Veja [LICENSE](LICENSE).
