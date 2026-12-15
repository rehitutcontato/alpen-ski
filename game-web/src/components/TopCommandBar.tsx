import React from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Maximize2,
  Minimize2,
  Music,
  Settings,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { EQUIPMENT_CATALOG, getApparelById, getEquipmentById } from '../data/catalog';
import { SessionState } from '../types/game';

interface TopCommandBarProps {
  session: SessionState;
  inRun: boolean;
  spotifyOpen: boolean;
  musicStyleLabel?: string;
  musicPlaying?: boolean;
  musicBlocked?: boolean;
  isStandalone?: boolean;
  showFullscreenBtn?: boolean;
  isFullscreen?: boolean;
  onOpenTutorial: () => void;
  onOpenArmory: () => void;
  onOpenSettings: () => void;
  onToggleSpotify: () => void;
  onToggleMute: () => void;
  onToggleFullscreen?: () => void;
}

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  session,
  inRun,
  spotifyOpen,
  musicStyleLabel = 'Deep House',
  musicPlaying = false,
  musicBlocked = false,
  isStandalone = false,
  showFullscreenBtn = false,
  isFullscreen = false,
  onOpenTutorial,
  onOpenArmory,
  onOpenSettings,
  onToggleSpotify,
  onToggleMute,
  onToggleFullscreen,
}) => {
  const eq = getEquipmentById(session.equippedEquipmentId);
  const ap = getApparelById(session.equippedApparelId);
  const isElectronFile =
    typeof window !== 'undefined' && window.location.protocol === 'file:';

  return (
    <header className="top-command-bar">
      <div className="top-command-bar__left">
        {!isElectronFile && !isStandalone && (
          <a
            href="../"
            className="alpen-btn alpen-btn-icon"
            title="Voltar ao site ALPEN"
            aria-label="Voltar ao site ALPEN"
          >
            <ArrowLeft size={15} aria-hidden="true" />
          </a>
        )}

        <div className="brand-lockup">
          <img
            src="./images/alpen-logo-mark.png"
            alt="ALPEN"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
            className="brand-lockup__mark"
            width={26}
            height={26}
          />
          <span className="brand-lockup__word">ALPEN</span>
        </div>

        <div
          className="top-stat-chip tabular"
          title="Honra Win-Win: salva no dispositivo e nunca descontada"
        >
          <Award size={14} color="var(--accent-ice)" aria-hidden="true" />
          <strong>{session.honorPoints.toLocaleString('pt-BR')}</strong>
          <span className="nav-label">honra</span>
        </div>

        <div className="top-stat-chip top-loadout-pill" title={`${eq.name} · ${ap.brand}`}>
          <span style={{ color: 'var(--ink)' }}>{eq.name}</span>
          <span style={{ opacity: 0.4 }}>·</span>
          <span>{ap.brand}</span>
        </div>
      </div>

      <div className="top-command-bar__right">
        {!inRun && (
          <button
            type="button"
            className="alpen-btn"
            onClick={onOpenArmory}
            aria-label={`Arsenal (${session.unlockedEquipmentIds.length} de ${EQUIPMENT_CATALOG.length} desbloqueados)`}
            title="Arsenal de Equipamentos e Trajes"
          >
            <Shield size={15} color="var(--accent-ice)" aria-hidden="true" />
            <span className="nav-label">
              Arsenal ({session.unlockedEquipmentIds.length}/{EQUIPMENT_CATALOG.length})
            </span>
          </button>
        )}

        <button
          type="button"
          className={`alpen-btn ${spotifyOpen ? 'alpen-btn-primary' : ''}`}
          onClick={onToggleSpotify}
          aria-label={`Spotify Sound Deck (${musicStyleLabel})`}
          title={`Spotify Sound Deck · ${musicStyleLabel}`}
        >
          <Music size={15} aria-hidden="true" />
          <span
            className={`music-live-dot ${
              session.audio.muted
                ? 'is-paused'
                : musicPlaying
                  ? 'is-playing'
                  : musicBlocked
                    ? 'is-blocked'
                    : 'is-paused'
            }`}
            aria-hidden="true"
          />
          <span className="nav-label">{musicStyleLabel}</span>
        </button>

        <button
          type="button"
          className="alpen-btn"
          onClick={onOpenTutorial}
          aria-label="Controles e Tutorial"
          title="Controles e Tutorial"
        >
          <BookOpen size={15} aria-hidden="true" />
          <span className="nav-label">Controles</span>
        </button>

        <button
          type="button"
          className="alpen-btn alpen-btn-icon"
          onClick={onToggleMute}
          aria-label={session.audio.muted ? 'Ativar áudio' : 'Silenciar áudio'}
          title="Silenciar Áudio (M)"
        >
          {session.audio.muted ? (
            <VolumeX size={15} color="var(--status-danger)" aria-hidden="true" />
          ) : (
            <Volume2 size={15} aria-hidden="true" />
          )}
        </button>

        {showFullscreenBtn && onToggleFullscreen && (
          <button
            type="button"
            className="alpen-btn alpen-btn-icon"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
          >
            {isFullscreen ? (
              <Minimize2 size={15} color="var(--accent-ice)" aria-hidden="true" />
            ) : (
              <Maximize2 size={15} aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="button"
          className="alpen-btn alpen-btn-icon"
          onClick={onOpenSettings}
          aria-label="Configurações de Gráficos e Áudio"
          title="Gráficos e Áudio"
        >
          <Settings size={15} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
};
