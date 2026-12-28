import Link from "next/link";
export default function NotFound() {
  return <div className="wrap py-24 text-center"><h1>Page not found</h1><p className="mt-3 text-muted">The page does not exist or is no longer public.</p><Link className="btn mt-6" href="/">Go to Overview</Link></div>;
}
