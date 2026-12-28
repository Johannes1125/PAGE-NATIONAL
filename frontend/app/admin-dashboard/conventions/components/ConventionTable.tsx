import ConventionActions, { type ConventionActionsProps } from "./ConventionActions";
import StatusBadge from "./StatusBadge";
import { conventionDates, lastUpdated } from "../convention-dates";
import type { Convention } from "../types";

type ConventionTableProps = Omit<ConventionActionsProps, "convention"> & { conventions: Convention[] };

export default function ConventionTable({ conventions, ...actions }: ConventionTableProps) {
  return (
    <table className="edition-table" aria-label="Convention directory">
      <thead>
        <tr>
          {["Convention", "Dates and venue", "Publication", "Actions"].map(label => <th key={label} scope="col">{label}</th>)}
        </tr>
      </thead>
      <tbody>
        {conventions.map(convention => (
          <tr key={convention.id}>
            <th scope="row">
              <span className="edition-number">{convention.convention_number}</span>
              <strong>{convention.title}</strong>
            </th>
            <td>
              {conventionDates(convention.start_date, convention.end_date)}
              <span className="edition-table__note">{convention.location || "Venue to be confirmed"}</span>
            </td>
            <td>
              <StatusBadge status={convention.status} size="sm" />
              <span className="edition-table__note">Updated {lastUpdated(convention.updated_at)}</span>
            </td>
            <td><ConventionActions convention={convention} {...actions} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
