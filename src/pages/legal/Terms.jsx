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
          The features today are public maps and records, photo reports and field checks,
          AI-assisted identification tools and community pages. Wildlife and pollution reporting is
          not an available service. The Plans page offers a paid subscription through Stripe
          checkout; these draft terms do not yet set out its price, renewal, cancellation or refund
          terms.
        </li>
        <li>
          Some map records are reference points imported from other sources rather than reports by
          contributors.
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
        Contributions are for people aged 18 or over. The site does not ask for or check your age:
        by sending something you are saying you are old enough. Anyone can browse the maps. If you
        think an account or contribution belongs to someone under 18, tell us at{' '}
        <a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>{' '}
        and we will look into it.
      </p>
      <Pending>
        a tick-box declaration with a stored version would need an approved backend change. Decide
        whether to add it. A rule alone does not stop children using the site.
      </Pending>

      <Pending>
        confirm whether paid plans are really on sale. If so, payment terms are required before
        these terms can be final; if not, the checkout should be switched off.
      </Pending>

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
          Do not harass, identify or target people, publish personal details, faces, number plates
          or private addresses, fabricate evidence, make accusations you cannot support, or submit
          anything unlawful, abusive or misleading.
        </li>
        <li>Do not disturb wildlife or approach hazards to record them.</li>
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
        . We may suspend access that breaks these rules. If you disagree with a decision about your
        contribution or account, reply to the email about it, or write to us, and ask us to look
        again. This is a small project: the same person may review it.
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
