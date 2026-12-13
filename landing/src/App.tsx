import { useRef } from 'react';
import { Navbar } from './components/Navbar';
import { AlpenHero } from './components/AlpenHero';
import { AtmosphereStageSection } from './components/AtmosphereStageSection';
import { BrandCraftStrip } from './components/BrandCraftStrip';
import { AlpineDivider } from './components/AlpenOrnaments';
import { PhysicsAudioWorkbench } from './components/PhysicsAudioWorkbench';
import { BiomesMosaicSection } from './components/BiomesMosaicSection';
import { ArmorySection } from './components/ArmorySection';
import { ModesCockpitSection } from './components/ModesCockpitSection';
import { ClosingFooterSection } from './components/ClosingFooterSection';
import { DownloadDialog } from './components/DownloadDialog';

export function App() {
  const downloadDialogRef = useRef<HTMLDialogElement | null>(null);

  const openDownloadDialog = () => {
    downloadDialogRef.current?.showModal();
  };

  return (
    <>
      <Navbar onOpenDownload={openDownloadDialog} />

      <main>
        <AlpenHero />
        <AtmosphereStageSection />
        <BrandCraftStrip />
        <AlpineDivider />
        <PhysicsAudioWorkbench />
        <AlpineDivider />
        <BiomesMosaicSection />
        <AlpineDivider />
        <ArmorySection />
        <AlpineDivider />
        <ModesCockpitSection onOpenDownload={openDownloadDialog} />
      </main>

      <ClosingFooterSection onOpenDownload={openDownloadDialog} />
      <DownloadDialog dialogRef={downloadDialogRef} />
    </>
  );
}

export default App;
