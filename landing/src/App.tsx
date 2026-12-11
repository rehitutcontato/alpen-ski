import { useRef } from 'react';
import { MountainBackdrop } from './components/MountainBackdrop';
import { VelocityTunnelCanvas } from './components/VelocityTunnelCanvas';
import { TelemetryRail } from './components/TelemetryRail';
import { HeroSection } from './components/HeroSection';
import { PhysicsAudioSection } from './components/PhysicsAudioSection';
import { WorldAtmosphereSection } from './components/WorldAtmosphereSection';
import { ArmoryHonorSection } from './components/ArmoryHonorSection';
import { ModesDeckFooterSection } from './components/ModesDeckFooterSection';
import { DownloadDialog } from './components/DownloadDialog';
import { useMountainScroll } from './hooks/useMountainScroll';

export function App() {
  const telemetry = useMountainScroll();
  const downloadDialogRef = useRef<HTMLDialogElement | null>(null);

  const openDownloadDialog = () => {
    downloadDialogRef.current?.showModal();
  };

  return (
    <>
      <MountainBackdrop />
      <VelocityTunnelCanvas
        velocityNorm={telemetry.velocityNorm}
        progress={telemetry.progress}
        reducedMotion={telemetry.reducedMotion}
      />

      <div className="alpen-page">
        <header className="top-nav">
          <div className="top-nav__inner">
            <a href="#summit" className="brand-lockup">
              <img
                src="./images/alpen-logo-mark.png"
                alt="ALPEN"
                className="brand-lockup__mark"
                width={34}
                height={34}
              />
              <span className="brand-lockup__word">ALPEN</span>
              <span className="brand-lockup__tag">PARVUS ORIGINALS</span>
            </a>

            <nav className="top-nav__links" aria-label="Navegação principal">
              <a href="#fisica">Física & Áudio</a>
              <a href="#mundo">Mundo & Clima</a>
              <a href="#armory">Armory</a>
              <a href="#modos">Modos</a>
            </nav>

            <div className="top-nav__actions">
              <button
                type="button"
                className="btn-secondary-glass btn-secondary-glass--sm"
                onClick={openDownloadDialog}
              >
                Windows
              </button>
              <a href="/play/" className="btn-primary-alu btn-primary-alu--sm">
                Jogar Agora
              </a>
            </div>
          </div>
        </header>

        <TelemetryRail telemetry={telemetry} />

        <main>
          <HeroSection onOpenDownload={openDownloadDialog} />
          <PhysicsAudioSection />
          <WorldAtmosphereSection />
          <ArmoryHonorSection />
          <ModesDeckFooterSection onOpenDownload={openDownloadDialog} />
        </main>
      </div>

      <DownloadDialog dialogRef={downloadDialogRef} />
    </>
  );
}

export default App;
