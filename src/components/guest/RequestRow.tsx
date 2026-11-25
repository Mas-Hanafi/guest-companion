'use client';

import { useId, useState } from 'react';
import type { MessageKey } from '@/i18n/messages';
import { MAX_NOTE_LENGTH, QTY_MAX, QTY_MIN, TYPE_TO_DEPARTMENT } from '@/lib/constants';
import type { RequestType } from '@/lib/types';
import { ChevronIcon, MinusIcon, PlusIcon, RequestIcon } from './icons';

export type SubmitInput = { type: RequestType; quantity?: number; note?: string };

type Props = {
  type: RequestType;
  isOpen: boolean;
  onToggle: () => void;
  onSubmit: (input: SubmitInput) => Promise<string | null>;
  t: (key: MessageKey) => string;
};

const DEPARTMENT_LABEL = { housekeeping: 'Housekeeping', fbs: 'FBS' } as const;

const stepperButton =
  'inline-flex h-14 w-14 items-center justify-center rounded-xl border border-control-border bg-control text-ink transition-colors hover:border-accent disabled:opacity-40';

export function RequestRow({ type, isOpen, onToggle, onSubmit, t }: Props) {
  const uid = useId();
  const buttonId = `${uid}-button`;
  const panelId = `${uid}-panel`;
  const noteId = `${uid}-note`;

  const [quantity, setQuantity] = useState(QTY_MIN);
  const [note, setNote] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsNote = type === 'room_service';
  const hasQuantity = type === 'extra_towel';

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (isSending) return;
    const trimmed = note.trim();
    if (needsNote && !trimmed) {
      setError(t('err_invalid_input'));
      document.getElementById(noteId)?.focus();
      return;
    }
    setError(null);
    setIsSending(true);
    const failure = await onSubmit({
      type,
      ...(hasQuantity ? { quantity } : {}),
      ...(trimmed ? { note: trimmed } : {}),
    });
    setIsSending(false);
    if (failure) setError(failure);
  }

  return (
    <li>
      <button
        type="button"
        id={buttonId}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex min-h-[88px] w-full items-center gap-4 rounded-2xl px-1 py-5 text-left"
      >
        <span className="shrink-0 text-accent">
          <RequestIcon type={type} size={34} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-display text-[1.4rem] font-bold leading-tight text-ink">{t(`type_${type}` as MessageKey)}</span>
          <span className="text-base text-ink-soft">{t(`type_${type}_hint` as MessageKey)}</span>
          <span className="mt-1 self-start rounded-full bg-tab px-3 py-0.5 text-sm font-semibold text-on-tab">
            {DEPARTMENT_LABEL[TYPE_TO_DEPARTMENT[type]]}
          </span>
        </span>
        <ChevronIcon className={`shrink-0 text-ink transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} />
      </button>

      {isOpen && (
        <form
          id={panelId}
          aria-labelledby={buttonId}
          onSubmit={handleSubmit}
          noValidate
          className="mb-4 flex flex-col gap-5 rounded-2xl border border-(--divider) bg-(--panel) p-5"
        >
          {hasQuantity && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-lg font-bold">{t('quantityLabel')}</legend>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  className={stepperButton}
                  aria-label={t('decreaseLabel')}
                  disabled={quantity <= QTY_MIN || isSending}
                  onClick={() => setQuantity((q) => Math.max(QTY_MIN, q - 1))}
                >
                  <MinusIcon />
                </button>
                <output aria-live="polite" className="w-14 text-center font-display text-4xl font-extrabold tabular-nums">
                  {quantity}
                </output>
                <button
                  type="button"
                  className={stepperButton}
                  aria-label={t('increaseLabel')}
                  disabled={quantity >= QTY_MAX || isSending}
                  onClick={() => setQuantity((q) => Math.min(QTY_MAX, q + 1))}
                >
                  <PlusIcon />
                </button>
              </div>
            </fieldset>
          )}

          <div className="flex flex-col gap-2">
            <label htmlFor={noteId} className="text-lg font-bold">
              {needsNote ? t('noteLabelRequired') : t('noteLabel')}
              {needsNote && <span className="ml-2 font-normal text-ink-soft">{t('requiredMark')}</span>}
            </label>
            <textarea
              id={noteId}
              rows={3}
              maxLength={MAX_NOTE_LENGTH}
              value={note}
              required={needsNote}
              aria-required={needsNote}
              aria-invalid={error !== null && needsNote && !note.trim()}
              placeholder={needsNote ? t('notePlaceholderRoomService') : undefined}
              onChange={(e) => setNote(e.target.value)}
              className="w-full resize-y rounded-xl border border-control-border bg-control px-4 py-3 text-lg text-ink placeholder:text-ink-soft focus:border-accent"
            />
            <p className="self-end text-sm tabular-nums text-ink-soft" aria-hidden="true">
              {note.length}/{MAX_NOTE_LENGTH}
            </p>
          </div>

          {error && (
            <p role="alert" className="text-lg font-semibold text-madder">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-3">
            <button
              type="submit"
              disabled={isSending}
              className="btn-primary h-14 w-full rounded-xl font-display text-xl font-bold disabled:opacity-60"
            >
              {isSending ? t('sending') : t('send')}
            </button>
            <button
              type="button"
              onClick={onToggle}
              disabled={isSending}
              className="h-12 w-full rounded-xl text-lg font-semibold text-ink underline underline-offset-4 disabled:opacity-60"
            >
              {t('cancel')}
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
