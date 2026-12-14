/**
 * Lightweight effectiveness chart using CSS-only rendering.
 * No heavy chart library required.
 */

interface DataPoint {
  date: string;
  rating: number;
  mood: number | null;
  energyLevel: number | null;
  sleepQuality: number | null;
}

interface EffectivenessChartProps {
  data: DataPoint[];
}

const MAX_POINTS = 30;
const MAX_RATING = 5;

export function EffectivenessChart({
  data,
}: EffectivenessChartProps): React.JSX.Element {
  if (data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        Not enough data to show a chart.
      </p>
    );
  }

  const points = data.slice(-MAX_POINTS);

  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium">Effectiveness Over Time</h4>
      <div className="flex gap-2">
        {/* Rating scale */}
        <div className="flex h-32 flex-col justify-between text-right font-mono text-xs text-muted-foreground">
          <span>5</span>
          <span>3</span>
          <span>1</span>
        </div>
        <div className="relative flex h-32 flex-1 items-end gap-1 border-b border-l border-border pl-1">
          {points.map((point, i) => (
            <div
              key={`${point.date}-${i}`}
              className="group relative flex h-full max-w-12 flex-1 flex-col items-center justify-end"
            >
              <div
                role="img"
                aria-label={`${point.date}: rated ${point.rating} out of ${MAX_RATING}`}
                className="w-full min-w-[4px] rounded-t bg-chart-1 transition-opacity group-hover:opacity-80"
                style={{ height: `${(point.rating / MAX_RATING) * 100}%` }}
              />
              {/* Tooltip */}
              <div className="absolute bottom-full z-10 mb-1 hidden group-hover:block">
                <div className="whitespace-nowrap rounded-lg border bg-card p-2 text-xs shadow-lg">
                  <p className="font-medium">{point.date}</p>
                  <p>Rating: {point.rating}/5</p>
                  {point.mood && <p>Mood: {point.mood}/5</p>}
                  {point.energyLevel && <p>Energy: {point.energyLevel}/5</p>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex justify-between pl-6 text-xs text-muted-foreground">
        <span>{points[0]?.date}</span>
        {points.length > 1 && <span>{points[points.length - 1]?.date}</span>}
      </div>
      {points.length === 1 && (
        <p className="text-xs text-muted-foreground">
          Log another entry to see a trend.
        </p>
      )}
    </div>
  );
}
