import { slotLabel } from '../format';

const STEPS = ['placed', 'preparing', 'ready'];

// The paper ticket a student holds: big token number, pick-up time and live progress.
export default function TokenTicket({ order, compact = false }) {
  const step = STEPS.indexOf(order.status);

  return (
    <article className={`ticket ticket-${order.status} ${compact ? 'ticket-compact' : ''}`}>
      <div className="ticket-main">
        <p className="ticket-label">Token</p>
        <p className="ticket-number">{order.tokenNumber}</p>
        <p className="ticket-slot">Pick up at {slotLabel(order.pickupSlot)}</p>
      </div>

      <div className="ticket-progress" role="list" aria-label="Order progress">
        {STEPS.map((s, i) => (
          <div
            key={s}
            role="listitem"
            className={`step ${i <= step ? 'step-done' : ''} ${i === step ? 'step-current' : ''}`}
            aria-current={i === step ? 'step' : undefined}
          >
            <span className="step-dot" />
            <span className="step-name">{s === 'placed' ? 'Placed' : s === 'preparing' ? 'Preparing' : 'Ready'}</span>
          </div>
        ))}
      </div>
    </article>
  );
}
