import { Button, Form, Input } from "antd";
import { LuCheck, LuClipboardPaste, LuPencil, LuPlus, LuTrash2, LuTriangleAlert, LuX } from "react-icons/lu";
import ClassmateFields from "../../../components/public/register/ClassmateFields";
import { requiredMark } from "../../../components/public/register/form.rules";
import { WizardActions } from "../../../components/public/register/WizardParts";
import { useRegisterClassmatesHook } from "../../../hook/public/register.classmates.hook";
import * as pub from "../../../styles/public/public.css";
import * as styles from "../../../styles/public/register.css";
import { personFullName } from "../../../utils/registration.utils";

/** Step 2 · Who’s joining you? */
const RegisterClassmates = () => {
  const h = useRegisterClassmatesHook();

  return (
    <>
      <p className={styles.batchLine}>
        <strong>Batch {h.batch}</strong> ·{" "}
        {h.attending
          ? "You’re included. Continue if you’re coming on your own."
          : "You’re the contact only. Add at least one attendee."}
      </p>

      {h.listError && (
        <div className={styles.errorBox} role="alert">
          <LuTriangleAlert size={20} style={{ flex: "none" }} aria-hidden />
          {h.listError}
        </div>
      )}

      <section aria-labelledby="classmates-heading" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 id="classmates-heading" className={pub.sectionHead}>
          <span className={pub.sectionDiamond} aria-hidden />
          Classmates ({h.classmates.length} of {h.limit})
        </h2>

        {h.classmates.length > 0 ? (
          <ul className={styles.people} aria-label="Classmates you’re registering">
            {h.classmates.map((c, i) => {
              const name = personFullName(c);
              const error = h.rowErrors[i];
              return (
                <li key={c.key} className={error ? `${styles.person} ${styles.personError}` : styles.person}>
                  <span className={styles.personBadge} aria-hidden>
                    {i + 1}
                  </span>
                  <span className={styles.personText}>
                    <span className={styles.personName}>{name}</span>
                    {c.maiden && <span className={styles.personSub}>Maiden name: {c.maiden}</span>}
                    {error && (
                      <span className={styles.personErrorText} role="alert">
                        {error}
                      </span>
                    )}
                  </span>
                  <button type="button" className={styles.iconButton} onClick={() => h.openEdit(c.key)} aria-label={`Edit ${name}`}>
                    <LuPencil aria-hidden /> <span className={pub.onlyWide}>Edit</span>
                  </button>
                  <button type="button" className={styles.iconButton} onClick={() => h.remove(c.key)} aria-label={`Remove ${name}`}>
                    <LuTrash2 aria-hidden /> <span className={pub.onlyWide}>Remove</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={styles.hint} style={{ margin: 0, fontSize: 15 }}>
            No classmates added yet.
          </p>
        )}

        {h.editor ? (
          <div className={styles.editor}>
            <h3 className={styles.editorTitle}>{h.editor.mode === "add" ? "Add a classmate" : "Edit classmate"}</h3>
            <Form
              form={h.form}
              name="classmate"
              layout="vertical"
              requiredMark={requiredMark}
              size="large"
              onFinish={h.saveEditor}
            >
              <ClassmateFields />
              <div className={styles.editorActions}>
                <Button className={pub.outlineButton} onClick={h.closeEditor} icon={<LuX aria-hidden />}>
                  Cancel
                </Button>
                <Button htmlType="submit" className={pub.goldButton} icon={<LuCheck aria-hidden />}>
                  {h.editor.mode === "add" ? "Add to list" : "Save"}
                </Button>
              </div>
            </Form>
          </div>
        ) : h.pasteOpen ? (
          <div className={styles.editor}>
            <h3 className={styles.editorTitle}>Paste names</h3>
            <label htmlFor="paste-names" style={{ fontSize: 14, fontWeight: 800 }}>
              One name per line: “First Last” or “Last, First”
            </label>
            <span className={styles.hint} id="paste-hint">
              For a two-word surname, write “Dela Cruz, Juan”. You can add {h.room} more.
            </span>
            <Input.TextArea
              id="paste-names"
              aria-describedby="paste-hint"
              rows={5}
              value={h.pasteText}
              onChange={(e) => h.setPasteText(e.target.value)}
              placeholder={"Maria Santos\nDela Cruz, Juan"}
              style={{ fontSize: 16, marginTop: 6 }}
            />
            {h.preview.length > 0 && (
              <>
                <div className={styles.hint} style={{ marginTop: 10, fontWeight: 700 }} aria-live="polite">
                  {h.goodCount} ready to add
                  {h.preview.length > h.goodCount ? ` · ${h.preview.length - h.goodCount} to fix` : ""}
                </div>
                <ul className={styles.preview} aria-label="How each line reads">
                  {h.preview.map((row) => (
                    <li key={row.line} className={styles.previewRow}>
                      {row.name ? (
                        <span className={styles.previewOk} aria-label="Ready">✓</span>
                      ) : (
                        <span className={styles.previewBad} aria-label="Needs fixing">!</span>
                      )}
                      <span>
                        {row.name ? (
                          <>
                            <strong>{personFullName(row.name)}</strong>
                            <span className={styles.personSub} style={{ display: "block" }}>
                              First: {row.name.first} · Last: {row.name.last}
                              {row.name.suffix ? ` · Suffix: ${row.name.suffix}` : ""}
                            </span>
                          </>
                        ) : (
                          <>
                            Line {row.line}: “{row.text}”
                            <span className={styles.personErrorText} style={{ display: "block" }}>
                              {row.error}
                            </span>
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {h.pasteError && (
              <div className={styles.personErrorText} role="alert" style={{ marginBottom: 8 }}>
                {h.pasteError}
              </div>
            )}
            <div className={styles.editorActions}>
              <Button className={pub.outlineButton} onClick={h.closePaste} icon={<LuX aria-hidden />}>
                Cancel
              </Button>
              <Button className={pub.goldButton} onClick={h.addPasted} icon={<LuPlus aria-hidden />}>
                {h.goodCount === 1 ? "Add 1 classmate" : `Add ${h.goodCount} classmates`}
              </Button>
            </div>
          </div>
        ) : h.canAdd ? (
          <div className={styles.toolRow}>
            <Button size="large" className={pub.outlineButton} icon={<LuPlus aria-hidden />} onClick={h.openAdd}>
              Add classmate
            </Button>
            <Button size="large" className={pub.outlineButton} icon={<LuClipboardPaste aria-hidden />} onClick={h.openPaste}>
              Paste names
            </Button>
          </div>
        ) : (
          <p className={styles.hint} role="status" style={{ margin: 0, fontSize: 15 }}>
            You’ve reached the limit of {h.limit} classmates.
          </p>
        )}

        <p className={styles.hint} style={{ margin: 0, fontSize: 14 }}>
          Only add classmates who agreed to attend. They don’t need to provide contact details.
        </p>
      </section>

      <WizardActions onBack={h.back} onContinue={h.submit} />
    </>
  );
};

export default RegisterClassmates;
