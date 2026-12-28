import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Area, Select, Text } from "@/components/AdminFields";
import { pageAction } from "@/app/actions/admin";
import { getPage } from "@/lib/queries";
import { requireStaff } from "@/lib/session";

export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireStaff("org.manage");
  const page = await getPage((await params).slug);
  if (!page) notFound();
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="!text-2xl">{page.title}</h1>
      <ActionForm action={pageAction.bind(null, page.slug)} submit="Save page">
        <Text name="title" label="Title" value={page.title} />
        <Area name="body" label="Text (plain text)" value={page.body} rows={20} />
        <Select name="status" label="Review status" value={page.status} options={[["draft", "Draft"], ["approved", "Approved (removes the draft banner)"]]} />
      </ActionForm>
    </div>
  );
}
