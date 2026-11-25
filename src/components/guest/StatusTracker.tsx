import type { MessageKey } from '@/i18n/messages';
import { trackerSteps, type StepState } from '@/lib/tracker';
import type { Status } from '@/lib/types';
import { CheckIcon, CrossIcon, DotIcon, RingIcon } from './icons';

type Props = { status: Status; t: (key: MessageKey) => string };

/** Tanda tetap di sel tetap, agar status tidak hanya bergantung pada warna. */
function Mark({ state }: { state: StepState }) {
  switch (state) {
    case 'complete':
      return <CheckIcon />;
    case 'current':
      return <DotIcon />;
    case 'failed':
      return <CrossIcon />;
    default:
      return <RingIcon />;
  }
}

const STEP_LABEL: Record<'sent' | 'accepted' | 'done', MessageKey> = {
  sent: 'status_sent',
  accepted: 'status_accepted',
  done: 'status_done',
};

export function StatusTracker({ status, t }: Props) {
  const steps = trackerSteps(status);
  return (
    <ol className="flex flex-col gap-3" aria-label={t('statusTitle')}>
      {steps.map(({ key, state }) => (
        <li key={key} className="flex flex-col gap-1.5" aria-current={state === 'current' ? 'step' : undefined}>
          <div
            className={`flex items-center gap-2 font-display text-xl font-bold ${
              state === 'pending' ? 'text-ink-soft' : state === 'failed' ? 'text-madder' : 'text-ink'
            }`}
          >
            <span className="inline-flex h-7 w-7 items-center justify-center" aria-hidden="true">
              <Mark state={state} />
            </span>
            <span>
              {state === 'failed' ? t('status_failed') : t(STEP_LABEL[key])}
              <span className="sr-only">, {t(`stepState_${state}` as MessageKey)}</span>
            </span>
          </div>
          <div className="tube" data-state={state} aria-hidden="true">
            <div className="tube-fill" />
          </div>
        </li>
      ))}
    </ol>
  );
}
