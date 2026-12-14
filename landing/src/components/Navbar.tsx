import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';

interface NavbarProps {
  onOpenDownload: () => void;
}

const NAV_LINKS = [
  { href: '#experiencia', label: 'Atmosferas' },
  { href: '#fisica', label: 'Física e Áudio' },
  { href: '#montanha', label: 'Montanha' },
  { href: '#arsenal', label: 'Arsenal' },
  { href: '#modos', label: 'Modos' },
];

export function Navbar({ onOpenDownload }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <header className={`site-header ${scrolled || menuOpen ? 'is-scrolled' : ''}`}>
      <div className="site-header__inner">
        <a href="#topo" className="brand-lockup" onClick={() => setMenuOpen(false)}>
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
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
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
          <button
            type="button"
            className="site-menu-btn"
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu de navegação'}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          className="mobile-nav-panel"
          aria-label="Navegação móvel"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="mobile-nav-link"
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            className="mobile-nav-link mobile-nav-link--action"
            onClick={() => {
              setMenuOpen(false);
              onOpenDownload();
            }}
          >
            Baixar pacote Windows (.exe)
          </button>
        </nav>
      )}
    </header>
  );
}
