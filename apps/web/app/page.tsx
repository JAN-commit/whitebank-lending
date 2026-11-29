import { Landing } from '@whitebank/ui/landing';
import { SIGN_IN_HREF } from './links';

/** Customer site home: the shared public landing page (spec public-landing, ADR-002 R1 as amended by revamp-ui). */
export default function Home() {
  return <Landing signInHref={SIGN_IN_HREF} />;
}
