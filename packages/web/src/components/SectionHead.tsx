/** Poster section head: big headline on the left, a short lead on the right. */
export function SectionHead({ id, title, dim, children }: { id: string; title: string; dim?: boolean; children?: React.ReactNode }) {
  return (
    <div className="mb-12 grid items-end gap-4 lg:grid-cols-12 lg:gap-8">
      <h2 id={id} className="m-0 scroll-mt-24 text-headline lg:col-span-7">
        {title}
      </h2>
      {children && <p className={`m-0 max-w-[46ch] lg:col-span-5${dim ? ' text-on-accent-dim' : ''}`}>{children}</p>}
    </div>
  );
}
