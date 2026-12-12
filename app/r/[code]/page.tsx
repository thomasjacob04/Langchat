import Chat from "./Chat";

export default async function Room({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Chat code={code.toUpperCase()} />;
}
