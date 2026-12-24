import Link from "next/link";

export default function NotFound() {
  return (
    <div className="k-message">
      <h1>Nothing here</h1>
      <p className="k-muted">It may have been deleted, or the link is wrong.</p>
      <Link className="k-btn k-btn--primary" href="/">
        Go to the overview
      </Link>
    </div>
  );
}
