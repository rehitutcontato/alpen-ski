import type { MountainTelemetry } from '../hooks/useMountainScroll';

interface TelemetryRailProps {
  telemetry: MountainTelemetry;
}

export function TelemetryRail({ telemetry }: TelemetryRailProps) {
  return (
    <aside
      className="telemetry-rail"
      aria-label="Telemetria ao vivo da descida alpina"
    >
      <div className="telemetry-rail__header">
        <span>TELEMETRIA</span>
        <span className="telemetry-rail__live-dot" aria-hidden="true" />
      </div>

      <div className="telemetry-rail__metrics">
        <div className="telemetry-metric">
          <span className="telemetry-metric__label">ALTITUDE</span>
          <span className="telemetry-metric__value">
            {telemetry.altitudeMeters.toLocaleString('pt-BR')}m
          </span>
        </div>

        <div className="telemetry-metric">
          <span className="telemetry-metric__label">VELOCIDADE</span>
          <span className="telemetry-metric__value telemetry-metric__value--ice">
            {telemetry.speedKmh} KM/H
          </span>
        </div>

        <div className="telemetry-metric">
          <span className="telemetry-metric__label">INCLINAÇÃO</span>
          <span className="telemetry-metric__value">{telemetry.slopeDegrees}°</span>
        </div>
      </div>

      <div className="telemetry-rail__track-wrap">
        <div className="telemetry-rail__track" aria-hidden="true">
          <div className="telemetry-rail__fill" />
        </div>
        <div className="telemetry-rail__zone">
          <strong>{telemetry.zoneTitle}</strong>
          <span>{telemetry.zoneSub}</span>
        </div>
      </div>
    </aside>
  );
}
