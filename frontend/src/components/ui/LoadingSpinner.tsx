import React from "react";

type LoadingSpinnerProps = {
  label?: string;
  fullPage?: boolean;
};

const baseContainer =
  "flex items-center justify-center gap-3 text-gray-600 dark:text-gray-200";

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  label = "Loading...",
  fullPage = false,
}) => {
  const containerClass = fullPage
    ? `${baseContainer} min-h-[50vh]`
    : baseContainer;

  return (
    <div className={containerClass} aria-busy="true" aria-live="polite">
      <div
        className="h-6 w-6 animate-spin rounded-full border-2 border-gray-300 border-t-blue-500"
        role="status"
      />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
};

