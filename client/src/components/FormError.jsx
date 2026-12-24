// Shows an error that no single field explains.
export default function FormError({ error }) {
  if (!error || Object.keys(error.fields ?? {}).length > 0) return null;
  return (
    <p className="error-text" role="alert">
      {error.message}
    </p>
  );
}
