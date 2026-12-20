import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const DEFAULT_EMOJIS = [
  '👍', '👎', '❤️', '😂', '😮',
  '😢', '😡', '🎉', '🔥', '👏',
  '💯', '🤔', '😍', '🙏', '💪',
  '✅', '👀', '🤣', '😎', '🫡',
];

// Panel height is 4 rows × 32 px + 16 px padding ≈ 150 px. Use a safe estimate.
const PANEL_HEIGHT = 160;

/**
 * A small floating emoji picker panel.
 * Opens above the trigger by default; flips below when there is not enough
 * space above (e.g. the first messages in the list).
 *
 * Props:
 *   anchorRef   — ref of the trigger button, used to measure vertical space
 *   onSelect(emoji)  — called when the user clicks an emoji
 *   onClose()        — called when the user clicks outside
 */
export default function EmojiPicker({ anchorRef, onSelect, onClose }) {
  const ref = useRef(null);
  const [openBelow, setOpenBelow] = useState(false);

  // Decide direction before paint to avoid a visible flip.
  useLayoutEffect(() => {
    if (anchorRef?.current) {
      const rect = anchorRef.current.getBoundingClientRect();
      setOpenBelow(rect.top < PANEL_HEIGHT);
    }
  }, [anchorRef]);

  // Close on outside click.
  useEffect(() => {
    function handlePointerDown(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        onClose?.();
      }
    }
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [onClose]);

  const positionClass = openBelow
    ? 'top-full mt-1'
    : 'bottom-full mb-1';

  return (
    <div
      ref={ref}
      className={`absolute z-50 ${positionClass} left-0 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg p-2 w-48`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="grid grid-cols-5 gap-1">
        {DEFAULT_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            onClick={() => { onSelect(emoji); onClose?.(); }}
            className="text-lg leading-none w-8 h-8 flex items-center justify-center rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/40 transition"
            title={emoji}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
