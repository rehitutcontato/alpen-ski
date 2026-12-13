import { useEffect, useState } from 'react';

interface NavbarProps {
  onOpenDownload: () => void;
}

export function Navbar({ onOpenDownload }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="site-header__inner">
        <a href="#topo" className="brand-lockup">
          <img
            src="./images/alpen-logo-mark.png"
            alt="ALPEN"
            className="brand-lockup__mark"
            width={28}
            height={28}
          />
          <span className="brand-lockup__word">ALPEN</span>
        </a>

        <nav className="site-nav" aria-label="Navegação principal">
          <a href="#experiencia">Atmosferas</a>
          <a href="#fisica">Física e Áudio</a>
          <a href="#montanha">Montanha</a>
          <a href="#arsenal">Arsenal</a>
          <a href="#modos">Modos</a>
        </nav>

        <div className="site-header__actions">
          <button
            type="button"
            className="btn-matte btn-matte--sm"
            onClick={onOpenDownload}
          >
            Windows
          </button>
          <a href="/play/" className="btn-pearl btn-pearl--sm">
            Jogar agora
          </a>
        </div>
      </div>
    </header>
  );
}
