import { Alert, Button, Form, Input, Modal, Popconfirm, Select, Skeleton, Switch, Tooltip } from "antd";
import { LuExternalLink, LuEyeOff, LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import InlineText from "../../components/public/common/InlineText";
import { useFaqsCmsHook, type IFaqForm } from "../../hook/cms/faqs.cms.hook";
import { faqsPath } from "../../routes/common/main.route";
import * as styles from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import { getApiErrorMessage } from "../../utils/error.utils";
import { parseInline } from "../../utils/markdown.utils";

/** CMS · FAQs: pick a topic, then edit its questions. */
const FaqsCms = () => {
  const h = useFaqsCmsHook();
  const topic = h.topic;

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <>
            <Button icon={<LuExternalLink />} href={faqsPath} target="_blank">
              Preview
            </Button>
            <Button type="primary" icon={<LuPlus />} onClick={() => h.openForm("new")} disabled={!topic}>
              Add question
            </Button>
          </>
        }
      />

      <div className={styles.stack}>
        {h.error && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(h.error, "The FAQs didn’t load.")}
            action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
          />
        )}

        <section className={card} aria-label="Topics">
          {h.isLoading ? (
            <div className={styles.cardBody}><Skeleton.Button active /></div>
          ) : (
            <div className={styles.chips} role="tablist">
              {h.topics.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={t.id === topic?.id}
                  className={`${styles.chip} ${t.id === topic?.id ? styles.chipActive : ""}`}
                  onClick={() => h.pickTopic(t.id)}
                >
                  {t.name}
                  <span className={styles.chipCount}>{t.items.length}</span>
                </button>
              ))}
              <button type="button" className={`${styles.chip} ${styles.chipDashed}`} onClick={() => h.openTopic("new")}>
                <LuPlus aria-hidden /> Add topic
              </button>
            </div>
          )}
        </section>

        {topic && (
          <section className={card} aria-label={`${topic.name} questions`}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>
                {topic.name} <span className={styles.cardNote}>· {topic.items.length}</span>
              </h2>
              <span className={styles.rowActions} style={{ width: "auto" }}>
                <Button size="small" onClick={() => h.openTopic("rename")}>Rename topic</Button>
                <Popconfirm title={`Remove the ${topic.name} topic?`} okText="Remove" okButtonProps={{ danger: true }} onConfirm={() => h.removeTopic(topic.id)} disabled={topic.items.length > 0}>
                  <Tooltip title={topic.items.length ? "Move or remove its questions first" : undefined}>
                    <Button size="small" type="text" danger icon={<LuTrash2 />} disabled={topic.items.length > 0} aria-label={`Remove the ${topic.name} topic`} />
                  </Tooltip>
                </Popconfirm>
              </span>
            </div>
            {topic.items.length === 0 && <p className={styles.empty}>No questions in this topic yet.</p>}
            {topic.items.map((faq, i) => (
              <div key={faq.id} className={styles.faq} style={i === 0 ? { borderTop: 0 } : undefined}>
                <div className={styles.faqText}>
                  <p className={styles.faqQuestion}>
                    {faq.question}
                    {!faq.isPublished && (
                      <span className={styles.muted} style={{ fontWeight: 500, marginLeft: 8, fontSize: 12.5 }}>
                        <LuEyeOff aria-hidden /> Hidden
                      </span>
                    )}
                  </p>
                  <p className={styles.faqAnswer}>
                    <InlineText parts={parseInline(faq.answer)} />
                  </p>
                </div>
                <span className={styles.rowActions} style={{ width: "auto", alignItems: "flex-start" }}>
                  <Button size="small" icon={<LuPencil />} onClick={() => h.openForm(faq)}>Edit</Button>
                  <Popconfirm title="Remove this question?" okText="Remove" okButtonProps={{ danger: true }} onConfirm={() => h.remove(faq.id)}>
                    <Button size="small" type="text" danger icon={<LuTrash2 />} aria-label="Remove this question" />
                  </Popconfirm>
                </span>
              </div>
            ))}
          </section>
        )}
      </div>

      <Modal
        open={h.editing != null}
        title={h.editing === "new" ? "Add question" : "Edit question"}
        okText={h.editing === "new" ? "Add question" : "Save"}
        onOk={() => h.form.submit()}
        onCancel={h.closeForm}
        confirmLoading={h.isSaving}
        style={h.themeVars}
        width={560}
        destroyOnHidden
      >
        <Form<IFaqForm> form={h.form} layout="vertical" onFinish={h.submit} requiredMark={false}>
          <Form.Item name="topicId" label="Topic" rules={[{ required: true }]}>
            <Select options={h.topics.map((t) => ({ value: t.id, label: t.name }))} />
          </Form.Item>
          <Form.Item name="question" label="Question" rules={[{ required: true, whitespace: true, message: "Write the question." }]}>
            <Input maxLength={160} />
          </Form.Item>
          <Form.Item
            name="answer"
            label="Answer"
            extra="**Bold** and [links](https://…) work."
            rules={[{ required: true, whitespace: true, message: "Write the answer." }]}
          >
            <Input.TextArea rows={4} maxLength={800} showCount />
          </Form.Item>
          <Form.Item name="isPublished" label="Show on the public FAQs page" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={h.topicEditing != null}
        title={h.topicEditing === "new" ? "Add topic" : "Rename topic"}
        okText={h.topicEditing === "new" ? "Add topic" : "Save"}
        onOk={h.submitTopic}
        okButtonProps={{ disabled: !h.topicName.trim() }}
        onCancel={h.closeTopic}
        confirmLoading={h.isSavingTopic}
        style={h.themeVars}
        width={400}
        destroyOnHidden
      >
        <label className={styles.field}>
          <span className={styles.label}>Topic name</span>
          <Input value={h.topicName} onChange={(e) => h.setTopicName(e.target.value)} onPressEnter={h.submitTopic} maxLength={40} autoFocus />
        </label>
      </Modal>
    </>
  );
};

export default FaqsCms;
