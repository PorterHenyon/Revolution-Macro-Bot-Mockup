/** A plain link on purpose: it leaves the site, so it must not be prefetched. */
export function DiscordButton({ label = "Sign in with Discord" }: { label?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a href="/auth/discord" className="btn w-full !border-[#5865f2] !bg-[#5865f2] !text-white hover:!bg-[#4752c4]">{label}</a>
  );
}
