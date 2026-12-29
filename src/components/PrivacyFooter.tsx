export function PrivacyFooter({ href, label }: { href: string; label: string }) {
  return <footer className="privacy-footer"><a href={href}>{label}</a></footer>;
}
