import { useEffect, useState, type MouseEvent, type RefObject } from 'react';
import { X } from 'lucide-react';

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
  sizeLabel: '86.5 MB',
  version: '1.0.0',
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return 'Tamanho verificado no download';
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function parseManifest(raw: unknown): DownloadManifest {
  if (!raw || typeof raw !== 'object') return DEFAULT_MANIFEST;
  const obj = raw as Record<string, unknown>;

  const primary =
    obj.primary && typeof obj.primary === 'object'
      ? (obj.primary as Record<string, unknown>)
      : Array.isArray(obj.files) &&
          obj.files.length > 0 &&
          typeof obj.files[0] === 'object'
        ? (obj.files[0] as Record<string, unknown>)
        : obj;

  const filename =
    (typeof primary.filename === 'string' && primary.filename) ||
    (typeof obj.filename === 'string' && obj.filename) ||
    (typeof primary.name === 'string' && primary.name) ||
    DEFAULT_MANIFEST.filename;

  const rawUrl =
    (typeof primary.url === 'string' && primary.url) ||
    (typeof obj.url === 'string' && obj.url) ||
    (typeof primary.downloadUrl === 'string' && primary.downloadUrl) ||
    `/downloads/${filename}`;

  const url =
    rawUrl.startsWith('https://') ||
    rawUrl.startsWith('http://') ||
    rawUrl.startsWith('/')
      ? rawUrl
      : `/downloads/${rawUrl}`;

  let sizeLabel = DEFAULT_MANIFEST.sizeLabel;
  if (typeof primary.sizeMB === 'string' && primary.sizeMB) {
    sizeLabel = primary.sizeMB;
  } else if (typeof obj.sizeMB === 'string' && obj.sizeMB) {
    sizeLabel = obj.sizeMB;
  } else if (typeof primary.sizeFormatted === 'string' && primary.sizeFormatted) {
    sizeLabel = primary.sizeFormatted;
  } else if (typeof primary.sizeBytes === 'number') {
    sizeLabel = formatBytes(primary.sizeBytes);
  } else if (typeof obj.sizeBytes === 'number') {
    sizeLabel = formatBytes(obj.sizeBytes);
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
      <div className="overflow-y-auto p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div>
            <div className="text-[var(--text-sm)] text-[var(--accent-ice)]">
              Windows Desktop portátil x64
            </div>
            <h2
              id="download-dialog-title"
              className="mt-1 mb-0 text-[1.5rem] font-normal leading-tight text-[var(--ink)]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Baixar ALPEN para Windows
            </h2>
          </div>

          <button
            type="button"
            className="flex h-9 w-9 shrink-0 items-center justify-center border border-[var(--border-strong)] bg-[#1a1a1a] text-[var(--ink)] transition-colors duration-150 hover:border-[var(--border-hover)]"
            aria-label="Fechar janela de download"
            onClick={() => dialogRef.current?.close()}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 mb-0 text-[var(--text-body)] text-[var(--ink-muted)]">
          Versão desktop dedicada via Electron com aceleração de hardware, áudio
          local direto e tela cheia instantânea com F11.
        </p>

        <div className="mt-5 border border-[var(--border)] bg-[#101010]">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-2.5 text-[var(--text-sm)]">
            <span className="text-[var(--ink-muted)]">Arquivo</span>
            <span className="font-medium text-[var(--ink)]">
              {manifest.filename}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-2.5 text-[var(--text-sm)]">
            <span className="text-[var(--ink-muted)]">Tamanho</span>
            <span className="tabular-nums font-medium text-[var(--ink)]">
              {manifest.sizeLabel}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-[var(--text-sm)]">
            <span className="text-[var(--ink-muted)]">Versão</span>
            <span className="tabular-nums font-medium text-[var(--ink)]">
              v{manifest.version} · Parvus Originals
            </span>
          </div>
        </div>

        <div className="mt-4 border border-[#3d3427] bg-[#1a1712] p-3.5 text-[var(--text-sm)] text-[var(--ink-muted)]">
          <div className="font-semibold text-[#e6c28a]">
            Nota do Windows SmartScreen
          </div>
          <p className="mt-1 mb-0">
            Como este executável portátil independente não usa assinatura
            digital comercial, caso o Windows exiba aviso de proteção, clique em{' '}
            <em className="text-[var(--ink)]">Mais informações</em> e depois em{' '}
            <em className="text-[var(--ink)]">Executar assim mesmo</em>.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={manifest.url}
            download={manifest.filename}
            className="btn-pearl flex-1 basis-[200px]"
          >
            Baixar agora
          </a>
          <a href="/play/" className="btn-matte flex-1 basis-[200px]">
            Jogar no navegador
          </a>
        </div>
      </div>
    </dialog>
  );
}
