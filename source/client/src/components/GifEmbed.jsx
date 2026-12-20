import { useState } from 'react';

// Matches any http(s) URL in a message body.
const URL_RE = /(https?:\/\/[^\s<>"')]+)/g;

function isTenorHost(url) {
  try {
    const { hostname } = new URL(url);
    return hostname === 'tenor.com' || hostname.endsWith('.tenor.com');
  } catch {
    return false;
  }
}

// A URL can be embedded inline as a GIF when it points directly at an
// animated-image asset (e.g. https://media.tenor.com/<id>/<name>.gif).
function isDirectImage(url) {
  try {
    const { pathname } = new URL(url);
    return /\.(gif|webp|png|jpg|jpeg)$/i.test(pathname);
  } catch {
    return false;
  }
}

/**
 * Returns the URLs found in `content` that should be previewed inline.
 * - Direct image assets on Tenor hosts are always embedded.
 * - A tenor.com/view/... page link cannot be resolved to its media asset
 *   without the Tenor API, so those are embedded only when we can derive
 *   nothing better — see embedUrl() for the fallback rendering.
 */
function extractPreviewableUrls(content) {
  if (!content) return [];
  const urls = content.match(URL_RE) || [];
  const seen = new Set();
  return urls.filter((u) => {
    const key = u.replace(/[.,!?;:]+$/, ''); // strip trailing punctuation
    if (seen.has(key)) return false;
    seen.add(key);
    return isTenorHost(key) || isDirectImage(key);
  });
}

function GifFrame({ url }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
      >
        🎞 Open GIF in new tab
      </a>
    );
  }

  return (
    <div className="mt-1 max-w-xs sm:max-w-sm">
      {!loaded && (
        <div className="w-56 h-40 rounded-lg bg-gray-100 dark:bg-gray-700 animate-pulse" />
      )}
      <img
        src={url}
        alt="Shared GIF from Tenor"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        referrerPolicy="no-referrer"
        className={`rounded-lg border border-gray-200 dark:border-gray-700 max-h-72 w-auto max-w-full ${loaded ? '' : 'hidden'}`}
      />
    </div>
  );
}

/**
 * Renders inline GIF previews for Tenor links contained in a message.
 * Shown below the message card. Page-style links (tenor.com/view/...)
 * fall back to a compact clickable chip since their media URL cannot be
 * derived client-side without the Tenor API.
 */
export default function GifEmbed({ content }) {
  const urls = extractPreviewableUrls(content);
  if (urls.length === 0) return null;

  return (
    <div className="flex flex-col gap-1 items-start">
      {urls.map((url) =>
        isDirectImage(url) ? (
          <GifFrame key={url} url={url} />
        ) : (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 mt-1 text-xs px-2 py-1 rounded-full border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
            title={url}
          >
            🎞 Tenor GIF — open
          </a>
        )
      )}
    </div>
  );
}
