import { Link } from 'react-router-dom';
import LegalPage, { BODY, H2, H3, LIST, LINK } from './LegalPage';
import Pending from './Pending';
import { CONTACT_EMAIL, OPERATOR, countryName } from '@/lib/legalConfig';

export default function Privacy() {
  return (
    <LegalPage
      path="/privacy"
      title="Privacy"
      description="What personal information OOH Earth handles, why, who can see it, and how to ask about it."
      summary="This page explains what information OOH Earth handles when you browse, sign in and contribute, who can see it, and what you can do about it. It describes how the service works now. It is not legal advice, and it does not promise that every system behaves perfectly."
    >
      <h2 className={H2} id="who">
        Who is responsible
      </h2>
      <p className={`mt-3 ${BODY}`}>
        OOH Earth is an early-stage open-source project run by {OPERATOR.name}, its {OPERATOR.role},
        who decides how personal information is used. OOH Earth is not a company or charity.{' '}
        {OPERATOR.countryConfirmed
          ? `The project is run from ${countryName(OPERATOR.country)}. `
          : ''}
        Questions about your information go to{' '}
        <a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        , which the operator handles personally.
      </p>
      <Pending>
        the owner has confirmed he is the controller. Earlier facts place the operation in{' '}
        {countryName(OPERATOR.country)}; confirm that public description before this goes final. No
        home address, visa detail or incorporation claim is made.
      </Pending>

      <h2 className={H2} id="what">
        What we handle
      </h2>
      <h3 className={H3}>Account</h3>
      <p className={`mt-2 ${BODY}`}>
        Sign-in and account creation run on the Base44 platform, using email or Google sign-in. You
        can browse the maps without an account. Filing a report needs one.
      </p>
      <h3 className={H3}>Age declaration</h3>
      <p className={`mt-2 ${BODY}`}>
        Accounts and contributions are for people aged 18 or over. Before your first contribution
        you tick a box to say you are 18 or over. We keep only that you made the declaration and the
        wording version. We do not ask for a date of birth, identity documents or a photo of you,
        and we do not use an age-checking service. It is your own declaration and we do not verify
        it. Browsing does not need one.
      </p>
      <h3 className={H3}>What you contribute</h3>
      <ul className={LIST}>
        <li>Photographs you upload, and the notes, title, address and place type you enter.</li>
        <li>
          The coordinates you pick or that your device supplies when you allow location access.
        </li>
        <li>Time of submission, and the account that submitted it if you were signed in.</li>
      </ul>
      <p className={`mt-3 ${BODY}`}>
        Our upload code redraws a photo in your browser before it is sent. That drops embedded
        camera data such as GPS. We have tested this for the main upload paths, but we do not
        promise it for every file type or every route, and a photo may still show a place, a person
        or a vehicle plate. The coordinates and address you enter are saved on purpose and may be
        shown publicly once a record is approved.
      </p>
      <h3 className={H3}>Scanner and other AI features</h3>
      <p className={`mt-2 ${BODY}`}>
        If you use the ad scanner, the photo you choose is sent for analysis through the Base44
        integration. Results are suggestions only. We have not yet confirmed which model provider
        handles the photo or how long it keeps it, so we cannot tell you here.
      </p>
      <Pending>confirm the AI provider, its location and retention with the platform.</Pending>
      <h3 className={H3}>On your device</h3>
      <ul className={LIST}>
        <li>
          Unsent drafts and a queue of submissions waiting for a connection are saved in your
          browser storage. They are tied to the account that made them, so another account on the
          same device is not offered them.
        </li>
        <li>
          Your sign-in session is kept by the platform so you stay signed in. A setting for
          analytics consent is stored in your browser if you set one.
        </li>
      </ul>
      <h3 className={H3}>Hosting and visitor tracking</h3>
      <p className={`mt-2 ${BODY}`}>
        The site is hosted by Base44, which keeps operational logs. The platform can also add its
        own visitor cookies and, depending on its settings, session recording. Those are configured
        in the hosting dashboard, not in our code. We are checking the current setting and will
        state it here only once confirmed. Our own analytics code sends nothing unless you have
        granted it in your browser, and the site does not currently offer that choice.
      </p>
      <Pending>
        recheck whether session recording and visitor tracking are on in the hosting dashboard
        today, and decide whether to turn them off.
      </Pending>
      <h3 className={H3}>Other services your browser contacts</h3>
      <p className={`mt-2 ${BODY}`}>
        Pages load fonts from Google Fonts and an air-quality reading from Open-Meteo for fixed
        example places, not your location. Those requests reveal your IP address and browser details
        to those providers. Map tiles and further providers are still being listed, so this is not a
        complete inventory.
      </p>

      <h2 className={H2} id="public">
        What is public and what is private
      </h2>
      <ul className={LIST}>
        <li>
          New records are pending. By the way the database is set up, only the person who made a
          record and administrators can read a pending one. A moderator can mark it verified or
          rejected, and verified records can be shown to anyone with the location entered. We last
          confirmed this behaviour on production in August 2026 and have not retested it for this
          page.
        </li>
        <li>
          Your email address is not shown on records. Whether a display name or profile appears next
          to a contribution depends on the profile fields you fill in.
        </li>
        <li>
          Please do not submit private homes, faces or sensitive locations. If you see one, ask us
          to remove it (see below).
        </li>
      </ul>

      <h2 className={H2} id="why">
        Why we use it
      </h2>
      <p className={`mt-3 ${BODY}`}>
        To run your account, to show reviewed documentation on the maps, to moderate and correct
        records, to keep the service secure, and to answer your messages.
      </p>
      <Pending>
        the lawful basis for each purpose depends on who the controller is and where; it is for
        professional review, not for us to invent.
      </Pending>

      <h2 className={H2} id="recipients">
        Who receives it
      </h2>
      <ul className={LIST}>
        <li>Base44, our hosting and database platform.</li>
        <li>Google, if you choose Google sign-in, and Google Fonts when pages load.</li>
        <li>Open-Meteo, for air-quality readings loaded by pages.</li>
        <li>The analysis provider behind the scanner, if you use it (not yet confirmed).</li>
        <li>Anyone who can see a verified record, which is the public.</li>
      </ul>
      <p className={`mt-3 ${BODY}`}>
        These providers may handle data outside your country. We have not yet listed where.
      </p>

      <h2 className={H2} id="keeping">
        How long we keep it
      </h2>
      <p className={`mt-3 ${BODY}`}>
        We have not set fixed retention periods. We keep a contribution while it is useful as public
        documentation or until it is removed. Account details are kept while the account exists.
        Payment, subscription and on-chain records are kept after account deletion because they
        exist for financial and technical reasons. Backups and caches may hold copies for a time
        after removal.
      </p>
      <Pending>choose retention criteria for each data type.</Pending>

      <h2 className={H2} id="removal">
        Removing things
      </h2>
      <ul className={LIST}>
        <li>
          <strong>Remove one contribution:</strong> use the{' '}
          <Link to="/request-removal" className={LINK}>
            removal request page
          </Link>
          . Today this opens an email to us. It is not an automatic form.
        </li>
        <li>
          <strong>Delete your account:</strong> use Delete account on your Account page. It removes
          the reports, checks, photos and similar records linked to your account, up to 500 of each
          type in one run, and tells you if something could not be removed. It keeps payment,
          subscription, funding and on-chain records. It cannot be undone. Uploaded image files may
          remain in storage until removed on request. Submissions that were not linked to an account
          cannot be matched to you and are not removed by this.
        </li>
      </ul>
      <p className={`mt-3 ${BODY}`}>
        Removal here does not recall copies already made by other people, search-engine caches or
        backups. Open-licence permissions already granted by a contributor are not undone by
        removal, but they do not take away your privacy rights.
      </p>

      <h2 className={H2} id="rights">
        Your choices and rights
      </h2>
      <p className={`mt-3 ${BODY}`}>
        You can ask us to give you a copy of your information, correct it, delete it, or stop using
        it, by emailing{' '}
        <a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        . Which laws give you enforceable rights depends on where you live and who is responsible
        for the data. If you are in the UK, the Information Commissioner’s Office is the regulator;
        in Thailand it is the Personal Data Protection Committee. Other places have their own
        authorities. We do not promise a response time on this draft.
      </p>
      <Pending>
        decide the response time you can honestly keep, the age scope of the service, and whether UK
        or Thai rules apply to the operator. These need professional review.
      </Pending>
      <p className={`mt-6 ${BODY}`}>
        See also the{' '}
        <Link to="/terms" className={LINK}>
          terms
        </Link>{' '}
        and the{' '}
        <Link to="/contributor-agreement" className={LINK}>
          contributor agreement
        </Link>
        .
      </p>
    </LegalPage>
  );
}
