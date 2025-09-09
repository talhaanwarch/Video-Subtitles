type Props = { value: number };

export default function ProgressBar({ value }: Props) {
  return (
    <div className="h-2 w-full rounded bg-gray-200 dark:bg-gray-800">
      <div
        className="h-2 rounded bg-brand transition-all"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}


