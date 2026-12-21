import type { ReactNode } from "react";
import { Alert, Button, Checkbox, Drawer, Form, Input, Select, Skeleton, Tooltip } from "antd";
import { LuBold, LuHeading2, LuLink, LuList, LuListOrdered, LuQuote } from "react-icons/lu";
import ArticleBody from "../../public/announcements/ArticleBody";
import { useContentEditorHook } from "../../../hook/spct/content.editor.hook";
import { HOMEPAGE_PARTS, SPONSOR_TIERS, visibleLength, type IContentForm, type IFormat } from "../../../hook/spct/content.form.hook";
import type { IEditorTarget, IPublishTarget } from "../../../hook/spct/content.page.hook";
import * as cms from "../../../styles/cms/cms.css";
import * as styles from "../../../styles/spct/content.css";
import * as staff from "../../../styles/spct/staff.css";
import { errorBesideFields } from "../../../utils/spct.merch.utils";

const TOOLS: { format: IFormat; label: string; icon: ReactNode }[] = [
  { format: "bold", label: "Bold", icon: <LuBold /> },
  { format: "heading", label: "Heading", icon: <LuHeading2 /> },
  { format: "bullets", label: "Bulleted list", icon: <LuList /> },
  { format: "steps", label: "Numbered list", icon: <LuListOrdered /> },
  { format: "note", label: "Note", icon: <LuQuote /> },
  { format: "link", label: "Link", icon: <LuLink /> },
];

const FIELD_NAMES = ["title", "body", "group", "pin", "time", "place", "url", "productId", "email", "phone", "line1", "line2", "tag", "cta", "visible"];

const fieldProps = (errors: Record<string, string>, name: string) =>
  errors[name] ? { validateStatus: "error" as const, help: errors[name] } : {};

type IProps = {
  target: IEditorTarget | undefined;
  onClose: () => void;
  onPublish: (t: IPublishTarget) => void;
};

/** Add or edit one website entry: the section's fields, the body with a Markdown toolbar and a live preview. */
const ContentEditorDrawer = ({ target, onClose, onPublish }: IProps) => {
  const h = useContentEditorHook({ target, onClose, onPublish });
  const s = h.section;
  const e = h.fieldErrors;
  const required = (message: string) => [{ required: true, whitespace: true, message }];

  const text = (name: keyof IContentForm, label: string, max: number, opts: { rules?: object[]; placeholder?: string; type?: string; hint?: string } = {}) => (
    <Form.Item name={name} label={label} rules={opts.rules} extra={opts.hint} {...fieldProps(e, name)}>
      <Input maxLength={max} placeholder={opts.placeholder} type={opts.type} aria-label={label} />
    </Form.Item>
  );

  const bodyRules = [
    ...(s === "faqs" ? required("Enter the answer.") : []),
    ...(s === "sharing" ? required("Enter a description.") : []),
    {
      validator: (_: unknown, v?: string) =>
        visibleLength(v ?? "") > h.bodyMax ? Promise.reject(new Error(`Keep it under ${h.bodyMax} characters.`)) : Promise.resolve(),
    },
  ];

  return (
    <Drawer
      open={h.open}
      onClose={h.close}
      width={h.section === "sharing" ? 560 : 960}
      title={`${h.isNew ? "Add" : "Edit"} ${h.info.noun}`}
      destroyOnHidden
      styles={{ content: h.themeVars, wrapper: { maxWidth: "100vw" } }}
      footer={
        <div className={cms.rowActions}>
          <Button onClick={h.close}>Cancel</Button>
          <Button onClick={h.saveDraft} loading={h.isSaving} disabled={h.isLoading || !!h.loadError}>
            Save draft
          </Button>
          <Button type="primary" onClick={h.saveAndPublish} loading={h.isSaving} disabled={h.isLoading || !!h.loadError}>
            Save and publish…
          </Button>
        </div>
      }
    >
      {h.loadError ? (
        <Alert type="error" showIcon message={h.loadError} />
      ) : h.isLoading ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <Form<IContentForm>
          form={h.form}
          layout="vertical"
          requiredMark={false}
          initialValues={h.initial}
          onValuesChange={(changed) => h.clearFieldErrors(Object.keys(changed))}
        >
          {h.isRestore && (
            <p className={styles.restoreBanner}>
              Restoring version {h.restoreRevision}. Saving makes it a new draft; the website changes only when you publish it.
            </p>
          )}
          {h.archived && !h.isRestore && (
            <p className={styles.restoreBanner}>This entry is archived. Saving brings it back as a draft; it stays off the website until published.</p>
          )}

          {s === "merchandise" && (
            <Form.Item name="productId" label="Featured product" rules={[{ required: true, message: "Choose a listed product." }]} {...fieldProps(e, "productId")}>
              <Select
                showSearch
                optionFilterProp="label"
                loading={h.productsLoading}
                options={h.productOptions}
                placeholder="Choose a listed product"
                aria-label="Featured product"
                notFoundContent="No listed products. List one in Merchandise first."
              />
            </Form.Item>
          )}

          {text("title", h.info.titleLabel, 120, { rules: required(`Enter ${h.info.titleLabel.toLowerCase()}.`) })}

          {s === "homepage" && (
            <>
              <div className={staff.formRow}>
                {text("line1", "Slogan · first line", 80, { rules: required("Enter the slogan's first line.") })}
                {text("line2", "Slogan · second line", 80, { rules: required("Enter the slogan's second line.") })}
              </div>
              <div className={staff.formRow}>
                {text("tag", "Three-part greeting", 120, { rules: required("Enter the greeting."), placeholder: "Balik. Magkita. Magsadya." })}
                {text("cta", "Registration button", 40, { rules: required("Enter the button's words."), placeholder: "Register now" })}
              </div>
              <Form.Item name="visible" label="Visible homepage sections" {...fieldProps(e, "visible")}>
                <Checkbox.Group className={styles.parts} options={HOMEPAGE_PARTS.map((p) => ({ value: p.key, label: p.label }))} />
              </Form.Item>
            </>
          )}
          {s === "announcements" && (
            <div className={staff.formRow}>
              {text("group", "Category", 40, { placeholder: "General" })}
              <Form.Item name="pin" label="Order" valuePropName="checked" {...fieldProps(e, "pin")}>
                <Checkbox>Pin to the top</Checkbox>
              </Form.Item>
            </div>
          )}
          {s === "program" && (
            <div className={staff.formRow}>
              {text("time", "Start time · PHT", 5, { rules: [{ required: true, message: "Choose a start time." }], type: "time" })}
              {text("place", "Venue", 120)}
            </div>
          )}
          {s === "sponsors" && (
            <div className={staff.formRow}>
              <Form.Item name="group" label="Sponsorship tier" rules={[{ required: true, message: "Choose a tier." }]} {...fieldProps(e, "group")}>
                <Select aria-label="Sponsorship tier" options={SPONSOR_TIERS.map((t) => ({ value: t, label: t }))} />
              </Form.Item>
              {text("url", "Website (https)", 400, { placeholder: "https://" })}
            </div>
          )}
          {(s === "faqs" || s === "committee") &&
            text("group", s === "faqs" ? "Topic" : "Committee or position", s === "faqs" ? 40 : 60, {
              rules: required(s === "faqs" ? "Enter a topic." : "Enter a committee or position."),
            })}
          {s === "gallery" && (
            <div className={staff.formRow}>
              {text("url", "Video link (https)", 400, {
                rules: required("Enter a video link."),
                placeholder: "https://",
                hint: "Photo uploads come later; for now the gallery takes video links.",
              })}
              {text("group", "Album", 40)}
            </div>
          )}
          {s === "contact" && (
            <>
              <div className={staff.formRow}>
                {text("email", "Email", 254, { type: "email" })}
                {text("phone", "Phone", 30, { type: "tel" })}
              </div>
              {text("url", "Social page (https)", 400, { placeholder: "https://" })}
            </>
          )}

          {s === "sharing" ? (
            <Form.Item
              name="body"
              label={h.info.bodyLabel}
              rules={bodyRules}
              extra="Search engines and social previews use plain text."
              {...fieldProps(e, "body")}
            >
              <Input.TextArea rows={3} maxLength={h.bodyMax} showCount aria-label={h.info.bodyLabel} />
            </Form.Item>
          ) : (
            <div className={styles.editorGrid}>
              <div>
                <Form.Item label={h.info.bodyLabel} required={false} style={{ marginBottom: 0 }} {...fieldProps(e, "body")}>
                  <div className={cms.mdToolbar} role="toolbar" aria-label="Format text">
                    {TOOLS.map((tool) => (
                      <Tooltip key={tool.format} title={tool.label}>
                        <Button type="text" size="small" icon={tool.icon} onClick={() => h.format(tool.format)} aria-label={tool.label} />
                      </Tooltip>
                    ))}
                  </div>
                  <Form.Item name="body" noStyle rules={bodyRules}>
                    <Input.TextArea
                      ref={(el) => {
                        h.bodyRef.current = el?.resizableTextArea?.textArea ?? null;
                      }}
                      className={cms.mdBody}
                      autoSize={{ minRows: 10, maxRows: 22 }}
                      aria-label={h.info.bodyLabel}
                    />
                  </Form.Item>
                </Form.Item>
                <div className={styles.bodyFoot}>
                  <span>## heading · - bullets · 1. steps · &gt; note · **bold** · [link](https://…)</span>
                  <span className={h.bodyTooLong ? styles.counterOver : undefined}>
                    {h.bodyLength} / {h.bodyMax}
                  </span>
                </div>
              </div>
              <div>
                <span className={styles.livePreviewLabel}>Preview</span>
                <div className={styles.livePreview} aria-live="polite">
                  {h.previewBlocks.length ? <ArticleBody blocks={h.previewBlocks} /> : <p className={styles.emptyPreview}>The text shows here as visitors will see it.</p>}
                </div>
              </div>
            </div>
          )}
        </Form>
      )}
      {errorBesideFields(h.formError, h.fieldErrors, FIELD_NAMES) && (
        <Alert type="error" showIcon style={{ marginTop: 16 }} message={h.formError} />
      )}
    </Drawer>
  );
};

export default ContentEditorDrawer;
