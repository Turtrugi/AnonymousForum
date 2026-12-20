import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || '';

const TEXT_LIKE = /^(text\/|application\/(json|xml))/;

export default function FileViewer({ attachment }) {
  const fileUrl = `${API_URL}/api/files/${attachment.id}`;

  if (TEXT_LIKE.test(attachment.mimeType)) {
    return <TextPane url={fileUrl} />;
  }

  if (attachment.mimeType === 'application/pdf') {
    return (
      <iframe
        src={fileUrl}
        title={attachment.filename}
        className="mt-2 w-full h-96 border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-900"
      />
    );
  }

  return (
    <a
      href={fileUrl}
      download={attachment.filename}
      className="mt-1 inline-block text-sm text-indigo-600 dark:text-indigo-400 hover:underline"
    >
      Download file
    </a>
  );
}

function TextPane({ url }) {
  const [text, setText] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch(url)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error('Failed to load'))))
      .then((t) => !cancelled && setText(t))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (error) return <p className="text-xs text-red-500 mt-1">{error}</p>;
  if (text === null) return <p className="text-xs text-gray-400 mt-1">Loading…</p>;

  return (
    <pre className="mt-2 max-h-72 overflow-auto bg-gray-900 text-gray-100 text-xs rounded-lg p-3 whitespace-pre">
      {text}
    </pre>
  );
}
