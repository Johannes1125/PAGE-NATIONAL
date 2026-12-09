import { BookOpen } from "lucide-react";

export default function EmptyState() {
  return (
    <div className="edition-state" role="status">
      <BookOpen size={32} strokeWidth={1.5} aria-hidden="true" />
      <h3>No conventions yet</h3>
      <p>Choose “Create convention” to start a draft with the title, dates, and venue. You can add the program and speakers as details come in.</p>
    </div>
  );
}
