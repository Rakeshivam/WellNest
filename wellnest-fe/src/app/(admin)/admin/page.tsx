import { Card, CardTitle } from '@/components/ui/Card';

export default function AdminOverviewPage() {
  return (
    <Card className="space-y-2">
      <CardTitle>Facility Governance &amp; Audit Ledger</CardTitle>
      <p className="text-sm text-slate-600">
        Manages care team roles, approved instruction templates, escalation SLA routes, and
        hash-chained audit ledger review.
      </p>
    </Card>
  );
}
