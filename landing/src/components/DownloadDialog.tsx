import { useEffect, useState, type MouseEvent, type RefObject } from 'react';

interface DownloadManifest {
  filename: string;
  url: string;
  sizeLabel: string;
  version: string;
}

interface DownloadDialogProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
}

const DEFAULT_MANIFEST: DownloadManifest = {
  filename: 'ALPEN-Windows-Portable.exe',
  url: '/downloads/ALPEN-Windows-Portable.exe',
  sizeLabel: 'Portátil x64 · Build Oficial',
  version: '1.0.0',
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Tamanho verificado no download';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function parseManifest(raw: unknown): DownloadManifest {
  if (!raw || typeof raw !== 'object') return DEFAULT_MANIFEST;
  const obj = raw as Record<string, unknown>;

  // Support both flat manifest objects and { files: [...] } arrays
  const primary =
    Array.isArray(obj.files) && obj.files.length > 0 && typeof obj.files[0] === 'object'
      ? (obj.files[0] as Record<string, unknown>)
      : obj;

  const filename =
    (typeof primary.filename === 'string' && primary.filename) ||
    (typeof primary.file === 'string' && primary.file) ||
    (typeof primary.name === 'string' && primary.name) ||
    DEFAULT_MANIFEST.filename;

  const rawUrl =
    (typeof primary.url === 'string' && primary.url) ||
    (typeof primary.downloadUrl === 'string' && primary.downloadUrl) ||
    (typeof primary.path === 'string' && primary.path) ||
    `/downloads/${filename}`;

  const url =
    rawUrl.startsWith('https://') ||
    rawUrl.startsWith('http://') ||
    rawUrl.startsWith('/')
      ? rawUrl
      : `/downloads/${rawUrl}`;

  let sizeLabel = DEFAULT_MANIFEST.sizeLabel;
  if (typeof primary.sizeFormatted === 'string' && primary.sizeFormatted) {
    sizeLabel = primary.sizeFormatted;
  } else if (typeof primary.size === 'string' && primary.size) {
    sizeLabel = primary.size;
  } else if (typeof primary.sizeBytes === 'number') {
    sizeLabel = formatBytes(primary.sizeBytes);
  } else if (typeof primary.size === 'number') {
    sizeLabel = formatBytes(primary.size);
  }

  const version =
    (typeof obj.version === 'string' && obj.version) ||
    (typeof primary.version === 'string' && primary.version) ||
    DEFAULT_MANIFEST.version;

  return { filename, url, sizeLabel, version };
}

export function DownloadDialog({ dialogRef }: DownloadDialogProps) {
  const [manifest, setManifest] = useState<DownloadManifest>(DEFAULT_MANIFEST);

  useEffect(() => {
    let active = true;
    fetch('/downloads/manifest.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: unknown) => {
        if (active && json) {
          setManifest(parseManifest(json));
        }
      })
      .catch(() => {
        // Keep clean default fallback when manifest.json is not yet present
      });
    return () => {
      active = false;
    };
  }, []);

  // Safari fallback for closedby="any" outside-click dismissal
  const handleBackdropClick = (e: MouseEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog || e.target !== dialog) return;

    const rect = dialog.getBoundingClientRect();
    const clickedOutside =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;

    if (clickedOutside) {
      dialog.close();
    }
  };

  return (
    <dialog
      id="download-dialog"
      ref={dialogRef}
      closedby="any"
      aria-labelledby="download-dialog-title"
      onClick={handleBackdropClick}
    >
      <div className="dialog-shell">
        <div className="dialog-head">
          <div>
            <span className="mono-tag" style={{ color: 'var(--accent-ice)' }}>
              WINDOWS DESKTOP · ELECTRON x64
            </span>
            <h2 id="download-dialog-title">Baixar ALPEN para Windows</h2>
          </div>

          <button
            type="button"
            className="dialog-close-btn"
            aria-label="Fechar janela de download"
            onClick={() => dialogRef.current?.close()}
          >
            ✕
          </button>
        </div>

        <p
          style={{
            margin: '1rem 0 0',
            color: 'var(--text-secondary)',
            fontSize: '0.92rem',
          }}
        >
          Versão desktop dedicada com aceleração de hardware, áudio local sem
          latência e modo tela cheia instantâneo (<strong>F11</strong>).
        </p>

        <div className="dialog-artifact-box">
          <div className="dialog-artifact-row">
            <span>ARQUIVO</span>
            <strong>{manifest.filename}</strong>
          </div>
          <div className="dialog-artifact-row">
            <span>TAMANHO</span>
            <strong>{manifest.sizeLabel}</strong>
          </div>
          <div className="dialog-artifact-row">
            <span>VERSÃO</span>
            <strong>v{manifest.version} · Parvus Originals</strong>
          </div>
        </div>

        <div className="dialog-smartscreen-note">
          <strong>NOTA DO WINDOWS SMARTSCREEN</strong>
          Como este pacote portátil independente não possui assinatura digital
          comercial, caso o Windows exiba “O Windows protegeu o computador”,
          clique em <em>Mais informações</em> → <em>Executar assim mesmo</em>.
        </div>

        <div className="dialog-actions">
          <a
            href={manifest.url}
            download={manifest.filename}
            className="btn-primary-alu"
          >
            BAIXAR AGORA
          </a>
          <a href="/play/" className="btn-secondary-glass">
            JOGAR NO NAVEGADOR (/play/)
          </a>
        </div>
      </div>
    </dialog>
  );
}
