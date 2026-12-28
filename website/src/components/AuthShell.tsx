export function AuthShell({ title, children, footer }: { title: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="wrap max-w-sm py-16">
      <h1 className="mb-6 !text-2xl">{title}</h1>
      <div className="card">{children}</div>
      {footer && <p className="mt-4 text-sm text-muted">{footer}</p>}
    </div>
  );
}
