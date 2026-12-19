import { useEffect } from "react";
import { Alert, Button, Form, Input, Modal, Skeleton } from "antd";
import { LuDownload, LuPlus } from "react-icons/lu";
import FormReset from "../../../components/spct/FormReset";
import EventDayTop from "../../../components/spct/eventday/EventDayTop";
import { useEventDayHandoverHook, type IShiftNoteForm } from "../../../hook/spct/eventday.handover.hook";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as ed from "../../../styles/spct/eventday.css";
import { CONTINGENCY_GUIDE } from "../../../utils/spct.eventday.utils";
import { errorBesideFields, formatPht } from "../../../utils/spct.merch.utils";

const fieldProps = (errors: Record<string, string>, name: string) =>
  errors[name] ? { validateStatus: "error" as const, help: errors[name] } : {};

/** Event day · Handover: the shift summary, shift notes and the contingency guide. */
const EventDayHandover = () => {
  const h = useEventDayHandoverHook();
  const [form] = Form.useForm<IShiftNoteForm>();
  const { noteOpen } = h;

  // Each new note starts empty, even if the dialog is reopened before it has finished closing.
  useEffect(() => {
    if (noteOpen) form.resetFields();
  }, [noteOpen, form]);

  return (
    <>
      <EventDayTop />

      <div className={cms.stack}>
        <section className={card} aria-labelledby="ed-handover">
          <div className={cms.cardHead}>
            <h2 id="ed-handover" className={cms.cardTitle}>
              Shift handover
            </h2>
            <span className={ed.headActions}>
              <Button icon={<LuDownload />} loading={h.isDownloading} onClick={h.download} disabled={h.isFirstLoad}>
                Download summary
              </Button>
              {h.canWrite && (
                <Button type="primary" icon={<LuPlus />} onClick={h.openNote}>
                  Add shift note
                </Button>
              )}
            </span>
          </div>
          <p className={ed.intro}>A private summary for the incoming lead. Downloads are recorded.</p>
          {h.isFirstLoad ? (
            <div className={cms.cardBody}>
              <Skeleton active title={false} paragraph={{ rows: 10 }} />
            </div>
          ) : (
            <pre className={ed.summary} aria-label="Shift summary" style={{ marginTop: 12 }}>
              {h.text}
            </pre>
          )}
        </section>

        <section className={card} aria-labelledby="ed-notes">
          <div className={cms.cardHead}>
            <h2 id="ed-notes" className={cms.cardTitle}>
              Shift notes
            </h2>
          </div>
          {h.notes.length ? (
            <ul className={ed.lines} style={{ paddingBottom: 8 }}>
              {h.notes.map((n) => (
                <li key={n.id} className={ed.line}>
                  <span className={ed.lineMain}>
                    <span className={ed.lineTitle}>To {n.ownerLabel}</span>
                    <span className={ed.lineText} style={{ whiteSpace: "pre-wrap" }}>
                      {n.note}
                    </span>
                    <span className={ed.lineSub}>
                      {n.createdBy} · {formatPht(n.createdAt)} PHT
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={ed.empty}>{h.isFirstLoad ? "Loading…" : "No shift notes yet. Add one for the incoming lead."}</p>
          )}
        </section>

        <section className={card} aria-labelledby="ed-guide">
          <div className={cms.cardHead}>
            <h2 id="ed-guide" className={cms.cardTitle}>
              Contingency guide
            </h2>
          </div>
          <div style={{ padding: "4px 20px 12px" }}>
            {CONTINGENCY_GUIDE.map((g) => (
              <details key={g.title} className={ed.guide}>
                <summary>{g.title}</summary>
                <p>{g.body}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      <Modal
        open={h.noteOpen}
        title="Shift handover"
        okText="Add note"
        onOk={() => form.submit()}
        confirmLoading={h.isSaving}
        onCancel={h.closeNote}
        styles={{ content: h.themeVars }}
        width={480}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" requiredMark={false} onFinish={h.saveNote}>
          <FormReset form={form} />
          <Form.Item
            name="lead"
            label="Incoming lead"
            rules={[{ required: true, whitespace: true, message: "Enter the incoming lead." }]}
            {...fieldProps(h.fieldErrors, "ownerLabel")}
          >
            <Input maxLength={80} aria-label="Incoming lead" />
          </Form.Item>
          <Form.Item
            name="note"
            label="Pending task or instruction"
            rules={[{ required: true, whitespace: true, message: "Enter the pending task or instruction." }]}
            {...fieldProps(h.fieldErrors, "note")}
          >
            <Input.TextArea rows={3} maxLength={500} showCount aria-label="Pending task or instruction" />
          </Form.Item>
        </Form>
        <p className={ed.lineSub} style={{ margin: 0 }}>
          Shift notes are kept as history and can&rsquo;t be edited. Add a new note to correct one.
        </p>
        {errorBesideFields(h.error, h.fieldErrors, ["ownerLabel", "note"]) && <Alert type="error" showIcon style={{ marginTop: 12 }} message={h.error} />}
      </Modal>
    </>
  );
};

export default EventDayHandover;
