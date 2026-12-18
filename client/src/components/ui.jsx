import { useEffect, useId, useRef, useState } from 'react';

const buttonStyles = {
  primary: 'bg-blue-700 text-white hover:bg-blue-800',
  plain: 'border border-slate-300 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800',
  danger: 'bg-red-700 text-white hover:bg-red-800',
};

export const buttonClass = (kind = 'primary') => (
  `inline-flex items-center justify-center rounded-lg px-4 py-2.5 font-medium disabled:opacity-60 ${buttonStyles[kind]}`
);

export function Button({ kind, className = '', ...props }) {
  return <button type="button" className={`${buttonClass(kind)} ${className}`} {...props} />;
}

export const linkClass = 'font-medium text-blue-700 underline underline-offset-4 dark:text-blue-400';

export function Card({ title, children }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <h2 id={id} className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function Field({ label, hint, error, type = 'text', ...props }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = type === 'password';
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && shown ? 'text' : type}
          aria-invalid={Boolean(error)}
          aria-describedby={note ? `${id}-note` : undefined}
          className={`w-full rounded-lg border bg-white px-3 py-2.5 dark:bg-slate-950 ${isPassword ? 'pr-16' : ''} ${error ? 'border-red-600 dark:border-red-400' : 'border-slate-400 dark:border-slate-600'}`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            aria-pressed={shown}
            aria-label={`Show ${label.toLowerCase()}`}
            onClick={() => setShown(!shown)}
            className="absolute inset-y-0 right-0 rounded-lg px-3 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            {shown ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-slate-400'}`}>
          {note}
        </p>
      )}
    </div>
  );
}

/*
 * A form that checks its fields, sends them, and shows what went wrong.
 * `fields` describes the inputs, `check` returns problems by field name,
 * and `onSubmit` receives the values.
 */
export function Form({ fields, check, onSubmit, submitLabel, kind, children }) {
  const form = useRef(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');

  // Moves to the first field that needs attention
  useEffect(() => {
    if (Object.keys(errors).length) form.current.querySelector('[aria-invalid="true"]')?.focus();
  }, [errors]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(form.current));
    const found = check?.(values) ?? {};
    setErrors(found);
    setMessage('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await onSubmit(values);
      form.current?.reset();
    } catch (problem) {
      setErrors(problem.fields ?? {});
      if (!Object.keys(problem.fields ?? {}).length) setMessage(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="mt-5 space-y-5">
      {fields.map(({ name, ...field }) => (
        <Field key={name} name={name} error={errors[name]} {...field} />
      ))}
      <p role="alert" className="text-red-700 empty:hidden dark:text-red-400">{message}</p>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" kind={kind} disabled={busy}>{busy ? 'One moment…' : submitLabel}</Button>
        {children}
      </div>
    </form>
  );
}
