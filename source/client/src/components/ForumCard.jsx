import { useNavigate } from 'react-router-dom';

const MAX_DESC = 120;

export default function ForumCard({ forum }) {
  const navigate = useNavigate();
  const description =
    forum.description && forum.description.length > MAX_DESC
      ? forum.description.slice(0, MAX_DESC) + '…'
      : forum.description;

  return (
    <button
      onClick={() => navigate(`/forum/${forum.id}`)}
      className="w-full text-left bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-sm transition flex flex-col gap-2"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">{forum.name}</h2>
        <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
          {forum._count?.messages ?? 0} messages
        </span>
      </div>
      {description && <p className="text-sm text-gray-600 dark:text-gray-400">{description}</p>}
      {forum.tags?.length > 0 && (
        <div className="flex gap-1 flex-wrap">
          {forum.tags.map((tag) => (
            <span
              key={tag.id}
              className="text-xs bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full"
            >
              {tag.name}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}
