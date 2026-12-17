export default function Footer() {
  return (
    <footer className="site-foot">
      <a href="/about">How it works</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <span>© {new Date().getFullYear()} UASE Tech Studio Ltd</span>
    </footer>
  );
}
