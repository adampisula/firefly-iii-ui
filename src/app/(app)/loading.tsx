export default function Loading() {
  return (
    <div className="k-page" aria-busy="true">
      <span className="k-sr" role="status">
        Loading
      </span>
      <div className="k-skeleton" style={{ width: 220, height: 34 }} />
      <div className="k-skeleton" style={{ height: 140 }} />
      <div className="k-skeleton" style={{ height: 360 }} />
    </div>
  );
}
