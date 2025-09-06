type Props = {
  title: string;
  value: string | number;
  subtitle?: string;
};

export default function AnalyticsCard({ title, value, subtitle }: Props) {
  return (
    <div className="card">
      <div className="text-sm text-gray-500">{title}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {subtitle && <div className="mt-1 text-xs text-gray-500">{subtitle}</div>}
    </div>
  );
}


