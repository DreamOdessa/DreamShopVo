import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getApiUrl } from "../../../lib/env";
import { getAdminContext } from "../../../lib/auth/admin";
import { editorialClient, editorialPageSize, getEditorialPageNumber } from "../../../lib/store-editorial";
import { AdminNavigation } from "../admin-navigation";
import { EditorialForm } from "./recipe-form";

export const metadata: Metadata = {
  title: "Рецепти та ідеї подачі - DreamShop Admin",
  robots: { index: false, follow: false },
};

export default async function AdminEditorial({
  searchParams,
}: { searchParams: Promise<{ entry?: string; page?: string; saved?: string }> }) {
  const { isAdmin, supabase, userId } = await getAdminContext();
  if (!userId) redirect("/auth?next=%2Fadmin%2Frecipes");
  if (!isAdmin) redirect("/account");

  const { entry, page, saved } = await searchParams;
  const pageNumber = getEditorialPageNumber(page);
  const offset = (pageNumber - 1) * editorialPageSize;
  const table = () => editorialClient(supabase).from("store_editorial_entries");
  const validEntry = entry && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(entry);
  const [list, selected, categories] = await Promise.all([
    table().select("id,kind,title,published").order("created_at", { ascending: false }).order("id").range(offset, offset + editorialPageSize),
    validEntry ? table().select("*").eq("id", entry).maybeSingle() : null,
    supabase.from("categories").select("id,name").order("name").limit(500),
  ]);

  const material = selected?.data ?? undefined;
  const productIds = material?.linked_products?.map(({ product_id }) => product_id) ?? [];
  const linkedOptions = productIds.length
    ? await supabase.from("products").select("id,name,slug").in("id", productIds)
    : { data: [] };
  const currentPage = pageNumber === 1 ? "" : `&page=${pageNumber}`;

  return <main className="admin-page">
    <AdminNavigation active="catalog" />
    <header className="admin-page-heading">
      <div>
        <p>Журнал DreamShop</p><h1>Рецепти та ідеї подачі</h1>
        <span>Збережіть чернетку або опублікуйте матеріал у журналі. Початкові рецепти магазину залишаються доступними.</span>
      </div>
      <Link href="/recipes">Відкрити журнал</Link>
    </header>
    <section className="admin-section" aria-labelledby="editorial-edit">
      <h2 id="editorial-edit">{material ? "Редагувати матеріал" : "Новий матеріал"}</h2>
      {saved === "removed" ? <p role="status">Матеріал видалено.</p> : null}
      {entry ? <p><Link href={pageNumber > 1 ? `/admin/recipes?page=${pageNumber}` : "/admin/recipes"}>Створити новий матеріал</Link></p> : null}
      {list.error || categories.error || (entry && (!material || selected?.error)) ?
        <p role="alert">{entry ? "Не вдалося відкрити матеріал." : "Не вдалося завантажити редактор."} Оновіть сторінку або виберіть матеріал зі списку.</p> :
        <EditorialForm key={material?.id ?? "new"} entry={material} created={saved === "new" && !!material} categories={categories.data ?? []} apiUrl={getApiUrl()} linkedOptions={linkedOptions.data ?? []} />}
    </section>
    <section className="admin-section" aria-labelledby="editorial-list">
      <h2 id="editorial-list">Матеріали журналу</h2>
      {list.error ? <p role="alert">Не вдалося завантажити список.</p> : list.data?.length ? <ul>
        {list.data.slice(0, editorialPageSize).map((item) => <li key={item.id}>
          <Link href={`/admin/recipes?entry=${item.id}${currentPage}#editorial-edit`}>{item.title}</Link>
          {" · "}{item.kind === "recipe" ? "Рецепт" : "Ідея подачі"}{" · "}{item.published ? "Опубліковано" : "Чернетка"}
        </li>)}
      </ul> : <p>Доданих матеріалів ще немає.</p>}
      <nav aria-label="Сторінки матеріалів">
        {pageNumber > 1 ? <Link href={`/admin/recipes?page=${pageNumber - 1}`}>Попередня сторінка</Link> : null}
        {(list.data?.length ?? 0) > editorialPageSize && pageNumber < 5000 ? <>{" "}<Link href={`/admin/recipes?page=${pageNumber + 1}`}>Наступна сторінка</Link></> : null}
      </nav>
    </section>
  </main>;
}
