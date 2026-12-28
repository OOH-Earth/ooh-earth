import { Link } from 'react-router-dom';
import LegalPage, { BODY, H2, LIST, LINK } from './LegalPage';
import Pending from './Pending';

export default function ContributorAgreement() {
  return (
    <LegalPage
      path="/contributor-agreement"
      title="Contributor agreement"
      description="What you promise when you submit a photograph or record to OOH Earth, and the limited permission you give us."
      summary="This explains what you confirm when you send a photograph or record to OOH Earth and the limited permission you give us in return. You keep your copyright."
    >
      <h2 className={H2} id="confirm">
        What you confirm
      </h2>
      <ul className={LIST}>
        <li>You are 18 or over. The site does not check this.</li>
        <li>You took the photograph, or you have permission from whoever did.</li>
        <li>
          To the best of your knowledge it shows no faces, vehicle plates, private interiors or
          other personal information, and no sensitive or private location.
        </li>
        <li>
          The place, time and notes are true to the best of your knowledge, and you did not trespass
          or damage anything to take it.
        </li>
        <li>
          You understand that the record is intended to be published once reviewed, that the photo
          file can be opened by anyone who has its link from the moment it is uploaded, and that you
          can ask for removal.
        </li>
      </ul>
      <p className={`mt-3 ${BODY}`}>
        Ticking or tapping cannot give you rights you do not hold. If the photograph is not yours to
        share, do not submit it.
      </p>

      <h2 className={H2} id="permission">
        The permission you give
      </h2>
      <p className={`mt-3 ${BODY}`}>
        You keep the copyright. You give OOH Earth a non-exclusive, worldwide permission, for as
        long as the contribution is on the service, to store, resize, display and technically
        operate it so it can appear on the site and in its sharing links, and to moderate it.
      </p>
      <ul className={LIST}>
        <li>
          Other people may view it and share links to it. This permission does not allow other
          people to copy, download and reuse your photograph for their own purposes.
        </li>
        <li>
          You can ask us to remove it, and we will deal with that as the removal page explains.
        </li>
        <li>
          We will not sell it or give a funder, advertiser or partner exclusive access to it under
          this permission.
        </li>
      </ul>
      <Pending>
        this is the recommended option (A: contributor keeps copyright, limited operating licence).
        The alternative (B: CC BY-SA 4.0 for contributions) would let anyone copy and adapt a
        contribution with credit and cannot be undone for copies already made. The owner must
        choose, and it should not be applied to past contributions.
      </Pending>

      <h2 className={H2} id="code">
        Code and data are separate
      </h2>
      <p className={`mt-3 ${BODY}`}>
        This agreement is about what you contribute. Four things are licensed separately. The
        software is open source under the GNU AGPL-3.0 licence. That licence covers code, not every
        photograph or record. The repository also carries a general statement that project content
        is CC BY-SA 4.0; it was written before this agreement existed and does not by itself
        describe what a contributor agreed to. Text and artwork made by the project follow that
        content notice. Records imported from other sources stay under their sources’ terms.
      </p>
      <Pending>
        reconcile the repository content notice and the footer with the licence the owner chooses.
      </Pending>

      <h2 className={H2} id="removal">
        Removal
      </h2>
      <p className={`mt-3 ${BODY}`}>
        See{' '}
        <Link to="/request-removal" className={LINK}>
          request removal
        </Link>{' '}
        and the{' '}
        <Link to="/privacy#removal" className={LINK}>
          privacy page
        </Link>
        . Removal from OOH Earth does not recall copies other people already made.
      </p>
    </LegalPage>
  );
}
