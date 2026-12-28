import { CalendarDays, MapPin } from "lucide-react";
import ConventionActions, { type ConventionActionsProps } from "./ConventionActions";
import StatusBadge from "./StatusBadge";
import { conventionDates, lastUpdated } from "../convention-dates";

export default function ConventionCard(props: ConventionActionsProps) {
  const { convention } = props;
  const year = convention.start_date?.match(/^\d{4}/)?.[0];
  const generatedNumber = convention.convention_number === `${year}th Convention`;

  return (
    <article className="edition-card">
      <div className="edition-card__cover">
        <div>
          <span className="edition-card__identifier">{generatedNumber ? "Convention year" : convention.convention_number}</span>
          {year && <span className="edition-card__year">{year}</span>}
        </div>
        <StatusBadge status={convention.status} size="sm" />
      </div>
      <h3>{convention.title}</h3>
      <div className="edition-card__body">
        <p><CalendarDays size={17} aria-hidden="true" />{conventionDates(convention.start_date, convention.end_date)}</p>
        <p><MapPin size={17} aria-hidden="true" />{convention.location || "Venue to be confirmed"}</p>
        {convention.description && <p className="edition-description">{convention.description}</p>}
        <small>Updated {lastUpdated(convention.updated_at)}</small>
      </div>
      <ConventionActions {...props} />
    </article>
  );
}
