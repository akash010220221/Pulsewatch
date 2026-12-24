import Icon from './Icon.jsx';
import { useToast } from './Toast.jsx';

export default function CopyStatusLink({ slug }) {
  const toast = useToast();

  async function handleCopy() {
    const link = `${window.location.origin}/status/${slug}`;
    try {
      // Browsers allow this only on HTTPS and localhost.
      await navigator.clipboard.writeText(link);
      toast('Status page link copied');
    } catch {
      toast(`Could not copy. The link is ${link}`);
    }
  }

  return (
    <button type="button" onClick={handleCopy}>
      <Icon name="link" /> Copy status link
    </button>
  );
}
