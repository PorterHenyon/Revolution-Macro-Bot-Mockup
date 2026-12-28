"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="wrap py-24 text-center"><h1>Something went wrong</h1><p className="mt-3 text-muted">The page could not be loaded.</p><button className="btn mt-6" onClick={reset}>Try again</button></div>;
}
