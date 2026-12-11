# ALPEN — Registro de Ambiente, Permissões Externas e Correções

> **Nota Importante:** Os itens listados abaixo referem-se a **ferramentas externas de CLI, credenciais de nuvem e dependências de sistema operacional** do ambiente local. **Nenhum deles é bug do simulador, da física ou da interface do ALPEN.** O jogo, a Landing Page e o empacotamento desktop operam integralmente sem bloqueios.

---

## 1. Matriz de Dependências Externas vs. Soluções Aplicadas

| Item Ausente / Restrição | Classificação | Impacto Real | Solução Adotada no Projeto | Ação Opcional do Usuário / DevOps |
| :--- | :--- | :--- | :--- | :--- |
| **`gh` CLI (GitHub CLI)** | Permissão / CLI externa | Repositório remoto no GitHub não é criado automaticamente | Repositório Git local inicializado na branch `main` com commits limpos | Instalar `gh` ou adicionar `remote origin` manualmente (seção 2.1) |
| **`vercel` CLI / Token Auth** | Permissão / Credencial externa | Deploy remoto direto não é disparado pela esteira local | `vercel.json` completo + build local `dist/` validado em `http://127.0.0.1:4173` | Autenticar e publicar com `npx vercel login && npx vercel --prod` (seção 2.2) |
| **`VITE_SPOTIFY_CLIENT_ID`** | Token opcional de API | Fluxo OAuth PKCE de biblioteca pessoal fica desabilitado por padrão | **Spotify Embed iFrame API** ativo *out-of-the-box* com playlists House curadas e leitor de URL pública | Opcionalmente definir `VITE_SPOTIFY_CLIENT_ID` no `.env` de `game-web/` (seção 2.3) |
| **Rust / `cargo`** | Toolchain de sistema ausente | Compilação de wrapper desktop via **Tauri** inviável no host Windows atual | Wrapper Windows implementado em **Electron + `electron-builder`** sem necessidade de Rust ou MSVC | Nenhuma ação necessária; caso deseje migrar para Tauri futuramente, instalar `rustup` + VS Build Tools |
| **`gemini-api` CLI Key** | Credencial externa ausente | Chamada direta via CLI externa de API Gemini indisponível | Geração das 4 artes visuais executada diretamente via **Nano Banana 3** integrado (`hero-pov-descent.png`, `scroll-resort-golden.png`, `scroll-night-headlamp.png`, `alpen-logo-mark.png`) | Nenhuma ação necessária; imagens já integradas em `landing/public/images/` e `game-web/public/images/` |
| **Certificado Code Signing Windows** | Certificado comercial pago ausente | Executável portátil Windows não possui assinatura Authenticode comercial | `signAndEditExecutable: false` e `CSC_IDENTITY_AUTO_DISCOVERY=false` configurados em `desktop/` + fallback resiliente para `.zip` caso `winCodeSign` enfrente restrição de symlinks no Windows | Ao abrir pela primeira vez no Windows Defender SmartScreen, clicar em **"Mais informações" → "Executar assim mesmo"** |

---

## 2. Procedimentos Exatos para Publicação Externa (Quando Desejado)

### 2.1 Publicar Repositório no GitHub (`gh` CLI ou `git remote`)

**Opção A — Via GitHub CLI (`gh`):**
```powershell
winget install --id GitHub.cli
gh auth login
gh repo create alpen-parvus --public --source=. --remote=origin --push
```

**Opção B — Via `git` padrão (sem instalar `gh`):**
```powershell
# 1. Crie um repositório vazio no GitHub (ex.: https://github.com/SEU_USUARIO/alpen.git)
git remote add origin https://github.com/SEU_USUARIO/alpen.git
git branch -M main
git push -u origin main
```

### 2.2 Deploy em Produção na Vercel (`vercel.json` já configurado)

O projeto já possui [`vercel.json`](../vercel.json) configurado com `buildCommand: "npm run build"`, `outputDirectory: "dist"` e rewrites para `/play/*`, `/downloads/*` e `/`.

```powershell
npx vercel login
npx vercel --prod
```
> *Em PowerShell 5.1, execute um comando por linha ou separe com `;` verificando `$LASTEXITCODE`.*

### 2.3 Habilitar OAuth PKCE Opcional do Spotify (Opcional)

O **Spotify House Deck** funciona imediatamente sem configuração via Embed iFrame API. Caso queira habilitar login PKCE para listas privadas do usuário:
1. Crie um app gratuito no *Spotify Developer Dashboard*.
2. Adicione a URL de redirecionamento do app (ex.: `http://localhost:4173/play/` ou seu domínio Vercel `/play/`).
3. Crie `game-web/.env` contendo:
   ```env
   VITE_SPOTIFY_CLIENT_ID=seu_client_id_aqui
   ```
4. Rode `npm run build` na raiz para incorporar a variável ao bundle `/play/`.

---

## 3. Histórico Técnico de Resiliência no Build

- **Áudio Real Web:** Os 5 arquivos MP3 foram integrados em `game-web/public/audio/` e modulados via Web Audio API (`setTargetAtTime()` + `BiquadFilterNode`) sem depender de codecs proprietários ou síntese artificial.
- **Precisão WebGL sem `FloatType`:** O rastro de carving na neve utiliza fita 3D contínua sobre o terreno em vez de *render targets* `FloatType`, eliminando falhas em GPUs integradas e dispositivos móveis.
- **Compatibilidade Safari no `<dialog>` da Landing:** O modal de download Windows usa `<dialog id="download-dialog" closedby="any">` nativo via `showModal()` complementado por listener JS de clique no *backdrop* para navegadores sem suporte completo ao atributo `closedby`.
- **Empacotamento Windows Resiliente:** `ALPEN-Windows-Portable.exe` (`86.5 MB`) foi gerado diretamente com `electron-builder --win portable --x64` (`CSC_IDENTITY_AUTO_DISCOVERY=false`, `signAndEditExecutable: false`). Como proteção adicional de ambiente, `scripts/build-desktop.mjs` mantém fallback para `--dir` + `.zip` caso políticas locais do Windows restrinjam *symlinks*.
