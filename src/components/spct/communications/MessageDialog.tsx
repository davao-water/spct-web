import { Alert, Button, Form, Input, Modal, Skeleton } from "antd";
import StatusPill from "../../common/status/StatusPill";
import MailCopy from "./MailCopy";
import ReviewDialog from "./ReviewDialog";
import { CAMPAIGN_PILL } from "./comm.utils";
import type { ICampaignRow } from "../../../models/data/spct/spct.comm.response";
import { useCommMessageHook } from "../../../hook/spct/comm.message.hook";
import * as styles from "../../../styles/spct/comm.css";

type IProps = { row?: ICampaignRow; onClose: () => void };

/** One message: facts, wording, and edit / review / cancel as its status allows. */
const MessageDialog = ({ row, onClose }: IProps) => {
  const h = useCommMessageHook(row, onClose);
  const pill = h.status ? CAMPAIGN_PILL[h.status] : undefined;

  const footer = h.cancelling
    ? [
        <Button key="keep" onClick={h.stopCancel}>
          Keep it
        </Button>,
        <Button key="confirm" type="primary" danger loading={h.isCancelling} onClick={h.confirmCancel}>
          {h.isDraft ? "Discard draft" : "Cancel sending"}
        </Button>,
      ]
    : [
        ...(h.isSent
          ? [
              <Button key="log" onClick={h.deliveries}>
                Delivery log
              </Button>,
            ]
          : []),
        ...(h.isDraft || h.canCancel
          ? [
              <Button key="cancel" danger onClick={h.startCancel}>
                {h.isDraft ? "Discard draft" : "Cancel sending"}
              </Button>,
            ]
          : []),
        ...(h.isDraft
          ? [
              <Button key="edit" onClick={h.edit}>
                Edit draft
              </Button>,
              <Button key="review" type="primary" onClick={h.startReview}>
                Review delivery
              </Button>,
            ]
          : []),
      ];

  return (
    <>
      <Modal
        open={h.open}
        title={
          <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            Message {pill && <StatusPill tone={pill.tone}>{pill.label}</StatusPill>}
          </span>
        }
        onCancel={h.close}
        styles={{ content: h.themeVars }}
        width={640}
        destroyOnHidden
        footer={footer}
      >
        {h.loadError ? (
          <Alert type="error" showIcon message={h.loadError} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
        ) : h.isLoading ? (
          <Skeleton active title={false} paragraph={{ rows: 8 }} />
        ) : (
          <>
            {h.notice && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={h.notice} />}
            <dl className={styles.facts}>
              {h.facts.map((f) => (
                <div key={f.label} style={{ display: "contents" }}>
                  <dt className={styles.factLabel}>{f.label}</dt>
                  <dd className={styles.factValue}>{f.value}</dd>
                </div>
              ))}
            </dl>
            <MailCopy head="Template text · tokens fill in per person" subject={h.subject} text={h.body ?? ""} pass={h.pass} />

            {h.cancelling && (
              <Form layout="vertical" requiredMark={false} style={{ marginTop: 16 }} onFinish={h.confirmCancel}>
                <p className={styles.listNote} style={{ marginBottom: 8 }}>
                  {h.isDraft
                    ? "The draft is set aside and can't be approved."
                    : "Copies not yet handed to the mail service stop now. Copies already sent stay sent and on record."}
                </p>
                <Form.Item label="Reason" validateStatus={h.reasonError ? "error" : undefined} help={h.reasonError}>
                  <Input
                    aria-label="Reason"
                    maxLength={500}
                    value={h.reason}
                    onChange={(e) => h.setReason(e.target.value)}
                    placeholder="e.g. Wrong date in the text"
                    autoFocus
                  />
                </Form.Item>
              </Form>
            )}

            {h.error && <Alert type="error" showIcon style={{ marginTop: 12 }} message={h.error} />}
          </>
        )}
      </Modal>
      <ReviewDialog campaignId={h.review?.campaignId} sendAt={h.review?.sendAt} onClose={h.closeReview} onApproved={h.onApproved} />
    </>
  );
};

export default MessageDialog;
