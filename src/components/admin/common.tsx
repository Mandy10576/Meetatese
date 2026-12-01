import { useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { errorText } from '../../features/admin/api';
import { CATALOG_KEY } from '../../features/catalog/CatalogContext';
import { Alert } from '../../features/auth/ui';

export type Message = { kind: 'ok' | 'err'; text: string } | null;

/** Runs a change, reports the result and refreshes admin and shop data. */
export function useAction() {
  const queries = useQueryClient();
  const [message, setMessage] = useState<Message>(null);
  const mutation = useMutation({
    mutationFn: (job: { run: () => Promise<unknown>; done: string }) => job.run(),
    onMutate: () => setMessage(null),
    onSuccess: (_, job) => setMessage({ kind: 'ok', text: job.done }),
    onError: (error) => setMessage({ kind: 'err', text: errorText(error) }),
    onSettled: () => Promise.all([
      queries.invalidateQueries({ queryKey: ['admin'] }),
      queries.invalidateQueries({ queryKey: CATALOG_KEY }),
    ]),
  });
  return {
    message,
    busy: mutation.isPending,
    /** Resolves to true when the change succeeded. */
    run: (run: () => Promise<unknown>, done: string) => mutation.mutateAsync({ run, done }).then(() => true, () => false),
    clear: () => setMessage(null),
  };
}

export function Notice({ message }: { message: Message }) {
  return message ? <Alert kind={message.kind}>{message.text}</Alert> : null;
}

export function Loading({ query, children }: { query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }; children: ReactNode }) {
  if (query.isPending) return <span className="spinner address-spinner" role="status" aria-label="Loading" />;
  if (query.isError) {
    return (
      <>
        <Alert kind="err">{errorText(query.error)}</Alert>
        <button type="button" className="btn btn-outline" onClick={() => void query.refetch()}>Try again</button>
      </>
    );
  }
  return <>{children}</>;
}

/** A button that asks once before doing something that cannot be undone. */
export function ConfirmButton({ label, question, onConfirm, disabled }: { label: string; question: string; onConfirm: () => void; disabled?: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="link-btn" disabled={disabled} onClick={() => setAsking(true)}>{label}</button>;
  return (
    <span className="confirm">
      <span>{question}</span>
      <button type="button" className="link-btn danger" disabled={disabled} onClick={() => { setAsking(false); onConfirm(); }}>Yes</button>
      <button type="button" className="link-btn" onClick={() => setAsking(false)}>No</button>
    </span>
  );
}
