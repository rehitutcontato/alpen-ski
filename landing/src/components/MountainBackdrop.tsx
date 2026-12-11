export function MountainBackdrop() {
  return (
    <div className="mountain-backdrop" aria-hidden="true">
      <div className="backdrop-stage backdrop-stage--summit" />
      <div className="backdrop-stage backdrop-stage--golden" />
      <div className="backdrop-stage backdrop-stage--night" />
      <div className="mountain-backdrop__vignette" />
      <div className="mountain-backdrop__scanlines" />
      <div className="horizon-grid__reticle" />
    </div>
  );
}
