import { Alert, Button, Input, Modal, Popconfirm, Skeleton, Spin, Switch, Typography } from "antd";
import { LuImagePlus, LuPlus, LuTrash2, LuUpload } from "react-icons/lu";
import PageHeader from "../../components/common/page/PageHeader";
import { useGalleryCmsHook } from "../../hook/cms/gallery.cms.hook";
import * as styles from "../../styles/cms/cms.css";
import { card } from "../../styles/common/surface.css";
import { getApiErrorMessage } from "../../utils/error.utils";

/** CMS · Gallery: photo albums for after the event. */
const GalleryCms = () => {
  const h = useGalleryCmsHook();
  const album = h.album;

  return (
    <>
      <PageHeader
        subtitle={h.subtitle}
        actions={
          <Button type="primary" icon={<LuUpload />} onClick={h.browse} disabled={!album} loading={h.isUploading}>
            Upload photos
          </Button>
        }
      />
      <input
        ref={h.fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => {
          void h.uploadFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />

      <div className={styles.stack}>
        {h.error && (
          <Alert
            type="error"
            showIcon
            message={getApiErrorMessage(h.error, "The gallery didn’t load.")}
            action={<Button size="small" onClick={() => h.refetch()}>Try again</Button>}
          />
        )}

        <section className={card} aria-label="Albums">
          {h.isLoading ? (
            <div className={styles.cardBody}><Skeleton.Button active /></div>
          ) : (
            <div className={styles.chips} role="tablist">
              {h.albums.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  aria-selected={a.id === album?.id}
                  className={`${styles.chip} ${a.id === album?.id ? styles.chipActive : ""}`}
                  onClick={() => h.pickAlbum(a.id)}
                >
                  {a.title}
                  <span className={styles.chipCount}>{a.photos.length}</span>
                </button>
              ))}
              <button type="button" className={`${styles.chip} ${styles.chipDashed}`} onClick={() => h.openAlbum("new")}>
                <LuPlus aria-hidden /> New album
              </button>
            </div>
          )}
        </section>

        {album && (
          <section className={card} aria-label={album.title}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>
                {album.title} <span className={styles.cardNote}>· {album.photos.length}</span>
              </h2>
              <span className={styles.rowActions} style={{ width: "auto", alignItems: "center", gap: 8 }}>
                <span className={styles.cardNote}>{album.isPublished ? "Published" : "Hidden"}</span>
                <Switch size="small" checked={album.isPublished} onChange={h.setPublished} aria-label="Show this album on the public site" />
                <Button size="small" onClick={() => h.openAlbum("rename")}>Rename</Button>
                <Popconfirm
                  title={`Delete ${album.title}?`}
                  description={album.photos.length ? `Its ${album.photos.length} photos go with it.` : undefined}
                  okText="Delete"
                  okButtonProps={{ danger: true }}
                  onConfirm={h.removeAlbum}
                >
                  <Button size="small" type="text" danger icon={<LuTrash2 />} aria-label={`Delete ${album.title}`} />
                </Popconfirm>
              </span>
            </div>

            <div style={{ padding: "16px 16px 0" }}>
              <div className={styles.drop} {...h.dragProps} style={{ minHeight: 96, ...(h.isDragging ? { borderStyle: "solid" } : null) }}>
                {h.isUploading ? (
                  <>
                    <Spin />
                    <span>{h.uploading > 0 ? `Uploading ${h.uploading} more…` : "Adding to the album…"}</span>
                  </>
                ) : (
                  <>
                    <LuImagePlus size={20} aria-hidden />
                    <span>
                      Drop photos here or{" "}
                      <button type="button" className={styles.browse} onClick={h.browse}>browse</button>
                    </span>
                    <span className={styles.hint}>JPG, PNG or WebP · up to 12 MB each</span>
                  </>
                )}
              </div>
            </div>

            {album.photos.length === 0 ? (
              <p className={styles.empty}>No photos in this album yet.</p>
            ) : (
              <div className={styles.photoGrid}>
                {album.photos.map((photo) => (
                  <figure key={photo.id} className={styles.photo}>
                    <img src={photo.image.url} alt={photo.caption ?? ""} loading="lazy" />
                    <figcaption className={styles.photoCaption}>
                      <Typography.Text
                        style={{ flex: 1, minWidth: 0 }}
                        editable={{
                          onChange: (caption) => caption !== (photo.caption ?? "") && h.saveCaption(photo.id, caption),
                          tooltip: "Edit caption",
                          maxLength: 80,
                        }}
                        type={photo.caption ? undefined : "secondary"}
                      >
                        {photo.caption ?? ""}
                      </Typography.Text>
                      <Popconfirm title="Remove this photo?" okText="Remove" okButtonProps={{ danger: true }} onConfirm={() => h.removePhoto(photo.id)}>
                        <Button size="small" type="text" danger icon={<LuTrash2 />} aria-label="Remove this photo" />
                      </Popconfirm>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      <Modal
        open={h.albumEditing != null}
        title={h.albumEditing === "new" ? "New album" : "Rename album"}
        okText={h.albumEditing === "new" ? "Create album" : "Save"}
        onOk={h.submitAlbum}
        okButtonProps={{ disabled: !h.albumTitle.trim() }}
        onCancel={h.closeAlbum}
        confirmLoading={h.isSavingAlbum}
        style={h.themeVars}
        width={400}
        destroyOnHidden
      >
        <label className={styles.field}>
          <span className={styles.label}>Album title</span>
          <Input value={h.albumTitle} onChange={(e) => h.setAlbumTitle(e.target.value)} onPressEnter={h.submitAlbum} maxLength={60} autoFocus />
          {h.albumEditing === "new" && <span className={styles.hint}>New albums start hidden until you publish them.</span>}
        </label>
      </Modal>
    </>
  );
};

export default GalleryCms;
