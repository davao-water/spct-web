import { useRef, useState } from "react";
import { message } from "antd";
import {
  useAddGalleryPhotos,
  useCmsGallery,
  useDeleteGalleryAlbum,
  useDeleteGalleryPhoto,
  useSaveGalleryAlbum,
  useSaveGalleryPhoto,
  useUploadImage,
} from "../data/cms/cms.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError, useCmsThemeVars } from "./cms.common.hook";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const MAX_PHOTO_MB = 12;

/** CMS · Gallery: albums as chips, the chosen album's photos, uploads and captions. */
export const useGalleryCmsHook = () => {
  const { eventId } = useCurrentEventHook();
  const gallery = useCmsGallery(eventId);
  const saveAlbum = useSaveGalleryAlbum();
  const removeAlbum = useDeleteGalleryAlbum();
  const addPhotos = useAddGalleryPhotos();
  const savePhoto = useSaveGalleryPhoto();
  const removePhoto = useDeleteGalleryPhoto();
  const upload = useUploadImage();
  const themeVars = useCmsThemeVars();
  const fileInput = useRef<HTMLInputElement>(null);

  const [pickedAlbumId, setPickedAlbumId] = useState<string>();
  const [albumEditing, setAlbumEditing] = useState<"new" | "rename" | null>(null);
  const [albumTitle, setAlbumTitle] = useState("");
  const [uploading, setUploading] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const albums = gallery.data ?? [];
  const album = albums.find((a) => a.id === pickedAlbumId) ?? albums[0];
  const photoCount = albums.reduce((n, a) => n + a.photos.length, 0);

  const uploadFiles = async (files: File[]) => {
    if (!album) return;
    const images = files.filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type));
    if (images.length < files.length) message.warning("Only JPG, PNG and WebP photos were added.");
    const sized = images.filter((f) => f.size <= MAX_PHOTO_MB * 1024 * 1024);
    if (sized.length < images.length) message.warning(`Photos over ${MAX_PHOTO_MB} MB were skipped.`);
    if (!sized.length) return;

    setUploading(sized.length);
    try {
      const paths: string[] = [];
      for (const file of sized) {
        paths.push(await upload.mutateAsync({ bucket: "gallery", file }));
        setUploading((n) => n - 1);
      }
      await addPhotos.mutateAsync({ albumId: album.id, paths });
      message.success(`${plural(paths.length, "photo")} added to ${album.title}.`);
    } catch (error) {
      showCmsError(error);
    } finally {
      setUploading(0);
    }
  };

  const submitAlbum = () => {
    if (!eventId || !albumTitle.trim()) return;
    saveAlbum.mutate(
      {
        eventId,
        id: albumEditing === "rename" ? album?.id : undefined,
        title: albumTitle,
        isPublished: albumEditing === "rename" ? (album?.isPublished ?? false) : false,
      },
      {
        onSuccess: (id) => {
          setPickedAlbumId(id);
          setAlbumEditing(null);
        },
        onError: showCmsError,
      },
    );
  };

  return {
    subtitle: gallery.data ? `Shown after the event · ${plural(photoCount, "photo")} in ${plural(albums.length, "album")}` : "",
    albums,
    album,
    pickAlbum: setPickedAlbumId,
    isLoading: gallery.isLoading,
    error: gallery.error,
    refetch: gallery.refetch,
    themeVars,
    fileInput,
    browse: () => fileInput.current?.click(),
    uploadFiles,
    uploading,
    isUploading: uploading > 0 || addPhotos.isPending,
    isDragging,
    dragProps: {
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
      },
      onDragLeave: () => setIsDragging(false),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        void uploadFiles(Array.from(e.dataTransfer.files));
      },
    },
    albumEditing,
    albumTitle,
    setAlbumTitle,
    openAlbum: (mode: "new" | "rename") => {
      setAlbumEditing(mode);
      setAlbumTitle(mode === "rename" ? (album?.title ?? "") : "");
    },
    closeAlbum: () => setAlbumEditing(null),
    submitAlbum,
    isSavingAlbum: saveAlbum.isPending,
    setPublished: (isPublished: boolean) =>
      album &&
      eventId &&
      saveAlbum.mutate(
        { eventId, id: album.id, title: album.title, isPublished },
        {
          onSuccess: () => message.success(isPublished ? "Album published." : "Album hidden."),
          onError: showCmsError,
        },
      ),
    removeAlbum: () =>
      album &&
      removeAlbum.mutate(album.id, {
        onSuccess: () => {
          message.success("Album deleted.");
          setPickedAlbumId(undefined);
        },
        onError: showCmsError,
      }),
    saveCaption: (id: string, caption: string) => savePhoto.mutate({ id, caption }, { onError: showCmsError }),
    removePhoto: (id: string) =>
      removePhoto.mutate(id, { onSuccess: () => message.success("Photo removed."), onError: showCmsError }),
  };
};
