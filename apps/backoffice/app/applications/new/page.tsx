'use client';
import { useRouter } from 'next/navigation';
import { ApplicationForm } from '@/components/ApplicationForm';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { canOpen } from '@whitebank/ui/can';
import { useSession } from '@whitebank/ui/session';
import { Note, PageHeader } from '@whitebank/ui/ui';

/** New application (spec assisted-application-stepper). Only branch and loan officers get the form; the API checks again. */
export default function NewApplicationPage() {
  const router = useRouter();
  const { user } = useSession();
  const allowed = !!user && canOpen(user.role, '/applications/new');
  return (
    <Shell crumbs={[{ label: 'Applications', href: '/applications' }, { label: 'New application' }]}>
      <PageHeader icon={<Icon.plus />} title="New application" desc="For walk-in customers: choose the customer, enter the loan request, check the preview, then record consent and submit. Save a draft at any step." />
      {allowed
        ? <ApplicationForm onSaved={(app) => router.replace(`/cases/${app.id}`)} onSubmitted={(id) => router.push(`/cases/${id}`)} />
        : user && <Note>New applications are captured by branch and loan officers. Your role can open existing cases from your queue.</Note>}
    </Shell>
  );
}
