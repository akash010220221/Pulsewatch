import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api.js';
import Dialog from './Dialog.jsx';
import Field from './Field.jsx';
import FormError from './FormError.jsx';
import { useToast } from './Toast.jsx';

// A dialog that adds a monitor, or edits the one passed in.
export default function MonitorForm({ monitor, onDone }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const save = useMutation({
    mutationFn: (values) =>
      monitor ? api.patch(`/monitors/${monitor.id}`, values) : api.post('/monitors', values),
    onSuccess: ({ monitor: saved }) => {
      queryClient.setQueryData(['monitors', saved.id], saved);
      queryClient.invalidateQueries();
      toast(monitor ? 'Changes saved' : 'Monitor added. The first check runs within a minute.');
      onDone();
    },
  });
  const fields = save.error?.fields ?? {};

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save.mutate({
      name: form.get('name'),
      url: form.get('url'),
      isPublic: form.has('isPublic'),
    });
  }

  return (
    <Dialog title={monitor ? 'Edit monitor' : 'Add a monitor'} onClose={onDone}>
      <form className="stack" onSubmit={handleSubmit} noValidate>
        <Field
          label="Name"
          name="name"
          defaultValue={monitor?.name}
          autoComplete="off"
          data-autofocus
          error={fields.name}
        />
        <Field
          label="URL"
          name="url"
          type="url"
          placeholder="https://example.com"
          defaultValue={monitor?.url}
          hint={monitor && 'Changing the URL restarts the failure count. Past checks are kept.'}
          error={fields.url}
        />
        <label className="checkbox">
          <input type="checkbox" name="isPublic" defaultChecked={monitor?.isPublic} />
          <span>
            Show on the public status page
            <br />
            <span className="muted">Visitors see the name, but not the URL.</span>
          </span>
        </label>
        <FormError error={save.error} />
        <div className="row">
          <button type="submit" className="primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={onDone}>
            Cancel
          </button>
        </div>
      </form>
    </Dialog>
  );
}
