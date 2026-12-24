import { useId } from 'react';

// A labelled input. `action` is a button shown beside it. Other props go to the input.
export default function Field({ label, hint, error, action, ...inputProps }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={action && 'input-with-button'}>
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={note ? `${id}-note` : undefined}
          {...inputProps}
        />
        {action}
      </div>
      {note && (
        <p id={`${id}-note`} className={error ? 'error-text' : 'muted'}>
          {note}
        </p>
      )}
    </div>
  );
}
