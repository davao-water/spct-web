import { Alert, Button, DatePicker, Form, Input, Radio, Select, Skeleton, Switch, Tooltip } from "antd";
import CommTop from "../../../components/spct/communications/CommTop";
import MailCopy from "../../../components/spct/communications/MailCopy";
import ReviewDialog from "../../../components/spct/communications/ReviewDialog";
import { TOKEN_HINT, unknownToken } from "../../../components/spct/communications/comm.utils";
import { useCommComposeHook, type ICommForm } from "../../../hook/spct/comm.compose.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/comm.css";

const tokenRule = { validator: (_: unknown, v: string | undefined) => (unknownToken(v) ? Promise.reject(new Error(unknownToken(v))) : Promise.resolve()) };

/** Compose: template, audience, wording with {tokens}, pass, timing; save as a draft or review it for approval. */
const CommCompose = () => {
  const h = useCommComposeHook();

  return (
    <>
      <CommTop showCompose={h.isEditing} />

      {h.loadError ? (
        <Alert type="error" showIcon message={h.loadError} action={<Button size="small" onClick={h.retry}>Try again</Button>} />
      ) : h.isLoading ? (
        <section className={`${card} ${cms.cardBody}`}>
          <Skeleton active title={false} paragraph={{ rows: 10 }} />
        </section>
      ) : (
        <div className={styles.compose}>
          <section className={card} aria-labelledby="comm-compose">
            <div className={cms.cardHead}>
              <h2 id="comm-compose" className={cms.cardTitle}>
                {h.isEditing ? "Edit draft" : "New email"}
              </h2>
              <span className={cms.cardNote}>Nothing is sent until the review is approved.</span>
            </div>
            <div className={cms.cardBody}>
              {h.locked && (
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 16 }}
                  message={`This message is ${h.lockedStatus?.toLowerCase()}, so it can't change. Cancel it in Messages and draft a new one.`}
                  action={<Button size="small" onClick={h.toMessages}>Messages</Button>}
                />
              )}
              {h.notice && <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={h.notice} />}
              {h.templatesError && <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={h.templatesError} />}

              <Form<ICommForm>
                form={h.form}
                layout="vertical"
                requiredMark={false}
                initialValues={h.initial}
                disabled={h.locked}
                onFinish={h.saveDraft}
              >
                <div className={styles.pair}>
                  <Form.Item name="template" label="Message template">
                    <Select allowClear placeholder="No template (custom message)" aria-label="Message template" options={h.templateOptions} onChange={h.onTemplate} />
                  </Form.Item>
                  <Form.Item name="audienceKind" label="Audience" rules={[{ required: true, message: "Choose an audience." }]}>
                    <Select aria-label="Audience" options={h.audienceOptions} onChange={h.onAudience} />
                  </Form.Item>
                </div>
                <p className={styles.kindNote}>{h.kindNote}</p>

                {h.isIndividual ? (
                  <Form.Item name="attendeeId" label="Petrean" rules={[{ required: true, message: "Choose who gets this message." }]}>
                    <Select
                      showSearch
                      aria-label="Petrean"
                      placeholder="Search by name or reference"
                      filterOption={false}
                      onSearch={h.setPeopleSearch}
                      loading={h.peopleLoading}
                      options={h.peopleOptions}
                      notFoundContent={h.peopleLoading ? "Searching…" : "No active registration matches."}
                    />
                  </Form.Item>
                ) : (
                  <Form.Item name="batch" label="Batch">
                    <Select allowClear showSearch aria-label="Batch" placeholder="All batches" options={h.batchOptions} optionFilterProp="label" />
                  </Form.Item>
                )}

                <Form.Item
                  name="subject"
                  label="Subject"
                  rules={[{ required: true, whitespace: true, message: "Enter a subject." }, tokenRule]}
                >
                  <Input ref={h.subjectRef} maxLength={150} aria-label="Subject" onFocus={() => h.onFocusField("subject")} />
                </Form.Item>
                <Form.Item name="body" label="Message" rules={[{ required: true, whitespace: true, message: "Enter a message." }, tokenRule]}>
                  <Input.TextArea
                    ref={h.bodyRef}
                    rows={8}
                    maxLength={4000}
                    showCount
                    aria-label="Message"
                    onFocus={() => h.onFocusField("body")}
                  />
                </Form.Item>
                <div className={styles.tokens} role="group" aria-label="Insert a personal detail">
                  {h.tokens.map((t) => (
                    <Tooltip key={t} title={TOKEN_HINT[t]}>
                      <button type="button" className={styles.token} onClick={() => h.insertToken(t)} disabled={h.locked}>
                        {`{${t}}`}
                      </button>
                    </Tooltip>
                  ))}
                </div>

                {h.canAttachPass && (
                  <Form.Item
                    name="attachPass"
                    label="Include the person’s own QR pass"
                    valuePropName="checked"
                    extra="Only to people with a current pass and an address of their own."
                  >
                    <Switch aria-label="Include the person’s own QR pass" />
                  </Form.Item>
                )}

                <Form.Item name="timing" label="When">
                  <Radio.Group
                    aria-label="When"
                    options={[
                      { value: "now", label: "As soon as it’s approved" },
                      { value: "later", label: "Schedule" },
                    ]}
                  />
                </Form.Item>
                {h.isLater && (
                  <Form.Item
                    name="sendAt"
                    label="Send at · Philippine time"
                    rules={[{ required: true, message: "Choose when to send it." }, h.futureRule]}
                  >
                    <DatePicker showTime={{ format: "h:mm A", minuteStep: 5 }} format="D MMM YYYY, h:mm A" disabledDate={h.disabledDate} aria-label="Send at" />
                  </Form.Item>
                )}

                {h.error && <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} />}

                <div className={styles.actions}>
                  {h.isEditing && (
                    <Button onClick={h.newEmail} disabled={false /* starting over is always allowed, even on a locked message */}>
                      New email
                    </Button>
                  )}
                  <Button htmlType="submit" loading={h.isSaving}>
                    Save draft
                  </Button>
                  <Button type="primary" loading={h.isSaving} onClick={() => void h.form.validateFields().then(h.reviewDraft, () => undefined)}>
                    Review delivery
                  </Button>
                </div>
              </Form>
            </div>
          </section>

          <section className={card} aria-labelledby="comm-preview">
            <div className={cms.cardHead}>
              <h2 id="comm-preview" className={cms.cardTitle}>
                Message as written
              </h2>
              <span className={cms.cardNote}>Tokens fill in per person</span>
            </div>
            <div className={cms.cardBody}>
              <MailCopy head="Each person gets their own copy" subject={h.preview.subject} text={h.preview.body} pass={h.preview.pass} />
            </div>
            <ol className={styles.steps}>
              <li>Save draft keeps it in Messages for later.</li>
              <li>Review delivery shows who gets it, who doesn’t and why, and one personalized copy.</li>
              <li>Approve queues exactly the reviewed copies. A background service sends them.</li>
            </ol>
          </section>
        </div>
      )}

      <ReviewDialog campaignId={h.review?.campaignId} sendAt={h.review?.sendAt} onClose={h.closeReview} onApproved={h.onApproved} />
    </>
  );
};

export default CommCompose;
