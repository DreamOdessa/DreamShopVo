"use client";

import { MediaSlotEditor } from "./media-slot-editor";
import {
  removeCategoryCover,
  saveCategoryCover,
} from "./media-actions";

type CategoryImageManagerProps = {
  apiUrl: string;
  categoryId: string;
  categoryName: string;
  kind?: "cover" | "showcase";
  currentImage: {
    altText: string;
    url: string;
  } | null;
};

export function CategoryImageManager({
  apiUrl,
  categoryId,
  categoryName,
  currentImage,
  kind = "cover",
}: CategoryImageManagerProps) {
  return (
    <div className="admin-media-slots admin-media-slots-single">
      <MediaSlotEditor
        apiUrl={apiUrl}
        currentImage={currentImage}
        entityName={categoryName}
        label={kind === "showcase" ? "Центральне фото вітрини" : "Обкладинка категорії"}
        onRegister={(image) =>
          saveCategoryCover({
            ...image,
            categoryId,
            kind,
          })
        }
        onRemove={() => removeCategoryCover(categoryId, kind)}
        scope="categories"
      />
    </div>
  );
}
