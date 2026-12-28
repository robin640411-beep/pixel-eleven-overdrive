import type { PlayerData, TeamKit } from '../game/types';
import { PortraitCanvas } from './PortraitCanvas';

type Plan = { inId: string; outId: string };

interface RotationProps {
  starters: PlayerData[];
  bench: PlayerData[];
  kit?: TeamKit;
  plan?: Plan;
  heading?: string;
  onChange: (plan?: Plan) => void;
}

export function Rotation({ starters, bench, kit, plan, heading, onChange }: RotationProps) {
  if (!bench.length) return null;

  const subIn = plan ? bench.find((p) => p.id === plan.inId) : undefined;
  const subOut = plan ? starters.find((p) => p.id === plan.outId) : undefined;

  return (
    <div className="rot-box">
      <div className="rot-head">
        <span>{heading ?? '🔄 11 分自動輪替（任一隊達 11 分死球換人）'}</span>
        <small>
          {subIn && subOut
            ? `${subIn.name} 上場 ⇄ 換下 ${subOut.name}`
            : '維持先發打滿全場'}
        </small>
      </div>

      {/* Step 1: Pick bench player to bring in (or keep starters) */}
      <div className="rot-row">
        <button
          type="button"
          className={`rot-chip ${!plan ? 'active' : ''}`}
          aria-pressed={!plan}
          onClick={() => onChange(undefined)}
        >
          <strong>維持先發</strong>
          <small>不換人</small>
        </button>
        {bench.map((p) => {
          const active = plan?.inId === p.id;
          return (
            <button
              type="button"
              key={p.id}
              className={`rot-chip ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => onChange({ inId: p.id, outId: plan?.outId ?? starters[0].id })}
            >
              {kit && <PortraitCanvas player={p} kit={kit} size={30} />}
              <span>
                <strong>+{p.name}</strong>
                <small>{p.role}</small>
              </span>
            </button>
          );
        })}
      </div>

      {/* Step 2: Only shown once a bench player is picked -> pick which starter rests! */}
      {plan && (
        <div className="rot-substep">
          <span className="rot-sublabel">換下哪位先發？</span>
          <div className="rot-row">
            {starters.map((p) => {
              const active = plan.outId === p.id;
              return (
                <button
                  type="button"
                  key={p.id}
                  className={`rot-chip out ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onChange({ ...plan, outId: p.id })}
                >
                  {kit && <PortraitCanvas player={p} kit={kit} size={28} />}
                  <span>
                    <strong>下 {p.name}</strong>
                    <small>{p.role}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
