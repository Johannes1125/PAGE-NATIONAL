export default function LoadingSkeleton() {
  return (
    <div className="edition-grid" role="status" aria-label="Loading conventions">
      {[0, 1, 2].map(key => (
        <div className="edition-placeholder" key={key} aria-hidden="true">
          <i /><i /><i />
        </div>
      ))}
    </div>
  );
}
