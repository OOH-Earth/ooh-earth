import { Link } from 'react-router-dom';
import LegalPage, { BODY, H2, H3, LIST, LINK } from './LegalPage';
import Pending from './Pending';
import { CONTACT_EMAIL, OPERATOR, countryName } from '@/lib/legalConfig';

const EXT = { target: '_blank', rel: 'noopener noreferrer' };

export default function Privacy() {
  return (
    <LegalPage
      path="/privacy"
      title="Privacy"
      description="What personal information OOH Earth handles, why, who can see it, and how to ask about it."
      summary="This page explains what information OOH Earth handles when you browse, contact us and contribute, who can see it, and what you can do about it. It describes how the service works now. It does not promise that every system behaves perfectly."
    >
      <h2 className={H2} id="short">
        The short version
      </h2>
      <ul className={LIST}>
        <li>Photo files are not private. Anyone who has a photo’s link can open it.</li>
        <li>
          A photo can be uploaded as soon as you choose it, before you send your report and even if
          you never send it.
        </li>
        <li>
          Reports are listed publicly only if a moderator verifies them. You can send one without an
          account.
        </li>
        <li>
          Our host says data held in this app, including what you submit, can be used to train AI
          models.
        </li>
        <li>The host sets cookies recording which site or referral link brought you here.</li>
      </ul>

      <h2 className={H2} id="who">
        Who is responsible
      </h2>
      <p className={`mt-3 ${BODY}`}>
        OOH Earth is an early-stage open-source project run by {OPERATOR.name}, its {OPERATOR.role},
        who decides how personal information is used (the “controller”). OOH Earth is not a company
        or a charity and has no fiscal host.{' '}
        {OPERATOR.countryConfirmed
          ? `The project is run from ${countryName(OPERATOR.country)}. `
          : ''}
        Contact:{' '}
        <a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        , which the controller handles personally.
      </p>
      <Pending>
        confirm the country to state ({countryName(OPERATOR.country)} is on record) and whether
        email alone is enough contact detail where you operate. No home address is published.
      </Pending>

      <h2 className={H2} id="what">
        What we handle
      </h2>

      <h3 className={H3}>Accounts</h3>
      <p className={`mt-2 ${BODY}`}>
        You can sign in with an email address and password, or with Google. Accounts run on our
        host’s platform. We hold your email address, name, role and any profile details you add. You
        do not need an account to browse or to send a report.
      </p>

      <h3 className={H3}>Reports, checks and photographs</h3>
      <ul className={LIST}>
        <li>The photographs you upload.</li>
        <li>
          What you type: title, address, place type, notes, access notes, brand, operator and
          campaign details.
        </li>
        <li>
          The coordinates you pick, or your device’s position if you allow location access, and the
          time you sent it.
        </li>
        <li>
          An internal account number if you were signed in, or a marker saying the sender was
          anonymous.
        </li>
      </ul>
      <p className={`mt-3 ${BODY}`}>
        Our upload code redraws a photo in your browser before sending it, which removes camera data
        embedded in the file, including GPS. It cannot remove what the picture shows, and it cannot
        protect files sent to the platform by other means. We have not checked every upload made
        before this was in place.
      </p>

      <h3 className={H3}>Messages and contact forms</h3>
      <p className={`mt-2 ${BODY}`}>
        If you use a contact or sign-up form, we store your name, email address, message and any
        amount you mention, and try to send a copy to {CONTACT_EMAIL}. Our code does not pass these
        messages to an AI feature. If you email us, we receive what you send.
      </p>

      <h3 className={H3}>If we write to you or your organisation</h3>
      <p className={`mt-2 ${BODY}`}>
        This is separate from using the site. We sometimes email organisations, and some named
        individuals, to ask for advice or help, using an address published on their own website or
        in a public directory. We keep the address, where we found it, what we sent and any reply,
        on a computer used by the project. Messages are sent and received through Resend, an email
        delivery service, in its Japan region, with open and click tracking off, and a copy goes to
        the project owner’s mailbox. We use an AI tool (Claude, from Anthropic) to research public
        pages, write and send these messages and read replies. We rely on our interest in finding
        people who can help the project. Reply “no thanks” and we will not contact you again; we
        keep your address on a do-not-contact list for that purpose. Nothing in this correspondence
        is deleted automatically.
      </p>
      <Pending>
        confirm these outreach facts, decide how long to keep correspondence, and have an adviser
        check the lawful basis (especially for individuals), rules on unsolicited email, transfer
        safeguards, and what Resend and the AI provider keep or may train on.
      </Pending>

      <h3 className={H3}>Payments</h3>
      <p className={`mt-2 ${BODY}`}>
        If you use a checkout, you enter your payment details on the payment provider’s page
        (Stripe), under its privacy policy. We keep records of purchases and subscriptions.
      </p>

      <h3 className={H3}>AI features</h3>
      <p className={`mt-2 ${BODY}`}>
        Quick capture and the graffiti cameras do not send your photo to an AI feature. Some other
        tools send your photo or the text you type to an AI model through our host: the ad scanner,
        identification helpers, field-check suggestions, area search and image generation. The ad
        scanner is set to use an Anthropic model and area search a Google model; other tools use the
        host’s default. Results are suggestions and can be wrong. Separately, our host’s
        documentation says that on plans like ours, data held in the app, including what you submit,
        can be used to train AI models, and that there is no setting to opt out.
      </p>
      <Pending>
        the training statement comes from the host’s documentation for every plan below Enterprise.
        Confirm with the host what it covers, and decide whether to accept it, change plan or change
        host.
      </Pending>

      <h3 className={H3}>Stored in your browser</h3>
      <ul className={LIST}>
        <li>
          Unsent drafts and a queue of reports waiting for a connection, kept apart for each account
          on a shared device. They stay until sent or removed, including after you sign out.
        </li>
        <li>Your sign-in token, display preferences and a random session identifier.</li>
      </ul>

      <h3 className={H3}>Cookies and visitor tracking</h3>
      <p className={`mt-2 ${BODY}`}>
        Our host adds code that, without asking first, sets cookies recording the website that sent
        you here and any referral code in the link. They last 30 days. If your browser sends the
        Global Privacy Control signal, they are not set. You can also delete or block cookies in
        your browser. Our own usage analytics are switched off unless a visitor agrees, and the site
        does not currently ask, so none are collected by our code. Session recording was switched
        off when we last checked, on 27 December 2026. The host keeps technical logs to run the
        service.
      </p>
      <Pending>
        decide whether to turn the host’s visitor tracking off. If it stays on, a consent choice may
        be legally required before these cookies are set.
      </Pending>

      <h3 className={H3}>Other services your browser contacts</h3>
      <p className={`mt-2 ${BODY}`}>
        Loading pages also contacts other services, which see your IP address and browser details:
        Google Fonts; Open-Meteo (air quality for fixed example places, not your location); CARTO
        (map tiles); Wikimedia (some images; it sets its own cookie); and Google Firebase storage
        (some images). This list was observed on 28 December 2026 and may not cover every page.
      </p>

      <h2 className={H2} id="public">
        What is public
      </h2>
      <ul className={LIST}>
        <li>
          A verified record is public: its photo, position, details, dates and internal account
          number. Your email address is not shown on records.
        </li>
        <li>
          A record waiting for review is not listed. It can be read by moderators and
          administrators, and by you if you were signed in when you sent it. If you were signed out,
          you cannot open it afterwards.
        </li>
        <li>
          <strong>The photo file is different:</strong> anyone who has its link can open it, whether
          or not the record has been reviewed, and even after the record is removed if the file has
          not been deleted.
        </li>
        <li>Public profiles show the handle, description and other details entered for them.</li>
        <li>
          On-chain items show a wallet address and transaction details. Blockchain entries cannot be
          erased.
        </li>
      </ul>

      <h2 className={H2} id="why">
        Why we use it
      </h2>
      <p className={`mt-3 ${BODY}`}>
        To run accounts, show reviewed records on the maps, review and correct submissions, keep the
        service secure, and answer messages.
      </p>
      <Pending>
        lawful basis for each purpose, for review by an adviser. Starting proposal: accounts —
        performing our agreement with you; publishing and reviewing contributions, security and
        abuse — legitimate interests; answering messages — legitimate interests; optional analytics
        and non-essential cookies — consent.
      </Pending>

      <h2 className={H2} id="recipients">
        Who receives it, and where
      </h2>
      <p className={`mt-3 ${BODY}`}>
        Our host is Base44, a service run by Wix.com Ltd, a company in Israel. For your information
        in this app it acts as our processor. It says app data and public files are stored in the
        United States by default, and that it uses other companies (sub-processors) to run the
        service. Where transfers need safeguards, it says it relies on measures such as adequacy
        decisions and standard contractual clauses. See its{' '}
        <a className={LINK} href="https://base44.com/privacy-policy" {...EXT}>
          privacy policy
        </a>
        ,{' '}
        <a className={LINK} href="https://base44.com/about-us/legal/dpa" {...EXT}>
          data processing agreement
        </a>{' '}
        and{' '}
        <a className={LINK} href="https://trust.base44.com/" {...EXT}>
          trust centre
        </a>
        . Verified records are visible to anyone, anywhere.
      </p>

      <h2 className={H2} id="keeping">
        How long we keep it
      </h2>
      <p className={`mt-3 ${BODY}`}>
        There are no automatic deletion periods yet. Records stay while they are useful as public
        documentation or until removed. Account details stay while the account exists. Records of
        payments, entitlements and on-chain items are kept after account deletion. The host keeps
        earlier versions of records for 7 days, and deleted items and backups may persist for longer
        under its own schedule.
      </p>
      <Pending>
        decide how long to keep rejected and never-reviewed reports, unused uploads, contact-form
        messages and removal requests.
      </Pending>

      <h2 className={H2} id="removal">
        Removing things
      </h2>
      <ul className={LIST}>
        <li>
          <strong>One contribution:</strong> use the{' '}
          <Link to="/request-removal" className={LINK}>
            removal request page
          </Link>
          . It opens an email to us; it is not an automatic form. Ask for the photo files to be
          deleted too.
        </li>
        <li>
          <strong>Your account:</strong> Delete account on your Account page asks the platform to
          remove your location reports, adbust entries, quest and claim records, and your account,
          or to blank your profile if the account cannot be removed. It may not remove field checks,
          extra gallery photos, brand links or uploaded image files: ask us to remove those. It
          cannot be undone. Reports sent while signed out cannot be matched to you this way.
        </li>
      </ul>
      <p className={`mt-3 ${BODY}`}>
        Removal here does not recall copies other people already made, search-engine caches or
        backups. A licence already given for copies that have been shared may not be withdrawable,
        but that does not take away your privacy rights.
      </p>

      <h2 className={H2} id="rights">
        Your rights and complaints
      </h2>
      <p className={`mt-3 ${BODY}`}>
        You can ask for a copy of your information, to have it corrected or deleted, to limit or
        object to its use, to receive it in a portable form, or to withdraw consent where we rely on
        it. Email{' '}
        <a className={LINK} href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        . There is no export or download button: we handle these requests by email. Which rights can
        be enforced depends on where you are and which law applies. Please tell us first if
        something is wrong. You can also complain to a data protection regulator: in the United
        Kingdom the{' '}
        <a className={LINK} href="https://ico.org.uk/make-a-complaint/" {...EXT}>
          Information Commissioner’s Office
        </a>
        ; in Thailand the Office of the Personal Data Protection Committee; elsewhere, your local
        authority.
      </p>
      <Pending>the response time you can honestly keep.</Pending>

      <h2 className={H2} id="age">
        Age
      </h2>
      <p className={`mt-3 ${BODY}`}>
        Contributions are meant for people aged 18 or over. The site does not ask for or check your
        age.
      </p>

      <h2 className={H2} id="changes">
        Changes
      </h2>
      <p className={`mt-3 ${BODY}`}>
        The version and date are shown at the top. We will change them when the text changes, and
        will say what changed for anything significant. No effective version has been published yet.
      </p>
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
