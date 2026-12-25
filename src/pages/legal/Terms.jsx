import { Link } from 'react-router-dom';
import LegalPage, { BODY, H2, LIST, LINK } from './LegalPage';
import Pending from './Pending';
import { CONTACT_EMAIL } from '@/lib/legalConfig';

export default function Terms() {
  return (
    <LegalPage
      path="/terms"
      title="Terms of use"
      description="The plain rules for using OOH Earth: what it is, what you may contribute, moderation and removal."
      summary="OOH Earth is a community documentation tool for outdoor advertising and public-space records. These terms set out the rules for using it. Nothing here limits rights you have by law."
    >
      <h2 className={H2} id="service">
        What the service is
      </h2>
      <ul className={LIST}>
        <li>
          Maps, records and photographs are community documentation. They are observations, not
          legal, scientific or professional advice, and not proof of fault.
        </li>
        <li>
          OOH Earth is not an emergency service. If someone is in danger, contact the local
          emergency number.
        </li>
        <li>
          The site is an early-stage project. We may change, pause or remove features, and some are
          experimental.
        </li>
        <li>
          Nothing here is endorsed by, or connected to, any public body, institution or advertiser
          unless a page says so.
        </li>
      </ul>

      <h2 className={H2} id="age">
        Who may contribute
      </h2>
      <p className={`mt-3 ${BODY}`}>
        Accounts and contributions are limited to people aged 18 or over, based on your own
        declaration. We do not verify age. Anyone can browse the maps. If you think an account or
        contribution belongs to someone under 18, tell us at{' '}
        <a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>{' '}
        and we will look into it.
      </p>

      <h2 className={H2} id="use">
        Using it responsibly
      </h2>
      <ul className={LIST}>
        <li>Submit honest, lawful observations and say what you saw, not what you assume.</li>
        <li>
          Do not trespass, climb, damage property or take risks to take a photograph. A record on
          OOH Earth is never permission to enter or change a site.
        </li>
        <li>
          Do not identify or target private people, publish faces, plates or private addresses, or
          submit anything unlawful, abusive or misleading.
        </li>
        <li>Do not attack the service, scrape it in bulk, or try to access other people’s data.</li>
        <li>
          AI suggestions, such as scanner results, can be wrong. Check them before you rely on or
          submit them.
        </li>
      </ul>

      <h2 className={H2} id="contributions">
        Your contributions
      </h2>
      <p className={`mt-3 ${BODY}`}>
        What you submit stays yours, subject to the permission described in the{' '}
        <Link to="/contributor-agreement" className={LINK}>
          contributor agreement
        </Link>
        . You must only submit what you have the right to submit.
      </p>

      <h2 className={H2} id="moderation">
        Moderation and removal
      </h2>
      <p className={`mt-3 ${BODY}`}>
        New records are reviewed before they are shown publicly. We may hold, reject, correct, blur
        or remove a record, and approval is a publication check, not a check that a record is
        accurate or has been verified in the field. To report a problem or ask for removal, see{' '}
        <Link to="/request-removal" className={LINK}>
          request removal
        </Link>
        . We may suspend access that breaks these rules.
      </p>

      <h2 className={H2} id="liability">
        Limits of the service
      </h2>
      <p className={`mt-3 ${BODY}`}>
        We try to run the service with reasonable care but cannot promise it will always be
        available, accurate or free of errors. These terms do not exclude or limit anything the law
        does not allow us to exclude or limit.
      </p>
      <Pending>
        governing law, where disputes are heard, and any further liability wording depend on who the
        operator is and where. They are for professional review and are left out on purpose.
      </Pending>

      <h2 className={H2} id="contact">
        Contact
      </h2>
      <p className={`mt-3 ${BODY}`}>
        <a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        . See also the{' '}
        <Link to="/privacy" className={LINK}>
          privacy page
        </Link>
        .
      </p>
    </LegalPage>
  );
}
