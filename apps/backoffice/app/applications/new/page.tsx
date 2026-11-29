'use client';
import { useRouter } from 'next/navigation';
import { ApplicationForm } from '@/components/ApplicationForm';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { PageHeader } from '@whitebank/ui/ui';

export default function NewApplicationPage() {
  const router = useRouter();
  return (
    <Shell crumbs={[{ label: 'Applications' }, { label: 'New assisted application' }]}>
      <div className="crumb"><a href="/applications">Applications</a> / New assisted application</div>
      <PageHeader icon={<Icon.plus />} title="New assisted application" desc="For walk-in customers. Uses the same configured form, rules and decision pipeline as the other channels. Save a draft at any time." />
      <ApplicationForm onSaved={(app) => router.replace(`/cases/${app.id}`)} onSubmitted={(id) => router.push(`/cases/${id}`)} />
    </Shell>
  );
}
