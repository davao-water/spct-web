import type { Ref } from "react";
import { Alert } from "antd";
import { Link } from "react-router";
import type { ICorrectionNotice } from "../../../hook/spct/attendee.corrections.hook";
import { registrationsDuplicatesPath } from "../../../routes/common/main.route";
import * as styles from "../../../styles/spct/corrections.css";

type IProps = {
  notice: ICorrectionNotice;
  noticeRef: Ref<HTMLDivElement>;
  onClose: () => void;
};

/** What the last correction did. Focus lands here after a save, so it's read out and its link is next. */
const CorrectionNotice = ({ notice, noticeRef, onClose }: IProps) => (
  <div ref={noticeRef} tabIndex={-1} className={styles.notice}>
    <Alert
      type={notice.tone}
      role="status"
      showIcon
      closable={{ "aria-label": "Dismiss" }}
      onClose={onClose}
      message={notice.title}
      description={
        <>
          {notice.body}
          {notice.duplicates && (
            <>
              {" "}
              <Link to={registrationsDuplicatesPath}>Open Duplicates</Link>
            </>
          )}
        </>
      }
    />
  </div>
);

export default CorrectionNotice;
