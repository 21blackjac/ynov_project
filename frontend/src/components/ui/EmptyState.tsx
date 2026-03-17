import React from "react";

type EmptyStateProps = {
  title?: string;
  description?: string;
  actionLabel?: string;
  onActionClick?: () => void;
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = "Nothing to show here yet",
  description,
  actionLabel,
  onActionClick,
}) => {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2 text-center text-gray-600 dark:text-gray-200">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && (
        <p className="max-w-md text-sm text-gray-500 dark:text-gray-300">
          {description}
        </p>
      )}
      {actionLabel && onActionClick && (
        <button
          type="button"
          onClick={onActionClick}
          className="mt-3 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

