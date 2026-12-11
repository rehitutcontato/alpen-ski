# PLD 08 — Empacotamento Desktop Windows, Servidor Local e Deploy

## 1. Wrapper Desktop Windows (`desktop/`)

A versão desktop de **ALPEN** utiliza **Electron** + **`electron-builder`** para distribuir o simulador como aplicação Windows autocontida sem depender de compiladores nativos externos.

### 1.1 Estrutura de `desktop/`
- `desktop/package.json`: Define `electron`, `electron-builder`, metadados `ALPEN` (*Parvus Originals*) e configuração `build.win` com `target: ["portable"]` e **`signAndEditExecutable: false`** (evitando falhas de assinatura digital sem certificado pago).
- `desktop/main.cjs`: Cria `BrowserWindow` com fundo `#07090D`, aceleração de hardware habilitada, suporte a tela cheia (`F11`), bloqueio de navegação externa indevida (abrindo links Spotify/externos no navegador padrão com segurança) e carregamento de `renderer/index.html` (cópia de `game-web/dist/`).
- `desktop/preload.cjs`: Ponte mínima segura com `contextIsolation: true` e `nodeIntegration: false` expondo apenas identificador de plataforma desktop (`isDesktop`).

### 1.2 Estratégia de Build Windows (`CSC_IDENTITY_AUTO_DISCOVERY=false`)
1. Copiar `game-web/dist/**` para `desktop/renderer/`.
2. Executar dentro de `desktop/`:
   ```powershell
   $env:CSC_IDENTITY_AUTO_DISCOVERY="false"
   npx.cmd electron-builder --win portable --x64
   ```
3. **Fallback Resiliente:** Caso restrições de política local do Windows (ex.: bloqueio de criação de symlinks no cache `winCodeSign` do `electron-builder`) impeçam o gerador `portable` de finalizar o `.exe` empacotado em arquivo único, o pipeline executa `electron-builder --dir --x64` e compacta o diretório `win-unpacked` em pacote `.zip` portátil pronto para extrair e executar `ALPEN.exe`, registrando o artefato exato em `dist/downloads/manifest.json`.

---

## 2. Montagem Unificada (`scripts/build-all.mjs`) e Preview (`scripts/serve-dist.mjs`)

- `npm run build` na raiz executa `node scripts/build-all.mjs`:
  1. Constrói `landing/` (`landing/dist/` → `dist/`);
  2. Constrói `game-web/` (`game-web/dist/` → `dist/play/`);
  3. Copia artefatos Windows de `desktop/` (quando gerados) para `dist/downloads/` e grava `dist/downloads/manifest.json` (`{ filename, sizeBytes, sizeLabel, format, generatedAt }`).
- `npm run preview` na raiz inicia `node scripts/serve-dist.mjs` na porta `4173` (`http://127.0.0.1:4173`), servindo MIME types corretos para `.html`, `.js`, `.css`, `.glb`, `.mp3`, `.png`, `.exe`, `.zip` e `.json`.

---

## 3. Roteamento de Produção (`vercel.json`)

O arquivo `vercel.json` na raiz garante publicação estática limpa de `dist/`:
- Assets estáticos reais (`/play/assets/*`, `/play/audio/*`, `/play/models/*`, `/play/images/*`, `/images/*`, `/downloads/*`) são servidos diretamente com cabeçalhos de cache adequados;
- Rotas SPA dentro de `/play/*` fazem fallback para `/play/index.html`;
- Rotas da Landing na raiz (`/`) fazem fallback para `/index.html`.

---

## 4. Checklist de Verificação de Release

1. Todos os 10 `.glb` válidos (`> 1 KB`, cabeçalho binário `glTF`) presentes em `assets-3d/exports/` e `dist/play/models/`.
2. Todos os 5 `.mp3` presentes em `game-web/public/audio/` e `dist/play/audio/`.
3. Todas as 4 imagens `.png` presentes em `landing/public/images/` e `dist/images/` (mais logo/hero em `dist/play/images/`).
4. `dist/downloads/manifest.json` coerente com o binário real em `dist/downloads/`.
5. Servidor `scripts/serve-dist.mjs` respondendo HTTP `200` sem nenhum `404` nas rotas e assets críticos.
