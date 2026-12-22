/**
 * One row of a remedy's leaflet: the heading in the margin, the text beside
 * it, ruled off from the next. Sections sit on one sheet, like the folded
 * paper in the box, rather than each in a card of its own.
 */
export function LeafletSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section className="grid gap-x-8 gap-y-2 border-t border-border px-5 py-6 first:border-t-0 sm:grid-cols-[11rem_minmax(0,1fr)] sm:px-7">
      <h3 className="text-2xl font-extrabold leading-none">{title}</h3>
      <div className="max-w-[68ch] leading-relaxed">{children}</div>
    </section>
  );
}
