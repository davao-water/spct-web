import { Alert, Button, Form, Input, Modal, Skeleton, Tooltip } from "antd";
import CommTop from "../../../components/spct/communications/CommTop";
import FormReset from "../../../components/spct/FormReset";
import { TOKEN_HINT, unknownToken } from "../../../components/spct/communications/comm.utils";
import { useCommTemplatesHook, type ITemplateForm } from "../../../hook/spct/comm.templates.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/comm.css";

const tokenRule = { validator: (_: unknown, v: string | undefined) => (unknownToken(v) ? Promise.reject(new Error(unknownToken(v))) : Promise.resolve()) };

/** Templates: the seven starting points; edit the wording or start an email from one. */
const CommTemplates = () => {
  const h = useCommTemplatesHook();

  return (
    <>
      <CommTop />

      {h.error && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={h.error} action={<Button size="small" onClick={h.refetch}>Try again</Button>} />
      )}

      <section className={card} style={{ marginBottom: 16 }} aria-labelledby="comm-tokens">
        <div className={cms.cardHead}>
          <h2 id="comm-tokens" className={cms.cardTitle}>
            Personal details
          </h2>
          <span className={cms.cardNote}>Each fills in per person. Anything else in braces is refused.</span>
        </div>
        <div className={styles.tokens} style={{ margin: 0, padding: "12px 20px 16px" }}>
          {h.tokens.map((t) => (
            <Tooltip key={t} title={TOKEN_HINT[t]}>
              <span className={styles.tokenStatic}>{`{${t}}`}</span>
            </Tooltip>
          ))}
        </div>
      </section>

      {h.isFirstLoad ? (
        <section className={`${card} ${cms.cardBody}`}>
          <Skeleton active title={false} paragraph={{ rows: 6 }} />
        </section>
      ) : (
        <div className={styles.tiles}>
          {h.tiles.map((t) => (
            <article key={t.id} className={`${card} ${styles.tile}`} aria-labelledby={`tpl-${t.kind}`}>
              <span className={styles.tileKicker}>Usually to: {t.audience}</span>
              <h2 id={`tpl-${t.kind}`} className={styles.tileTitle}>
                {t.label}
              </h2>
              <p className={styles.tileSubject}>{t.subject}</p>
              <p className={styles.tileBody}>{t.body}</p>
              <span className={cms.hint}>{t.note}</span>
              <div className={styles.tileActions}>
                <Button onClick={() => h.open(t)}>Edit</Button>
                <Button type="primary" onClick={() => h.use(t)}>
                  Use template
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={!!h.editing}
        title={`Edit template · ${h.editingLabel}`}
        okText="Save template"
        onOk={() => h.form.submit()}
        confirmLoading={h.isSaving}
        onCancel={h.close}
        styles={{ content: h.themeVars }}
        width={640}
        destroyOnHidden
      >
        {h.editing && (
          <>
            {h.notice && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={h.notice} />}
            <Form<ITemplateForm>
              form={h.form}
              layout="vertical"
              requiredMark={false}
              initialValues={{ subject: h.editing.subject, body: h.editing.body }}
              onFinish={h.save}
            >
              <FormReset form={h.form} />
              <Form.Item name="subject" label="Subject" rules={[{ required: true, whitespace: true, message: "Enter a subject." }, tokenRule]}>
                <Input ref={h.subjectRef} maxLength={150} aria-label="Subject" onFocus={() => h.onFocusField("subject")} />
              </Form.Item>
              <Form.Item name="body" label="Message" rules={[{ required: true, whitespace: true, message: "Enter a message." }, tokenRule]}>
                <Input.TextArea ref={h.bodyRef} rows={8} maxLength={4000} showCount aria-label="Message" onFocus={() => h.onFocusField("body")} />
              </Form.Item>
            </Form>
            <div className={styles.tokens} role="group" aria-label="Insert a personal detail">
              {h.tokens.map((t) => (
                <Tooltip key={t} title={TOKEN_HINT[t]}>
                  <button type="button" className={styles.token} onClick={() => h.insertToken(t)}>
                    {`{${t}}`}
                  </button>
                </Tooltip>
              ))}
            </div>
            <p className={cms.hint} style={{ margin: 0 }}>
              New drafts start from this wording. Drafts already made keep theirs.
            </p>
            {h.saveError && <Alert type="error" showIcon style={{ marginTop: 12 }} message={h.saveError} />}
          </>
        )}
      </Modal>
    </>
  );
};

export default CommTemplates;
