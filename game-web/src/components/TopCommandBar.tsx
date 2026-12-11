import React from 'react';
import {
  Award,
  BookOpen,
  Music,
  RotateCcw,
  Settings,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SessionState } from '../types/game';
import { getApparelById, getEquipmentById } from '../data/catalog';

interface TopCommandBarProps {
  session: SessionState;
  inRun: boolean;
  spotifyOpen: boolean;
  onOpenTutorial: () => void;
  onOpenArmory: () => void;
  onOpenSettings: () => void;
  onToggleSpotify: () => void;
  onToggleMute: () => void;
  onResetSession: () => void;
}

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  session,
  inRun,
  spotifyOpen,
  onOpenTutorial,
  onOpenArmory,
  onOpenSettings,
  onToggleSpotify,
  onToggleMute,
  onResetSession,
}) => {
  const eq = getEquipmentById(session.equippedEquipmentId);
  const ap = getApparelById(session.equippedApparelId);

  return (
    <header
      className="alpen-panel"
      style={{
        height: 58,
        margin: '8px max(12px, env(safe-area-inset-right)) 0 max(12px, env(safe-area-inset-left))',
        padding: '0 14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        borderRadius: 12,
        position: 'relative',
        zIndex: 40,
      }}
    >
      {/* Brand + Equipped Summary */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <img
            src="./images/alpen-logo-mark.png"
            alt="ALPEN"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
            style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover' }}
          />
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.98rem', letterSpacing: '0.14em', lineHeight: 1.05 }}>
              ALPEN
            </div>
            <div className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
              PARVUS ORIGINALS
            </div>
          </div>
        </div>

        <div
          className="alpen-badge"
          style={{
            borderColor: 'rgba(56, 189, 248, 0.35)',
            color: '#e0f2fe',
            background: 'rgba(14, 165, 233, 0.14)',
          }}
          title="Honra Win-Win: nunca é descontada ao desbloquear itens"
        >
          <Award size={14} color="#38bdf8" />
          <span>{session.honorPoints.toLocaleString('pt-BR')} HONRA</span>
        </div>

        {!inRun && (
          <div className="alpen-badge" style={{ display: 'none' }} />
        )}
        <div
          className="alpen-badge"
          style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
        >
          <span>{eq.name}</span>
          <span style={{ opacity: 0.45 }}>|</span>
          <span style={{ color: '#cbd5e1' }}>{ap.brand}</span>
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className="alpen-btn" onClick={onOpenTutorial} title="Tutorial & Controles">
          <BookOpen size={15} />
          <span className="hide-xs">Tutorial</span>
        </button>

        {!inRun && (
          <button className="alpen-btn" onClick={onOpenArmory} title="Armory de Equipamentos & Trajes">
            <Shield size={15} color="#38bdf8" />
            <span>Armory ({session.unlockedEquipmentIds.length}/12)</span>
          </button>
        )}

        <button
          className={`alpen-btn ${spotifyOpen ? 'alpen-btn-primary' : ''}`}
          onClick={onToggleSpotify}
          title="Spotify House Deck"
        >
          <Music size={15} />
          <span className="hide-xs">Spotify</span>
        </button>

        <button className="alpen-btn" onClick={onToggleMute} title="Silenciar Áudio (M)">
          {session.audio.muted ? <VolumeX size={15} color="#ef4444" /> : <Volume2 size={15} />}
        </button>

        <button className="alpen-btn" onClick={onOpenSettings} title="Gráficos & Áudio">
          <Settings size={15} />
        </button>

        {!inRun && (
          <button
            className="alpen-btn alpen-btn-danger"
            onClick={onResetSession}
            title="Resetar Sessão (sessionStorage)"
          >
            <RotateCcw size={14} />
            <span className="hide-xs">Resetar Sessão</span>
          </button>
        )}
      </div>
    </header>
  );
};
