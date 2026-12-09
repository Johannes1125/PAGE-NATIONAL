type LoadingSkeletonProps = {
  type: "cards" | "table";
};

export default function LoadingSkeleton({ type }: LoadingSkeletonProps) {
  if (type === "cards") {
    return (
      <div className="chapters-grid" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="chapters-skel chapters-skel--card h-56" />
        ))}
      </div>
    );
  }

  return (
    <div className="chapters-table-wrap" aria-hidden="true">
      {Array.from({ length: 6 }, (_, row) => (
        <div key={row} className="chapters-table-skeleton">
          {Array.from({ length: 5 }, (_, column) => (
            <div key={column} className="chapters-skel chapters-skel--sm h-4" />
          ))}
        </div>
      ))}
    </div>
  );
}
