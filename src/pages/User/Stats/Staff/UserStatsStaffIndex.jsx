import { useParams } from "@solidjs/router";
import { StatPeople } from "@/pages/User/Stats/People/StatPeople.scoped.jsx";

export function StatsMediaStaff() {
  const params = useParams();
  return <StatPeople type={params.type} group="staff" title="Staff" />;
}
