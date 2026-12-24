import { useId } from 'react';

// A labelled input. Other props go to the input.
export default function Field({ label, hint, error, ...inputProps }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={note ? `${id}-note` : undefined}
        {...inputProps}
      />
      {note && (
        <p id={`${id}-note`} className={error ? 'error-text' : 'muted'}>
          {note}
        </p>
      )}
    </div>
  );
}
