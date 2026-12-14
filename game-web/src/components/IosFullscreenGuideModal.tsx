import React, { useEffect, useState } from 'react';
import {
  Check,
  Compass,
  Copy,
  Maximize2,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { PlatformInfo } from '../utils/iosPlatform';

interface IosFullscreenGuideModalProps {
  open: boolean;
  platform: PlatformInfo;
  inRun: boolean;
  compactHud: boolean;
  onToggleCompactHud: () => void;
  onClose: () => void;
}

function getEnvironmentLabel(platform: PlatformInfo): string {
  if (platform.isStandalone) return 'Tela cheia ativa (App Web)';
  if (platform.browserKind === 'google-app') return 'App Google no iOS';
  if (platform.browserKind === 'chrome-ios') return 'Google Chrome no iOS';
  if (platform.browserKind === 'in-app') return 'Navegador interno no iOS';
  if (platform.browserKind === 'safari') {
    return platform.isIPad ? 'Safari no iPad' : 'Safari no iPhone';
  }
  return 'Navegador iOS';
}

export const IosFullscreenGuideModal: React.FC<IosFullscreenGuideModalProps> = ({
  open,
  platform,
  inRun,
  compactHud,
  onToggleCompactHud,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) setCopied(false);
  }, [open]);

  if (!open) return null;

  const envLabel = getEnvironmentLabel(platform);

  const handleCopyUrl = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (!url) return;

    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, url.length);
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }

    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    }
  };

  return (
    <div
      className="modal-backdrop modal-backdrop--top hud-interactive"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-fs-title"
    >
      <div className="modal-sheet" style={{ width: 'min(540px, 95vw)' }}>
        <div className="modal-header">
          <div>
            <div className="ios-env-badge">
              <Smartphone size={12} aria-hidden="true" />
              <span>{envLabel}</span>
            </div>
            <h2 id="ios-fs-title" className="display-title" style={{ fontSize: '1.28rem', marginTop: 6 }}>
              Tela cheia real no iOS
            </h2>
          </div>

          <button
            type="button"
            className="alpen-btn alpen-btn-icon"
            onClick={onClose}
            aria-label="Fechar guia de tela cheia iOS"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body custom-scroll">
          {platform.isStandalone ? (
            <div className="alpen-surface" style={{ padding: 14, borderColor: 'var(--status-ok)' }}>
              <div style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--status-ok)' }}>
                Modo tela cheia ativo
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '0.84rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                Você já abriu o ALPEN pela Tela de Início do iOS, sem barras do navegador e com área segura ajustada.
              </p>
            </div>
          ) : platform.browserKind === 'google-app' || platform.browserKind === 'in-app' ? (
            <>
              <div
                className="alpen-surface"
                style={{ padding: 14, borderLeftWidth: 3, borderLeftColor: 'var(--accent-ice)' }}
              >
                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--ink)' }}>
                  O app do Google bloqueia tela cheia no iPhone
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                  No iOS, o navegador interno do Google mantém a barra fixa na tela e não permite instalar atalhos em tela cheia. Abra o jogo no Safari ou no Chrome para iOS.
                </p>
              </div>

              <div className="ios-guide-steps">
                <div className="ios-guide-step">
                  <span className="ios-guide-num tabular">1</span>
                  <div>
                    <div className="ios-guide-step__title">
                      <Compass size={14} color="var(--accent-ice)" aria-hidden="true" />
                      <span>Toque no ícone do Safari ou “Abrir no Safari”</span>
                    </div>
                    <p className="ios-guide-step__desc">
                      No canto inferior ou no menu de ações (⋯) do Google, escolha abrir este link no Safari (ou copie o link abaixo e cole no Safari / Chrome).
                    </p>
                  </div>
                </div>

                <div className="ios-guide-step">
                  <span className="ios-guide-num tabular">2</span>
                  <div>
                    <div className="ios-guide-step__title">
                      <PlusSquare size={14} color="var(--accent-ice)" aria-hidden="true" />
                      <span>Adicione à Tela de Início para tela cheia real</span>
                    </div>
                    <p className="ios-guide-step__desc">
                      No Safari ou Chrome, toque em Compartilhar → <strong>Adicionar à Tela de Início</strong> e abra o ícone <strong>ALPEN</strong> sem nenhuma barra.
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className={`alpen-btn ${copied ? 'alpen-btn-primary' : ''}`}
                style={{ width: '100%', minHeight: 44 }}
                onClick={handleCopyUrl}
              >
                {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                <span>{copied ? 'Link copiado! Cole no Safari ou Chrome' : 'Copiar link do jogo'}</span>
              </button>
            </>
          ) : platform.browserKind === 'chrome-ios' ? (
            <>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                O iPhone não libera o modo tela cheia em abas comuns do Chrome. Adicione o ALPEN à Tela de Início em 3 toques para jogar de ponta a ponta sem barras:
              </p>

              <div className="ios-guide-steps">
                <div className="ios-guide-step">
                  <span className="ios-guide-num tabular">1</span>
                  <div>
                    <div className="ios-guide-step__title">
                      <Share size={14} color="var(--accent-ice)" aria-hidden="true" />
                      <span>Toque em Compartilhar na barra superior</span>
                    </div>
                    <p className="ios-guide-step__desc">
                      Toque no ícone de compartilhamento (quadrado com seta para cima) no canto superior direito da barra de endereço do Chrome.
                    </p>
                  </div>
                </div>

                <div className="ios-guide-step">
                  <span className="ios-guide-num tabular">2</span>
                  <div>
                    <div className="ios-guide-step__title">
                      <PlusSquare size={14} color="var(--accent-ice)" aria-hidden="true" />
                      <span>Escolha “Adicionar à Tela de Início”</span>
                    </div>
                    <p className="ios-guide-step__desc">
                      Role a folha de compartilhamento do iOS e toque em <strong>Adicionar à Tela de Início</strong>, depois confirme em Adicionar.
                    </p>
                  </div>
                </div>

                <div className="ios-guide-step">
                  <span className="ios-guide-num tabular">3</span>
                  <div>
                    <div className="ios-guide-step__title">
                      <Maximize2 size={14} color="var(--accent-ice)" aria-hidden="true" />
                      <span>Abra pelo ícone ALPEN na Tela Inicial</span>
                    </div>
                    <p className="ios-guide-step__desc">
                      O jogo abre isolado em tela cheia real, sem barra de endereço nem botões do navegador.
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="ios-guide-steps">
                <div className="ios-guide-step">
                  <span className="ios-guide-num tabular">1</span>
                  <div>
                    <div className="ios-guide-step__title">
                      <Share size={14} color="var(--accent-ice)" aria-hidden="true" />
                      <span>Toque em Compartilhar no Safari</span>
                    </div>
                    <p className="ios-guide-step__desc">
                      No rodapé do Safari, toque no ícone de compartilhamento (quadrado com seta para cima).
                    </p>
                  </div>
                </div>

                <div className="ios-guide-step">
                  <span className="ios-guide-num tabular">2</span>
                  <div>
                    <div className="ios-guide-step__title">
                      <PlusSquare size={14} color="var(--accent-ice)" aria-hidden="true" />
                      <span>Toque em “Adicionar à Tela de Início”</span>
                    </div>
                    <p className="ios-guide-step__desc">
                      Confirme em Adicionar para fixar o atalho com o ícone oficial do ALPEN.
                    </p>
                  </div>
                </div>

                <div className="ios-guide-step">
                  <span className="ios-guide-num tabular">3</span>
                  <div>
                    <div className="ios-guide-step__title">
                      <Maximize2 size={14} color="var(--accent-ice)" aria-hidden="true" />
                      <span>Abra o ícone ALPEN (100% Tela Cheia)</span>
                    </div>
                    <p className="ios-guide-step__desc">
                      Recomendado: abre sem barras superior ou inferior, com som e área segura completos.
                    </p>
                  </div>
                </div>
              </div>

              <div className="alpen-surface" style={{ padding: 13 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ink)' }}>
                  Rápido sem instalar (modo paisagem)
                </div>
                <p style={{ margin: '4px 0 0', fontSize: '0.79rem', color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                  Gire o iPhone na horizontal e toque em <strong style={{ color: 'var(--ink)' }}>aA</strong> (ou no menu da barra de endereço) → <strong style={{ color: 'var(--ink)' }}>Ocultar Barra de Ferramentas</strong>.
                </p>
              </div>
            </>
          )}

          {inRun && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
              <label className="alpen-switch-row">
                <span>HUD compacta no navegador (libera pista vertical)</span>
                <span className={`alpen-switch ${compactHud ? 'is-on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={compactHud}
                    onChange={onToggleCompactHud}
                  />
                  <span className="alpen-switch__thumb" />
                </span>
              </label>
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="alpen-btn alpen-btn-primary"
            style={{ minHeight: 44 }}
            onClick={onClose}
          >
            {inRun ? 'Voltar para a pista' : 'Entendido'}
          </button>
        </div>
      </div>
    </div>
  );
};
